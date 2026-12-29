"""Write the log in one form: a sentence, and then the facts as `name=value`.

Home Assistant puts the time (ISO 8601, with the offset), the level, and the
name of the logger before it. Every line has the fields `event` and `outcome`,
so a log is easy to search and to filter. Never log an address, a serial number,
or a value of the battery.

This file does not import Home Assistant, so the tests can run without it.
"""

from __future__ import annotations

from datetime import UTC, datetime
from enum import StrEnum
import json
from typing import Any

from .const import LOGGER


class Outcome(StrEnum):
    """How an event ended."""

    SUCCESS = "success"
    FAILURE = "failure"


def log_event(level: int, text: str, event: str, outcome: Outcome = Outcome.SUCCESS, **facts: Any) -> None:
    """Log an event. Facts that are None are left out."""
    if not LOGGER.isEnabledFor(level):
        return
    fields = {"event": event, "outcome": outcome} | facts
    line = " ".join(f"{name}={_text(value)}" for name, value in fields.items() if value is not None)
    LOGGER.log(level, "%s: %s", text, line, stacklevel=2)


def timestamp() -> str:
    """Return the present time in ISO 8601, in UTC."""
    return datetime.now(UTC).isoformat(timespec="milliseconds")


def _text(value: Any) -> str:
    """Return a value without spaces around it, or between quotes when it has spaces."""
    if isinstance(value, float):
        return f"{value:.2f}"
    if isinstance(value, list | tuple | set | frozenset):
        return ",".join(map(str, value)) or "none"
    text = str(value)
    return json.dumps(text, ensure_ascii=False) if not text or any(char in text for char in ' "=\n') else text
