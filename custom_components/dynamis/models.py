"""The names of the models.

The battery reports the code of the main unit, and no model of the extra
battery packs. The total capacity tells which packs are installed.
"""

from __future__ import annotations

from typing import Any

# The models that are tested. Another model shows its own code.
MODELS = {"CMS-SF2000": "SolidFlex 2000"}
UNKNOWN_PACK = "Battery Pack"

# The capacity in kWh of the battery in the main unit, and of an extra battery pack, from the documentation of Indevolt:
# https://docs.indevolt.com/docs/hardware/geek/battery-tech-specs
MAIN_UNITS = {"CMS-SF2000": 1.792}
PACKS = {"SFA1800": 1.792, "PFA2000": 2.0096}
# The battery rounds its capacity. One pack of another model differs by 0.2 kWh.
TOLERANCE = 0.05


def model_name(code: str) -> str:
    """Return the name of the main unit."""
    return MODELS.get(code, code)


def pack_model(code: str | None, capacity: Any, count: int) -> str | None:
    """Return the model of the extra packs, a general name when they differ, or None while a fact is missing."""
    if code is None or capacity is None:
        return None
    if code in MAIN_UNITS and isinstance(capacity, (int, float)):
        for model, size in PACKS.items():
            if abs(MAIN_UNITS[code] + count * size - capacity) <= TOLERANCE:
                return model
    return UNKNOWN_PACK
