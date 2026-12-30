"""The RESTful sensors that Dynamis had up to v0.7.1, for the test of the takeover."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

SENSORS = json.loads(Path(__file__).with_name("sensors.json").read_text(encoding="utf-8"))
KEYS_IN_A_REQUEST = 45
# The classes that the sensors got in v0.12.0. The RESTful sensors did not have them.
NEW_CLASSES = ("enum", "apparent_power", "reactive_power", "power_factor", "energy_storage")


def _template(sensor: dict[str, Any]) -> str:
    """Return the template of a sensor, with the same states as the integration."""
    value = f"value_json.get('{sensor['key']}')"
    codes = "{" + ", ".join(f"{code}: {text!r}" for code, text in sensor.get("codes", {}).items()) + "}"
    if sensor["kind"] == "value":
        return "{{ " + value + " }}"
    if sensor["kind"] == "clock":
        return (
            "{% set v = '%04x' | format("
            + value
            + " | int) %}{{ '%02d:%02d' | format(v[0:2] | int(base=16), v[2:4] | int(base=16)) }}"
        )
    if sensor["kind"] == "event":
        return (
            "{% set v = "
            + value
            + " %}{{ 'No Events' if v is none else "
            + codes
            + ".get(v | int, 'Unknown (' ~ v ~ ')') }}"
        )
    if "old_key" in sensor:
        value = f"({value} if {value} is not none else value_json.get('{sensor['old_key']}'))"
    return "{{ " + codes + ".get(" + value + " | int, 'Unknown') }}"


def _availability(sensor: dict[str, Any]) -> str:
    """Return the template for the availability."""
    if "old_key" in sensor:
        parts = [f"value_json.get('{sensor[name]}') is not none" for name in ("key", "old_key")]
        return "{{ value_json is defined and (" + " or ".join(parts) + ") }}"
    return "{{ value_json is defined and value_json['" + str(sensor["key"]) + "'] is defined }}"


def restful_config(address: str) -> str:
    """Return the configuration as JSON, which is also valid YAML."""
    names = {
        "unit": "unit_of_measurement",
        "device_class": "device_class",
        "state_class": "state_class",
    }
    requests = []
    for start in range(0, len(SENSORS), KEYS_IN_A_REQUEST):
        part = SENSORS[start : start + KEYS_IN_A_REQUEST]
        keys = [sensor[name] for sensor in part for name in ("key", "old_key") if name in sensor]
        requests.append(
            {
                "resource": address,
                "params": {"config": json.dumps({"t": keys}, separators=(",", ":"))},
                "scan_interval": 10,
                "sensor": [
                    {
                        "name": sensor["name"],
                        "unique_id": sensor["unique_id"],
                        "value_template": _template(sensor),
                        "availability": _availability(sensor),
                        **{
                            theirs: sensor[ours]
                            for ours, theirs in names.items()
                            if ours in sensor and sensor[ours] not in NEW_CLASSES
                        },
                    }
                    for sensor in part
                ],
            }
        )
    return json.dumps(requests, ensure_ascii=False, indent=1)
