"""The values that the battery does not report: averages, totals, efficiencies, and times.

The calculations are those of the card (src/card/calculate.js). When a value is
missing, an average uses the values that are known, and everything else is
unknown.

This file does not import Home Assistant, so the tests can run without it.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import Enum, auto
import math
from typing import TYPE_CHECKING

from .const import PACK_KEYS
from .sensor_definitions import ID_PREFIX, SENSORS
from .texts import Texts, in_days
from .values import state_of

if TYPE_CHECKING:
    from .battery import Battery

CALCULATED = "calculated"
MASTER_BATTERY = "master_battery"

# The same limits as the card (src/core/base.js). Below IDLE the battery waits, and below MINIMUM there is no end time.
IDLE = 5.0
MINIMUM = 10.0
# The time of the average power, and the longest time without a value.
AVERAGE = timedelta(minutes=5)
GAP = timedelta(minutes=2)
MINUTE = timedelta(minutes=1)

DEFINITIONS = {definition.unique_id.removeprefix(ID_PREFIX): definition for definition in SENSORS}

type State = float | int | str | None


class Situation(Enum):
    """Why there is no end time."""

    REST = auto()
    DONE = auto()


def _battery_names() -> tuple[str, ...]:
    """Return the first part of the names of the sensors of every battery."""
    return (MASTER_BATTERY, *(f"battery_pack_{pack}" for pack in PACK_KEYS))


BATTERIES = _battery_names()
MPPTS = tuple(f"mppt_{number}" for number in range(1, 5))


class PowerAverage:
    """The average power of the battery in the last minutes, so a cloud does not make the end time jump."""

    def __init__(self) -> None:
        """Start without a value."""
        self._samples: list[tuple[datetime, float]] = []
        self._seen: datetime | None = None

    def add(self, now: datetime, watt: float) -> None:
        """Remember a power. After a long time without a value the average starts again."""
        if self._seen is not None and now - self._seen > GAP:
            self._samples.clear()
        self._seen = now
        if not self._samples or self._samples[-1][1] != watt:
            self._samples.append((now, watt))
        # One value from before the period stays, because it counts until the next one.
        while len(self._samples) > 1 and self._samples[1][0] <= now - AVERAGE:
            self._samples.pop(0)

    def get(self, now: datetime) -> tuple[float, timedelta]:
        """Return the average in the present direction, and the time that it covers."""
        way = _way(self._samples[-1][1])
        same = []
        for start, watt in reversed(self._samples):
            if _way(watt) != way:
                break
            same.append((start, watt))
        total = 0.0
        end = now
        begin = max(same[-1][0], now - AVERAGE)
        for start, watt in same:
            total += watt * max(0.0, (end - max(begin, start)).total_seconds())
            end = start
        length = now - begin
        if length <= timedelta(0):
            return abs(same[0][1]), timedelta(0)
        return abs(total / length.total_seconds()), length


def _way(watt: float) -> int:
    """Return -1 for charging, 1 for discharging, and 0 for a battery that waits."""
    return 0 if abs(watt) < IDLE else int(math.copysign(1, watt))


class Calculator:
    """Calculates the values from the last answers of the battery."""

    def __init__(
        self,
        battery: Battery,
        now: Callable[[], datetime],
        language: Callable[[], str],
        *,
        solar_power: Sequence[float],
        battery_cycles: int,
    ) -> None:
        """Keep the battery and the settings.

        `now` returns the time in the time zone of the user, and `solar_power` is the installed power of each solar
        input in W, or 0 without panels.
        """
        self._battery = battery
        self._now = now
        self._language = language
        self._solar_power = solar_power
        self._battery_cycles = battery_cycles
        self._average = PowerAverage()
        # The last end time: when it was calculated, what it depends on, the time of the average, and the end.
        self._end: tuple[datetime, tuple[int, float, float | None], timedelta, datetime | None] | None = None

    @property
    def texts(self) -> Texts:
        """Return the texts in the language of the user."""
        return Texts(self._language())

    def value(self, name: str) -> float | None:
        """Return a value of the battery, or None when it is missing or too old."""
        definition = DEFINITIONS[name]
        if not self._battery.is_recent(definition):
            return None
        value = state_of(definition, self._battery.values)
        if isinstance(value, bool):
            return None
        try:
            number = float(value)
        except (TypeError, ValueError):
            return None
        return number if math.isfinite(number) else None

    def batteries(self, field: str) -> list[float | None]:
        """Return a value of the main battery and of every pack that is installed."""
        packs = (f"battery_pack_{pack}" for pack in sorted(self._battery.packs))
        return [self.value(f"{name}_{field}") for name in (MASTER_BATTERY, *packs)]

    def powers(self) -> list[float | None]:
        """Return the power of every battery."""
        return [product(*pair) for pair in zip(self.batteries("voltage"), self.batteries("current"), strict=True)]

    def cells(self) -> list[float | None]:
        """Return the voltage of every cell."""
        return [*self.batteries("cell_1_voltage"), *self.batteries("cell_2_voltage")]

    def charge(self) -> float | None:
        """Return the charge in %, with decimals when the battery gives them."""
        soc = self.value("battery_soc_high_precision")
        return self.value("battery_soc_total") if soc is None else soc

    def usable(self) -> float | None:
        """Return the energy in kWh above the reserve."""
        capacity, soc, reserve = self.value("battery_capacity"), self.charge(), self.value("backup_soc")
        if capacity is None or soc is None or reserve is None:
            return None
        return capacity * max(0.0, soc - reserve) / 100

    def end(self) -> datetime | Situation | None:
        """Return when the battery is full or at the reserve. None is unknown.

        The power is measured at the battery, after the loss of the inverter, so that loss does not count again.
        """
        watt = self.value("battery_power")
        if watt is None:
            return None
        now = self._now()
        self._average.add(now, watt)
        # The battery reports charging as a negative power.
        way = _way(watt)
        if way == 0:
            return Situation.REST
        capacity, soc, reserve = self.value("battery_capacity"), self.charge(), self.value("backup_soc")
        if capacity is None or soc is None:
            return None
        energy = capacity * max(0.0, 100 - soc) / 100 if way < 0 else self.usable()
        if energy is None:
            return None
        if energy <= 0:
            return Situation.DONE
        return self._end_at(now, energy, (way, capacity, reserve)) or Situation.REST

    def _end_at(self, now: datetime, energy: float, key: tuple[int, float, float | None]) -> datetime | None:
        """Return the end time. It is calculated again every five minutes, and every minute at first."""
        if self._end is not None:
            made, last_key, length, end = self._end
            if last_key == key and now - made < (AVERAGE if length >= AVERAGE else MINUTE) and (not end or end > now):
                return end
        watt, length = self._average.get(now)
        end = now + timedelta(hours=energy * 1000 / watt) if watt >= MINIMUM else None
        self._end = (now, key, length, end)
        return end

    def minutes(self) -> int | None:
        """Return the minutes until the battery is full or at the reserve."""
        end = self.end()
        if isinstance(end, datetime):
            return max(1, round((end - self._now()) / MINUTE))
        return None if end is None else 0

    def time_remaining(self) -> str | None:
        """Return the time that remains in words."""
        if self.end() is Situation.REST:
            return self.texts.get("rest")
        minutes = self.minutes()
        return None if minutes is None else self.texts.duration(minutes)

    def completion_time(self) -> str | None:
        """Return the moment at which the battery is full or at the reserve."""
        end = self.end()
        if end is None:
            return None
        if isinstance(end, datetime):
            # The nearest full minute, because the text has no seconds.
            return self.texts.moment((end + MINUTE / 2).replace(second=0, microsecond=0), self._now())
        soc, watt = self.charge(), self.value("battery_power")
        is_full = soc is not None and soc >= 100 and watt is not None and _way(watt) <= 0
        return self.texts.get("charged" if is_full else "rest")

    def energy_status(self) -> str | None:
        """Return the usable energy, or what is wrong when the charge is low."""
        soc, reserve, usable = self.charge(), self.value("backup_soc"), self.usable()
        if soc is None or reserve is None or usable is None:
            return None
        return self.texts.charge(soc, reserve) or self.texts.energy(usable)

    def efficiency(self) -> float | None:
        """Return how much of the power that goes in comes out, in %. A battery that waits has no efficiency.

        While the battery charges, the power into the battery counts as output.
        """
        watt, solar, ac_input, ac_output = self._powers()
        if watt is None or solar is None or ac_input is None or ac_output is None or (way := _way(watt)) == 0:
            return None
        output, source = (-watt, solar + ac_input) if way < 0 else (ac_output, solar + ac_input + watt)
        return min(100.0, output / source * 100) if output > 0 and source > 0 else None

    def loss(self) -> float | None:
        """Return the power that is lost."""
        watt, solar, ac_input, ac_output = self._powers()
        if watt is None or solar is None or ac_input is None or ac_output is None:
            return None
        return solar + ac_input + watt - ac_output

    def _powers(self) -> tuple[float | None, float | None, float | None, float | None]:
        """Return the power of the battery, the solar inputs, the AC input, and the AC output."""
        names = ("battery_power", "pv_output_power", "ac_input_power", "ac_output_power")
        battery, solar, ac_input, ac_output = (self.value(name) for name in names)
        return battery, solar, ac_input, ac_output

    def ratio(self, part: str, whole: str) -> float | None:
        """Return a value as a part of another value, in %."""
        first, second = self.value(part), self.value(whole)
        return first / second * 100 if first is not None and second is not None and second > 0 else None

    def performance(self) -> float | None:
        """Return the power of the solar inputs with panels as a part of the installed power, in %."""
        installed = {name: watt for name, watt in zip(MPPTS, self._solar_power, strict=True) if watt > 0}
        power = total([self.value(f"{name}_power") for name in installed])
        return None if power is None else power / sum(installed.values()) * 100

    def days_left(self) -> int | None:
        """Return the charge cycles that remain, with one cycle a day."""
        cycles = self.value(f"{MASTER_BATTERY}_charge_cycle")
        return None if cycles is None else max(0, int(self._battery_cycles - cycles))

    def last_day(self) -> str | None:
        """Return the day on which the charge cycles are used."""
        days = self.days_left()
        return None if days is None else self.texts.day(in_days(self._now(), days))


def average(values: list[float | None]) -> float | None:
    """Return the average of the values that are known."""
    known = [value for value in values if value is not None]
    return sum(known) / len(known) if known else None


def total(values: list[float | None]) -> float | None:
    """Return the total, or None when a value is missing."""
    known = [value for value in values if value is not None]
    return sum(known) if known and len(known) == len(values) else None


def product(first: float | None, second: float | None) -> float | None:
    """Return two values multiplied, or None when one is missing."""
    return None if first is None or second is None else first * second


@dataclass(frozen=True, slots=True, kw_only=True)
class CalculatedDefinition:
    """One calculated sensor. `sources` are the sensors that it needs, without the first part of their unique IDs."""

    unique_id: str
    name: str
    calculate: Callable[[Calculator], State]
    sources: tuple[str, ...]
    pack: int = 0
    unit: str | None = None
    device_class: str | None = None
    state_class: str | None = "measurement"
    icon: str | None = None
    digits: int | None = 2
    is_diagnostic: bool = False

    @property
    def part(self) -> str:
        """Return the device."""
        return CALCULATED

    @property
    def keys(self) -> tuple[int, ...]:
        """Return the API keys that the sensor needs."""
        return tuple(dict.fromkeys(key for source in self.sources for key in DEFINITIONS[source].keys))

    def state(self, calculator: Calculator) -> State:
        """Return the rounded state, or None when it is unknown."""
        value = self.calculate(calculator)
        return round(value, self.digits) if isinstance(value, float) else value


def _of(names: tuple[str, ...], *fields: str) -> tuple[str, ...]:
    """Return the names of the sensors of several batteries or solar inputs."""
    return tuple(f"{name}_{field}" for field in fields for name in names)


CELLS = _of(BATTERIES, "cell_1_voltage", "cell_2_voltage")
CHARGE = ("battery_capacity", "battery_soc_high_precision", "battery_soc_total", "backup_soc")
FLOWS = ("battery_power", "pv_output_power", "ac_input_power", "ac_output_power")
CYCLES = (f"{MASTER_BATTERY}_charge_cycle",)


def _power(battery: str, name: str, pack: int) -> CalculatedDefinition:
    """Return the sensor for the power of one battery."""
    return CalculatedDefinition(
        unique_id=f"{ID_PREFIX}{battery}_power",
        name=f"Indevolt API - {name} Power",
        calculate=lambda c: product(c.value(f"{battery}_voltage"), c.value(f"{battery}_current")),
        sources=_of((battery,), "voltage", "current"),
        pack=pack,
        unit="W",
        device_class="power",
    )


def _average(
    field: str, name: str, unit: str, device_class: str, *, is_diagnostic: bool = True
) -> CalculatedDefinition:
    """Return the sensor for the average of all batteries."""
    return CalculatedDefinition(
        unique_id=f"{ID_PREFIX}battery_packs_{field}_average",
        name=f"Indevolt API - Battery Packs {name} Average",
        calculate=lambda c: average(c.batteries(field)),
        sources=_of(BATTERIES, field),
        unit=unit,
        device_class=device_class,
        is_diagnostic=is_diagnostic,
    )


CALCULATED_SENSORS: tuple[CalculatedDefinition, ...] = (
    # Power.
    CalculatedDefinition(
        unique_id="indevolt_api_battery_power_charging",
        name="Indevolt API - Battery Power Charging",
        calculate=lambda c: None if (watt := c.value("battery_power")) is None else max(0.0, -watt),
        sources=("battery_power",),
        unit="W",
        device_class="power",
        digits=None,
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_battery_power_discharging",
        name="Indevolt API - Battery Power Discharging",
        calculate=lambda c: None if (watt := c.value("battery_power")) is None else max(0.0, watt),
        sources=("battery_power",),
        unit="W",
        device_class="power",
        digits=None,
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_battery_power_average",
        name="Indevolt API - Battery Power Average",
        calculate=lambda c: average(c.powers()),
        sources=_of(BATTERIES, "voltage", "current"),
        unit="W",
        device_class="power",
    ),
    _power(MASTER_BATTERY, "Master Battery", 0),
    *(_power(f"battery_pack_{pack}", f"Battery Pack {pack}", pack) for pack in PACK_KEYS),
    CalculatedDefinition(
        unique_id="indevolt_api_pv_production_power",
        name="Indevolt API - PV Production Power",
        # Not -0.0 when the sun does not shine.
        calculate=lambda c: None if (watt := c.value("pv_output_power")) is None else 0.0 - watt,
        sources=("pv_output_power",),
        unit="W",
        device_class="power",
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_conversion_loss",
        name="Indevolt API - Conversion Loss",
        calculate=Calculator.loss,
        sources=FLOWS,
        unit="W",
        device_class="power",
    ),
    # Time.
    CalculatedDefinition(
        unique_id="indevolt_api_battery_time_remaining",
        name="Indevolt API - Battery Time Remaining",
        calculate=Calculator.time_remaining,
        sources=("battery_power", *CHARGE),
        state_class=None,
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_battery_time_remaining_historical_data",
        name="Indevolt API - Battery Time Remaining (historical data)",
        calculate=Calculator.minutes,
        sources=("battery_power", *CHARGE),
        unit="min",
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_battery_completion_time",
        name="Indevolt API - Battery Completion Time",
        calculate=Calculator.completion_time,
        sources=("battery_power", *CHARGE),
        state_class=None,
    ),
    # Energy, efficiency, and solar.
    CalculatedDefinition(
        unique_id="indevolt_api_battery_usable_energy_status",
        name="Indevolt API - Battery Usable Energy Status",
        calculate=Calculator.energy_status,
        sources=CHARGE,
        state_class=None,
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_inverter_efficiency",
        name="Indevolt API - Inverter Efficiency",
        calculate=Calculator.efficiency,
        sources=FLOWS,
        unit="%",
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_solar_panels_performance",
        name="Indevolt API - Solar Panels Performance",
        calculate=Calculator.performance,
        sources=_of(MPPTS, "power"),
        unit="%",
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_dc_round_trip_efficiency",
        name="Indevolt API - DC Round Trip Efficiency",
        calculate=lambda c: c.ratio("battery_discharging_total_kwh", "battery_charging_total_kwh"),
        sources=("battery_discharging_total_kwh", "battery_charging_total_kwh"),
        unit="%",
        device_class="power_factor",
        is_diagnostic=True,
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_ac_round_trip_efficiency",
        name="Indevolt API - AC Round Trip Efficiency",
        calculate=lambda c: c.ratio("ac_output_total_kwh", "ac_input_total_kwh"),
        sources=("ac_output_total_kwh", "ac_input_total_kwh"),
        unit="%",
        device_class="power_factor",
        is_diagnostic=True,
    ),
    # Totals and averages.
    CalculatedDefinition(
        unique_id="indevolt_api_battery_packs_voltage",
        name="Indevolt API - Battery Packs Voltage",
        calculate=lambda c: total(c.cells()),
        sources=CELLS,
        unit="V",
        device_class="voltage",
        is_diagnostic=True,
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_battery_packs_current",
        name="Indevolt API - Battery Packs Current",
        calculate=lambda c: total(c.batteries("current")),
        sources=_of(BATTERIES, "current"),
        unit="A",
        device_class="current",
        is_diagnostic=True,
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_battery_cells_voltage_average",
        name="Indevolt API - Battery Cells Voltage Average",
        calculate=lambda c: average(c.cells()),
        sources=CELLS,
        unit="V",
        device_class="voltage",
        is_diagnostic=True,
    ),
    _average("soc", "SoC", "%", "battery", is_diagnostic=False),
    _average("voltage", "Voltage", "V", "voltage"),
    _average("current", "Current", "A", "current"),
    _average("temperature", "Temperature", "°C", "temperature"),
    _average("temperature_mos", "Temperature (MOS)", "°C", "temperature"),
    _average("electric_heating_temperature", "Electric Heating Temperature", "°C", "temperature"),
    CalculatedDefinition(
        unique_id="indevolt_api_mppt_temperature_average",
        name="Indevolt API - MPPT Temperature Average",
        calculate=lambda c: average([c.value(f"{name}_temperature") for name in MPPTS]),
        sources=_of(MPPTS, "temperature"),
        unit="°C",
        device_class="temperature",
        is_diagnostic=True,
    ),
    # Lifespan.
    CalculatedDefinition(
        unique_id="indevolt_api_battery_lifespan_remaining_days",
        name="Indevolt API - Battery Lifespan Remaining (days)",
        calculate=Calculator.days_left,
        sources=CYCLES,
        unit="d",
        is_diagnostic=True,
    ),
    CalculatedDefinition(
        unique_id="indevolt_api_battery_estimated_end_date",
        name="Indevolt API - Battery Estimated End Date",
        calculate=Calculator.last_day,
        sources=CYCLES,
        state_class=None,
        icon="mdi:calendar-clock",
        is_diagnostic=True,
    ),
)
