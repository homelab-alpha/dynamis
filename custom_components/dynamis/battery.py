"""Read the battery with the time schedule, and keep the values.

This file does not import Home Assistant, so the tests can run without it. All
methods must be called in the event loop.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable, Iterable, Mapping
from typing import TYPE_CHECKING, Any

from .const import KEY_SERIAL, LOGGER, PACK_KEYS
from .schedule import Failure, ReadError, Request, Schedule
from .sensor_definitions import SENSORS, Group, SensorDefinition

if TYPE_CHECKING:
    from .api import DynamisClient

type Listener = Callable[[], None]

# Keep the last value this long without a new one, and at least three intervals of its group.
KEEP_VALUE = 180.0

# The time to read everything once before the sensors are added.
FIRST_READ_TIME = 8.0


class Battery:
    """The values of the battery."""

    def __init__(self, client: DynamisClient, intervals: Mapping[Group, float]) -> None:
        """Prepare, without a request."""
        self._client = client
        self._intervals = dict(intervals)
        self._listeners: dict[int, set[Listener]] = {}
        self._pack_listeners: set[Listener] = set()
        self._read_at: dict[int, float] = {}
        self._groups: dict[int, Group] = {}
        self._wake = asyncio.Event()
        self._last_success = 0.0
        self.schedule: Schedule | None = None
        self.values: dict[int, Any] = {}
        self.packs: set[int] = set()
        self.is_away = False
        self.statistics: dict[str, Any] = {
            "requests": dict.fromkeys(Group, 0),
            "failures": dict.fromkeys(Failure, 0),
            "answer_seconds_total": 0.0,
            "answer_seconds_max": 0.0,
            "last_failure": None,
        }

    @property
    def _now(self) -> float:
        """Return the time of the event loop in seconds."""
        return asyncio.get_running_loop().time()

    async def async_connect(self) -> None:
        """Find the battery packs, and read everything once. Raises ReadError when the battery does not answer."""
        probe = (KEY_SERIAL, *(key for keys in PACK_KEYS.values() for key in keys))
        values = await self._client.read(probe)
        self._last_success = self._now
        self.packs = {pack for pack in PACK_KEYS if _is_installed(pack, values)}
        self._plan()
        schedule = self.schedule
        waiting = list(schedule.requests)
        deadline = self._now + FIRST_READ_TIME
        while waiting and self._now < deadline:
            request, wait = schedule.next(self._now)
            if request is None:
                await asyncio.sleep(wait)
                continue
            if not await self._async_send(request):
                break
            waiting = [item for item in waiting if item is not request]

    async def async_run(self) -> None:
        """Send the requests of the schedule, until the task is cancelled."""
        while True:
            request, wait = self.schedule.next(self._now)
            if request is not None:
                await self._async_send(request)
                continue
            self._wake.clear()
            try:
                async with asyncio.timeout(wait):
                    await self._wake.wait()
            except TimeoutError:
                pass

    def refresh(self) -> None:
        """Read everything now."""
        self.schedule.refresh(self._now)
        self._wake.set()

    def listen(self, keys: Iterable[int], listener: Listener) -> Listener:
        """Call the listener after every read of one of the keys. Returns a function that stops it."""
        keys = tuple(keys)
        for key in keys:
            self._listeners.setdefault(key, set()).add(listener)

        def stop() -> None:
            for key in keys:
                self._listeners[key].discard(listener)

        return stop

    def listen_packs(self, listener: Listener) -> Listener:
        """Call the listener when a battery pack is added. Returns a function that stops it."""
        self._pack_listeners.add(listener)
        return lambda: self._pack_listeners.discard(listener)

    def is_recent(self, definition: SensorDefinition) -> bool:
        """Return if the values of a sensor are not too old."""
        if self.is_away or (definition.pack and definition.pack not in self.packs):
            return False
        times = [self._read_at[key] for key in definition.keys if key in self._read_at]
        return bool(times) and self._now - max(times) <= max(KEEP_VALUE, 3 * self._intervals[definition.group])

    def _plan(self) -> None:
        """Make the schedule for the battery packs that are installed."""
        groups: dict[Group, list[int]] = {group: [] for group in Group}
        for definition in SENSORS:
            if definition.pack == 0 or definition.pack in self.packs:
                groups[definition.group] += definition.keys
        for pack, keys in PACK_KEYS.items():
            if pack not in self.packs:
                groups[Group.NORMAL] += keys
        self.schedule = Schedule(groups, self._intervals, self._now)

    async def _async_send(self, request: Request) -> bool:
        """Send one request and use its answer. Returns if it succeeded."""
        schedule = self.schedule
        start = self._now
        self.statistics["requests"][request.group] += 1
        try:
            values = await self._client.read(request.keys)
        except ReadError as err:
            self._failed(schedule, request, err.failure, str(err))
            return False
        except Exception as err:  # noqa: BLE001 - one odd answer must not stop the schedule
            LOGGER.exception("Unexpected error while reading the battery")
            self._failed(schedule, request, Failure.ERROR, type(err).__name__)
            return False

        now = self._now
        seconds = now - start
        self.statistics["answer_seconds_total"] += seconds
        self.statistics["answer_seconds_max"] = max(self.statistics["answer_seconds_max"], seconds)
        schedule.succeeded(request, now)
        self._last_success = now
        for key in request.keys:
            self._read_at[key] = now
            if key in values:
                self.values[key] = values[key]
            else:
                self.values.pop(key, None)

        was_away, self.is_away = self.is_away, False
        if was_away:
            LOGGER.info("The battery answers again")
        self._notify(None if was_away else request.keys)
        self._find_new_packs()
        if self.schedule.is_worn(now):
            self._plan()
        return True

    def _failed(self, schedule: Schedule, request: Request, failure: Failure, message: str) -> None:
        """Keep the last values, and plan the request again."""
        now = self._now
        self.statistics["failures"][failure] += 1
        self.statistics["last_failure"] = f"{request.group}, {len(request.keys)} keys: {message}"
        schedule.failed(request, failure, now)
        LOGGER.debug("Request failed (%s, %d keys): %s", request.group, len(request.keys), message)
        if not self.is_away and now - self._last_success >= KEEP_VALUE:
            self.is_away = True
            LOGGER.warning("The battery does not answer: %s", message)
            self._notify(None)
        else:
            self._notify(request.keys)

    def _notify(self, keys: Iterable[int] | None) -> None:
        """Tell the sensors of the keys, or all sensors, to update."""
        listeners: set[Listener] = set()
        for key in self._listeners if keys is None else keys:
            listeners |= self._listeners.get(key, set())
        for listener in listeners:
            listener()

    def _find_new_packs(self) -> None:
        """Make a new schedule when a battery pack is added. A pack that stops answering stays."""
        found = {pack for pack in PACK_KEYS if pack not in self.packs and _is_installed(pack, self.values)}
        if not found:
            return
        LOGGER.info("Found battery pack %s", ", ".join(str(pack) for pack in sorted(found)))
        self.packs |= found
        self._plan()
        for listener in tuple(self._pack_listeners):
            listener()


def _is_installed(pack: int, values: Mapping[int, Any]) -> bool:
    """Return if a battery pack gives a state of charge and a voltage."""
    charge, voltage = (values.get(key) for key in PACK_KEYS[pack])
    return charge is not None and isinstance(voltage, int | float) and voltage > 0
