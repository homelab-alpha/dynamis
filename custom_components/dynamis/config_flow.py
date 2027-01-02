"""Set up Dynamis in the user interface."""

from __future__ import annotations

from collections.abc import Mapping
from ipaddress import ip_address
import logging
from typing import Any, override

from homeassistant.config_entries import (
    SOURCE_REAUTH,
    SOURCE_RECONFIGURE,
    ConfigEntry,
    ConfigEntryState,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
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
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)
from homeassistant.helpers.service_info.zeroconf import ZeroconfServiceInfo
import probatio
from yarl import URL

from .api import DynamisClient, normalize_address
from .calculated import CALCULATED_SENSORS, CalculatedDefinition
from .const import (
    CALCULATED_LIMITS,
    CONF_ADDRESS,
    CONF_BATTERY_CYCLES,
    CONF_FAST,
    CONF_LANGUAGE,
    CONF_NORMAL,
    CONF_PASSWORD,
    CONF_SLOW,
    CONF_SOLAR_POWER,
    DEFAULT_OPTIONS,
    DOMAIN,
    KEY_SERIAL,
    LANGUAGE_AUTO,
    OPTION_LIMITS,
    PACK_KEYS,
)
from .log import Outcome, log_event
from .schedule import Failure, ReadError
from .sensor_definitions import SENSORS, SensorDefinition
from .texts import DUTCH, ENGLISH

ADDRESS_SCHEMA = probatio.Schema({probatio.Required(CONF_ADDRESS): str})
PASSWORD_SCHEMA = probatio.Schema(
    {
        probatio.Required(probatio.Secret(CONF_PASSWORD)): TextSelector(
            TextSelectorConfig(type=TextSelectorType.PASSWORD, autocomplete="current-password")
        )
    }
)
# What is wrong when the battery asks for a password, or for another one.
REFUSED = {CONF_PASSWORD: "wrong_password"}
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
        self._password: str | None = None
        self._serial: str | None = None
        self._is_refused = False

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
            if errors == REFUSED:
                return await self.async_step_password()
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
        errors = await self._async_check(address)
        if errors and errors != REFUSED:
            return self.async_abort(reason="cannot_connect")
        self._is_refused = bool(errors)
        self.context["title_placeholders"] = {"address": address}
        return await self.async_step_discovered()

    async def async_step_discovered(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask if the battery that was found must be added."""
        if self._async_current_entries(include_ignore=False):
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return await (self.async_step_password() if self._is_refused else self._async_add())
        self._set_confirm_only()
        return self.async_show_form(
            step_id="discovered", description_placeholders={"address": self.context["title_placeholders"]["address"]}
        )

    async def _async_follow(self, entry: ConfigEntry, address: str) -> None:
        """Use the new address of the battery, when the old address does not answer any more."""
        known = URL(entry.data[CONF_ADDRESS])
        if known.host == address or not _is_ip_address(known.host) or entry.unique_id is None:
            return
        password = entry.data.get(CONF_PASSWORD)
        # An address that refuses the password answers too.
        if await self._async_check(str(known), password) in ({}, REFUSED):
            return
        if await self._async_check(str(known.with_host(address)), password) or self._serial != entry.unique_id:
            return
        log_event(logging.INFO, "The battery has a new address", "address_changed")
        self.hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_ADDRESS: self._url})
        if entry.state is not ConfigEntryState.LOADED:
            self.hass.config_entries.async_schedule_reload(entry.entry_id)

    async def _async_add(self) -> ConfigFlowResult:
        """Add the battery."""
        await self.async_set_unique_id(self._serial, raise_on_progress=False)
        return self.async_create_entry(title="Dynamis", data=self._data())

    def _data(self) -> dict[str, str]:
        """Return the address, and the password when the battery asks for it."""
        return {CONF_ADDRESS: self._url} | ({CONF_PASSWORD: self._password} if self._password else {})

    def _update(self, entry: ConfigEntry, reason: str) -> ConfigFlowResult:
        """Use another address or password. An entry that runs starts again by itself."""
        result = self.async_update_and_abort(entry, data=self._data(), reason=reason)
        if entry.state is not ConfigEntryState.LOADED:
            self.hass.config_entries.async_schedule_reload(entry.entry_id)
        return result

    async def async_step_password(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask for the password of the protocol HTTP Digest, and check it."""
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = await self._async_check(self._url, user_input[CONF_PASSWORD])
            if not errors:
                if self.source == SOURCE_REAUTH:
                    return self._update(self._get_reauth_entry(), "reauth_successful")
                if self.source == SOURCE_RECONFIGURE:
                    return self._update(self._get_reconfigure_entry(), "reconfigure_successful")
                return await self._async_add()
            # The form has no field for the address.
            errors = {"base": next(iter(errors.values()))}
        return self.async_show_form(step_id="password", data_schema=PASSWORD_SCHEMA, errors=errors)

    async def async_step_reauth(self, entry_data: Mapping[str, Any]) -> ConfigFlowResult:
        """Ask for the password again, because the battery refuses it."""
        self._url = entry_data[CONF_ADDRESS]
        return await self.async_step_password()

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Change the address."""
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = await self._async_check(user_input[CONF_ADDRESS], entry.data.get(CONF_PASSWORD))
            if not errors:
                return self._update(entry, "reconfigure_successful")
            if errors == REFUSED:
                return await self.async_step_password()
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self.add_suggested_values_to_schema(ADDRESS_SCHEMA, user_input or entry.data),
            errors=errors,
        )

    async def _async_check(self, address: str, password: str | None = None) -> dict[str, str]:
        """Read the battery once, and return what is wrong."""
        self._password = password
        try:
            self._url = normalize_address(address)
        except ValueError:
            return {CONF_ADDRESS: "invalid_address"}
        client = DynamisClient(async_get_clientsession(self.hass), self._url, password)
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
            return REFUSED if err.failure is Failure.REFUSED else {CONF_ADDRESS: "cannot_connect"}
        self._serial = str(values.get(KEY_SERIAL) or "") or None
        return {}


def _is_ip_address(host: str | None) -> bool:
    """Return if a host is an IP address, and not a name that the user chose."""
    try:
        ip_address(host or "")
    except ValueError:
        return False
    return True


class DynamisOptionsFlow(OptionsFlow):
    """Change the settings, or remove sensors without a battery pack."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Show the menu."""
        options = ["schedule", "calculated"]
        if self._unused_sensors():
            options.append("cleanup")
        return self.async_show_menu(step_id="init", menu_options=options)

    def _unused_sensors(self) -> list[str]:
        """Return the sensors of battery packs that are not installed, when the battery answers."""
        entry = self.config_entry
        if entry.state is not ConfigEntryState.LOADED or entry.runtime_data.is_away:
            return []
        packs = entry.runtime_data.packs
        definitions: tuple[SensorDefinition | CalculatedDefinition, ...] = (*SENSORS, *CALCULATED_SENSORS)
        unused = {item.unique_id for item in definitions if item.pack and item.pack not in packs}
        return [
            item.entity_id
            for item in er.async_entries_for_config_entry(er.async_get(self.hass), entry.entry_id)
            if item.unique_id in unused
        ]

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
