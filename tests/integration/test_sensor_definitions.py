"""Every sensor of the integration must be the same as its RESTful sensor.

Dashboards, automations, and the history depend on the names, the unique IDs,
the units, the classes, and the states. The RESTful files are read with `yq`.
"""

from __future__ import annotations

import ast
import json
import re
import subprocess
import unittest

from load import ROOT, load

definitions = load("sensor_definitions")
values = load("values")
const = load("const")
Group = definitions.Group
Kind = definitions.Kind

FIELDS = {
    "name": "name",
    "unit_of_measurement": "unit",
    "device_class": "device_class",
    "state_class": "state_class",
    "icon": "icon",
}
KEY = re.compile(r"value_json(?:\.get\(|\[)'(\d+)'")
CODES = re.compile(r"= (\{.*?\}) %\}", re.S)


def to_json(text: str) -> list[dict]:
    """Convert YAML with `yq`: the one of the GitHub runners, or the one written in Python."""
    for command in (["yq", "-o=json", "."], ["yq", "."]):
        answer = subprocess.run(command, input=text, capture_output=True, text=True, check=False)
        if answer.returncode == 0:
            return json.loads(answer.stdout)
    raise RuntimeError(f"yq cannot read the file: {answer.stderr}")


def read_restful_sensors() -> dict[str, dict]:
    """Return the RESTful sensors by unique ID."""
    sensors = {}
    for path in sorted((ROOT / "config/rest/indevolt-api").glob("*.yaml")):
        # The secret is not needed, and not every yq knows the tag.
        text = path.read_text(encoding="utf-8").replace("!secret ", "")
        for request in to_json(text):
            for sensor in request["sensor"]:
                sensors[sensor["unique_id"]] = sensor
    return sensors


class SensorDefinitionsTest(unittest.TestCase):
    """Compare the integration with `config/rest/`."""

    @classmethod
    def setUpClass(cls) -> None:
        """Read both lists."""
        cls.restful = read_restful_sensors()
        cls.sensors = {item.unique_id: item for item in definitions.SENSORS}

    def test_same_sensors(self) -> None:
        """Both have the same unique IDs, each once."""
        self.assertEqual(len(self.sensors), len(definitions.SENSORS))
        self.assertEqual(set(self.sensors), set(self.restful))
        self.assertGreater(len(self.sensors), 170)

    def test_same_properties(self) -> None:
        """The name, unit, classes, and icon are the same."""
        for unique_id, sensor in self.restful.items():
            for theirs, ours in FIELDS.items():
                with self.subTest(sensor=unique_id, field=theirs):
                    self.assertEqual(sensor.get(theirs), getattr(self.sensors[unique_id], ours))

    def test_same_keys(self) -> None:
        """The sensors read the same API keys."""
        for unique_id, sensor in self.restful.items():
            with self.subTest(sensor=unique_id):
                keys = tuple(int(key) for key in dict.fromkeys(KEY.findall(sensor["value_template"])))
                self.assertEqual(keys, self.sensors[unique_id].keys)

    def test_same_states(self) -> None:
        """The codes have the same texts, and the template is of the same kind."""
        for unique_id, sensor in self.restful.items():
            template = sensor["value_template"]
            item = self.sensors[unique_id]
            with self.subTest(sensor=unique_id):
                codes = [ast.literal_eval(text.strip()) for text in CODES.findall(template)]
                self.assertEqual(codes, [item.codes] if item.codes else [])
                if "hex_val" in template:
                    kind = Kind.CLOCK
                elif "No Events" in template:
                    kind = Kind.EVENT
                else:
                    kind = Kind.CODE if codes else Kind.VALUE
                self.assertEqual(kind, item.kind)

    def test_packs(self) -> None:
        """Every sensor of an extra pack has its number, and the keys that find a pack exist."""
        for item in definitions.SENSORS:
            match = re.search(r"battery_pack_(\d)_", item.unique_id)
            self.assertEqual(int(match[1]) if match else 0, item.pack, item.unique_id)
        for pack, keys in const.PACK_KEYS.items():
            names = [item.unique_id for key in keys for item in definitions.SENSORS if item.key == key]
            self.assertEqual(names, [f"indevolt_api_battery_pack_{pack}_{part}" for part in ("soc", "voltage")])

    def test_serial_numbers_are_hidden(self) -> None:
        """The diagnostics know every serial number."""
        serials = {item.key for item in definitions.SENSORS if "serial" in item.unique_id}
        self.assertEqual(serials, set(const.SERIAL_KEYS))


class ValuesTest(unittest.TestCase):
    """The states of the answers, the same as those of the templates."""

    def state(self, name: str, answer: dict) -> object:
        """Return the state of a sensor, or "unavailable"."""
        item = next(item for item in definitions.SENSORS if item.unique_id == f"indevolt_api_{name}")
        return values.state_of(item, answer) if values.has_value(item, answer) else "unavailable"

    def test_value(self) -> None:
        """A number stays the same, null is unknown, and a missing key is unavailable."""
        self.assertEqual(self.state("battery_power", {6000: -812}), -812)
        self.assertIsNone(self.state("battery_power", {6000: None}))
        self.assertEqual(self.state("battery_power", {}), "unavailable")

    def test_code(self) -> None:
        """A code gives its text."""
        self.assertEqual(self.state("battery_operating_state", {6001: 1000}), "Standby")
        self.assertEqual(self.state("battery_operating_state", {6001: "1002"}), "Discharging")
        self.assertEqual(self.state("battery_operating_state", {6001: 5}), "Unknown")
        self.assertIsNone(self.state("battery_operating_state", {6001: None}))
        self.assertIsNone(self.state("battery_operating_state", {6001: "x"}))

    def test_event(self) -> None:
        """No event is an answer too."""
        self.assertEqual(self.state("system_event", {11006: None}), "No Events")
        self.assertEqual(self.state("system_event", {11006: 8}), "Standby")
        self.assertEqual(self.state("system_event", {11006: 99}), "Unknown (99)")

    def test_two_keys(self) -> None:
        """The key and the codes of older firmware are the reserve."""
        name = "mppt_1_operating_mode"
        self.assertEqual(self.state(name, {26910: 1006}), "Running")
        self.assertEqual(self.state(name, {7119: 4}), "Running")
        self.assertEqual(self.state(name, {26910: 1006, 7119: 2}), "Running")
        self.assertEqual(self.state(name, {26910: None, 7119: 2}), "Sleep")
        self.assertEqual(self.state(name, {26910: 99}), "Unknown")
        self.assertEqual(self.state(name, {26910: None, 7119: None}), "unavailable")

    def test_solar_input_codes(self) -> None:
        """The battery gives the codes 1 to 9 on the new keys, and 7 for a panel without power."""
        name = "mppt_1_operating_mode"
        self.assertEqual(self.state(name, {26910: 4, 8138: None}), "Running")
        self.assertEqual(self.state(name, {26910: 1, 8138: None}), "Powered Off")
        self.assertEqual(self.state(name, {26910: 7, 8138: None}), "Standby")
        self.assertEqual(self.state(name, {26910: 7, 8138: 12}), "Fault")
        self.assertEqual(self.state(name, {8138: None}), "unavailable")

    def test_clock(self) -> None:
        """The first byte is the hour, the second byte is the minute."""
        self.assertEqual(self.state("battery_calibration_start_time", {8647: 0x0C1E}), "12:30")
        self.assertEqual(self.state("battery_calibration_start_time", {8647: 0}), "00:00")
        self.assertIsNone(self.state("battery_calibration_start_time", {8647: None}))


if __name__ == "__main__":
    unittest.main()
