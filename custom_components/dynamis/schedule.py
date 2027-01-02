"""The time schedule of the requests.

The API of the battery is slow and handles few requests at a time. The schedule
gives one request at a time, with a limited number of keys. The fast values go
first; the other values are read in the time between them.

This file does not import Home Assistant and does not read the clock itself:
every method gets the present time in seconds. The tests can thus simulate hours
in a moment.
"""

from __future__ import annotations

from collections import deque
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from enum import StrEnum
import math

from .sensor_definitions import Group

MAX_KEYS = 30

# The rest between two requests, and the time to keep free before a fast request.
GAP = 0.5
RESERVE = 1.0

# Two timeouts in one minute: read the fast values less often for five minutes.
TIMEOUT_WINDOW = 60.0
TIMEOUT_LIMIT = 2
CALM_INTERVAL = 10.0
CALM_TIME = 300.0

# Five failed requests in a row: the battery is away. Try again less often, with a small request.
AWAY_FAILURES = 5
AWAY_PAUSE = 30.0
AWAY_LONG = 600.0
AWAY_LONG_PAUSE = 60.0
PROBE_KEYS = 3

# Try a failed request again after this time, and longer each time.
RETRY = 10.0

# Halve a request that fails this often while other requests succeed. Try the full size again after 6 hours. A request
# that is refused stays whole, because its size does not matter.
SPLIT_FAILURES = {"timeout": 3, "error": 2, "empty": 2}
SPLIT_TIME = 21600.0


class Failure(StrEnum):
    """Why a request failed."""

    TIMEOUT = "timeout"  # no connection, or no answer in time
    ERROR = "error"  # an answer that is not valid
    EMPTY = "empty"  # an answer without any value
    REFUSED = "refused"  # a password that is missing or wrong


class ReadError(Exception):
    """A request that gave no usable answer."""

    def __init__(self, failure: Failure, message: str) -> None:
        """Keep the reason."""
        super().__init__(message)
        self.failure = failure


@dataclass(slots=True, eq=False)
class Request:
    """One request: the keys to read together, and when."""

    group: Group
    keys: tuple[int, ...]
    due: float
    failures: int = 0
    first_failure: float = 0.0
    is_spread: bool = False


class Schedule:
    """Decide which request is next, and when."""

    def __init__(
        self,
        groups: Mapping[Group, Iterable[int]],
        intervals: Mapping[Group, float],
        now: float,
        max_keys: int = MAX_KEYS,
    ) -> None:
        """Divide the keys over the requests. Everything is due at once."""
        self.intervals = dict(intervals)
        self.requests: list[Request] = []
        for group in Group:
            keys = tuple(dict.fromkeys(groups.get(group, ())))
            self.requests += [Request(group, part, now) for part in _divide(keys, max_keys)]
        self._free_at = now
        self._timeouts: deque[float] = deque(maxlen=TIMEOUT_LIMIT)
        self._calm_until = now
        self._failures = 0
        self._last_success = now
        self._split_at: float | None = None

    def is_calm(self, now: float) -> bool:
        """Return if the fast values are read less often because of timeouts."""
        return now < self._calm_until

    def is_worn(self, now: float) -> bool:
        """Return if requests were halved long ago. A new schedule then tries the full size again."""
        return self._split_at is not None and now - self._split_at >= SPLIT_TIME

    def interval(self, group: Group, now: float) -> float:
        """Return the present interval of a group."""
        interval = self.intervals[group]
        return max(interval, CALM_INTERVAL) if group is Group.FAST and self.is_calm(now) else interval

    def next(self, now: float) -> tuple[Request | None, float]:
        """Return the request to send now, or None and the time to wait."""
        if now < self._free_at:
            return None, self._free_at - now
        if self._failures >= AWAY_FAILURES:
            first = self.requests[0]
            return Request(first.group, first.keys[:PROBE_KEYS], now), 0.0

        fast = [request for request in self.requests if request.group is Group.FAST]
        other = [request for request in self.requests if request.group is not Group.FAST]
        next_fast = min(fast, key=lambda request: request.due, default=None)
        next_other = min(other, key=lambda request: request.due, default=None)

        # A request that waits longer than its own interval goes first, so the fast values never keep it out.
        if next_other and now - next_other.due > self.intervals[next_other.group]:
            return next_other, 0.0
        if next_fast and next_fast.due <= now:
            return next_fast, 0.0
        if next_other and next_other.due <= now and (next_fast is None or now + RESERVE <= next_fast.due):
            return next_other, 0.0

        times = [next_fast.due] if next_fast else []
        if next_other and next_other.due > now:
            times.append(next_other.due)
        return None, max(min(times) - now, 0.01)

    def succeeded(self, request: Request, now: float) -> None:
        """Plan a request again after an answer."""
        was_away = self._failures >= AWAY_FAILURES
        self._free_at = now + GAP
        self._failures = 0
        self._last_success = now
        if was_away:
            # This was the small request. Now everything that failed is due.
            for item in self.requests:
                if item.failures:
                    item.due = now
                    item.is_spread = False
        if request not in self.requests:
            return
        request.failures = 0
        interval = self.interval(request.group, now)
        if not request.is_spread and request.group is not Group.FAST:
            # Spread the requests of a group over its interval.
            request.is_spread = True
            group = [item for item in self.requests if item.group is request.group]
            request.due = now + interval * (group.index(request) + 1) / len(group)
            return
        self._plan(request, interval, now)

    def failed(self, request: Request, failure: Failure, now: float) -> None:
        """Plan a request again after a failure."""
        self._free_at = now + GAP
        self._failures += 1
        if failure is Failure.TIMEOUT:
            self._timeouts.append(now)
            if len(self._timeouts) == TIMEOUT_LIMIT and now - self._timeouts[0] <= TIMEOUT_WINDOW:
                self._calm_until = now + CALM_TIME
        if self._failures >= AWAY_FAILURES:
            away_long = now - self._last_success >= AWAY_LONG
            self._free_at = now + (AWAY_LONG_PAUSE if away_long else AWAY_PAUSE)
        if request not in self.requests:
            return

        if request.failures == 0:
            request.first_failure = now
        request.failures += 1
        if (
            request.failures >= SPLIT_FAILURES.get(failure, math.inf)
            and len(request.keys) > 1
            and self._last_success > request.first_failure
        ):
            self._split(request, now)
            return
        interval = self.interval(request.group, now)
        if request.group is Group.FAST:
            self._plan(request, interval, now)
        else:
            request.due = now + min(interval, RETRY * 2 ** min(request.failures - 1, 10))

    def rest(self, now: float) -> None:
        """Wait a moment after a request that is not in the schedule."""
        self._free_at = max(self._free_at, now + GAP)

    def refresh(self, now: float) -> None:
        """Read everything now, still one request at a time."""
        self._free_at = min(self._free_at, now + GAP)
        for request in self.requests:
            request.due = now
            request.is_spread = False

    def _plan(self, request: Request, interval: float, now: float) -> None:
        """Keep the rhythm of a request, and skip the moments that have passed."""
        request.due += interval
        if request.due <= now:
            request.due += interval * ((now - request.due) // interval + 1)

    def _split(self, request: Request, now: float) -> None:
        """Replace a request by two requests with half of the keys."""
        if self._split_at is None:
            self._split_at = now
        index = self.requests.index(request)
        half = (len(request.keys) + 1) // 2
        self.requests[index : index + 1] = [
            Request(request.group, request.keys[:half], now),
            Request(request.group, request.keys[half:], now),
        ]


def _divide(keys: tuple[int, ...], max_keys: int) -> list[tuple[int, ...]]:
    """Divide keys over as few requests as possible, of about the same size."""
    if not keys:
        return []
    count = -(-len(keys) // max_keys)
    size, rest = divmod(len(keys), count)
    parts = []
    start = 0
    for index in range(count):
        end = start + size + (1 if index < rest else 0)
        parts.append(keys[start:end])
        start = end
    return parts
