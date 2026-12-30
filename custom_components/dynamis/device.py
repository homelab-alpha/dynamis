"""The devices: the system and its parts, such as the inverter, the grid, and the battery packs.

Home Assistant puts the name of a device before the names of its sensors. When
the name of the sensor starts with the name of the device, it leaves that part
out. The names here are thus the first part of the names of the sensors, so
those stay the same.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, field

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import CONNECTION_NETWORK_MAC, DeviceInfo, format_mac

from .battery import Battery
from .const import CONF_MODE, DOMAIN, KEY_CAPACITY, KEY_SERIAL, MODE_TEST, NAME_PREFIX, PACK_KEYS, TEST_NAME_PREFIX
from .models import model_name, pack_model
from .sensor_definitions import AC, BYPASS, GRID, INVERTER, MASTER, SOLAR, SYSTEM, pack_part

MANUFACTURER = "Indevolt"


@dataclass(frozen=True, slots=True)
class Part:
    """A part with its own name. Most have a serial number and firmware, by API key."""

    name: str
    serial: int | None = None
    firmware: dict[str, int] = field(default_factory=dict)


PARTS = {
    MASTER: Part("Master Battery", 9008, {"EMS": 1118, "BMS": 1109, "PCS": 1119, "DC-DC": 1120}),
    pack_part(1): Part("Battery Pack 1", 9032, {"BMS": 1137, "DC-DC": 1136}),
    pack_part(2): Part("Battery Pack 2", 9051, {"BMS": 1139, "DC-DC": 1138}),
    pack_part(3): Part("Battery Pack 3", 9070, {"BMS": 1141, "DC-DC": 1140}),
    pack_part(4): Part("Battery Pack 4", 9165, {"BMS": 1143, "DC-DC": 1142}),
    pack_part(5): Part("Battery Pack 5", 9218, {"BMS": 1099, "DC-DC": 1098}),
    # The battery reports no serial number and no firmware for these.
    INVERTER: Part("Inverter"),
    GRID: Part("Grid"),
    AC: Part("AC"),
    SOLAR: Part("Solar"),
    BYPASS: Part("Bypass"),
    **{f"mppt_{number}": Part(f"MPPT {number}") for number in range(1, 5)},
}
PACK_PARTS = frozenset(pack_part(pack) for pack in PACK_KEYS)
KEYS = (
    KEY_SERIAL,
    KEY_CAPACITY,
    *(part.serial for part in PARTS.values() if part.serial is not None),
    *(key for part in PARTS.values() for key in part.firmware.values()),
)


def device_identifier(entry: ConfigEntry, part: str) -> tuple[str, str]:
    """Return what tells the device of a part from the others."""
    return DOMAIN, entry.entry_id if part == SYSTEM else f"{entry.entry_id}_{part}"


@callback
def async_setup_devices(hass: HomeAssistant, entry: ConfigEntry[Battery]) -> None:
    """Add the device of the system, and keep the information of all devices up to date."""
    battery = entry.runtime_data
    devices = dr.async_get(hass)

    @callback
    def update() -> None:
        parts = [
            part
            for part in PARTS
            if devices.async_get_device_by_identifier(device_identifier(entry, part), entry.entry_id)
        ]
        async_add_devices(hass, entry, parts)

    _async_remove_unused(hass, entry)
    update()
    entry.async_on_unload(battery.listen(KEYS, update))
    entry.async_on_unload(battery.listen_info(update))


@callback
def async_add_devices(hass: HomeAssistant, entry: ConfigEntry[Battery], parts: Iterable[str]) -> None:
    """Add or update the system and the devices of the parts."""
    devices = dr.async_get(hass)
    system = devices.async_get_or_create_from_info(config_entry_id=entry.entry_id, device_info=_system_info(entry))
    for part in parts:
        if part != SYSTEM:
            info = _part_info(entry, part, system.id)
            devices.async_get_or_create_from_info(config_entry_id=entry.entry_id, device_info=info)


@callback
def _async_remove_unused(hass: HomeAssistant, entry: ConfigEntry[Battery]) -> None:
    """Remove the device of a battery pack that is not installed, when its sensors are removed."""
    devices = dr.async_get(hass)
    entities = er.async_get(hass)
    for pack in set(PACK_KEYS) - entry.runtime_data.packs:
        device = devices.async_get_device_by_identifier(device_identifier(entry, pack_part(pack)), entry.entry_id)
        if device and not er.async_entries_for_device(entities, device.id, include_disabled_entities=True):
            devices.async_remove_device(device.id)


@callback
def async_remove_old_devices(hass: HomeAssistant, entry: ConfigEntry[Battery]) -> None:
    """Remove a device of an earlier version, after its sensors moved. Home Assistant removes those that are left."""
    devices = dr.async_get(hass)
    entities = er.async_get(hass)
    known = {device_identifier(entry, part) for part in (SYSTEM, *PARTS)}
    for device in dr.async_entries_for_config_entry(devices, entry.entry_id):
        used = er.async_entries_for_device(entities, device.id, include_disabled_entities=True)
        if not used and not known & device.identifiers:
            devices.async_remove_device(device.id)


def _name(entry: ConfigEntry) -> str:
    """Return the first part of the names of the sensors."""
    prefix = TEST_NAME_PREFIX if entry.data[CONF_MODE] == MODE_TEST else NAME_PREFIX
    return prefix.removesuffix(" - ")


def _system_info(entry: ConfigEntry[Battery]) -> DeviceInfo:
    """Return the information of the system. A fact that is not known yet is left out, so the last one stays."""
    battery = entry.runtime_data
    info = DeviceInfo(identifiers={device_identifier(entry, SYSTEM)}, name=_name(entry), manufacturer=MANUFACTURER)
    if serial := battery.values.get(KEY_SERIAL):
        info.serial_number = str(serial)
    if model := battery.info.model:
        info.model = model_name(model)
        info.model_id = model
    if firmware := battery.info.firmware:
        info.sw_version = firmware
    if mac := battery.info.mac:
        info.connections = {(CONNECTION_NETWORK_MAC, format_mac(mac))}
    return info


def _part_info(entry: ConfigEntry[Battery], part: str, system_id: str) -> DeviceInfo:
    """Return the information of a part of the system."""
    battery = entry.runtime_data
    values = battery.values
    facts = PARTS[part]
    info = DeviceInfo(
        identifiers={device_identifier(entry, part)},
        name=f"{_name(entry)} - {facts.name}",
        manufacturer=MANUFACTURER,
        via_device_id=system_id,
    )
    if part in PACK_PARTS:
        if model := pack_model(battery.info.model, values.get(KEY_CAPACITY), len(battery.packs)):
            info.model = model
    elif model := battery.info.model:
        # The other parts are in the main unit.
        info.model = model_name(model)
    if facts.serial is not None and (serial := values.get(facts.serial)):
        info.serial_number = str(serial)
    versions = [f"{name} {values[key]}" for name, key in facts.firmware.items() if values.get(key) is not None]
    if versions:
        info.sw_version = ", ".join(versions)
    return info
