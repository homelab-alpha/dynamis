"""Read the battery with the time schedule, and keep the values.

This file does not import Home Assistant, so the tests can run without it. All
methods must be called in the event loop.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
import logging
from typing import TYPE_CHECKING, Any

from .const import KEY_SERIAL, LOGGER, PACK_KEYS, SERIAL_KEYS
from .log import Outcome, is_tracing, log_event, log_trace, timestamp
from .schedule import Failure, ReadError, Request, Schedule
from .sensor_definitions import SENSORS, Group, SensorDefinition
from .values import UNKNOWN, state_of

if TYPE_CHECKING:
    from .api import DynamisClient

type Listener = Callable[[], None]

# Keep the last value this long without a new one, and at least three intervals of its group.
KEEP_VALUE = 180.0

# Log an error when the battery is away this long. The warning comes after KEEP_VALUE.
LONG_AWAY = 3600.0

# The time to read everything once before the sensors are added.
FIRST_READ_TIME = 8.0

# Read the model and the firmware only when no other request is due within this time, and try again after a failure.
INFO_ROOM = 1.0
INFO_RETRY = 600.0


# Ask for the password after this many refused requests in a row.
REFUSALS = 3

# The sensors that show a text for a code, by key.
WITH_CODES = [definition for definition in SENSORS if definition.codes]
CODES = {
    key: [definition for definition in WITH_CODES if key in definition.keys]
    for key in {key for definition in WITH_CODES for key in definition.keys}
}


@dataclass(frozen=True, slots=True)
class BatteryInfo:
    """What the battery tells about itself. The serial number is not here, because it is also a value."""

    model: str | None = None
    firmware: str | None = None
    mac: str | None = None


class Battery:
    """The values of the battery."""

    def __init__(self, client: DynamisClient, intervals: Mapping[Group, float]) -> None:
        """Prepare, without a request."""
        self._client = client
        self._intervals = dict(intervals)
        self._listeners: dict[int, set[Listener]] = {}
        self._pack_listeners: set[Listener] = set()
        self._info_listeners: set[Listener] = set()
        self._refused_listeners: set[Listener] = set()
        self._info_at = 0.0
        self._read_at: dict[int, float] = {}
        self._groups: dict[int, Group] = {}
        self._wake = asyncio.Event()
        self._last_success = 0.0
        self._failures = 0
        self._was_calm = False
        self._unknown: set[tuple[str, str]] = set()
        # Without requests, until async_connect knows the battery packs.
        self.schedule = Schedule({}, self._intervals, 0.0)
        self.values: dict[int, Any] = {}
        self.packs: set[int] = set()
        self.info = BatteryInfo()
        self.is_away = False
        self._is_long_away = False
        self.statistics: dict[str, Any] = {
            "requests": dict.fromkeys(Group, 0),
            "failures": dict.fromkeys(Failure, 0),
            "answer_seconds_total": 0.0,
            "answer_seconds_max": 0.0,
            "last_failure": None,
            "last_failure_at": None,
            "last_success_at": None,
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
        """Send the requests of the schedule, until the task is cancelled.

        When the schedule itself fails, nothing reads the battery any more. The sensors then become unavailable,
        so they do not show old values.
        """
        try:
            await self._async_run()
        except Exception as err:
            self.is_away = True
            log_event(
                logging.CRITICAL,
                "The schedule stopped, so reload Dynamis",
                "stopped",
                Outcome.FAILURE,
                exc_info=True,
                reason=type(err).__name__,
            )
            self._notify(None)

    async def _async_run(self) -> None:
        """Send the requests of the schedule."""
        while True:
            request, wait = self.schedule.next(self._now)
            if request is not None:
                await self._async_send(request)
                continue
            if wait >= INFO_ROOM and not self._failures and self._now >= self._info_at:
                await self._async_read_info()
                continue
            self._wake.clear()
            try:
                async with asyncio.timeout(wait):
                    await self._wake.wait()
            except TimeoutError:
                pass

    def refresh(self) -> None:
        """Read everything now."""
        log_event(logging.DEBUG, "Reading all values now", "refresh")
        self._log_plan()
        self.schedule.refresh(self._now)
        self._info_at = self._now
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

    def listen_info(self, listener: Listener) -> Listener:
        """Call the listener when the model or the firmware changes. Returns a function that stops it."""
        self._info_listeners.add(listener)
        return lambda: self._info_listeners.discard(listener)

    def listen_refused(self, listener: Listener) -> Listener:
        """Call the listener when the battery keeps refusing the password. Returns a function that stops it."""
        self._refused_listeners.add(listener)
        return lambda: self._refused_listeners.discard(listener)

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
        self._log_plan()

    def _log_plan(self) -> None:
        """Log the requests of the schedule."""
        for group in Group:
            log_event(
                logging.DEBUG,
                "Schedule",
                "schedule",
                group=group,
                interval_s=round(self._intervals[group]),
                keys=[len(request.keys) for request in self.schedule.requests if request.group is group],
            )
        log_event(logging.DEBUG, "Extra battery packs", "packs", packs=sorted(self.packs))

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
            log_event(
                logging.ERROR,
                "Unexpected error while reading the battery",
                "read",
                Outcome.FAILURE,
                exc_info=True,
                group=request.group,
                reason=type(err).__name__,
            )
            self._failed(schedule, request, Failure.ERROR, type(err).__name__)
            return False

        now = self._now
        seconds = now - start
        log_event(
            logging.DEBUG,
            "Read the battery",
            "read",
            group=request.group,
            keys=len(request.keys),
            duration_s=seconds,
            missing=[key for key in request.keys if key not in values] or None,
        )
        self.statistics["answer_seconds_total"] += seconds
        self.statistics["answer_seconds_max"] = max(self.statistics["answer_seconds_max"], seconds)
        if is_tracing():
            shown = {key: "REDACTED" if key in SERIAL_KEYS and value else value for key, value in values.items()}
            log_trace("Values of the battery", "values", group=request.group, values=shown)
        self.statistics["last_success_at"] = timestamp()
        schedule.succeeded(request, now)
        self._failures = 0
        self._log_calm(schedule, now)
        away_minutes = (now - self._last_success) / 60
        self._last_success = now
        for key in request.keys:
            self._read_at[key] = now
            if key in values:
                self.values[key] = values[key]
            else:
                self.values.pop(key, None)

        was_away, self.is_away = self.is_away, False
        self._is_long_away = False
        if was_away:
            log_event(logging.INFO, "The battery answers again", "connection", away_min=round(away_minutes))
        if LOGGER.isEnabledFor(logging.DEBUG):
            self._log_unknown(request.keys)
        self._notify(None if was_away else request.keys)
        self._find_new_packs()
        if self.schedule.is_worn(now):
            log_event(logging.DEBUG, "Trying requests of the full size again", "full_size")
            self._plan()
        return True

    async def _async_read_info(self) -> None:
        """Read the model and the firmware, as often as the slow values. A failure does not count for the schedule."""
        try:
            info = await self._client.read_info()
        except ReadError as err:
            self._info_at = self._now + INFO_RETRY
            text = "Could not read the model and the firmware"
            log_event(logging.DEBUG, text, "read_info", Outcome.FAILURE, reason=err.failure, detail=err)
            return
        except Exception as err:  # noqa: BLE001 - one odd answer must not stop the schedule
            self._info_at = self._now + INFO_RETRY
            text = "Unexpected error while reading the model and the firmware"
            log_event(logging.ERROR, text, "read_info", Outcome.FAILURE, exc_info=True, reason=type(err).__name__)
            return
        finally:
            self.schedule.rest(self._now)
        self._info_at = self._now + self._intervals[Group.SLOW]
        text = "Read the model and the firmware"
        log_event(logging.DEBUG, text, "read_info", model=info.model, firmware=info.firmware)
        if info != self.info:
            self.info = info
            for listener in tuple(self._info_listeners):
                listener()

    def _failed(self, schedule: Schedule, request: Request, failure: Failure, message: str) -> None:
        """Keep the last values, and plan the request again."""
        now = self._now
        self.statistics["failures"][failure] += 1
        self.statistics["last_failure"] = f"{request.group}, {len(request.keys)} keys: {message}"
        self.statistics["last_failure_at"] = timestamp()
        count = len(schedule.requests)
        schedule.failed(request, failure, now)
        self._failures += 1
        log_event(
            logging.DEBUG,
            "Could not read the battery",
            "read",
            Outcome.FAILURE,
            group=request.group,
            keys=len(request.keys),
            reason=failure,
            detail=message,
            failures_in_a_row=self._failures,
        )
        if len(schedule.requests) > count:
            log_event(logging.DEBUG, "Divided a request that keeps failing", "divide", keys=len(request.keys))
        self._log_calm(schedule, now)
        if failure is Failure.REFUSED and self._failures == REFUSALS:
            log_event(logging.WARNING, "The battery refuses the password", "refused", Outcome.FAILURE)
            for listener in tuple(self._refused_listeners):
                listener()
        if not self.is_away and now - self._last_success >= KEEP_VALUE:
            self.is_away = True
            log_event(
                logging.WARNING,
                "The battery does not answer",
                "connection",
                Outcome.FAILURE,
                reason=failure,
                detail=message,
            )
            self._notify(None)
            return
        if not self._is_long_away and now - self._last_success >= LONG_AWAY:
            self._is_long_away = True
            log_event(
                logging.ERROR,
                "The battery does not answer for an hour",
                "connection",
                Outcome.FAILURE,
                reason=failure,
                detail=message,
            )
        self._notify(request.keys)

    def _log_calm(self, schedule: Schedule, now: float) -> None:
        """Log when the fast values are read less often because of timeouts, and when that ends."""
        is_calm = schedule.is_calm(now)
        if is_calm is self._was_calm:
            return
        self._was_calm = is_calm
        if is_calm:
            text = "Reading the fast values less often, because of timeouts"
        else:
            text = "Reading the fast values at the normal interval again"
        log_event(logging.DEBUG, text, "interval", interval_s=round(schedule.interval(Group.FAST, now)))

    def _log_unknown(self, keys: Iterable[int]) -> None:
        """Log every code without a text once."""
        for key in keys:
            for definition in CODES.get(key, ()):
                value = self.values.get(key)
                if value is None or (definition.unique_id, str(value)) in self._unknown:
                    continue
                if str(state_of(definition, self.values)).startswith(UNKNOWN):
                    self._unknown.add((definition.unique_id, str(value)))
                    log_event(
                        logging.DEBUG, "Unknown code", "unknown_code", key=key, code=value, sensor=definition.unique_id
                    )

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
        log_event(logging.INFO, "Found a battery pack", "pack_found", packs=sorted(found))
        self.packs |= found
        self._plan()
        for listener in tuple(self._pack_listeners):
            listener()


def _is_installed(pack: int, values: Mapping[int, Any]) -> bool:
    """Return if a battery pack gives a state of charge and a voltage."""
    charge, voltage = (values.get(key) for key in PACK_KEYS[pack])
    return charge is not None and isinstance(voltage, int | float) and voltage > 0
