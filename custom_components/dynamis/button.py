"""The button that reads everything at once."""

from __future__ import annotations

from typing import override

from homeassistant.components.button import ButtonEntity
from homeassistant.const import EntityCategory, Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import DynamisConfigEntry
from .const import DOMAIN
from .device import device_identifier
from .sensor_definitions import SYSTEM

# The button only plans the requests; the schedule sends them one at a time.
PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: DynamisConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add the button."""
    async_add_entities([RefreshButton(entry)])


class RefreshButton(ButtonEntity):
    """Read all values now, also the slow ones."""

    _attr_has_entity_name = True
    _attr_translation_key = "refresh"
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_icon = "mdi:refresh"

    def __init__(self, entry: DynamisConfigEntry) -> None:
        """Keep the battery."""
        self._battery = entry.runtime_data
        self._attr_unique_id = f"{entry.entry_id}_refresh"
        self.entity_id = f"{Platform.BUTTON}.{DOMAIN}_refresh_all_values"
        self._attr_device_info = DeviceInfo(identifiers={device_identifier(entry, SYSTEM)})

    @override
    async def async_press(self) -> None:
        """Read everything."""
        self._battery.refresh()
