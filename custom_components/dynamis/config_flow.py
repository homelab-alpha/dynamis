"""Set up Dynamis in the user interface."""

from __future__ import annotations

from ipaddress import ip_address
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
from homeassistant.helpers.service_info.zeroconf import ZeroconfServiceInfo
import probatio
from yarl import URL

from .api import DynamisClient, normalize_address
from .const import (
    CALCULATED_LIMITS,
    CONF_ADDRESS,
    CONF_BATTERY_CYCLES,
    CONF_FAST,
    CONF_LANGUAGE,
    CONF_MODE,
    CONF_NORMAL,
    CONF_SLOW,
    CONF_SOLAR_POWER,
    DEFAULT_OPTIONS,
    DOMAIN,
    KEY_SERIAL,
    LANGUAGE_AUTO,
    MODE_NORMAL,
    MODE_TEST,
    OPTION_LIMITS,
    PACK_KEYS,
)
from .log import Outcome, log_event
from .schedule import ReadError
from .takeover import RESTFUL, async_takeover_problem, find_sensors, find_unused_sensors
from .texts import DUTCH, ENGLISH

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
UNITS = {
    CONF_FAST: "s",
    CONF_NORMAL: "s",
    CONF_SLOW: "min",
    CONF_BATTERY_CYCLES: "cycles",
    **dict.fromkeys(CONF_SOLAR_POWER, "W"),
}
LANGUAGE_SELECTOR = SelectSelector(
    SelectSelectorConfig(
        options=[LANGUAGE_AUTO, ENGLISH, DUTCH], mode=SelectSelectorMode.DROPDOWN, translation_key=CONF_LANGUAGE
    )
)


class DynamisConfigFlow(ConfigFlow, domain=DOMAIN):
    """Ask for the address of the battery."""

    VERSION = 1

    def __init__(self) -> None:
        """Start without an address."""
        self._url = ""
        self._serial: str | None = None

    @staticmethod
    @callback
    @override
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the flow of the settings."""
        return DynamisOptionsFlow()

    @override
    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask for the address, and check it."""
        if self._async_current_entries(include_ignore=False):
            return self.async_abort(reason="single_instance_allowed")
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = await self._async_check(user_input[CONF_ADDRESS])
            if not errors:
                return await self._async_add()
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(ADDRESS_SCHEMA, user_input),
            errors=errors,
        )

    @override
    async def async_step_zeroconf(self, discovery_info: ZeroconfServiceInfo) -> ConfigFlowResult:
        """Handle a battery that Home Assistant finds in the network. It reports itself with its serial number."""
        address = next((str(item) for item in discovery_info.ip_addresses if item.version == 4), None)
        if address is None:
            return self.async_abort(reason="cannot_connect")
        if entries := self._async_current_entries(include_ignore=False):
            await self._async_follow(entries[0], address)
            return self.async_abort(reason="already_configured")
        # A battery that the user ignores.
        await self.async_set_unique_id(discovery_info.hostname.removesuffix(".local."))
        self._abort_if_unique_id_configured()
        if await self._async_check(address):
            return self.async_abort(reason="cannot_connect")
        self.context["title_placeholders"] = {"address": address}
        return await self.async_step_discovered()

    async def async_step_discovered(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask if the battery that was found must be added."""
        if self._async_current_entries(include_ignore=False):
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return await self._async_add()
        self._set_confirm_only()
        return self.async_show_form(
            step_id="discovered", description_placeholders={"address": self.context["title_placeholders"]["address"]}
        )

    async def _async_follow(self, entry: ConfigEntry, address: str) -> None:
        """Use the new address of the battery, when the old address does not answer any more."""
        known = URL(entry.data[CONF_ADDRESS])
        if known.host == address or not _is_ip_address(known.host) or entry.unique_id is None:
            return
        if not await self._async_check(str(known)):
            return
        if await self._async_check(str(known.with_host(address))) or self._serial != entry.unique_id:
            return
        log_event(logging.INFO, "The battery has a new address", "address_changed")
        self.hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_ADDRESS: self._url})
        if entry.state is not ConfigEntryState.LOADED:
            self.hass.config_entries.async_schedule_reload(entry.entry_id)

    async def _async_add(self) -> ConfigFlowResult:
        """Add the battery, or ask first what to do with the RESTful sensors."""
        await self.async_set_unique_id(self._serial, raise_on_progress=False)
        if find_sensors(self.hass, RESTFUL):
            return await self.async_step_existing()
        return self._create(MODE_NORMAL)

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
            description_placeholders={"count": str(len(find_sensors(self.hass, RESTFUL)))},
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
            values = await client.read((KEY_SERIAL, *PACK_KEYS[1]))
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
        self._serial = str(values.get(KEY_SERIAL) or "") or None
        return {}

    def _create(self, mode: str) -> ConfigFlowResult:
        """Add the battery."""
        return self.async_create_entry(title="Dynamis", data={CONF_ADDRESS: self._url, CONF_MODE: mode})


def _is_ip_address(host: str | None) -> bool:
    """Return if a host is an IP address, and not a name that the user chose."""
    try:
        ip_address(host or "")
    except ValueError:
        return False
    return True


class DynamisOptionsFlow(OptionsFlow):
    """Change the settings, take over the RESTful sensors, or remove sensors without a battery pack."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Show the menu."""
        options = ["schedule", "calculated"]
        if self.config_entry.data[CONF_MODE] == MODE_TEST:
            options.append("takeover")
        if self._unused_sensors():
            options.append("cleanup")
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
            return self._save(user_input)
        return self.async_show_form(step_id="schedule", data_schema=probatio.Schema(self._numbers(OPTION_LIMITS)))

    async def async_step_calculated(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask what the calculated sensors need."""
        if user_input is not None:
            return self._save(user_input)
        language = (DEFAULT_OPTIONS | dict(self.config_entry.options))[CONF_LANGUAGE]
        schema = {probatio.Required(CONF_LANGUAGE, default=language): LANGUAGE_SELECTOR}
        return self.async_show_form(
            step_id="calculated", data_schema=probatio.Schema(schema | self._numbers(CALCULATED_LIMITS))
        )

    def _numbers(self, limits: dict[str, tuple[int, int]]) -> dict[Any, Any]:
        """Return the fields for whole numbers, with the present settings."""
        options = DEFAULT_OPTIONS | dict(self.config_entry.options)
        return {
            probatio.Required(name, default=options[name]): NumberSelector(
                NumberSelectorConfig(
                    min=low, max=high, step=1, mode=NumberSelectorMode.BOX, unit_of_measurement=UNITS[name]
                )
            )
            for name, (low, high) in limits.items()
        }

    def _save(self, user_input: dict[str, Any]) -> ConfigFlowResult:
        """Keep the settings of the other forms."""
        new = {name: value if isinstance(value, str) else int(value) for name, value in user_input.items()}
        return self.async_create_entry(data={**self.config_entry.options, **new})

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
            description_placeholders={"count": str(len(find_sensors(self.hass, RESTFUL)))},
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
