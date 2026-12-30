"""Tests of the icons of the sensors. Run: npm run test:integration."""

from __future__ import annotations

import re
import unittest

from load import load

icons = load("icons")
definitions = load("sensor_definitions")
calculated = load("calculated")

ALL = (*definitions.SENSORS, *calculated.CALCULATED_SENSORS)
# Without an icon, Home Assistant shows a fitting one for these classes.
CLASSES = ("battery", "frequency", "power", "temperature")


def icon(name: str, state: object = None) -> str | None:
    """Return the icon of a sensor in a state."""
    return icons.icon_of(f"indevolt_api_{name}", state)


class IconsTest(unittest.TestCase):
    """The icons, and those that follow the state."""

    def test_every_sensor(self) -> None:
        """No sensor has the eye, which Home Assistant shows without an icon and without a class."""
        for item in ALL:
            with self.subTest(sensor=item.unique_id):
                found = icons.icon_of(item.unique_id)
                if found is None:
                    self.assertIn(item.device_class, CLASSES)
                else:
                    self.assertRegex(found, r"^mdi:[a-z0-9-]+$")

    def test_charge_shows_the_level(self) -> None:
        """An icon of our own would hide the level in the icon of Home Assistant."""
        for name in ("battery_soc_total", "battery_soc_high_precision", "master_battery_soc", "battery_pack_1_soc"):
            self.assertIsNone(icon(name, 55), name)

    def test_no_icon_without_a_sensor(self) -> None:
        """Every name in the lists belongs to a sensor, and every state exists."""
        names = {item.unique_id.removeprefix("indevolt_api_"): item for item in ALL}
        fields = {re.sub(r"^(master_battery|battery_pack_\d|mppt_\d)_", "", name) for name in names}
        self.assertEqual(set(icons.ICONS) - set(names), set())
        self.assertEqual((set(icons.BATTERY_ICONS) | set(icons.MPPT_ICONS)) - fields, set())
        self.assertEqual(set(icons.STATE_ICONS) - set(icons.ICONS), set())
        lists = {name: names[name] for name in icons.STATE_ICONS}
        for name, item in lists.items():
            self.assertEqual(set(icons.STATE_ICONS[name]) - {*item.codes.values(), "No Events"}, set(), name)
        for name, states in icons.BATTERY_STATE_ICONS.items():
            for start in ("master_battery", "battery_pack_1", "battery_pack_5"):
                self.assertEqual(set(states) - set(names[f"{start}_{name}"].codes.values()), set(), name)

    def test_states(self) -> None:
        """The icon of a status follows its state."""
        for name in ("battery_operating_state", "master_battery_state", "battery_pack_5_state"):
            self.assertEqual(icon(name, "Charging"), "mdi:battery-arrow-up")
            self.assertEqual(icon(name, "Discharging"), "mdi:battery-arrow-down")
            self.assertEqual(icon(name, "Standby"), "mdi:battery-clock")
            self.assertEqual(icon(name), "mdi:battery-sync")
            self.assertEqual(icon(name, "Unknown"), "mdi:battery-sync")
        self.assertEqual(icon("battery_pack_1_electric_heating_state", "OFF"), "mdi:radiator-off")
        self.assertEqual(icon("battery_pack_1_electric_heating_state", "ON"), "mdi:radiator")
        self.assertEqual(icon("grid_charging_status", "Enabled"), "mdi:toggle-switch")

    def test_events(self) -> None:
        """Only a problem has the icon of an alert."""
        for name in ("system_event", "inverter_event", "mppt_4_event"):
            self.assertEqual(icon(name, "No Events"), "mdi:check-circle-outline")
            self.assertEqual(icon(name), "mdi:bell-outline")
        self.assertEqual(icon("system_event", "Grid Charging"), "mdi:bell-outline")
        self.assertEqual(icon("system_event", "Inverter Fault"), "mdi:alert-circle")
        self.assertEqual(icon("inverter_event", "Ground Fault"), "mdi:alert-circle")
        self.assertEqual(icon("mppt_2_event", "Disconnected"), "mdi:power-plug-off-outline")
        self.assertEqual(icon("mppt_2_event", "Short Circuit"), "mdi:alert-circle")


if __name__ == "__main__":
    unittest.main()
