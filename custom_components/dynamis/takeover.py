"""Take over the RESTful sensors and the template sensors, with their entity IDs, names, areas, and history.

Home Assistant keeps the history and the statistics under the entity ID. It
moves a sensor to another integration only when that sensor is not loaded, so
the files must be gone first.

The user starts the takeover of the RESTful sensors. Dynamis takes over a
template sensor by itself, as soon as it is not in the configuration any more.
Until then an issue in Repairs tells what to do.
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
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.entity import entity_sources

from .calculated import CALCULATED_SENSORS, CalculatedDefinition
from .const import DOMAIN, TEST_ID_PREFIX
from .log import Outcome, log_event
from .sensor_definitions import SENSORS, SensorDefinition

RESTFUL = "rest"
TEMPLATE = "template"

type Definitions = tuple[SensorDefinition | CalculatedDefinition, ...]

# The sensors that Dynamis takes over, by the integration that they come from.
SOURCES: dict[str, Definitions] = {
    RESTFUL: SENSORS,
    TEMPLATE: CALCULATED_SENSORS,
}
TEMPLATE_ISSUE = "template_sensors"
# Sensors of earlier versions. `Battery Time Remaining` replaces the first two: the battery gives 9999 minutes when it
# does not know the time, and its discharging time runs until 0 %, not until the reserve.
REMOVED = (
    "indevolt_api_battery_remaining_charging_time",
    "indevolt_api_battery_remaining_discharging_time",
    "indevolt_api_battery_packs_soc_average",
    "indevolt_api_battery_power_average",
    "indevolt_api_battery_cells_voltage_average",
    "indevolt_api_battery_packs_current",
    "indevolt_api_battery_packs_current_average",
    "indevolt_api_battery_packs_electric_heating_temperature_average",
    "indevolt_api_battery_packs_temperature_average",
    "indevolt_api_battery_packs_temperature_mos_average",
    "indevolt_api_battery_packs_voltage",
    "indevolt_api_battery_packs_voltage_average",
    "indevolt_api_mppt_temperature_average",
)


@callback
def find_sensors(hass: HomeAssistant, source: str) -> dict[str, str]:
    """Return the unique ID and the entity ID of every sensor of another integration that Dynamis also has."""
    registry = er.async_get(hass)
    found = {}
    for definition in SOURCES[source]:
        if entity_id := registry.async_get_entity_id(Platform.SENSOR, source, definition.unique_id):
            found[definition.unique_id] = entity_id
    return found


@callback
def find_template_sensors(hass: HomeAssistant) -> dict[str, str]:
    """Return the template sensors that Dynamis can take over. It does not need one for a value that it has itself."""
    registry = er.async_get(hass)
    return {
        unique_id: entity_id
        for unique_id, entity_id in find_sensors(hass, TEMPLATE).items()
        if not registry.async_get_entity_id(Platform.SENSOR, DOMAIN, unique_id)
    }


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
    if any(entity_id in loaded for entity_id in find_sensors(hass, RESTFUL).values()):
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
    if count := _adopt(hass, entry, find_sensors(hass, RESTFUL)):
        log_event(logging.INFO, "Took over the RESTful sensors", "takeover", count=count)


async def async_adopt_template_sensors(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Move the template sensors that are not in the configuration any more to Dynamis, and report the others."""
    if found := find_template_sensors(hass):
        # When Home Assistant starts, a template sensor can load after Dynamis, so look in the files.
        used = await _async_template_ids(hass)
        loaded = entity_sources(hass)
        free = {key: item for key, item in found.items() if used is not None and key not in used and item not in loaded}
        if count := _adopt(hass, entry, free):
            log_event(logging.INFO, "Took over the template sensors", "takeover", count=count)
    if waiting := find_template_sensors(hass):
        ir.async_create_issue(
            hass,
            DOMAIN,
            TEMPLATE_ISSUE,
            is_fixable=False,
            severity=ir.IssueSeverity.WARNING,
            translation_key=TEMPLATE_ISSUE,
            translation_placeholders={"count": str(len(waiting)), "example": sorted(waiting.values())[0]},
        )
    else:
        ir.async_delete_issue(hass, DOMAIN, TEMPLATE_ISSUE)


async def _async_template_ids(hass: HomeAssistant) -> set[str] | None:
    """Return the unique IDs of the templates in the configuration, or None when it has an error."""
    try:
        config = await async_hass_config_yaml(hass)
    except HomeAssistantError:
        return None
    return {unique_id for domain in (TEMPLATE, Platform.SENSOR) for unique_id in _unique_ids(config.get(domain))}


def _adopt(hass: HomeAssistant, entry: ConfigEntry, sensors: dict[str, str]) -> int:
    """Move sensors of another integration to Dynamis, and return how many."""
    registry = er.async_get(hass)
    loaded = entity_sources(hass)
    count = 0
    for unique_id, entity_id in sensors.items():
        if entity_id in loaded or registry.async_get_entity_id(Platform.SENSOR, DOMAIN, unique_id):
            text = "A sensor is not taken over, because it is still in use"
            log_event(logging.WARNING, text, "takeover", Outcome.FAILURE, entity_id=entity_id)
            continue
        registry.async_update_entity_platform(entity_id, DOMAIN, new_config_entry_id=entry.entry_id)
        count += 1
    return count


@callback
def find_unused_sensors(hass: HomeAssistant, entry: ConfigEntry, packs: Collection[int]) -> list[str]:
    """Return the entity IDs of the sensors of battery packs that are not installed."""
    registry = er.async_get(hass)
    definitions: Definitions = (*SENSORS, *CALCULATED_SENSORS)
    unused = {definition.unique_id for definition in definitions if definition.pack and definition.pack not in packs}
    return [
        item.entity_id
        for item in er.async_entries_for_config_entry(registry, entry.entry_id)
        if item.domain == Platform.SENSOR and item.unique_id in unused
    ]


@callback
def remove_old_sensors(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Remove the sensors that Dynamis does not have any more."""
    registry = er.async_get(hass)
    old = [
        item.entity_id
        for item in er.async_entries_for_config_entry(registry, entry.entry_id)
        if item.domain == Platform.SENSOR and item.unique_id in REMOVED
    ]
    for entity_id in old:
        registry.async_remove(entity_id)
    if old:
        log_event(logging.INFO, "Removed sensors of an earlier version", "sensors_removed", count=len(old))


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
