"""Turn an answer of the battery into the state of a sensor.

This file does not import Home Assistant, so the tests can run without it.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from .sensor_definitions import Kind, SensorDefinition

UNKNOWN = "Unknown"
NO_EVENTS = "No Events"


def has_value(definition: SensorDefinition, values: Mapping[int, Any]) -> bool:
    """Return if the battery gave an answer for this sensor.

    An empty value (`null`) counts as an answer: the state is then unknown, or
    "No Events" for an event. A sensor with a key for older firmware needs a real value.
    """
    if definition.old_key is None:
        return definition.key in values
    return any(values.get(key) is not None for key in definition.keys)


def options_of(definition: SensorDefinition) -> list[str] | None:
    """Return every text that a sensor with codes can show. The texts of an event have no end, see `_event`."""
    if definition.kind is not Kind.CODE:
        return None
    return list(dict.fromkeys((*(definition.codes or {}).values(), UNKNOWN)))


def state_of(definition: SensorDefinition, values: Mapping[int, Any]) -> Any:
    """Return the state of a sensor, or None when it is unknown."""
    value = values.get(definition.key)
    if definition.kind is Kind.VALUE:
        return value
    if definition.kind is Kind.EVENT:
        return _event(definition, value)
    if definition.kind is Kind.CLOCK:
        return _clock(value)
    return _code(definition, values)


def _number(value: Any) -> int | None:
    """Return a whole number, or None."""
    try:
        return int(value)
    except (TypeError, ValueError):
        pass
    try:
        return int(float(value))
    except (TypeError, ValueError, OverflowError):
        return None


def _code(definition: SensorDefinition, values: Mapping[int, Any]) -> str | None:
    """Return the text of a code."""
    value = values.get(definition.key)
    if value is None and definition.old_key is not None:
        value = values.get(definition.old_key)
    if (code := _number(value)) is None:
        return None if definition.old_key is None else UNKNOWN
    return (definition.codes or {}).get(code, UNKNOWN)


def _event(definition: SensorDefinition, value: Any) -> str | None:
    """Return the text of an event."""
    if value is None:
        return NO_EVENTS
    if (code := _number(value)) is None:
        return None
    return (definition.codes or {}).get(code, f"{UNKNOWN} ({value})")


def _clock(value: Any) -> str | None:
    """Return a time. The battery gives the hour and the minute in one number."""
    if (number := _number(value)) is None or number < 0:
        return None
    text = f"{number:04x}"
    return f"{int(text[0:2], 16):02d}:{int(text[2:4], 16):02d}"
