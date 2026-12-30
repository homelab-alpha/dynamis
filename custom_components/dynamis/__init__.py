"""Dynamis: read an Indevolt home battery with a time schedule, and show it on a card."""

from __future__ import annotations

import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryNotReady
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType

from .api import DynamisClient
from .battery import Battery
from .card import async_check_old_card, async_setup_card
from .const import CONF_ADDRESS, CONF_MODE, DEFAULT_OPTIONS, DOMAIN, KEY_SERIAL, MODE_NORMAL, OPTION_GROUPS
from .device import async_remove_old_devices, async_setup_devices
from .log import log_event
from .schedule import ReadError
from .takeover import adopt_restful_sensors, async_adopt_template_sensors, remove_old_sensors, remove_test_sensors

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PLATFORMS = [Platform.BUTTON, Platform.SENSOR]

type DynamisConfigEntry = ConfigEntry[Battery]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Load the card, also when the battery does not answer."""
    await async_setup_card(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: DynamisConfigEntry) -> bool:
    """Connect to the battery, and start the schedule."""
    await async_check_old_card(hass)
    options = DEFAULT_OPTIONS | dict(entry.options)
    intervals = {group: options[name] * seconds for name, (group, seconds) in OPTION_GROUPS.items()}
    client = DynamisClient(async_get_clientsession(hass, verify_ssl=False), entry.data[CONF_ADDRESS])
    battery = Battery(client, intervals)
    try:
        await battery.async_connect()
    except ReadError as err:
        raise ConfigEntryNotReady(
            translation_domain=DOMAIN, translation_key="no_answer", translation_placeholders={"reason": str(err)}
        ) from err

    # The serial number tells if a battery that is found at another address is the same one.
    serial = str(battery.values.get(KEY_SERIAL) or "")
    if serial and entry.unique_id != serial:
        hass.config_entries.async_update_entry(entry, unique_id=serial)

    if entry.data[CONF_MODE] == MODE_NORMAL:
        remove_test_sensors(hass, entry)
        remove_old_sensors(hass, entry)
        adopt_restful_sensors(hass, entry)
        await async_adopt_template_sensors(hass, entry)

    entry.runtime_data = battery
    async_setup_devices(hass, entry)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    async_remove_old_devices(hass, entry)
    entry.async_create_background_task(hass, battery.async_run(), "dynamis schedule")
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    log_event(logging.INFO, "Dynamis started", "start", packs=sorted(battery.packs), mode=entry.data[CONF_MODE])
    return True


async def async_unload_entry(hass: HomeAssistant, entry: DynamisConfigEntry) -> bool:
    """Stop the sensors. Home Assistant cancels the schedule."""
    is_unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if is_unloaded:
        log_event(logging.INFO, "Dynamis stopped", "stop")
    return is_unloaded


async def _async_reload(hass: HomeAssistant, entry: DynamisConfigEntry) -> None:
    """Start again with other settings."""
    await hass.config_entries.async_reload(entry.entry_id)
