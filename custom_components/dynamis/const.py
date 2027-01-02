"""Constants of the Dynamis integration."""

from __future__ import annotations

import logging
from typing import Any

from .sensor_definitions import Group

DOMAIN = "dynamis"
LOGGER = logging.getLogger(__package__)

DEFAULT_PORT = 8080
API_PATH = "/rpc/Indevolt.GetData"
INFO_PATH = "/rpc/Sys.GetConfig"
REQUEST_TIMEOUT = 5.0
# An answer of the battery is much shorter. A longer one is not read, so it cannot fill the memory.
MAX_ANSWER_BYTES = 65536
# The longest text that Home Assistant can show as a state, and the largest number. No value of a battery comes near it.
MAX_TEXT = 255
MAX_NUMBER = 1e15

# The name of the device of the system. The names of the other devices start with it.
SYSTEM_NAME = "Indevolt API"

CONF_ADDRESS = "address"
CONF_PASSWORD = "password"

CONF_FAST = "fast_seconds"
CONF_NORMAL = "normal_seconds"
CONF_SLOW = "slow_minutes"
CONF_LANGUAGE = "language"
# The installed power of the panels on each solar input.
CONF_SOLAR_POWER = tuple(f"solar_power_{number}" for number in range(1, 5))
CONF_BATTERY_CYCLES = "battery_cycles"
LANGUAGE_AUTO = "auto"
DEFAULT_OPTIONS: dict[str, Any] = {
    CONF_FAST: 5,
    CONF_NORMAL: 60,
    CONF_SLOW: 60,
    CONF_LANGUAGE: LANGUAGE_AUTO,
    **dict.fromkeys(CONF_SOLAR_POWER, 0),
    CONF_BATTERY_CYCLES: 8000,
}
OPTION_LIMITS = {CONF_FAST: (3, 60), CONF_NORMAL: (30, 900), CONF_SLOW: (10, 1440)}
CALCULATED_LIMITS = {**dict.fromkeys(CONF_SOLAR_POWER, (0, 10000)), CONF_BATTERY_CYCLES: (1, 100000)}
OPTION_GROUPS = {CONF_FAST: (Group.FAST, 1), CONF_NORMAL: (Group.NORMAL, 1), CONF_SLOW: (Group.SLOW, 60)}

KEY_SERIAL = 0
KEY_CAPACITY = 142

# The state of charge and the voltage of the extra battery packs. A pack that has both is installed.
PACK_KEYS = {1: (9016, 9020), 2: (9035, 9039), 3: (9054, 9058), 4: (9149, 9153), 5: (9202, 9206)}

# Values that must not be in a file that a user shares.
SERIAL_KEYS = frozenset({KEY_SERIAL, 9008, 9032, 9051, 9070, 9165, 9218})
