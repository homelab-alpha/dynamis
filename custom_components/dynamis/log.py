"""Write the log in one form: a sentence, and then the facts as `name=value`.

Home Assistant puts the time (ISO 8601, with the offset), the level, and the
name of the logger before it. Every line has the fields `event` and `outcome`,
so a log is easy to search and to filter. Never log an address or a serial
number. Only the level trace has the values of the battery.

This file does not import Home Assistant, so the tests can run without it.
"""

from __future__ import annotations

from datetime import UTC, datetime
from enum import StrEnum
import json
import logging
from typing import Any

from .const import LOGGER

# Python and Home Assistant have no level below debug, so trace has a logger of its own. It is on when that logger has
# the level debug. The level info keeps it off when only the logger of the integration has the level debug.
TRACE = 5
TRACE_LOGGER = LOGGER.getChild("trace")
TRACE_LOGGER.setLevel(logging.INFO)
logging.addLevelName(TRACE, "TRACE")


class Outcome(StrEnum):
    """How an event ended."""

    SUCCESS = "success"
    FAILURE = "failure"


def log_event(
    level: int,
    text: str,
    event: str,
    outcome: Outcome = Outcome.SUCCESS,
    *,
    exc_info: bool = False,
    **facts: Any,
) -> None:
    """Log an event, with the traceback of the present exception when asked. Facts that are None are left out."""
    if LOGGER.isEnabledFor(level):
        LOGGER.log(level, "%s: %s", text, _line(event, outcome, facts), exc_info=exc_info, stacklevel=2)


def is_tracing() -> bool:
    """Return if the log shows the level trace."""
    return TRACE_LOGGER.isEnabledFor(logging.DEBUG)


def log_trace(text: str, event: str, **facts: Any) -> None:
    """Log an event at the level trace, below debug."""
    if is_tracing():
        args = (text, _line(event, Outcome.SUCCESS, facts))
        TRACE_LOGGER.handle(TRACE_LOGGER.makeRecord(TRACE_LOGGER.name, TRACE, __file__, 0, "%s: %s", args, None))


def timestamp() -> str:
    """Return the present time in ISO 8601, in UTC."""
    return datetime.now(UTC).isoformat(timespec="milliseconds")


def _line(event: str, outcome: Outcome, facts: dict[str, Any]) -> str:
    """Return the facts as `name=value`."""
    fields = {"event": event, "outcome": outcome} | facts
    return " ".join(f"{name}={_text(value)}" for name, value in fields.items() if value is not None)


def _text(value: Any) -> str:
    """Return a value as it is, or between quotes when it has spaces. Characters that do not print are escaped."""
    if isinstance(value, float):
        return f"{value:.2f}"
    if isinstance(value, list | tuple | set | frozenset):
        return ",".join(map(str, value)) or "none"
    if isinstance(value, dict):
        value = ",".join(f"{name}:{item}" for name, item in value.items())
    text = str(value)
    if not text.isprintable():
        return json.dumps(text)
    return json.dumps(text, ensure_ascii=False) if not text or any(char in text for char in ' "=') else text
