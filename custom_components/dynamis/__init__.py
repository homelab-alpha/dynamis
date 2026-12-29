"""Dynamis: read an Indevolt home battery with a time schedule."""

from __future__ import annotations

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryNotReady
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .api import DynamisClient
from .battery import Battery
from .const import CONF_ADDRESS, CONF_MODE, DEFAULT_OPTIONS, MODE_NORMAL, OPTION_GROUPS
from .schedule import ReadError
from .takeover import adopt_restful_sensors, remove_test_sensors

PLATFORMS = [Platform.BUTTON, Platform.SENSOR]

type DynamisConfigEntry = ConfigEntry[Battery]


async def async_setup_entry(hass: HomeAssistant, entry: DynamisConfigEntry) -> bool:
    """Connect to the battery, and start the schedule."""
    options = DEFAULT_OPTIONS | dict(entry.options)
    intervals = {group: options[name] * seconds for name, (group, seconds) in OPTION_GROUPS.items()}
    client = DynamisClient(async_get_clientsession(hass, verify_ssl=False), entry.data[CONF_ADDRESS])
    battery = Battery(client, intervals)
    try:
        await battery.async_connect()
    except ReadError as err:
        raise ConfigEntryNotReady(f"The battery does not answer: {err}") from err

    if entry.data[CONF_MODE] == MODE_NORMAL:
        remove_test_sensors(hass, entry)
        adopt_restful_sensors(hass, entry)

    entry.runtime_data = battery
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_create_background_task(hass, battery.async_run(), "dynamis schedule")
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: DynamisConfigEntry) -> bool:
    """Stop the sensors. Home Assistant cancels the schedule."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)


async def _async_reload(hass: HomeAssistant, entry: DynamisConfigEntry) -> None:
    """Start again with other settings."""
    await hass.config_entries.async_reload(entry.entry_id)
