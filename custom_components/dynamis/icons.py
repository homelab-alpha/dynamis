"""The icons of the sensors.

An icon tells what a sensor is about, and the icon of a status follows its
state. Without an icon here, Home Assistant shows the one of the device class.
That is on purpose for a charge, whose icon shows the level.

This file does not import Home Assistant, so the tests can run without it.
"""

from __future__ import annotations

import re

from .sensor_definitions import ID_PREFIX
from .values import NO_EVENTS

LIMIT = "mdi:speedometer"
VOLTAGE = "mdi:flash-triangle-outline"
DIRECT_CURRENT = "mdi:current-dc"
EVENT = "mdi:bell-outline"
CHIP = "mdi:chip"
SERIAL_NUMBER = "mdi:identifier"

# By the unique ID without its first part. The sensors of the batteries and of the solar inputs are below.
ICONS = {
    # The system.
    "battery_operating_state": "mdi:battery-sync",
    "battery_power": "mdi:home-battery",
    "battery_power_charging": "mdi:battery-arrow-up",
    "battery_power_discharging": "mdi:battery-arrow-down",
    "battery_charging_daily_kwh": "mdi:battery-plus-outline",
    "battery_charging_total_kwh": "mdi:battery-plus",
    "battery_discharging_daily_kwh": "mdi:battery-minus-outline",
    "battery_discharging_total_kwh": "mdi:battery-minus",
    "battery_capacity": "mdi:battery-high",
    "number_of_solar_inputs": "mdi:solar-panel",
    "battery_time_remaining": "mdi:timer-sand",
    "battery_time_remaining_historical_data": "mdi:timer-outline",
    "battery_completion_time": "mdi:clock-check-outline",
    "battery_usable_energy_status": "mdi:battery-check",
    "battery_lifespan_remaining_days": "mdi:calendar-range",
    "battery_estimated_end_date": "mdi:calendar-end",
    "battery_calibration_ac_charging_power_limit": LIMIT,
    "battery_calibration_interval": "mdi:calendar-refresh",
    "battery_calibration_start_time": "mdi:clock-start",
    "backup_soc": "mdi:battery-lock",
    "operating_mode": "mdi:tune-variant",
    "system_event": EVENT,
    "cluster_role": "mdi:server-network",
    "cluster_type": "mdi:lan",
    "device_serial_number": SERIAL_NUMBER,
    "light_status_indicator": "mdi:led-on",
    "conversion_loss": "mdi:heat-wave",
    "dc_round_trip_efficiency": "mdi:battery-sync-outline",
    "ac_round_trip_efficiency": "mdi:sync-circle",
    # The inverter.
    "inverter_apparent_power": "mdi:flash-outline",
    "inverter_reactive_power": "mdi:swap-vertical",
    "inverter_power_factor": "mdi:angle-acute",
    "inverter_input_power_limit": LIMIT,
    "inverter_event": EVENT,
    "inverter_efficiency": "mdi:gauge",
    # The grid and the AC.
    "grid_voltage": VOLTAGE,
    "grid_charging_status": "mdi:transmission-tower",
    "grid_feed_in_power_limit": LIMIT,
    "p1_meter_connection_status": "mdi:connection",
    "p1_meter_power": "mdi:meter-electric",
    "ac_input_power": "mdi:transmission-tower-export",
    "ac_input_total_kwh": "mdi:transmission-tower-export",
    "ac_output_power": "mdi:home-import-outline",
    "ac_output_total_kwh": "mdi:home-import-outline",
    "maximum_ac_output_power_limit": LIMIT,
    # Solar.
    "pv_output_power": "mdi:solar-power",
    "pv_production_power": "mdi:solar-power-variant",
    "pv_generation_daily_kwh": "mdi:weather-sunny",
    "pv_generation_total_kwh": "mdi:solar-panel-large",
    "solar_panels_performance": "mdi:gauge",
    # The bypass.
    "bypass_status": "mdi:electric-switch",
    "bypass_operating_mode": "mdi:home-lightning-bolt-outline",
    "bypass_power": "mdi:power-socket-eu",
    "bypass_output_daily_wh": "mdi:export",
    "bypass_output_total_wh": "mdi:export",
    "master_battery_bypass_input_daily_wh": "mdi:import",
    "master_battery_bypass_input_total_wh": "mdi:import",
    "off_grid_bypass_output_daily_wh": "mdi:transmission-tower-off",
    "off_grid_bypass_output_total_kwh": "mdi:transmission-tower-off",
}
# The master battery and each battery pack.
BATTERY_ICONS = {
    "state": "mdi:battery-sync",
    "soh": "mdi:battery-heart-variant",
    "dod": "mdi:battery-low",
    "voltage": VOLTAGE,
    "current": DIRECT_CURRENT,
    "cell_1_voltage": "mdi:numeric-1-circle-outline",
    "cell_2_voltage": "mdi:numeric-2-circle-outline",
    "charge_cycle": "mdi:counter",
    "temperature_mos": "mdi:thermometer-high",
    "electric_heating_state": "mdi:radiator",
    "electric_heating_power": "mdi:heating-coil",
    "electric_heating_temperature": "mdi:thermometer-plus",
    "bms_firmware_version": CHIP,
    "dc_dc_firmware_version": CHIP,
    "ems_firmware_version": CHIP,
    "pcs_firmware_version": CHIP,
    "serial_number": SERIAL_NUMBER,
}
# Each solar input.
MPPT_ICONS = {
    "voltage": VOLTAGE,
    "current": DIRECT_CURRENT,
    "power": "mdi:solar-power",
    "operating_mode": "mdi:chart-bell-curve",
    "event": EVENT,
}

BATTERY_STATES = {
    "Charging": "mdi:battery-arrow-up",
    "Discharging": "mdi:battery-arrow-down",
    "Standby": "mdi:battery-clock",
}
NO_EVENTS_ICON = "mdi:check-circle-outline"
ALERT = "mdi:alert-circle"
SWITCH = {"Enabled": "mdi:toggle-switch", "Disabled": "mdi:toggle-switch-off-outline"}

# The icons that follow the state. A state that is not here has the icon above.
STATE_ICONS = {
    "battery_operating_state": BATTERY_STATES,
    # Most events of the system are normal, such as "Grid Charging". These are the ones that the card warns about.
    "system_event": {
        NO_EVENTS: NO_EVENTS_ICON,
        **dict.fromkeys(("Inverter Fault", "Current Limiting", "Shutting Down", "Powered Off"), ALERT),
    },
    "inverter_event": {NO_EVENTS: NO_EVENTS_ICON},
    "light_status_indicator": {"OFF": "mdi:led-off"},
    "p1_meter_connection_status": {"Connected": "mdi:lan-connect", "Disconnected": "mdi:lan-disconnect"},
    "grid_charging_status": SWITCH,
    "bypass_status": SWITCH,
}
BATTERY_STATE_ICONS = {
    "state": BATTERY_STATES | {"Protection": "mdi:battery-alert"},
    "electric_heating_state": {"OFF": "mdi:radiator-off"},
}
MPPT_STATE_ICONS = {
    # An input without panels reports "Disconnected", which is normal.
    "event": {NO_EVENTS: NO_EVENTS_ICON, "Disconnected": "mdi:power-plug-off-outline"},
}

# Every other event of the inverter and of a solar input is a problem.
PROBLEMS = re.compile(r"(inverter|mppt_\d)_event")


def icon_of(unique_id: str, state: object = None) -> str | None:
    """Return the icon of a sensor in a state, or None for the icon of its device class."""
    name = unique_id.removeprefix(ID_PREFIX)
    field = name
    icons: dict[str, str] = ICONS
    states: dict[str, dict[str, str]] = STATE_ICONS
    if name not in ICONS and (match := re.fullmatch(r"(master_battery|battery_pack_\d|mppt_\d)_(.+)", name)):
        field = match[2]
        is_solar = match[1].startswith("mppt")
        icons = MPPT_ICONS if is_solar else BATTERY_ICONS
        states = MPPT_STATE_ICONS if is_solar else BATTERY_STATE_ICONS
    if isinstance(state, str):
        if icon := states.get(field, {}).get(state):
            return icon
        if PROBLEMS.fullmatch(name):
            return ALERT
    return icons.get(field)
