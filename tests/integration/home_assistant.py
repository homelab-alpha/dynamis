#!/usr/bin/env python3

# Filename:    home_assistant.py
# Author:      Homelab-Alpha
# Date:        2026-12-29
# Version:     1.0.0

# Description: Tests the integration in a real Home Assistant with a simulated
#              battery. It adds Dynamis, and checks that every sensor has its
#              entity ID, unit, classes, name, and a state, also after a restart.
#              It checks the devices, a battery pack that comes and goes, every
#              setting, the card, the diagnostics, and the log.
#
#              Run it by hand before a change of the integration is merged. It
#              needs a Python environment with Home Assistant (`pip install -r
#              tests/integration/requirements.txt`), port 8123, and about five
#              minutes. The workflow smoke_test.yml runs it too.
#
#              With COVERAGE_FILE in the environment it measures the coverage of
#              the integration; see check_coverage.py.
#
# Usage:
#   <environment>/bin/python tests/integration/home_assistant.py

from __future__ import annotations

import asyncio
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from typing import Any

import aiohttp
from homeassistant.util import slugify

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT), str(Path(__file__).resolve().parent)]

from mock_battery import INFO, NONCE, VALUES, MockBattery  # noqa: E402

from custom_components.dynamis.calculated import CALCULATED_SENSORS  # noqa: E402
from custom_components.dynamis.device import PARTS  # noqa: E402
from custom_components.dynamis.icons import icon_of  # noqa: E402
from custom_components.dynamis.sensor_definitions import SENSORS  # noqa: E402

BASE = "http://127.0.0.1:8123"
COVERAGE = Path(__file__).with_name("coverage.ini")
CONFIG = """
frontend:
config:
history:
recorder:
  commit_interval: 1
logger:
  default: warning
  logs:
    custom_components.dynamis: debug
"""
# A sensor of the user with the unique ID of a sensor of Dynamis.
TEMPLATE = """
template:
  - sensor:
      - name: "Indevolt API - Master Battery Power"
        unique_id: indevolt_api_master_battery_power
        state: "12.5"
"""
ATTRIBUTES = ("unit_of_measurement", "device_class", "state_class", "friendly_name")
REGISTRY = ("entity_id", "unique_id", "name", "original_name", "icon", "area_id", "disabled_by", "id", "options")
RENAMED = "indevolt_api_battery_soc_total"
TOTAL = "sensor.indevolt_api_pv_generation_total_kwh"

# The names that Home Assistant gives a sensor without a name of its own, by the class.
CLASS_NAMES = {
    "en": {
        "apparent_power": "Apparent power", "current": "Current", "frequency": "Frequency", "power": "Power",
        "power_factor": "Power factor", "reactive_power": "Reactive power", "temperature": "Temperature",
        "voltage": "Voltage",
    },
    "nl": {
        "apparent_power": "Schijnbaar vermogen", "current": "Stroom", "frequency": "Frequentie", "power": "Vermogen",
        "power_factor": "Vermogensfactor", "reactive_power": "Reactief vermogen", "temperature": "Temperatuur",
        "voltage": "Spanning",
    },
}  # fmt: skip
NAMES = {
    language: json.loads((ROOT / f"custom_components/dynamis/translations/{language}.json").read_text("utf-8"))[
        "entity"
    ]["sensor"]
    for language in CLASS_NAMES
}

results: list[bool] = []


def check(name: str, problems: Any = None, *, ok: bool | None = None) -> None:
    """Report one check. It passes when there are no problems."""
    ok = not problems if ok is None else ok
    results.append(ok)
    print(
        f"{'PASS' if ok else 'FAIL'}  {name}" + ("" if ok or not problems else f": {str(problems)[:900]}"), flush=True
    )


class HomeAssistant:
    """A Home Assistant with its own configuration folder."""

    def __init__(self, folder: Path) -> None:
        """Keep the folder."""
        self.folder = folder
        self.token = ""

    async def start(self, *, wait: bool = True) -> None:
        """Start, and wait until everything is loaded."""
        hass = Path(sys.executable).parent / "hass"
        self._log = (self.folder / "output.txt").open("a")
        command = [hass, "-c", self.folder]
        if "COVERAGE_FILE" in os.environ:
            command = [sys.executable, "-m", "coverage", "run", f"--rcfile={COVERAGE}", *command]
        self._process = subprocess.Popen(command, stdout=self._log, stderr=self._log)
        self._session = aiohttp.ClientSession()
        for _ in range(240):
            try:
                async with self._session.get(f"{BASE}/api/onboarding") as response:
                    # Without the page of the onboarding (404), Home Assistant is also there.
                    if response.status in (200, 404):
                        break
            except aiohttp.ClientError:
                pass
            await asyncio.sleep(1)
        if not self.token:
            await self._onboard()
        if wait:
            await self.wait_until_running()

    async def wait_until_running(self) -> None:
        """Wait until everything is loaded."""
        for _ in range(120):
            if (await self.get("/api/config"))["state"] == "RUNNING":
                break
            await asyncio.sleep(1)

    async def stop(self) -> None:
        """Stop, and wait until the database is written."""
        await self._session.close()
        self._process.terminate()
        await asyncio.to_thread(self._process.wait, 120)
        self._log.close()

    async def _onboard(self) -> None:
        """Make a user, and get a token."""
        client = f"{BASE}/"
        user = {"client_id": client, "name": "Test", "username": "test", "password": "test", "language": "en"}
        async with self._session.post(f"{BASE}/api/onboarding/users", json=user) as response:
            code = (await response.json())["auth_code"]
        form = {"grant_type": "authorization_code", "code": code, "client_id": client}
        async with self._session.post(f"{BASE}/auth/token", data=form) as response:
            tokens = await response.json()
        self.token = tokens["access_token"]
        self._refresh = {"grant_type": "refresh_token", "refresh_token": tokens["refresh_token"], "client_id": client}
        for step, data in {
            "core_config": {},
            "analytics": {},
            "integration": {"client_id": client, "redirect_uri": client},
        }.items():
            await self.post(f"/api/onboarding/{step}", data)

    async def renew(self) -> None:
        """Get a new token, because a token is valid for half an hour."""
        async with self._session.post(f"{BASE}/auth/token", data=self._refresh) as response:
            self.token = (await response.json())["access_token"]

    async def get(self, path: str) -> Any:
        """Read from the REST API of Home Assistant."""
        async with self._session.get(BASE + path, headers={"Authorization": f"Bearer {self.token}"}) as response:
            return await response.json()

    async def text(self, path: str) -> str:
        """Read a page as a browser does."""
        async with self._session.get(BASE + path) as response:
            return await response.text()

    async def post(self, path: str, data: dict[str, Any]) -> Any:
        """Send to the REST API of Home Assistant."""
        headers = {"Authorization": f"Bearer {self.token}"}
        async with self._session.post(BASE + path, headers=headers, json=data) as response:
            return await response.json()

    async def delete(self, path: str) -> None:
        """Delete with the REST API of Home Assistant."""
        async with self._session.delete(BASE + path, headers={"Authorization": f"Bearer {self.token}"}) as response:
            response.raise_for_status()

    async def call(self, kind: str, **data: Any) -> Any:
        """Send a WebSocket command, and return the result.

        Each command has its own connection, because Home Assistant closes one that is not read for a while.
        """
        async with self._session.ws_connect(f"{BASE}/api/websocket", max_msg_size=0) as socket:
            await socket.receive_json()
            await socket.send_json({"type": "auth", "access_token": self.token})
            await socket.receive_json()
            await socket.send_json({"id": 1, "type": kind, **data})
            answer = await socket.receive_json()
        if not answer["success"]:
            raise RuntimeError(f"{kind}: {answer['error']}")
        return answer["result"]

    async def states(self) -> dict[str, dict[str, Any]]:
        """Return all states by entity ID."""
        return {state["entity_id"]: state for state in await self.get("/api/states")}

    async def unique_id(self) -> str | None:
        """Return the unique ID of the battery that is set up. Only the file has it, and not the API."""
        await asyncio.sleep(3)
        entries = json.loads((self.folder / ".storage/core.config_entries").read_text())["data"]["entries"]
        return next(item["unique_id"] for item in entries if item["domain"] == "dynamis" and item["source"] != "ignore")

    async def registry(self) -> dict[tuple[str, str], dict[str, Any]]:
        """Return the sensors of the registry by platform and unique ID, with all details."""
        ids = [item["entity_id"] for item in await self.call("config/entity_registry/list")]
        items = await self.call("config/entity_registry/get_entries", entity_ids=ids)
        return {(item["platform"], item["unique_id"]): item for item in items.values()}


def view(state: dict[str, Any] | None) -> dict[str, Any]:
    """Return the parts of a state that must stay the same."""
    if state is None:
        return {"state": "MISSING"}
    return {"state": state["state"], **{name: state["attributes"].get(name) for name in ATTRIBUTES}}


def name_of(definition: Any, language: str = "en") -> str:
    """Return the name of a sensor without the name of its device."""
    key = definition.translation_key
    return NAMES[language][key]["name"] if key else CLASS_NAMES[language][definition.device_class]


def shown(definition: Any, language: str = "en") -> str:
    """Return the name with the name of the device."""
    device = "" if definition.part == "system" else f" - {PARTS[definition.part].name}"
    return f"Indevolt API{device} {name_of(definition, language)}"


async def devices(hass: HomeAssistant, entry_id: str) -> dict[str, dict[str, Any]]:
    """Return the devices of Dynamis by name."""
    items = await hass.call("config/device_registry/list")
    return {item["name"]: item for item in items if entry_id in item["config_entries"]}


async def check_devices(hass: HomeAssistant, battery: MockBattery, entry_id: str) -> None:
    """Check the information of the devices, and that it follows the battery."""
    found = await devices(hass, entry_id)
    small = ["Inverter", "Grid", "AC", "Solar", "Bypass", *(f"MPPT {number}" for number in range(1, 5))]
    names = ["Master Battery", "Battery Pack 1", "Battery Pack 2", *small]
    check("there is a device for the system and each of its parts",
          ok={"Indevolt API", *(f"Indevolt API - {name}" for name in names)} == set(found))  # fmt: skip
    system = found["Indevolt API"]
    check("the system has its model, firmware, serial number, and MAC address",
          ok=[system[key] for key in ("manufacturer", "model", "model_id", "sw_version", "serial_number")]
          == ["Indevolt", "SolidFlex 2000", "CMS-SF2000", INFO["fw"], "TEST-0"]
          and system["connections"] == [["mac", INFO["mac"]]])  # fmt: skip
    facts = {
        "Indevolt API - Master Battery": ("TEST-MAIN", "EMS 10115, BMS 10049, PCS 143, DC-DC 10177"),
        "Indevolt API - Battery Pack 1": ("TEST-PACK-1", "BMS 11049, DC-DC 10177"),
        "Indevolt API - Battery Pack 2": ("TEST-PACK-2", "BMS 11049, DC-DC 10177"),
    }
    check("the master battery and the packs have their own serial number and firmware",
          [name for name, fact in facts.items() if (found[name]["serial_number"], found[name]["sw_version"]) != fact
           or found[name]["via_device_id"] != system["id"]])  # fmt: skip
    check("the other parts have no serial number and no firmware",
          [name for name in small if (item := found[f"Indevolt API - {name}"])["serial_number"] or item["sw_version"]
           or item["via_device_id"] != system["id"]])  # fmt: skip
    check("the packs have their own model, and the other parts have the one of the main unit",
          [(name, item["model"]) for name, item in found.items()
           if item["model"] != ("SFA1800" if "Pack" in name else "SolidFlex 2000")])  # fmt: skip
    ids = {item["id"]: name.removeprefix("Indevolt API").removeprefix(" - ") for name, item in found.items()}
    registry = await hass.registry()
    wrong = []
    for definition in (*SENSORS, *CALCULATED_SENSORS):
        item = registry.get(("dynamis", definition.unique_id))
        if item is None:
            continue
        name = ids.get(item["device_id"], "?")
        part = {"": "system", "Master Battery": "master"}.get(
            name, name.lower().replace("battery ", "").replace(" ", "_")
        )
        if part != definition.part or (item["entity_category"] == "diagnostic") != definition.is_diagnostic:
            wrong.append(definition.unique_id)
    check("every sensor has the right device and category", wrong)
    states = await hass.states()
    wrong = []
    for definition in (*SENSORS, *CALCULATED_SENSORS):
        item = registry.get(("dynamis", definition.unique_id))
        # An icon that the user chose stays, and an unavailable sensor has the icon without a state.
        if item is None or item["icon"]:
            continue
        state = states[item["entity_id"]]
        value = None if state["state"] in ("unavailable", "unknown") else state["state"]
        if state["attributes"].get("icon") != icon_of(definition.unique_id, value):
            wrong.append(definition.unique_id)
    check("every sensor has the icon of its state", wrong)
    wrong = []
    for definition in SENSORS:
        item = registry.get(("dynamis", definition.unique_id))
        shows = item["options"].get("sensor", {}).get("suggested_display_precision") if item else None
        if item and definition.decimals is not None and shows != definition.decimals:
            wrong.append(definition.unique_id)
    check("the voltages of the batteries show their decimals", wrong)
    button = next(item for item in registry.values() if item["entity_id"] == "button.dynamis_refresh_all_values")
    check("the button is under Configuration", ok=button["entity_category"] == "config")

    assert battery.info is not None
    battery.info["fw"] = "V2.0.00_TEST"
    battery.values[1137] = 12000
    battery.values[142] = 5.81
    await hass.post("/api/services/button/press", {"entity_id": "button.dynamis_refresh_all_values"})
    await asyncio.sleep(12)
    found = await devices(hass, entry_id)
    check("a firmware update shows on the devices", ok=found["Indevolt API"]["sw_version"] == "V2.0.00_TEST"
          and found["Indevolt API - Battery Pack 1"]["sw_version"] == "BMS 12000, DC-DC 10177")  # fmt: skip
    check("the capacity tells the model of the packs", ok=found["Indevolt API - Battery Pack 1"]["model"] == "PFA2000")
    battery.info, info = {"type": "OTHER"}, battery.info
    await hass.post("/api/services/button/press", {"entity_id": "button.dynamis_refresh_all_values"})
    await asyncio.sleep(12)
    found = await devices(hass, entry_id)
    system = found["Indevolt API"]
    check("another model shows its code, and a missing fact stays",
          ok=(system["model"], system["sw_version"]) == ("OTHER", "V2.0.00_TEST"))  # fmt: skip
    check("the parts follow another model", ok=found["Indevolt API - Grid"]["model"] == "OTHER"
          and found["Indevolt API - Battery Pack 1"]["model"] == "Battery Pack")  # fmt: skip
    battery.info = info
    battery.values |= {key: VALUES[key] for key in (142, 1137)}


async def change_options(hass: HomeAssistant, entry_id: str, form: str, options: dict[str, Any]) -> None:
    """Fill in a form of the settings, and wait until Dynamis is loaded again."""
    path = "/api/config/config_entries/options/flow"
    menu = await hass.post(path, {"handler": entry_id})
    await hass.post(f"{path}/{menu['flow_id']}", {"next_step_id": form})
    await hass.post(f"{path}/{menu['flow_id']}", options)
    await asyncio.sleep(10)


async def check_settings(hass: HomeAssistant, battery: MockBattery, entry_id: str) -> None:
    """Change the time schedule and the address, let the battery fail at the start, and add Dynamis again."""
    flows = "/api/config/config_entries"
    schedule = {"fast_seconds": 7, "normal_seconds": 90, "slow_minutes": 30}
    await change_options(hass, entry_id, "schedule", schedule)
    result = (await hass.get(f"/api/diagnostics/config_entry/{entry_id}"))["data"]
    intervals = {item["interval"] for item in result["requests"]}
    check("the time schedule is changed", ok=result["options"] == schedule and intervals == {7, 90, 1800})
    panels = {"solar_power_1": 400, "solar_power_2": 0, "solar_power_3": 0, "solar_power_4": 0}
    settings = {"language": "nl", **panels, "battery_cycles": 6000}
    await change_options(hass, entry_id, "calculated", settings)
    result = (await hass.get(f"/api/diagnostics/config_entry/{entry_id}"))["data"]
    check("the settings of the calculated values are added", ok=result["options"] == schedule | settings)
    states = {name: (await hass.states())[f"sensor.indevolt_api_{name}"]["state"] for name in (
        "battery_time_remaining", "battery_usable_energy_status", "solar_panels_performance",
        "battery_lifespan_remaining_days",
    )}  # fmt: skip
    check("the calculated sensors use the settings", None if (
        " uur " in states["battery_time_remaining"]
        and list(states.values())[1:] == ["2,44 kWh", "50.0", "5880"]
    ) else states)  # fmt: skip

    for language in ("nl", "en"):
        await hass.call("config/core/update", language=language)
        await hass.post(f"{flows}/entry/{entry_id}/reload", {})
        await asyncio.sleep(10)
        registry = await hass.registry()
        found = await hass.states()
        wrong = {}
        for definition in (*SENSORS, *CALCULATED_SENSORS):
            item = registry.get(("dynamis", definition.unique_id))
            if item is None or item["name"] or item["disabled_by"]:
                continue
            name = found[item["entity_id"]]["attributes"]["friendly_name"]
            if name != (usual := shown(definition, language=language)):
                wrong[definition.unique_id] = (name, usual)
        check(f"the names of the sensors are in the language of Home Assistant: {language}", wrong)
        check(f"the entity IDs do not follow the language: {language}", ok=TOTAL in found)

    step = await hass.post(f"{flows}/flow", {"handler": "dynamis"})
    check("Dynamis is added only once", ok=step.get("reason") == "single_instance_allowed")

    step = await hass.post(f"{flows}/flow", {"handler": "dynamis", "entry_id": entry_id})
    path = f"{flows}/flow/{step['flow_id']}"
    check("the form shows the present address", ok=step["step_id"] == "reconfigure")
    step = await hass.post(path, {"address": "not an address"})
    check("a wrong new address gives an error", ok=step["errors"] == {"address": "invalid_address"})
    faults = {
        "no address": {"address": " "},
        "nothing at the address": {"address": "localhost:1"},
        "a status that is not 200": {"status": 500},
        "no answer in time": {"delay": 6.0},
        "an empty answer": {"is_empty": True},
        "no JSON": {"body": b"<html>"},
        "no values": {"body": b"[1, 2]"},
        "no text": {"body": b"\xff\xfe\x00\xd8"},
        "a redirect": {"status": 302, "location": "/elsewhere"},
        "an answer that is too long": {"body": json.dumps({str(key): 1 for key in VALUES}).encode() + b" " * 70000},
        "an answer that is too deep": {"body": b"[" * 60000},
    }
    for name, fault in faults.items():
        fault = dict(fault)  # noqa: PLW2901
        address = fault.pop("address", f"localhost:{battery.port}")
        usual = {key: getattr(battery, key) for key in fault}
        for key, value in fault.items():
            setattr(battery, key, value)
        step = await hass.post(path, {"address": address})
        for key, value in usual.items():
            setattr(battery, key, value)
        expected = "cannot_connect" if address.strip() else "invalid_address"
        check(f"a new address gives an error: {name}", ok=step["errors"] == {"address": expected})
    check("a redirect is not followed", ok=not battery.was_followed)
    secure = MockBattery()
    with tempfile.TemporaryDirectory() as folder:
        secure.encrypt(Path(folder))
    secure.start()
    step = await hass.post(path, {"address": f"https://localhost:{secure.port}"})
    secure.stop()
    check("a certificate that is not trusted gives an error, before the battery is asked",
          ok=step["errors"] == {"address": "cannot_connect"} and not secure.requests)  # fmt: skip
    step = await hass.post(path, {"address": f"localhost:{battery.port}"})
    check("the address is changed", ok=step.get("reason") == "reconfigure_successful")
    await asyncio.sleep(10)
    await check_password(hass, battery, entry_id)
    sensors = {key: item["entity_id"] for key, item in (await hass.registry()).items() if key[0] == "dynamis"}
    check("the sensors stay with a new address", ok=("dynamis", TOTAL.removeprefix("sensor.")) in sensors
          and (await hass.states())[TOTAL]["state"] != "unavailable")  # fmt: skip

    # A value that a sensor with a unit cannot show.
    for odd in ("abc", True, "nan"):
        usual, battery.values[6000] = battery.values[6000], odd
        await hass.post("/api/services/button/press", {"entity_id": "button.dynamis_refresh_all_values"})
        await asyncio.sleep(10)
        state = (await hass.states())["sensor.indevolt_api_battery_power"]["state"]
        battery.values[6000] = usual
        check(f"a power of {odd!r} is unknown", ok=state == "unknown")

    # Values that no battery gives. They must not stop the schedule.
    strange = {6000: 10**400, 6001: [1], 142: float("inf"), 7101: "x" * 300}
    usual = {key: battery.values[key] for key in strange}
    battery.values |= strange
    await hass.post("/api/services/button/press", {"entity_id": "button.dynamis_refresh_all_values"})
    await asyncio.sleep(10)
    states = await hass.states()
    names = ("battery_power", "battery_operating_state", "battery_capacity", "operating_mode")
    found = {name: states[f"sensor.indevolt_api_{name}"]["state"] for name in names}
    check("a strange value makes only its own sensor unavailable", None if (
        set(found.values()) == {"unavailable"} and states[TOTAL]["state"] != "unavailable"
    ) else found)  # fmt: skip
    battery.values |= usual
    await asyncio.sleep(10)
    state = (await hass.states())["sensor.indevolt_api_battery_power"]["state"]
    check("the sensor comes back with a normal value", ok=state not in ("unavailable", "unknown"))

    # An answer without the model and the firmware.
    usual, battery.info = battery.info, []
    await hass.post("/api/services/button/press", {"entity_id": "button.dynamis_refresh_all_values"})
    await asyncio.sleep(10)
    battery.info = usual
    result = (await hass.get(f"/api/diagnostics/config_entry/{entry_id}"))["data"]
    check("the model stays when an answer does not have it", ok=result["battery"]["model"] == INFO["type"])

    # Another battery at the same address.
    usual, battery.values[0] = battery.values[0], "TEST-9"
    await hass.post(f"{flows}/entry/{entry_id}/reload", {})
    await asyncio.sleep(10)
    check("another battery at the same address gives its serial number", ok=await hass.unique_id() == "TEST-9")
    sensors = [item["entity_id"] for key, item in (await hass.registry()).items() if key[0] == "dynamis"]
    check("the sensors stay with another battery", ok=TOTAL in sensors
          and (await hass.states())[TOTAL]["state"] != "unavailable")  # fmt: skip
    battery.values[0] = usual

    battery.status = 500
    await hass.post(f"{flows}/entry/{entry_id}/reload", {})
    await asyncio.sleep(2)
    entry = next(item for item in await hass.get(f"{flows}/entry") if item["entry_id"] == entry_id)
    check("a battery that does not answer at the start is tried again", ok=entry["state"] == "setup_retry"
          and entry["reason"] == "The battery does not answer: HTTP status 500")  # fmt: skip
    menu = await hass.post(f"{flows}/options/flow", {"handler": entry_id})
    check("the settings open while the battery does not answer",
          ok=menu.get("menu_options") == ["schedule", "calculated"])  # fmt: skip
    battery.status = 200

    await hass.delete(f"{flows}/entry/{entry_id}")
    registry = await hass.registry()
    check("removing Dynamis removes its sensors", [key for key in registry if key[0] == "dynamis"])
    check("removing Dynamis removes its devices", list(await devices(hass, entry_id)))
    step = await hass.post(f"{flows}/flow", {"handler": "dynamis"})
    path = f"{flows}/flow/{step['flow_id']}"
    battery.lock()
    step = await hass.post(path, {"address": f"127.0.0.1:{battery.port}"})
    check("a new installation asks for the password", ok=step["step_id"] == "password")
    step = await hass.post(path, {"password": battery.password})
    check("Dynamis can be added again", ok=step["type"] == "create_entry")
    await asyncio.sleep(10)
    check("the new sensors have the usual entity IDs", ok=(await hass.states())[TOTAL]["state"] != "unavailable")


async def check_password(hass: HomeAssistant, battery: MockBattery, entry_id: str) -> None:
    """Use the protocol HTTP Digest, and change the password while Dynamis runs and while it starts."""
    flows = "/api/config/config_entries"

    async def forms() -> list[dict[str, Any]]:
        """Return the forms that wait for the user."""
        active = await hass.call("config_entries/flow/progress")
        return [flow for flow in active if flow["handler"] == "dynamis" and flow["context"]["source"] == "reauth"]

    async def is_reading() -> bool:
        return (await hass.states())[TOTAL]["state"] not in ("unavailable", "unknown")

    # The battery gets a password while Dynamis runs.
    battery.lock()
    await asyncio.sleep(40)
    waiting = await forms()
    check("Dynamis asks for the password when the battery refuses it", ok=len(waiting) == 1)
    path = f"{flows}/flow/{waiting[0]['flow_id']}"
    step = await hass.post(path, {"password": "wrong"})
    check("a wrong password gives an error", ok=step["errors"] == {"base": "wrong_password"})
    step = await hass.post(path, {"password": battery.password})
    check("the right password is saved", ok=step.get("reason") == "reauth_successful")
    await asyncio.sleep(12)
    check("the sensors work with a password", ok=await is_reading())
    before = battery.refusals
    await asyncio.sleep(12)
    check("only the first request is refused", ok=battery.refusals == before)
    text = str(await hass.get(f"/api/diagnostics/config_entry/{entry_id}"))
    check("the diagnostics have no password", ok=battery.passwords[-1] not in text)

    # A battery that does not tell what to put in the hash, with another password, while Dynamis starts.
    battery.lock()
    battery.nonce = None
    await hass.post(f"{flows}/entry/{entry_id}/reload", {})
    await asyncio.sleep(3)
    waiting = await forms()
    check("Dynamis asks for the password at the start", ok=len(waiting) == 1)
    step = await hass.post(f"{flows}/flow/{waiting[0]['flow_id']}", {"password": battery.password})
    check("the other password is saved", ok=step.get("reason") == "reauth_successful")
    await asyncio.sleep(12)
    check("the sensors work when the client makes up the hash", ok=await is_reading())

    # The steps of a new address.
    step = await hass.post(f"{flows}/flow", {"handler": "dynamis", "entry_id": entry_id})
    step = await hass.post(f"{flows}/flow/{step['flow_id']}", {"address": f"127.0.0.1:{battery.port}"})
    check("a new address keeps the password", ok=step.get("reason") == "reconfigure_successful")
    await asyncio.sleep(12)
    battery.lock()
    step = await hass.post(f"{flows}/flow", {"handler": "dynamis", "entry_id": entry_id})
    path = f"{flows}/flow/{step['flow_id']}"
    step = await hass.post(path, {"address": f"localhost:{battery.port}"})
    check("a new address asks for the password", ok=step["step_id"] == "password")
    step = await hass.post(path, {"password": battery.password})
    check("the address and the password are changed", ok=step.get("reason") == "reconfigure_successful")
    await asyncio.sleep(12)
    check("the sensors work with both", ok=await is_reading())
    battery.password, battery.nonce = None, NONCE


async def check_sensors(hass: HomeAssistant, entry_id: str) -> None:
    """Check that every sensor has its own properties and a state, and that a restart changes nothing."""
    before: dict[tuple[str, str], dict[str, Any]] = {}
    for moment in ("after the setup", "after a restart"):
        registry = await hass.registry()
        states = await hass.states()
        wrong = {}
        for definition in (*SENSORS, *CALCULATED_SENSORS):
            item = registry.get(("dynamis", definition.unique_id))
            # There are two packs. The others get no sensors.
            if item is None or definition.pack > 2:
                if (item is None) != (definition.pack > 2):
                    wrong[definition.unique_id] = "missing" if item is None else "not installed"
                continue
            entity_id = f"sensor.{slugify(definition.name)}"
            name = shown(definition)
            if definition.unique_id == RENAMED:
                entity_id, name = "sensor.my_battery", "Indevolt API My battery"
            if (item["entity_id"], item["original_name"]) != (entity_id, name_of(definition)):
                wrong[definition.unique_id] = (item["entity_id"], item["original_name"])
            if not definition.is_on_by_default and not before:
                if item["disabled_by"] != "integration":
                    wrong[definition.unique_id] = "on"
                continue
            found = view(states.get(entity_id))
            texts = (definition.unit, definition.device_class, definition.state_class, name)
            if found.pop("state") in ("MISSING", "unavailable") or tuple(found.values()) != texts:
                wrong[definition.unique_id] = (found, texts)
        check(f"every sensor is right {moment}", wrong)
        check(f"no second sensors (_2) {moment}", [key for key in states if key.endswith("_2")])
        if before:
            check("a restart changes nothing of a sensor", [
                key for key, old in before.items() if any(old[name] != registry[key][name] for name in REGISTRY)
            ])  # fmt: skip
        else:
            # Turn the other sensors on, so the next checks cover them too.
            for item in registry.values():
                if item["platform"] == "dynamis" and item["disabled_by"]:
                    await hass.call("config/entity_registry/update", entity_id=item["entity_id"], disabled_by=None)
            # Their decimals are only there after they are loaded once.
            await hass.post(f"/api/config/config_entries/entry/{entry_id}/reload", {})
            await asyncio.sleep(10)
            before = {key: item for key, item in (await hass.registry()).items() if key[0] == "dynamis"}
            await hass.stop()
            await hass.start()
            await hass.renew()
            await asyncio.sleep(12)


async def check_packs(hass: HomeAssistant, battery: MockBattery, entry_id: str) -> None:
    """Add a battery pack, and take it away again. Its sensors stay until the user removes them."""
    options = "/api/config/config_entries/options/flow"
    pack = {9054: 50, 9058: 6.6, 9059: 3.3}
    third = {definition.unique_id for definition in (*SENSORS, *CALCULATED_SENSORS) if definition.pack == 3}

    async def refresh() -> set[str]:
        await hass.post("/api/services/button/press", {"entity_id": "button.dynamis_refresh_all_values"})
        await asyncio.sleep(12)
        return third & {key[1] for key in await hass.registry() if key[0] == "dynamis"}

    menu = await hass.post(options, {"handler": entry_id})
    check("there is nothing to remove", ok=menu.get("menu_options") == ["schedule", "calculated"])
    for moment in ("is added", "comes back"):
        battery.values |= pack
        found = await refresh()
        states = await hass.states()
        check(f"a pack that {moment} gets its device and its sensors",
              ok=found == third and view(states.get("sensor.indevolt_api_battery_pack_3_soc"))["state"] == "50"
              and "Indevolt API - Battery Pack 3" in await devices(hass, entry_id))  # fmt: skip
        for key in pack:
            del battery.values[key]
        await hass.post(f"/api/config/config_entries/entry/{entry_id}/reload", {})
        await asyncio.sleep(12)
        menu = await hass.post(options, {"handler": entry_id})
        check("the menu offers to remove unused sensors",
              ok=menu.get("menu_options") == ["schedule", "calculated", "cleanup"])  # fmt: skip
        path = f"{options}/{menu['flow_id']}"
        step = await hass.post(path, {"next_step_id": "cleanup"})
        check("the form names the packs", ok=step["description_placeholders"]
              == {"count": str(len(third)), "packs": "3, 4, 5"})  # fmt: skip
        await hass.post(path, {})
        await asyncio.sleep(12)
        kept = {key[1] for key in await hass.registry() if key[0] == "dynamis" and key[1].startswith("indevolt_api_")}
        wanted = {definition.unique_id for definition in (*SENSORS, *CALCULATED_SENSORS) if definition.pack <= 2}
        check("only the sensors of missing packs are removed", kept ^ wanted)


async def run(folder: Path) -> None:
    """Run all checks."""
    battery = MockBattery()
    battery.info = dict(INFO)
    battery.start()
    (folder / "custom_components").mkdir()
    shutil.copytree(ROOT / "custom_components/dynamis", folder / "custom_components/dynamis")
    (folder / "configuration.yaml").write_text(CONFIG)

    hass = HomeAssistant(folder)
    await hass.start()
    try:
        flow = await hass.post("/api/config/config_entries/flow", {"handler": "dynamis"})
        path = f"/api/config/config_entries/flow/{flow['flow_id']}"
        step = await hass.post(path, {"address": "not an address"})
        check("a wrong address gives an error", ok=step["errors"] == {"address": "invalid_address"})
        battery.status = 500
        step = await hass.post(path, {"address": f"127.0.0.1:{battery.port}"})
        check("a battery that does not answer gives an error", ok=step["errors"] == {"address": "cannot_connect"})
        battery.status = 200
        step = await hass.post(path, {"address": f"127.0.0.1:{battery.port}"})
        check("Dynamis is set up", ok=step["type"] == "create_entry")
        entry_id = step["result"]["entry_id"]
        await asyncio.sleep(12)
        check("the unique ID of the battery is its serial number", ok=await hass.unique_id() == battery.values[0])

        # A sensor that the user changed: its own entity ID, name, icon, and area.
        area = await hass.call("config/area_registry/create", name="Garage")
        await hass.call(
            "config/entity_registry/update",
            entity_id=f"sensor.{RENAMED}",
            new_entity_id="sensor.my_battery",
            name="My battery",
            icon="mdi:home-battery",
            area_id=area["area_id"],
        )
        await asyncio.sleep(2)
        await check_sensors(hass, entry_id)
        issues = (await hass.call("repairs/list_issues"))["issues"]
        # Home Assistant has issues of its own for this way of installing.
        check("no repair issues", [item["issue_id"] for item in issues if item["domain"] != "homeassistant"])

        result = await hass.get(f"/api/diagnostics/config_entry/{entry_id}")
        text = str(result["data"])
        private = ("TEST-", "127.0.0.1", INFO["mac"])
        check("the diagnostics have no address or serial number", ok=not any(word in text for word in private))
        check("the diagnostics have the model", ok=result["data"]["battery"]["model"] == "CMS-SF2000")

        # The card is a part of the integration.
        version = json.loads((ROOT / "custom_components/dynamis/manifest.json").read_text())["version"]
        url = f"/dynamis/dynamis_card.js?v={version}"
        check("the page of Home Assistant loads the card", ok=url in await hass.text("/"))
        built = (ROOT / "custom_components/dynamis/frontend/dynamis_card.js").read_text(encoding="utf-8")
        check("the card is the built file", ok=await hass.text(url) == built)

        await check_devices(hass, battery, entry_id)
        await hass.post("/api/services/logger/set_level", {"custom_components.dynamis.trace": "debug"})
        await check_packs(hass, battery, entry_id)
        await check_settings(hass, battery, entry_id)

        # Dynamis leaves a sensor of the user alone, also with the same unique ID.
        await hass.stop()
        (folder / "configuration.yaml").write_text(CONFIG + TEMPLATE)
        await hass.start()
        await hass.renew()
        await asyncio.sleep(12)
        registry = await hass.registry()
        states = await hass.states()
        both = [registry.get((platform, "indevolt_api_master_battery_power")) for platform in ("dynamis", "template")]
        check("a template sensor with the same unique ID stays next to the one of Dynamis",
              ok=[item and states[item["entity_id"]]["state"] for item in both] == ["-379.9", "12.5"])  # fmt: skip
    finally:
        await hass.stop()
        battery.stop()
    log = (folder / "output.txt").read_text()
    # Home Assistant warns about every integration that is not tested, and about all platforms when its language
    # changes.
    usual = ("has not been tested by", "Failed to load integration for translation", "The battery refuses the password")
    warnings = [line for line in log.splitlines() if "dynamis" in line and (" ERROR " in line or " WARNING " in line)]
    odd = [line for line in warnings if not any(text in line for text in usual)]
    check("no warnings of Dynamis in the log", odd)
    lines = [line for line in log.splitlines() if "[custom_components.dynamis" in line]
    traces = [line for line in lines if " TRACE " in line and "event=values" in line]
    reads = [line for line in lines if "event=read outcome=success" in line]
    check("trace shows the values", ok=any("6000:" in line for line in traces))
    check("trace is off until it is asked", ok=0 < len(traces) < len(reads))
    check(
        "the debug log has the schedule", ok=any("event=schedule outcome=success group=fast" in line for line in lines)
    )
    told = [any(" INFO " in line and f"event={event} " in line for line in lines) for event in ("start", "stop")]
    check("the log tells that Dynamis starts and stops", ok=all(told))
    private = ("TEST-", "127.0.0.1", INFO["mac"], *battery.passwords)
    check("the debug log has no address, serial number, or password",
          [line for line in lines if any(word in line for word in private)])  # fmt: skip


def main() -> None:
    """Run the test in a temporary folder."""
    folder = Path(tempfile.mkdtemp(prefix="dynamis_"))
    asyncio.run(run(folder))
    print(f"\n{sum(results)} of {len(results)} checks passed. Configuration folder: {folder}")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
