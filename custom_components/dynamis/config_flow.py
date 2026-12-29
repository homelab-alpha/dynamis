"""Set up Dynamis in the user interface."""

from __future__ import annotations

import logging
from typing import Any, override

from homeassistant.config_entries import ConfigEntry, ConfigEntryState, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import (
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
)
import probatio

from .api import DynamisClient, normalize_address
from .const import (
    CONF_ADDRESS,
    CONF_FAST,
    CONF_MODE,
    CONF_NORMAL,
    CONF_SLOW,
    DEFAULT_OPTIONS,
    DOMAIN,
    KEY_SERIAL,
    MODE_NORMAL,
    MODE_TEST,
    OPTION_LIMITS,
    PACK_KEYS,
)
from .log import Outcome, log_event
from .schedule import ReadError
from .takeover import async_takeover_problem, find_restful_sensors, find_unused_sensors

ADDRESS_SCHEMA = probatio.Schema({probatio.Required(CONF_ADDRESS): str})
MODE_SCHEMA = probatio.Schema(
    {
        probatio.Required(CONF_MODE, default=MODE_TEST): SelectSelector(
            SelectSelectorConfig(
                options=[MODE_TEST, MODE_NORMAL], mode=SelectSelectorMode.LIST, translation_key=CONF_MODE
            )
        )
    }
)
UNITS = {CONF_FAST: "s", CONF_NORMAL: "s", CONF_SLOW: "min"}


class DynamisConfigFlow(ConfigFlow, domain=DOMAIN):
    """Ask for the address of the battery."""

    VERSION = 1

    def __init__(self) -> None:
        """Start without an address."""
        self._url = ""

    @staticmethod
    @callback
    @override
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the flow of the settings."""
        return DynamisOptionsFlow()

    @override
    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask for the address, and check it."""
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = await self._async_check(user_input[CONF_ADDRESS])
            if not errors:
                if find_restful_sensors(self.hass):
                    return await self.async_step_existing()
                return self._create(MODE_NORMAL)
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(ADDRESS_SCHEMA, user_input),
            errors=errors,
        )

    async def async_step_existing(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask what to do with the RESTful sensors."""
        errors: dict[str, str] = {}
        if user_input is not None:
            mode = user_input[CONF_MODE]
            if mode == MODE_NORMAL and (problem := await async_takeover_problem(self.hass)):
                errors["base"] = problem
            else:
                return self._create(mode)
        return self.async_show_form(
            step_id="existing",
            data_schema=self.add_suggested_values_to_schema(MODE_SCHEMA, user_input),
            errors=errors,
            description_placeholders={"count": str(len(find_restful_sensors(self.hass)))},
        )

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Change the address."""
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = await self._async_check(user_input[CONF_ADDRESS])
            if not errors:
                return self.async_update_and_abort(entry, data_updates={CONF_ADDRESS: self._url})
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self.add_suggested_values_to_schema(ADDRESS_SCHEMA, user_input or entry.data),
            errors=errors,
        )

    async def _async_check(self, address: str) -> dict[str, str]:
        """Read the battery once, and return what is wrong."""
        try:
            self._url = normalize_address(address)
        except ValueError:
            return {CONF_ADDRESS: "invalid_address"}
        client = DynamisClient(async_get_clientsession(self.hass, verify_ssl=False), self._url)
        try:
            await client.read((KEY_SERIAL, *PACK_KEYS[1]))
        except ReadError as err:
            log_event(
                logging.DEBUG,
                "The battery does not answer",
                "connection_test",
                Outcome.FAILURE,
                reason=err.failure,
                detail=err,
            )
            return {CONF_ADDRESS: "cannot_connect"}
        return {}

    def _create(self, mode: str) -> ConfigFlowResult:
        """Add the battery."""
        return self.async_create_entry(title="Dynamis", data={CONF_ADDRESS: self._url, CONF_MODE: mode})


class DynamisOptionsFlow(OptionsFlow):
    """Change the time schedule, take over the RESTful sensors, or remove sensors without a battery pack."""

    @override
    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Show a menu when there is more to choose than the time schedule."""
        options = ["schedule"]
        if self.config_entry.data[CONF_MODE] == MODE_TEST:
            options.append("takeover")
        if self._unused_sensors():
            options.append("cleanup")
        if len(options) == 1:
            return await self.async_step_schedule()
        return self.async_show_menu(step_id="init", menu_options=options)

    def _unused_sensors(self) -> list[str]:
        """Return the sensors of battery packs that are not installed, when the battery answers."""
        entry = self.config_entry
        if entry.state is not ConfigEntryState.LOADED or entry.runtime_data.is_away:
            return []
        return find_unused_sensors(self.hass, entry, entry.runtime_data.packs)

    async def async_step_schedule(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask how often to read the values."""
        if user_input is not None:
            return self.async_create_entry(data={name: int(value) for name, value in user_input.items()})
        options = DEFAULT_OPTIONS | dict(self.config_entry.options)
        schema = {
            probatio.Required(name, default=options[name]): NumberSelector(
                NumberSelectorConfig(
                    min=limits[0], max=limits[1], step=1, mode=NumberSelectorMode.BOX, unit_of_measurement=UNITS[name]
                )
            )
            for name, limits in OPTION_LIMITS.items()
        }
        return self.async_show_form(step_id="schedule", data_schema=probatio.Schema(schema))

    async def async_step_takeover(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Give the sensors their own names, and take over the RESTful sensors."""
        errors: dict[str, str] = {}
        if user_input is not None:
            if problem := await async_takeover_problem(self.hass):
                errors["base"] = problem
            else:
                entry = self.config_entry
                self.hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_MODE: MODE_NORMAL})
                return self.async_create_entry(data=dict(entry.options))
        return self.async_show_form(
            step_id="takeover",
            data_schema=probatio.Schema({}),
            errors=errors,
            description_placeholders={"count": str(len(find_restful_sensors(self.hass)))},
        )

    async def async_step_cleanup(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Remove the sensors of battery packs that are not installed."""
        unused = self._unused_sensors()
        if user_input is not None:
            registry = er.async_get(self.hass)
            for entity_id in unused:
                registry.async_remove(entity_id)
            text = "Removed the sensors of battery packs that are not installed"
            log_event(logging.INFO, text, "sensors_removed", count=len(unused))
            # Start again, so a pack that is added later gets its sensors back.
            self.hass.config_entries.async_schedule_reload(self.config_entry.entry_id)
            return self.async_create_entry(data=dict(self.config_entry.options))
        packs = sorted(set(PACK_KEYS) - self.config_entry.runtime_data.packs)
        return self.async_show_form(
            step_id="cleanup",
            data_schema=probatio.Schema({}),
            description_placeholders={"count": str(len(unused)), "packs": ", ".join(str(pack) for pack in packs)},
        )
