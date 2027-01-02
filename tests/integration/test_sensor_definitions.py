"""Every sensor must stay as it is.

Dashboards, automations, and the history depend on the names, the unique IDs,
the units, the classes, and the states. `sensors.json` holds them as they were
released. Change a sensor in that list only when users may lose its history. A
new sensor goes in both lists.
"""

from __future__ import annotations

import json
from pathlib import Path
import re
import unittest

from load import ROOT, load

definitions = load("sensor_definitions")
values = load("values")
const = load("const")
calculated = load("calculated")

FIELDS = ("name", "key", "old_key", "pack", "unit", "device_class", "state_class")


class SensorDefinitionsTest(unittest.TestCase):
    """Compare the integration with the fixed list."""

    @classmethod
    def setUpClass(cls) -> None:
        """Read both lists."""
        text = Path(__file__).with_name("sensors.json").read_text(encoding="utf-8")
        cls.fixed = {item["unique_id"]: item for item in json.loads(text)}
        cls.sensors = {item.unique_id: item for item in definitions.SENSORS}

    def test_same_sensors(self) -> None:
        """Both have the same unique IDs, each once."""
        self.assertEqual(len(self.sensors), len(definitions.SENSORS))
        self.assertEqual(set(self.sensors), set(self.fixed))
        self.assertGreaterEqual(len(self.sensors), 174)

    def test_same_properties(self) -> None:
        """The name, keys, unit, and classes are the same."""
        for unique_id, fixed in self.fixed.items():
            for field in FIELDS:
                with self.subTest(sensor=unique_id, field=field):
                    self.assertEqual(fixed.get(field), getattr(self.sensors[unique_id], field))
            with self.subTest(sensor=unique_id, field="is_diagnostic"):
                self.assertEqual(fixed.get("is_diagnostic", False), self.sensors[unique_id].is_diagnostic)
            with self.subTest(sensor=unique_id, field="is_on_by_default"):
                self.assertEqual(fixed.get("is_on_by_default", True), self.sensors[unique_id].is_on_by_default)

    def test_same_states(self) -> None:
        """The codes have the same texts."""
        for unique_id, fixed in self.fixed.items():
            with self.subTest(sensor=unique_id):
                item = self.sensors[unique_id]
                codes = {str(code): text for code, text in (item.codes or {}).items()}
                self.assertEqual(fixed.get("codes", {}), codes)
                self.assertEqual(fixed["kind"], item.kind)

    def test_options(self) -> None:
        """A sensor with codes lists every text once, because Home Assistant refuses a state that is not in the list."""
        for item in definitions.SENSORS:
            options = values.options_of(item)
            with self.subTest(sensor=item.unique_id):
                self.assertEqual(item.device_class == "enum", options is not None)
                if options is None:
                    continue
                self.assertEqual(len(options), len(set(options)))
                for code in (*item.codes, 99999):
                    self.assertIn(values.state_of(item, {item.key: code}), options)

    def test_packs(self) -> None:
        """Every sensor of an extra pack has its number, and the keys that find a pack exist."""
        for item in definitions.SENSORS:
            match = re.search(r"battery_pack_(\d)_", item.unique_id)
            self.assertEqual(int(match[1]) if match else 0, item.pack, item.unique_id)
        for pack, keys in const.PACK_KEYS.items():
            names = [item.unique_id for key in keys for item in definitions.SENSORS if item.key == key]
            self.assertEqual(names, [f"indevolt_api_battery_pack_{pack}_{part}" for part in ("soc", "voltage")])

    def test_parts(self) -> None:
        """The name of a sensor starts with the name of its part, because the names of the devices need that."""
        names = {"system": "", "master": "Master Battery "} | {f"pack_{n}": f"Battery Pack {n} " for n in range(1, 6)}
        names |= {f"mppt_{n}": f"MPPT {n} " for n in range(1, 5)}
        # Some names start with something else; sensor.py shortens those names.
        names |= {"inverter": "Inverter ", "solar": "PV ", "grid": ("Grid ", "P1 Meter ")}
        names |= {"ac": ("AC ", "Maximum AC ")}
        names |= {"bypass": ("Bypass ", "Off-grid Bypass ", "Master Battery Bypass ")}
        self.assertEqual({item.part for item in definitions.SENSORS}, set(names))
        for item in definitions.SENSORS:
            self.assertTrue(item.name.removeprefix("Indevolt API - ").startswith(names[item.part]), item.unique_id)

    def test_battery_level(self) -> None:
        """Home Assistant shows the first battery sensor of a device as its charge, so a limit is not one."""
        first = {}
        for item in sorted(definitions.SENSORS, key=lambda item: item.name):
            if item.device_class == "battery":
                first.setdefault(item.part, item.unique_id.removeprefix("indevolt_api_"))
        packs = {f"pack_{n}": f"battery_pack_{n}_soc" for n in range(1, 6)}
        self.assertEqual(first, {"system": "battery_soc_total", "master": "master_battery_soc"} | packs)

    def test_decimals(self) -> None:
        """The voltages of the batteries and their cells show two decimals."""
        found = {item.unique_id.removeprefix("indevolt_api_") for item in definitions.SENSORS if item.decimals == 2}
        batteries = ("master_battery", *(f"battery_pack_{number}" for number in range(1, 6)))
        fields = ("voltage", "cell_1_voltage", "cell_2_voltage")
        self.assertEqual(found, {f"{battery}_{field}" for battery in batteries for field in fields})

    def test_serial_numbers_are_hidden(self) -> None:
        """The diagnostics know every serial number."""
        serials = {item.key for item in definitions.SENSORS if "serial" in item.unique_id}
        self.assertEqual(serials, set(const.SERIAL_KEYS))


class NamesTest(unittest.TestCase):
    """The names in the translations."""

    ALL = (*definitions.SENSORS, *calculated.CALCULATED_SENSORS)

    @classmethod
    def setUpClass(cls) -> None:
        """Read the names in both languages."""
        folder = ROOT / "custom_components/dynamis/translations"
        cls.names = {
            language: json.loads((folder / f"{language}.json").read_text(encoding="utf-8"))["entity"]["sensor"]
            for language in ("en", "nl")
        }

    def test_every_sensor_has_a_name(self) -> None:
        """Every key has a name in both languages, and every name belongs to a sensor."""
        keys = {item.translation_key for item in self.ALL} - {None}
        for language, names in self.names.items():
            self.assertEqual(set(names), keys, language)
            for key, texts in names.items():
                self.assertTrue(texts["name"].strip(), key)
                self.assertNotIn("{", texts["name"], key)

    def test_name_of_the_class(self) -> None:
        """Without a key, Home Assistant names a sensor after its class. An enumeration has no such name."""
        for item in self.ALL:
            if item.translation_key is None:
                field = item.unique_id.removesuffix(f"_{item.device_class}")
                self.assertNotEqual(field, item.unique_id)
                self.assertNotEqual(item.device_class, "enum")

    def test_names_differ(self) -> None:
        """Two sensors of one device have different names."""
        for language, names in self.names.items():
            seen: set[tuple[str, str]] = set()
            for item in self.ALL:
                key = item.translation_key
                name = (item.part, names[key]["name"] if key else item.device_class)
                self.assertNotIn(name, seen, language)
                seen.add(name)

    def test_english_names(self) -> None:
        """The English name on the device has only words of the full name."""
        for item in self.ALL:
            if key := item.translation_key:
                words = set(self.names["en"][key]["name"].split())
                self.assertLessEqual(words, set(item.name.split()), item.unique_id)


class VersionTest(unittest.TestCase):
    """The integration and the card are released together."""

    def test_same_version(self) -> None:
        """The manifest, the source, and the built card have one version."""
        manifest = json.loads((ROOT / "custom_components/dynamis/manifest.json").read_text(encoding="utf-8"))
        line = f'const DYNAMIS_VERSION = "{manifest["version"]}";'
        for path in ("src/core/base.js", "custom_components/dynamis/frontend/dynamis_card.js"):
            self.assertIn(line, (ROOT / path).read_text(encoding="utf-8"), path)


class ValuesTest(unittest.TestCase):
    """The states of the answers."""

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
        self.assertIsNone(self.state("system_event", {11006: "x"}))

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
        self.assertEqual(self.state(name, {26910: 4}), "Running")
        self.assertEqual(self.state(name, {26910: 1}), "Powered Off")
        self.assertEqual(self.state(name, {26910: 7}), "Standby")
        self.assertEqual(self.state(name, {26910: 8}), "Fault")

    def test_clock(self) -> None:
        """The first byte is the hour, the second byte is the minute."""
        self.assertEqual(self.state("battery_calibration_start_time", {8647: 0x0C1E}), "12:30")
        self.assertEqual(self.state("battery_calibration_start_time", {8647: 0}), "00:00")
        self.assertIsNone(self.state("battery_calibration_start_time", {8647: None}))


if __name__ == "__main__":
    unittest.main()
