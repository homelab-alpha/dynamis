"""The template sensors that Dynamis had up to v0.2.0, for the test of the takeover.

Only the properties matter there, so each sensor has a fixed state.
"""

from __future__ import annotations

import json
from pathlib import Path

ALL = json.loads(Path(__file__).with_name("calculated.json").read_text(encoding="utf-8"))
# The templates were for two battery packs.
TEMPLATES = [sensor for sensor in ALL if sensor["pack"] <= 2]
NAMES = {"unit": "unit_of_measurement", "device_class": "device_class", "state_class": "state_class"}


def template_config() -> str:
    """Return the configuration as JSON, which is also valid YAML."""
    sensors = [
        {
            "name": sensor["name"],
            "unique_id": sensor["unique_id"],
            "state": "{{ 12.5 }}" if "state_class" in sensor else "An old text",
            # The sensors got the class "duration" in v0.12.0.
            **{
                theirs: sensor[ours]
                for ours, theirs in NAMES.items()
                if ours in sensor and sensor[ours] != "duration"
            },
        }
        for sensor in TEMPLATES
    ]
    return json.dumps([{"sensor": [sensor]} for sensor in sensors], ensure_ascii=False, indent=1)
