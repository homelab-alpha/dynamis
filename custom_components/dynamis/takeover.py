"""Take over the RESTful sensors, with their entity IDs, names, areas, and history.

Home Assistant keeps the history and the statistics under the entity ID. It
moves a sensor to another integration only when that sensor is not loaded, so
the RESTful files must be gone first.
"""

from __future__ import annotations

from collections.abc import Collection, Iterator
import logging
from typing import Any

from homeassistant.config import async_hass_config_yaml
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_UNIQUE_ID, Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity import entity_sources

from .const import DOMAIN, TEST_ID_PREFIX
from .log import Outcome, log_event
from .sensor_definitions import SENSORS

RESTFUL = "rest"


@callback
def find_restful_sensors(hass: HomeAssistant) -> dict[str, str]:
    """Return the unique ID and the entity ID of every RESTful sensor that Dynamis also has."""
    registry = er.async_get(hass)
    found = {}
    for definition in SENSORS:
        if entity_id := registry.async_get_entity_id(Platform.SENSOR, RESTFUL, definition.unique_id):
            found[definition.unique_id] = entity_id
    return found


async def async_takeover_problem(hass: HomeAssistant) -> str | None:
    """Return why the RESTful sensors cannot be taken over now, or None."""
    if not hass.is_running:
        return "still_starting"
    try:
        config = await async_hass_config_yaml(hass)
    except HomeAssistantError:
        return "config_invalid"
    unique_ids = {definition.unique_id for definition in SENSORS}
    for domain in (RESTFUL, Platform.SENSOR):
        if any(unique_id in unique_ids for unique_id in _unique_ids(config.get(domain))):
            return "restful_in_config"
    loaded = entity_sources(hass)
    if any(entity_id in loaded for entity_id in find_restful_sensors(hass).values()):
        return "restart_first"
    return None


def _unique_ids(part: Any) -> Iterator[str]:
    """Return every unique ID in a part of the configuration."""
    if isinstance(part, dict):
        if isinstance(unique_id := part.get(CONF_UNIQUE_ID), str):
            yield unique_id
        for value in part.values():
            yield from _unique_ids(value)
    elif isinstance(part, list):
        for value in part:
            yield from _unique_ids(value)


@callback
def adopt_restful_sensors(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Move the RESTful sensors that are not loaded to Dynamis."""
    registry = er.async_get(hass)
    loaded = entity_sources(hass)
    count = 0
    for unique_id, entity_id in find_restful_sensors(hass).items():
        if entity_id in loaded or registry.async_get_entity_id(Platform.SENSOR, DOMAIN, unique_id):
            text = "A sensor is not taken over, because it is still in use"
            log_event(logging.WARNING, text, "takeover", Outcome.FAILURE, entity_id=entity_id)
            continue
        registry.async_update_entity_platform(entity_id, DOMAIN, new_config_entry_id=entry.entry_id)
        count += 1
    if count:
        log_event(logging.INFO, "Took over the RESTful sensors", "takeover", count=count)


@callback
def find_unused_sensors(hass: HomeAssistant, entry: ConfigEntry, packs: Collection[int]) -> list[str]:
    """Return the entity IDs of the sensors of battery packs that are not installed."""
    registry = er.async_get(hass)
    unused = {definition.unique_id for definition in SENSORS if definition.pack and definition.pack not in packs}
    return [
        item.entity_id
        for item in er.async_entries_for_config_entry(registry, entry.entry_id)
        if item.domain == Platform.SENSOR and item.unique_id in unused
    ]


@callback
def remove_test_sensors(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Remove the sensors with a temporary name."""
    registry = er.async_get(hass)
    count = 0
    for item in er.async_entries_for_config_entry(registry, entry.entry_id):
        if item.domain == Platform.SENSOR and item.unique_id.startswith(TEST_ID_PREFIX):
            registry.async_remove(item.entity_id)
            count += 1
    if count:
        log_event(logging.DEBUG, "Removed the test sensors", "test_sensors_removed", count=count)
