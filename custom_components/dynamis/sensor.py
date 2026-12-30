"""The sensors of the battery."""

from __future__ import annotations

from typing import override

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.const import EntityCategory, Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import slugify

from . import DynamisConfigEntry
from .battery import Battery
from .const import CONF_MODE, DOMAIN, MODE_TEST, NAME_PREFIX, TEST_ID_PREFIX, TEST_NAME_PREFIX
from .device import PARTS, async_add_devices, device_identifier
from .sensor_definitions import ID_PREFIX, SENSORS, SYSTEM, SensorDefinition
from .values import has_value, state_of

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: DynamisConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add the sensors, and those of a battery pack that is added later."""
    battery = entry.runtime_data
    registry = er.async_get(hass)
    added: set[str] = set()

    @callback
    def add() -> None:
        entities = []
        for definition in SENSORS:
            entity = DynamisSensor(entry, battery, definition)
            # A pack that is not installed gets no sensors, but existing sensors stay.
            wanted = definition.pack == 0 or definition.pack in battery.packs
            sensor_id = entity.sensor_id
            if sensor_id in added or not (wanted or registry.async_get_entity_id(Platform.SENSOR, DOMAIN, sensor_id)):
                continue
            added.add(sensor_id)
            entities.append(entity)
        async_add_devices(hass, entry, {entity.part for entity in entities})
        async_add_entities(entities)

    add()
    entry.async_on_unload(battery.listen_packs(add))


class DynamisSensor(SensorEntity):
    """One value of the battery."""

    _attr_should_poll = False
    _attr_has_entity_name = False

    def __init__(self, entry: DynamisConfigEntry, battery: Battery, definition: SensorDefinition) -> None:
        """Copy the properties of the sensor."""
        self._battery = battery
        self._definition = definition
        self.part = definition.part
        self._attr_name = definition.name
        self.sensor_id = definition.unique_id
        if entry.data[CONF_MODE] == MODE_TEST:
            self._attr_name = TEST_NAME_PREFIX + definition.name.removeprefix(NAME_PREFIX)
            self.sensor_id = TEST_ID_PREFIX + definition.unique_id.removeprefix(ID_PREFIX)
        self._attr_unique_id = self.sensor_id
        self.entity_id = f"{Platform.SENSOR}.{slugify(self._attr_name)}"
        short_name = definition.name.removeprefix(NAME_PREFIX)
        if definition.part != SYSTEM and not short_name.startswith(device_name := f"{PARTS[definition.part].name} "):
            # The name does not start with the name of the device, so give only the last part, such as "PV Output".
            self._attr_has_entity_name = True
            self._attr_name = short_name.replace(device_name, "")
        self._attr_native_unit_of_measurement = definition.unit
        self._attr_device_class = SensorDeviceClass(definition.device_class) if definition.device_class else None
        self._attr_state_class = SensorStateClass(definition.state_class) if definition.state_class else None
        self._attr_icon = definition.icon
        self._attr_entity_category = EntityCategory.DIAGNOSTIC if definition.is_diagnostic else None
        self._attr_device_info = DeviceInfo(identifiers={device_identifier(entry, definition.part)})
        self._is_numeric = bool(definition.unit or definition.device_class or definition.state_class)
        self._update()

    @override
    async def async_added_to_hass(self) -> None:
        """Follow the values of the battery."""
        self.async_on_remove(self._battery.listen(self._definition.keys, self._handle_update))
        self._update()

    @callback
    def _handle_update(self) -> None:
        """Write the new state."""
        self._update()
        self.async_write_ha_state()

    @callback
    def _update(self) -> None:
        """Take over the last values."""
        definition = self._definition
        values = self._battery.values
        self._attr_available = self._battery.is_recent(definition) and has_value(definition, values)
        if not self._attr_available:
            return
        value = state_of(definition, values)
        if self._is_numeric and not _is_number(value):
            value = None
        self._attr_native_value = value


def _is_number(value: object) -> bool:
    """Return if a sensor with a unit can show the value."""
    if isinstance(value, bool):
        return False
    try:
        float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return False
    return True
