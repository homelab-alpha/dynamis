"""Tests of the calculated sensors. Run: npm run test:integration.

`calculated.json` holds the unique ID, the name, the unit, the classes, and the
icon of each sensor. Most of them were template sensors up to v0.2.0, so a
change would cost users their history.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import json
from pathlib import Path
from typing import Any
import unittest

from load import load

calculated = load("calculated")
definitions = load("sensor_definitions")
texts = load("texts")

ZONE = timezone(timedelta(hours=1))
NOON = datetime(2026, 12, 30, 12, 0, tzinfo=ZONE)
KEYS = {item.unique_id.removeprefix("indevolt_api_"): item.key for item in definitions.SENSORS}
FIELDS = ("name", "pack", "unit", "device_class", "state_class", "icon")


def battery(name: str, soc: float, current: float, *cells: float) -> dict[str, float]:
    """Return the values of one battery with two cells."""
    values = {"soc": soc, "voltage": 6.7, "current": current, "cell_1_voltage": cells[0], "cell_2_voltage": cells[1]}
    values |= {"temperature": 22, "temperature_mos": 28, "electric_heating_temperature": 21}
    return {f"{name}_{field}": value for field, value in values.items()}


# 900 W comes in: 800 W to the battery, 20 W out, and 80 W is lost.
CHARGING: dict[str, float] = {
    "battery_power": -800, "pv_output_power": 400, "ac_input_power": 500, "ac_output_power": 20,
    "battery_capacity": 5.38, "battery_soc_high_precision": 55.4, "battery_soc_total": 55, "backup_soc": 10,
    **battery("master_battery", 55, -56.7, 3.33, 3.34),
    **battery("battery_pack_1", 56, -31.3, 3.34, 3.34),
    **battery("battery_pack_2", 55, -31.3, 3.34, 3.34),
    "master_battery_charge_cycle": 120, "master_battery_temperature": 24, "master_battery_temperature_mos": 31,
    "mppt_1_power": 200, "mppt_2_power": 0, "mppt_3_power": 100, "mppt_4_power": 100,
    "mppt_1_temperature": 30, "mppt_2_temperature": 31, "mppt_3_temperature": 32, "mppt_4_temperature": 33,
    "battery_discharging_total_kwh": 810, "battery_charging_total_kwh": 900,
    "ac_output_total_kwh": 800.2, "ac_input_total_kwh": 1000.5,
}  # fmt: skip


class FakeBattery:
    """The last answers of a battery."""

    def __init__(self, changes: dict[str, Any], packs: set[int]) -> None:
        """Change some values. None removes a value."""
        values = CHARGING | changes
        self.values = {KEYS[name]: value for name, value in values.items() if value is not None}
        self.packs = packs

    def is_recent(self, definition: Any) -> bool:
        """Return if there is an answer."""
        return definition.key in self.values

    def set(self, name: str, value: Any) -> None:
        """Change a value."""
        self.values[KEYS[name]] = value


class CalculatedTest(unittest.TestCase):
    """The values of the sensors."""

    def setUp(self) -> None:
        """Start at noon."""
        self.now = NOON

    def calculator(
        self,
        changes: dict[str, Any] | None = None,
        *,
        packs: Any = (1, 2),
        language: str = "en",
        solar: Any = (800, 0, 400, 400),
    ) -> Any:
        """Return the calculations for a battery."""
        self.battery = FakeBattery(changes or {}, set(packs))
        return calculated.Calculator(
            self.battery, lambda: self.now, lambda: language, solar_power=solar, battery_cycles=8000
        )

    def state(self, name: str, changes: dict[str, Any] | None = None, **options: Any) -> Any:
        """Return the state of one sensor."""
        item = next(x for x in calculated.CALCULATED_SENSORS if x.unique_id == f"indevolt_api_{name}")
        return item.state(self.calculator(changes, **options))

    def test_same_sensors(self) -> None:
        """The sensors are the same as in the fixed list."""
        text = Path(__file__).with_name("calculated.json").read_text(encoding="utf-8")
        fixed = {item["unique_id"]: item for item in json.loads(text)}
        sensors = {item.unique_id: item for item in calculated.CALCULATED_SENSORS}
        self.assertEqual(len(sensors), len(calculated.CALCULATED_SENSORS))
        self.assertEqual(set(sensors), set(fixed))
        self.assertFalse(set(sensors) & {item.unique_id for item in definitions.SENSORS})
        for unique_id, item in fixed.items():
            for field in FIELDS:
                with self.subTest(sensor=unique_id, field=field):
                    self.assertEqual(item.get(field), getattr(sensors[unique_id], field))
            self.assertEqual(item.get("is_diagnostic", False), sensors[unique_id].is_diagnostic, unique_id)

    def test_sources(self) -> None:
        """A sensor listens to every value that it uses, otherwise it would not follow the battery."""
        for item in calculated.CALCULATED_SENSORS:
            for changes in ({}, {"battery_soc_high_precision": None}, {"battery_power": 800}):
                calculator = self.calculator(changes, packs=range(1, 6))
                used: set[str] = set()
                value = calculator.value
                calculator.value = lambda name, value=value, used=used: (used.add(name), value(name))[1]
                item.state(calculator)
                with self.subTest(sensor=item.unique_id):
                    self.assertLessEqual(used, set(item.sources))
                    self.assertTrue(used)

    def test_values(self) -> None:
        """Every sensor has the right value while the battery charges."""
        expected = {
            "battery_power_charging": 800,
            "battery_power_discharging": 0,
            "battery_power_average": -266.44,
            "master_battery_power": -379.89,
            "battery_pack_1_power": -209.71,
            "battery_pack_2_power": -209.71,
            "battery_pack_3_power": None,
            "battery_pack_4_power": None,
            "battery_pack_5_power": None,
            "pv_production_power": -400,
            "conversion_loss": 80,
            "battery_time_remaining": "3 hours 0 minutes",
            "battery_time_remaining_historical_data": 180,
            "battery_completion_time": "This afternoon at 15:00",
            "battery_usable_energy_status": "2.44 kWh",
            "inverter_efficiency": 88.89,
            "solar_panels_performance": 25,
            "dc_round_trip_efficiency": 90,
            "ac_round_trip_efficiency": 79.98,
            "battery_packs_voltage": 20.03,
            "battery_packs_current": -119.3,
            "battery_cells_voltage_average": 3.34,
            "battery_packs_soc_average": 55.33,
            "battery_packs_voltage_average": 6.7,
            "battery_packs_current_average": -39.77,
            "battery_packs_temperature_average": 22.67,
            "battery_packs_temperature_mos_average": 29,
            "battery_packs_electric_heating_temperature_average": 21,
            "mppt_temperature_average": 31.5,
            "battery_lifespan_remaining_days": 7880,
            "battery_estimated_end_date": "Mon Jul 27, 2048",
        }
        self.assertEqual(len(expected), len(calculated.CALCULATED_SENSORS))
        for name, value in expected.items():
            with self.subTest(sensor=name):
                self.assertEqual(value, self.state(name))

    def test_other_direction(self) -> None:
        """While the battery discharges, the AC output is what comes out, and the time runs until the reserve."""
        changes = {"battery_power": 500, "pv_output_power": 0, "ac_input_power": 0, "ac_output_power": 450}
        self.assertEqual(90, self.state("inverter_efficiency", changes))
        self.assertEqual(50, self.state("conversion_loss", changes))
        self.assertEqual(0, self.state("battery_power_charging", changes))
        self.assertEqual(500, self.state("battery_power_discharging", changes))
        # 5.38 kWh × 45.4 % ÷ 500 W is 293 minutes.
        self.assertEqual(293, self.state("battery_time_remaining_historical_data", changes))
        self.assertEqual("This afternoon at 16:53", self.state("battery_completion_time", changes))

    def test_missing_values(self) -> None:
        """An average uses the values that are known. Everything else is unknown."""
        self.assertEqual(55.5, self.state("battery_packs_soc_average", {"battery_pack_2_soc": None}))
        self.assertEqual(31, self.state("mppt_temperature_average", {"mppt_4_temperature": None}))
        self.assertIsNone(self.state("battery_packs_soc_average", dict.fromkeys(
            ("master_battery_soc", "battery_pack_1_soc", "battery_pack_2_soc")
        )))  # fmt: skip
        for name, missing in {
            "battery_packs_voltage": "battery_pack_2_cell_2_voltage",
            "battery_packs_current": "battery_pack_1_current",
            "battery_pack_1_power": "battery_pack_1_current",
            "battery_power_charging": "battery_power",
            "conversion_loss": "ac_output_power",
            "inverter_efficiency": "ac_input_power",
            "solar_panels_performance": "mppt_3_power",
            "dc_round_trip_efficiency": "battery_charging_total_kwh",
            "battery_time_remaining": "battery_capacity",
            "battery_time_remaining_historical_data": "battery_power",
            "battery_completion_time": "battery_capacity",
            "battery_usable_energy_status": "backup_soc",
            "battery_lifespan_remaining_days": "master_battery_charge_cycle",
            "battery_estimated_end_date": "master_battery_charge_cycle",
        }.items():
            with self.subTest(sensor=name, missing=missing):
                self.assertIsNone(self.state(name, {missing: None}))

    def test_odd_values(self) -> None:
        """A value that is no number counts as missing."""
        for odd in ("abc", True, float("nan"), float("inf")):
            with self.subTest(value=odd):
                self.assertIsNone(self.state("battery_power_charging", {"battery_power": odd}))
        self.assertEqual(800, self.state("battery_power_charging", {"battery_power": "-800"}))

    def test_charge_without_decimals(self) -> None:
        """Without the precise charge the usual charge counts."""
        self.assertEqual("2.42 kWh", self.state("battery_usable_energy_status", {"battery_soc_high_precision": None}))

    def test_average_power(self) -> None:
        """The average is a part of the total, and a battery without a value does not count."""
        powers = [self.state(f"{name}_power") for name in ("master_battery", "battery_pack_1", "battery_pack_2")]
        self.assertAlmostEqual(sum(powers) / 3, self.state("battery_power_average"), delta=0.01)
        self.assertEqual(-294.8, self.state("battery_power_average", {"battery_pack_2_current": None}))

    def test_packs(self) -> None:
        """Only the battery packs that are installed count."""
        self.assertEqual(55, self.state("battery_packs_soc_average", packs=()))
        self.assertEqual(6.67, self.state("battery_packs_voltage", packs=()))
        self.assertEqual(-88, self.state("battery_packs_current", packs=(1,)))

    def test_rest(self) -> None:
        """A battery that waits has no efficiency, no end, and no time that remains."""
        for watt in (0, 4, -4):
            changes = {"battery_power": watt}
            with self.subTest(watt=watt):
                self.assertIsNone(self.state("inverter_efficiency", changes))
                self.assertEqual("N/A", self.state("battery_time_remaining", changes))
                self.assertEqual(0, self.state("battery_time_remaining_historical_data", changes))
                self.assertEqual("N/A", self.state("battery_completion_time", changes))
        self.assertEqual("N.v.t.", self.state("battery_time_remaining", {"battery_power": 0}, language="nl"))

    def test_full_and_empty(self) -> None:
        """The end is there at 100 % and at the reserve."""
        full = {"battery_soc_high_precision": 100}
        self.assertEqual("Fully charged", self.state("battery_completion_time", full))
        self.assertEqual("Fully charged", self.state("battery_completion_time", full | {"battery_power": 0}))
        self.assertEqual("0 minutes", self.state("battery_time_remaining", full))
        self.assertEqual("Fully Charged", self.state("battery_usable_energy_status", full))
        self.assertEqual("This evening at 21:41", self.state("battery_completion_time", full | {"battery_power": 500}))
        empty = {"battery_soc_high_precision": 10, "battery_power": 500}
        self.assertEqual("N/A", self.state("battery_completion_time", empty))
        self.assertEqual("0 minutes", self.state("battery_time_remaining", empty))

    def test_low_charge(self) -> None:
        """A low charge gives a text in place of the energy."""
        expected = {
            5: ("Battery Offline", "Accu offline"),
            7: ("Shutdown Imminent", "Schakelt bijna uit"),
            10: ("Critical Energy", "Kritiek laag"),
            15: ("Low Energy", "Bijna leeg"),
            20: ("Backup Reserve", "Noodreserve"),
            21: ("0.05 kWh", "0,05 kWh"),
        }
        for soc, answers in expected.items():
            for language, answer in zip(("en", "nl"), answers, strict=True):
                changes = {"battery_soc_high_precision": soc, "backup_soc": 20}
                with self.subTest(soc=soc, language=language):
                    self.assertEqual(answer, self.state("battery_usable_energy_status", changes, language=language))

    def test_without_solar_panels(self) -> None:
        """Without the installed power there is nothing to compare with."""
        self.assertIsNone(self.state("solar_panels_performance", solar=(0, 0, 0, 0)))

    def test_one_solar_input(self) -> None:
        """Only the solar inputs with panels count, also when another one gives no value."""
        self.assertEqual(50, self.state("solar_panels_performance", solar=(400, 0, 0, 0)))
        self.assertEqual(50, self.state("solar_panels_performance", {"mppt_2_power": None}, solar=(400, 0, 0, 0)))

    def test_old_battery(self) -> None:
        """The days that remain stop at zero."""
        self.assertEqual(0, self.state("battery_lifespan_remaining_days", {"master_battery_charge_cycle": 9000}))

    def test_calm_time(self) -> None:
        """The time uses the average power, and is calculated again after five minutes."""
        calculator = self.calculator()
        first = calculator.end()
        for _ in range(12):
            self.now += timedelta(seconds=5)
            self.assertIsNotNone(calculator.end())
        self.battery.set("battery_power", -400)
        # Half of the power for a few seconds does not double the time.
        self.now += timedelta(seconds=5)
        self.assertLess(calculator.end() - first, timedelta(minutes=5))
        for _ in range(12 * 11):
            self.now += timedelta(seconds=5)
            calculator.end()
        self.assertGreater(calculator.end() - first, timedelta(hours=2, minutes=50))

    def test_new_direction(self) -> None:
        """A change between charging and discharging counts at once."""
        calculator = self.calculator()
        calculator.end()
        self.now += timedelta(minutes=1)
        self.battery.set("battery_power", 1000)
        # 5.38 kWh × 45.4 % ÷ 1000 W is 147 minutes.
        self.assertEqual(147, calculator.minutes())
        self.battery.set("backup_soc", 50)
        self.assertEqual(17, calculator.minutes())

    def test_gap(self) -> None:
        """After a time without values the average starts again."""
        average = calculated.PowerAverage()
        average.add(NOON, -800)
        average.add(NOON + timedelta(minutes=1), -400)
        self.assertEqual((800, timedelta(minutes=1)), average.get(NOON + timedelta(minutes=1)))
        average.add(NOON + timedelta(minutes=2), -400)
        self.assertEqual((600, timedelta(minutes=2)), average.get(NOON + timedelta(minutes=2)))
        average.add(NOON + timedelta(minutes=10), -200)
        self.assertEqual((200, timedelta(0)), average.get(NOON + timedelta(minutes=10)))


class TextsTest(unittest.TestCase):
    """The texts in English and Dutch."""

    def test_same_texts(self) -> None:
        """Both languages have every text."""
        english, dutch = (texts.TEXTS[language] for language in (texts.ENGLISH, texts.DUTCH))
        self.assertEqual(set(english), set(dutch))
        for name, text in english.items():
            if isinstance(text, tuple):
                self.assertEqual(len(text), len(dutch[name]), name)

    def test_language(self) -> None:
        """Only Dutch gives Dutch."""
        for language, expected in {
            "nl": "nl",
            "nl-BE": "nl",
            "NL": "nl",
            "en": "en",
            "en-GB": "en",
            "de": "en",
        }.items():
            self.assertEqual(expected, texts.Texts(language).language, language)

    def test_moment(self) -> None:
        """The day and the part of the day are in words."""
        expected = {
            (30, 5): ("Tonight at 05:15", "Vannacht om 05:15"),
            (30, 6): ("This morning at 06:15", "Vanmorgen om 06:15"),
            (30, 12): ("This afternoon at 12:15", "Vanmiddag om 12:15"),
            (30, 18): ("This evening at 18:15", "Vanavond om 18:15"),
            (30, 22): ("Tonight at 22:15", "Vanavond om 22:15"),
            (31, 3): ("Tonight at 03:15", "Vannacht om 03:15"),
            (31, 8): ("Tomorrow morning at 08:15", "Morgenochtend om 08:15"),
            (31, 13): ("Tomorrow afternoon at 13:15", "Morgenmiddag om 13:15"),
            (31, 19): ("Tomorrow evening at 19:15", "Morgenavond om 19:15"),
            (31, 23): ("Tomorrow night at 23:15", "Morgenavond om 23:15"),
        }
        now = NOON.replace(hour=0)
        for (day, hour), answers in expected.items():
            for language, answer in zip(("en", "nl"), answers, strict=True):
                with self.subTest(day=day, hour=hour, language=language):
                    self.assertEqual(
                        answer, texts.Texts(language).moment(NOON.replace(day=day, hour=hour, minute=15), now)
                    )
        later = NOON + timedelta(days=2)
        self.assertEqual("Friday 12:00", texts.Texts("en").moment(later, NOON))
        self.assertEqual("Vrijdag 12:00", texts.Texts("nl").moment(later, NOON))
        self.assertEqual("2027-01-06 12:00", texts.Texts("nl").moment(NOON + timedelta(days=7), NOON))

    def test_duration(self) -> None:
        """One hour and one minute are singular."""
        expected = {
            0: ("0 minutes", "0 minuten"),
            1: ("1 minute", "1 minuut"),
            61: ("1 hour 1 minute", "1 uur 1 minuut"),
            180: ("3 hours 0 minutes", "3 uur 0 minuten"),
        }
        for minutes, answers in expected.items():
            for language, answer in zip(("en", "nl"), answers, strict=True):
                self.assertEqual(answer, texts.Texts(language).duration(minutes))

    def test_day(self) -> None:
        """A date has its weekday."""
        day = date(2048, 7, 7)
        self.assertEqual("Tue Jul 07, 2048", texts.Texts("en").day(day))
        self.assertEqual("di 7 jul 2048", texts.Texts("nl").day(day))


if __name__ == "__main__":
    unittest.main()
