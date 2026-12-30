"""The diagnostics file, without the address and the serial numbers."""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant

from . import DynamisConfigEntry
from .const import CONF_MODE, SERIAL_KEYS


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: DynamisConfigEntry) -> dict[str, Any]:
    """Return how the reading goes, and the last values."""
    battery = entry.runtime_data
    now = hass.loop.time()
    statistics = battery.statistics
    answers = sum(statistics["requests"].values()) - sum(statistics["failures"].values())
    return {
        "mode": entry.data[CONF_MODE],
        "options": dict(entry.options),
        "battery": {"model": battery.info.model, "firmware": battery.info.firmware},
        "packs": sorted(battery.packs),
        "is_away": battery.is_away,
        "is_calm": battery.schedule.is_calm(now),
        "statistics": statistics
        | {"answer_seconds_average": round(statistics["answer_seconds_total"] / answers, 3) if answers else None},
        "requests": [
            {
                "group": request.group,
                "interval": battery.schedule.interval(request.group, now),
                "keys": list(request.keys),
                "failures": request.failures,
            }
            for request in battery.schedule.requests
        ],
        "values": {
            str(key): "**REDACTED**" if key in SERIAL_KEYS and value else value
            for key, value in sorted(battery.values.items())
        },
    }
