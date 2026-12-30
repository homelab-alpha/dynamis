"""The sensors of the battery."""

from __future__ import annotations

from typing import override

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.const import EntityCategory, Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util
from homeassistant.util import slugify

from . import DynamisConfigEntry
from .battery import Battery
from .calculated import CALCULATED_SENSORS, CalculatedDefinition, Calculator
from .const import (
    CONF_BATTERY_CYCLES,
    CONF_LANGUAGE,
    CONF_MODE,
    CONF_SOLAR_POWER,
    DEFAULT_OPTIONS,
    DOMAIN,
    LANGUAGE_AUTO,
    MODE_TEST,
    NAME_PREFIX,
    TEST_ID_PREFIX,
    TEST_NAME_PREFIX,
)
from .device import PARTS, async_add_devices, device_identifier
from .icons import icon_of
from .sensor_definitions import BYPASS, ID_PREFIX, SENSORS, SYSTEM, SensorDefinition
from .takeover import find_template_sensors
from .values import has_value, state_of

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: DynamisConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add the sensors, and those of a battery pack that is added later."""
    battery = entry.runtime_data
    calculator = _calculator(hass, entry)
    registry = er.async_get(hass)
    added: set[str] = set()
    # The template sensors that are still in use. Dynamis takes them over later, so it does not add a second one.
    waiting = find_template_sensors(hass)

    @callback
    def add() -> None:
        entities: list[DynamisEntity] = [DynamisSensor(entry, battery, definition) for definition in SENSORS]
        entities += [
            CalculatedSensor(entry, battery, definition, calculator)
            for definition in CALCULATED_SENSORS
            if entry.data[CONF_MODE] == MODE_TEST or definition.unique_id not in waiting
        ]
        new = []
        for entity in entities:
            # A pack that is not installed gets no sensors, but existing sensors stay.
            wanted = entity.pack == 0 or entity.pack in battery.packs
            sensor_id = entity.sensor_id
            if sensor_id in added or not (wanted or registry.async_get_entity_id(Platform.SENSOR, DOMAIN, sensor_id)):
                continue
            added.add(sensor_id)
            new.append(entity)
        async_add_devices(hass, entry, {entity.part for entity in new})
        async_add_entities(new)

    add()
    entry.async_on_unload(battery.listen_packs(add))


def _calculator(hass: HomeAssistant, entry: DynamisConfigEntry) -> Calculator:
    """Return the calculations with the settings of the user."""
    options = DEFAULT_OPTIONS | dict(entry.options)
    language = options[CONF_LANGUAGE]
    return Calculator(
        entry.runtime_data,
        dt_util.now,
        lambda: hass.config.language if language == LANGUAGE_AUTO else language,
        solar_power=[options[name] for name in CONF_SOLAR_POWER],
        battery_cycles=options[CONF_BATTERY_CYCLES],
    )


class DynamisEntity(SensorEntity):
    """What all sensors have in common."""

    _attr_should_poll = False
    _attr_has_entity_name = False

    def __init__(
        self, entry: DynamisConfigEntry, battery: Battery, definition: SensorDefinition | CalculatedDefinition
    ) -> None:
        """Copy the properties of the sensor."""
        self._battery = battery
        self._keys = definition.keys
        self.part = definition.part
        self.pack = definition.pack
        self._attr_name = definition.name
        self.sensor_id = self._definition_id = definition.unique_id
        if entry.data[CONF_MODE] == MODE_TEST:
            self._attr_name = TEST_NAME_PREFIX + definition.name.removeprefix(NAME_PREFIX)
            self.sensor_id = TEST_ID_PREFIX + definition.unique_id.removeprefix(ID_PREFIX)
        self._attr_unique_id = self.sensor_id
        self.entity_id = f"{Platform.SENSOR}.{slugify(self._attr_name)}"
        short_name = definition.name.removeprefix(NAME_PREFIX)
        if definition.part != SYSTEM and not short_name.startswith(device_name := f"{PARTS[definition.part].name} "):
            # The name does not start with the name of the device, so give only the last part, such as "PV Output".
            self._attr_has_entity_name = True
            if definition.part == BYPASS:
                # "Master Battery Bypass Input" is just the input of the bypass.
                short_name = short_name.removeprefix("Master Battery ")
            self._attr_name = short_name.replace(device_name, "")
        if isinstance(definition, CalculatedDefinition) and definition.short_name:
            self._attr_has_entity_name = True
            self._attr_name = definition.short_name
        self._attr_native_unit_of_measurement = definition.unit
        self._attr_device_class = SensorDeviceClass(definition.device_class) if definition.device_class else None
        self._attr_state_class = SensorStateClass(definition.state_class) if definition.state_class else None
        self._attr_entity_category = EntityCategory.DIAGNOSTIC if definition.is_diagnostic else None
        self._attr_device_info = DeviceInfo(identifiers={device_identifier(entry, definition.part)})

    @override
    async def async_added_to_hass(self) -> None:
        """Follow the values of the battery."""
        self.async_on_remove(self._battery.listen(self._keys, self._handle_update))
        self._refresh()

    @callback
    def _handle_update(self) -> None:
        """Write the new state."""
        self._refresh()
        self.async_write_ha_state()

    @callback
    def _refresh(self) -> None:
        """Take over the last values, with the icon that fits."""
        self._update()
        self._attr_icon = icon_of(self._definition_id, self.native_value if self.available else None)

    @callback
    def _update(self) -> None:
        """Take over the last values."""
        raise NotImplementedError


class DynamisSensor(DynamisEntity):
    """One value of the battery."""

    def __init__(self, entry: DynamisConfigEntry, battery: Battery, definition: SensorDefinition) -> None:
        """Take the first value."""
        super().__init__(entry, battery, definition)
        self._definition = definition
        self._is_numeric = bool(definition.unit or definition.device_class or definition.state_class)
        self._refresh()

    @override
    @callback
    def _update(self) -> None:
        definition = self._definition
        values = self._battery.values
        self._attr_available = self._battery.is_recent(definition) and has_value(definition, values)
        if not self._attr_available:
            return
        value = state_of(definition, values)
        if self._is_numeric and not _is_number(value):
            value = None
        self._attr_native_value = value


class CalculatedSensor(DynamisEntity):
    """One value that Dynamis calculates."""

    def __init__(
        self, entry: DynamisConfigEntry, battery: Battery, definition: CalculatedDefinition, calculator: Calculator
    ) -> None:
        """Take the first value."""
        super().__init__(entry, battery, definition)
        self._definition = definition
        self._calculator = calculator
        if definition.device_class == SensorDeviceClass.VOLTAGE:
            # Home Assistant shows a voltage without decimals, which says nothing about a cell.
            self._attr_suggested_display_precision = definition.digits
        self._refresh()

    @override
    @callback
    def _update(self) -> None:
        battery = self._battery
        self._attr_available = not battery.is_away and (self.pack == 0 or self.pack in battery.packs)
        if self._attr_available:
            self._attr_native_value = self._definition.state(self._calculator)


def _is_number(value: object) -> bool:
    """Return if a sensor with a unit can show the value."""
    if isinstance(value, bool):
        return False
    try:
        float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return False
    return True
