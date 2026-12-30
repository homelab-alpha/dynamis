#!/usr/bin/env python3

# Filename:    home_assistant.py
# Author:      Homelab-Alpha
# Date:        2026-12-29
# Version:     1.0.0

# Description: Tests the integration in a real Home Assistant with a simulated
#              battery. It starts Home Assistant with the RESTful sensors, adds
#              Dynamis next to them with temporary names, compares all sensors,
#              removes the RESTful sensors from the configuration, and lets Dynamis
#              take over. After that every sensor must have the same entity ID,
#              unit, classes, state, history, and statistics as before. Its name
#              has the name of its device, and it has the icon of Dynamis. It
#              does the same with the template sensors, which Dynamis calculates.
#
#              Run it by hand before a change of the integration is merged. It
#              needs a Python environment with Home Assistant (`pip install -r
#              tests/integration/requirements.txt`), port 8123, and about 15
#              minutes, because Home Assistant makes the statistics every 5
#              minutes. The workflow smoke_test.yml runs it with --quick.
#
#              With COVERAGE_FILE in the environment it measures the coverage of
#              the integration; see check_coverage.py.
#
# Usage:
#   <environment>/bin/python tests/integration/home_assistant.py
#
# Options:
#   --quick    Do not wait for the statistics. Checks everything else.

from __future__ import annotations

import argparse
import asyncio
from datetime import UTC, datetime, timedelta
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
from typing import Any

import aiohttp

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT), str(Path(__file__).resolve().parent)]

from mock_battery import INFO, VALUES, MockBattery  # noqa: E402
from old_templates import TEMPLATES, template_config  # noqa: E402
from restful import restful_config  # noqa: E402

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
REST = "rest: !include restful.yaml\n"
TEMPLATE = "template: !include templates.yaml\n"
ATTRIBUTES = ("unit_of_measurement", "device_class", "state_class", "friendly_name")
REGISTRY = ("entity_id", "unique_id", "name", "icon", "area_id", "disabled_by", "id")
RENAMED = "indevolt_api_battery_soc_total"
TOTAL = "sensor.indevolt_api_pv_generation_total_kwh"
# A sensor that v0.11.0 removed.
REMOVED = "indevolt_api_battery_packs_voltage"
# An integration that keeps Home Assistant starting for a while.
SLOW_START = "slow_start"
SLOW_START_CODE = """
import asyncio

async def async_setup(hass, config):
    await asyncio.sleep(25)
    return True
"""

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
# The decimals that Home Assistant chooses for the classes that the RESTful sensors do not have.
CLASS_DECIMALS = {"apparent_power": 0, "reactive_power": 0, "energy_storage": 2}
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


def shown(definition: Any, prefix: str = "Indevolt API", language: str = "en") -> str:
    """Return the name with the name of the device."""
    device = "" if definition.part == "system" else f" - {PARTS[definition.part].name}"
    return f"{prefix}{device} {name_of(definition, language)}"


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


async def history(hass: HomeAssistant, entity_ids: list[str], start: datetime, end: datetime) -> dict[str, Any]:
    """Return the states of a period."""
    return await hass.call(
        "history/history_during_period",
        start_time=start.isoformat(),
        end_time=end.isoformat(),
        entity_ids=entity_ids,
        minimal_response=True,
        no_attributes=True,
        significant_changes_only=False,
    )


async def statistics(hass: HomeAssistant, entity_ids: list[str], start: datetime, end: datetime, period: str) -> Any:
    """Return the statistics of a period."""
    result = await hass.call(
        "recorder/statistics_during_period",
        start_time=start.isoformat(),
        end_time=end.isoformat(),
        statistic_ids=entity_ids,
        period=period,
        types=["sum", "state", "mean", "min", "max"],
    )
    # Home Assistant adds empty fields when it has made the first statistics of a sensor.
    return {
        entity_id: [{name: value for name, value in row.items() if value is not None} for row in rows]
        for entity_id, rows in result.items()
    }


async def wait_for_statistics() -> None:
    """Wait until Home Assistant has made the next statistics of 5 minutes."""
    seconds = 300 - time.time() % 300 + 25
    print(f"      waiting {seconds:.0f} s for the statistics", flush=True)
    await asyncio.sleep(seconds)


async def change_options(hass: HomeAssistant, entry_id: str, form: str, options: dict[str, Any]) -> None:
    """Fill in a form of the settings, and wait until Dynamis is loaded again."""
    path = "/api/config/config_entries/options/flow"
    menu = await hass.post(path, {"handler": entry_id})
    await hass.post(f"{path}/{menu['flow_id']}", {"next_step_id": form})
    await hass.post(f"{path}/{menu['flow_id']}", options)
    await asyncio.sleep(10)


async def template_issue(hass: HomeAssistant) -> str | None:
    """Return the number of sensors in the issue about the template sensors, or None without the issue."""
    issues = (await hass.call("repairs/list_issues"))["issues"]
    found = next((item for item in issues if item["issue_id"] == "template_sensors"), None)
    return found and found["translation_placeholders"]["count"]


async def check_waiting(hass: HomeAssistant, folder: Path, entry_id: str) -> None:
    """Check that the template sensors stay as they are, until they are gone from the configuration."""
    for moment in ("in the configuration", "loaded"):
        registry = await hass.registry()
        ids = [sensor["unique_id"] for sensor in TEMPLATES]
        check(f"Dynamis adds no second sensor while the templates are {moment}",
              [key for key in ids if ("template", key) not in registry or ("dynamis", key) in registry])  # fmt: skip
        check(f"an issue tells about the templates that are {moment}",
              ok=await template_issue(hass) == str(len(TEMPLATES)))  # fmt: skip
        if moment == "in the configuration":
            (folder / "configuration.yaml").write_text("sensor: [")
            await hass.post(f"/api/config/config_entries/entry/{entry_id}/reload", {})
            await asyncio.sleep(10)
            check("the templates stay when the configuration has an error",
                  ok=await template_issue(hass) == str(len(TEMPLATES)))  # fmt: skip
            (folder / "configuration.yaml").write_text(CONFIG)
            (folder / "templates.yaml").unlink()
            await hass.post(f"/api/config/config_entries/entry/{entry_id}/reload", {})
            await asyncio.sleep(10)


def add_removed_sensor(folder: Path) -> None:
    """Add a sensor of an earlier version to the registry, while Home Assistant does not run."""
    path = folder / ".storage/core.entity_registry"
    registry = json.loads(path.read_text())
    entities = registry["data"]["entities"]
    usual = next(item for item in entities if item["platform"] == "dynamis" and item["unique_id"] == RENAMED)
    entities.append(usual | {"id": "0" * 32, "unique_id": REMOVED, "entity_id": f"sensor.{REMOVED}"})
    path.write_text(json.dumps(registry))


def add_slow_start(folder: Path) -> None:
    """Add an integration that keeps Home Assistant starting."""
    path = folder / "custom_components" / SLOW_START
    path.mkdir()
    (path / "__init__.py").write_text(SLOW_START_CODE)
    manifest = {"domain": SLOW_START, "name": "Slow Start", "version": "1.0.0", "codeowners": [], "requirements": []}
    manifest |= {"documentation": "https://example.com", "iot_class": "calculated"}
    (path / "manifest.json").write_text(json.dumps(manifest))


async def check_templates(hass: HomeAssistant, before: dict[tuple[str, str], dict[str, Any]], start: datetime) -> None:
    """Check that Dynamis has the template sensors, with everything that belongs to them."""
    registry = await hass.registry()
    states = await hass.states()
    differences = {}
    for definition in CALCULATED_SENSORS:
        old = before.get(("template", definition.unique_id))
        if old is None:
            continue
        new = registry.get(("dynamis", definition.unique_id), {})
        state = view(states.get(old["entity_id"]))
        changed = {name: (old[name], new.get(name)) for name in REGISTRY if old[name] != new.get(name)}
        texts = (definition.unit, definition.device_class, definition.state_class, shown(definition))
        changed |= {name: (text, state.get(name)) for name, text in zip(ATTRIBUTES, texts, strict=True)
                    if text != state.get(name)}  # fmt: skip
        if state["state"] in ("MISSING", "unavailable", "An old text", "12.5"):
            changed["state"] = state["state"]
        if changed:
            differences[definition.unique_id] = changed
    check(f"Dynamis has all {len(TEMPLATES)} template sensors", differences)
    check("no template sensor is left", [key for key in registry if key[0] == "template"])
    check("the issue about the templates is gone", ok=await template_issue(hass) is None)
    ids = [f"sensor.indevolt_api_{name}" for name in ("master_battery_power", "battery_completion_time")]
    past = await history(hass, ids, start, datetime.now(UTC))
    lost = {key: past.get(key) for key, old in zip(ids, ("12.5", "An old text"), strict=True)
            if old not in (found := [row["s"] for row in past.get(key, [])]) or found[-1] == old}  # fmt: skip
    check("the template sensors have their old history, and it goes on", lost)


async def check_settings(hass: HomeAssistant, battery: MockBattery, entry_id: str) -> None:
    """Change the time schedule and the address, let the battery fail at the start, and add Dynamis again."""
    flows = "/api/config/config_entries"
    schedule = {"fast_seconds": 7, "normal_seconds": 90, "slow_minutes": 30}
    await change_options(hass, entry_id, "schedule", schedule)
    result = (await hass.get(f"/api/diagnostics/config_entry/{entry_id}"))["data"]
    check("the time schedule is changed", ok=result["options"] == schedule and {7, 90, 1800} == {item["interval"] for item in result["requests"]})  # fmt: skip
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
    step = await hass.post(path, {"address": f"localhost:{battery.port}"})
    check("the address is changed", ok=step.get("reason") == "reconfigure_successful")
    await asyncio.sleep(10)
    sensors = {key: item["entity_id"] for key, item in (await hass.registry()).items() if key[0] == "dynamis"}
    check("the sensors stay with a new address", ok=("dynamis", TOTAL.removeprefix("sensor.")) in sensors
          and (await hass.states())[TOTAL]["state"] != "unavailable")  # fmt: skip

    # A value that a sensor with a unit cannot show.
    for odd in ("abc", True):
        usual, battery.values[6000] = battery.values[6000], odd
        await hass.post("/api/services/button/press", {"entity_id": "button.dynamis_refresh_all_values"})
        await asyncio.sleep(10)
        state = (await hass.states())["sensor.indevolt_api_battery_power"]["state"]
        battery.values[6000] = usual
        check(f"a power of {odd!r} is unknown", ok=state == "unknown")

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
    step = await hass.post(f"{flows}/flow/{step['flow_id']}", {"address": f"127.0.0.1:{battery.port}"})
    check("without old sensors there is no question", ok=step["type"] == "create_entry")
    await asyncio.sleep(10)
    check("the new sensors have the usual entity IDs", ok=(await hass.states())[TOTAL]["state"] != "unavailable")


async def run(folder: Path, *, quick: bool) -> None:
    """Run all checks."""
    battery = MockBattery()
    battery.info = dict(INFO)
    battery.start()
    (folder / "custom_components").mkdir()
    shutil.copytree(ROOT / "custom_components/dynamis", folder / "custom_components/dynamis")
    (folder / "restful.yaml").write_text(restful_config(battery.address))
    (folder / "templates.yaml").write_text(template_config())
    (folder / "configuration.yaml").write_text(CONFIG + REST + TEMPLATE)

    hass = HomeAssistant(folder)
    await hass.start()
    try:
        await asyncio.sleep(15)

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
        # A total with old statistics.
        now = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)
        await hass.call(
            "recorder/import_statistics",
            metadata={
                "has_mean": False, "mean_type": 0, "has_sum": True, "name": None, "source": "recorder",
                "statistic_id": TOTAL, "unit_of_measurement": "kWh", "unit_class": "energy",
            },
            stats=[
                {"start": (now - timedelta(hours=hour)).isoformat(), "state": 120.25 - hour, "sum": 100.25 - hour}
                for hour in range(48, 0, -1)
            ],
        )  # fmt: skip

        # Dynamis next to the RESTful sensors.
        flow = await hass.post("/api/config/config_entries/flow", {"handler": "dynamis"})
        path = f"/api/config/config_entries/flow/{flow['flow_id']}"
        step = await hass.post(path, {"address": "not an address"})
        check("a wrong address gives an error", ok=step["errors"] == {"address": "invalid_address"})
        battery.status = 500
        step = await hass.post(path, {"address": f"127.0.0.1:{battery.port}"})
        check("a battery that does not answer gives an error", ok=step["errors"] == {"address": "cannot_connect"})
        battery.status = 200
        step = await hass.post(path, {"address": f"127.0.0.1:{battery.port}"})
        check("the form finds the RESTful sensors", ok=step.get("step_id") == "existing"
              and step["description_placeholders"]["count"] == str(len(SENSORS)))  # fmt: skip
        (folder / "configuration.yaml").write_text("sensor: [")
        step = await hass.post(path, {"mode": "normal"})
        check("no takeover with an error in the configuration", ok=step.get("errors") == {"base": "config_invalid"})
        (folder / "configuration.yaml").write_text(CONFIG + REST + TEMPLATE)
        step = await hass.post(path, {"mode": "normal"})
        check("no takeover while the files are there", ok=step.get("errors") == {"base": "restful_in_config"})
        step = await hass.post(path, {"mode": "test"})
        check("Dynamis is set up with temporary names", ok=step["type"] == "create_entry")
        entry_id = step["result"]["entry_id"]
        await asyncio.sleep(12)
        check("the unique ID of the battery is its serial number", ok=await hass.unique_id() == battery.values[0])

        states = await hass.states()
        before = await hass.registry()
        differences = {}
        count = 0
        for definition in SENSORS:
            restful = view(states.get(before["rest", definition.unique_id]["entity_id"]))
            test_id = "dynamis_test_" + definition.unique_id.removeprefix("indevolt_api_")
            if ("dynamis", test_id) not in before:
                if not definition.pack or restful["state"] != "unavailable":
                    differences[definition.unique_id] = "missing"
                continue
            count += 1
            test = view(states.get(before["dynamis", test_id]["entity_id"]))
            if test.pop("friendly_name") != shown(definition, "Dynamis Test"):
                differences[definition.unique_id] = "friendly_name"
            restful.pop("friendly_name")
            # The RESTful sensors do not have every class.
            restful["device_class"] = definition.device_class
            if test != restful:
                differences[definition.unique_id] = (restful, test)
        check(f"{count} sensors give the same as the RESTful sensors", differences)
        test_ids = {f"dynamis_test_{sensor['unique_id'].removeprefix('indevolt_api_')}" for sensor in TEMPLATES}
        check("the calculated sensors have temporary names too", {("dynamis", key) for key in test_ids} - set(before))
        check("the test has no issue about the template sensors", ok=await template_issue(hass) is None)

        if not quick:
            await wait_for_statistics()
        before = await hass.registry()
        before_states = await hass.states()
        end = datetime.now(UTC)
        start = end - timedelta(hours=1)
        ids = [before["rest", definition.unique_id]["entity_id"] for definition in SENSORS]
        old_history = await history(hass, ids, start, end)
        old_statistics = await statistics(hass, ids, end - timedelta(days=3), end, "hour")
        old_short = await statistics(hass, ids, start, end, "5minute")

        # The files are gone, but Home Assistant is not restarted yet.
        (folder / "configuration.yaml").write_text(CONFIG + TEMPLATE)
        (folder / "restful.yaml").unlink()
        menu = await hass.post("/api/config/config_entries/options/flow", {"handler": entry_id})
        check("the menu offers the takeover", ok=menu.get("menu_options") == ["schedule", "calculated", "takeover"])
        path = f"/api/config/config_entries/options/flow/{menu['flow_id']}"
        await hass.post(path, {"next_step_id": "takeover"})
        step = await hass.post(path, {})
        check("no takeover before the restart", ok=step.get("errors") == {"base": "restart_first"})

        await hass.stop()
        # A backup with the RESTful files, to go back to at the end.
        backup = folder.with_name(folder.name + "_backup")
        shutil.copytree(folder, backup)
        (backup / "restful.yaml").write_text(restful_config(battery.address))
        (backup / "configuration.yaml").write_text(CONFIG + REST + TEMPLATE)
        battery.values[1505] = 121.25
        add_slow_start(folder)
        (folder / "configuration.yaml").write_text(CONFIG + TEMPLATE + f"{SLOW_START}:\n")
        await hass.start(wait=False)
        await hass.renew()
        menu = {}
        for _ in range(20):
            menu = await hass.post("/api/config/config_entries/options/flow", {"handler": entry_id})
            if "flow_id" in menu:
                break
            await asyncio.sleep(1)
        path = f"/api/config/config_entries/options/flow/{menu['flow_id']}"
        await hass.post(path, {"next_step_id": "takeover"})
        step = await hass.post(path, {})
        check("no takeover while Home Assistant starts", ok=step.get("errors") == {"base": "still_starting"})
        (folder / "configuration.yaml").write_text(CONFIG + TEMPLATE)
        await hass.wait_until_running()
        states = await hass.states()
        check("the RESTful sensors wait for the takeover",
              {key: states[key]["state"] for key in ids if key in states and states[key]["state"] != "unavailable"})  # fmt: skip
        step = await hass.post(path, {})
        check("the takeover starts, with the form that gave an error", ok=step["type"] == "create_entry")
        await asyncio.sleep(12)

        for moment in ("after the takeover", "after another restart"):
            after = await hass.registry()
            states = await hass.states()
            differences = {}
            for definition in SENSORS:
                old = before["rest", definition.unique_id]
                new = after.get(("dynamis", definition.unique_id), {})
                names = (name_of(definition), new.get("original_name"))
                changed = {} if names[0] == names[1] else {"original_name": names}
                changed |= {name: (old[name], new.get(name)) for name in REGISTRY if old[name] != new.get(name)}
                options = old["options"]
                decimals = CLASS_DECIMALS.get(definition.device_class, definition.decimals)
                if decimals is not None:
                    options = options | {"sensor": {"suggested_display_precision": decimals}}
                if options != new.get("options"):
                    changed["options"] = (options, new.get("options"))
                old_view, new_view = view(before_states[old["entity_id"]]), view(states.get(old["entity_id"]))
                if definition.key == 1505:
                    old_view["state"] = "121.25"
                old_view["friendly_name"] = shown(definition)
                old_view["device_class"] = definition.device_class
                if definition.unique_id == RENAMED:
                    old_view["friendly_name"] = "Indevolt API My battery"
                if old_view != new_view:
                    changed["state"] = (old_view, new_view)
                if changed:
                    differences[definition.unique_id] = changed
            check(f"all {len(SENSORS)} sensors are the same {moment}", differences)
            check(f"no RESTful or test sensor is left {moment}",
                  [key for key in after if key[0] == "rest" or key[1].startswith("dynamis_test_")])  # fmt: skip
            check(f"no second sensors (_2) {moment}", [key for key in states if key.endswith("_2")])
            if moment == "after the takeover":
                await check_waiting(hass, folder, entry_id)
                await hass.stop()
                add_removed_sensor(folder)
                await hass.start()
                await hass.renew()
                await asyncio.sleep(12)
                check("a sensor of an earlier version is removed",
                      ok=("dynamis", REMOVED) not in await hass.registry())  # fmt: skip

        await check_templates(hass, before, start)
        new_history = await history(hass, ids, start, end)
        check("the history is the same", [key for key in ids if old_history.get(key) != new_history.get(key)])
        check("there is history for every sensor with a value", ok=len(old_history) >= count)
        new_statistics = await statistics(hass, ids, end - timedelta(days=3), end, "hour")
        # Home Assistant adds a value when the test runs past the hour.
        check("the old statistics are the same",
              [key for key, old in old_statistics.items() if new_statistics.get(key, [])[: len(old)] != old])  # fmt: skip
        check("the total has its old statistics", ok=len(new_statistics.get(TOTAL, [])) >= 48)
        if not quick:
            await wait_for_statistics()
            new_short = await statistics(hass, ids, start, datetime.now(UTC), "5minute")
            check("the short statistics are the same",
                  [key for key in old_short if new_short[key][: len(old_short[key])] != old_short[key]])  # fmt: skip
            check("the statistics go on for every sensor",
                  [key for key in old_short if len(new_short[key]) <= len(old_short[key])])  # fmt: skip
            growth = new_short[TOTAL][-1]["sum"] - old_short[TOTAL][-1]["sum"]
            check("the total goes on without a jump", ok=abs(growth - 1.0) < 0.001)
            print(f"      the sum of the total grew by {growth} kWh, the battery by 1.0 kWh")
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
        await hass.call("lovelace/resources/create", res_type="module", url="/local/dynamis_card.js")
        await hass.post(f"/api/config/config_entries/entry/{entry_id}/reload", {})
        await asyncio.sleep(8)
        issues = (await hass.call("repairs/list_issues"))["issues"]
        check("an old card gives a repair issue", ok="old_card" in [item["issue_id"] for item in issues])
        old = next(item for item in await hass.call("lovelace/resources"))
        await hass.call("lovelace/resources/delete", resource_id=old["id"])
        await hass.post(f"/api/config/config_entries/entry/{entry_id}/reload", {})
        await asyncio.sleep(8)
        issues = (await hass.call("repairs/list_issues"))["issues"]
        check("the issue is gone without the old card", ok="old_card" not in [item["issue_id"] for item in issues])

        # Remove the sensors of the packs that are not installed.
        menu = await hass.post("/api/config/config_entries/options/flow", {"handler": entry_id})
        check(
            "the menu offers to remove unused sensors",
            ok=menu.get("menu_options") == ["schedule", "calculated", "cleanup"],
        )
        path = f"/api/config/config_entries/options/flow/{menu['flow_id']}"
        step = await hass.post(path, {"next_step_id": "cleanup"})
        unused = [definition for definition in SENSORS if definition.pack > 2]
        check("the form names the packs", ok=step["description_placeholders"] == {"count": str(len(unused)), "packs": "3, 4, 5"})  # fmt: skip
        await hass.post(path, {})
        await asyncio.sleep(12)
        registry = await hass.registry()
        kept = {key[1] for key in registry if key[0] == "dynamis" and key[1].startswith("indevolt_api_")}
        check("only the sensors of missing packs are removed",
              kept ^ {definition.unique_id for definition in (*SENSORS, *CALCULATED_SENSORS) if definition.pack <= 2})  # fmt: skip
        await check_devices(hass, battery, entry_id)
        menu = await hass.post("/api/config/config_entries/options/flow", {"handler": entry_id})
        check("there is nothing to remove any more", ok=menu.get("menu_options") == ["schedule", "calculated"])
        battery.values |= {9054: 50, 9058: 6.6, 9059: 3.3}
        await hass.post("/api/services/logger/set_level", {"custom_components.dynamis.trace": "debug"})
        await hass.post("/api/services/button/press", {"entity_id": "button.dynamis_refresh_all_values"})
        await asyncio.sleep(12)
        states = await hass.states()
        check("a pack that is added later gets its sensors back",
              ok=view(states.get("sensor.indevolt_api_battery_pack_3_soc"))["state"] == "50"
              and "Indevolt API - Battery Pack 3" in await devices(hass, entry_id)
              and "sensor.indevolt_api_battery_pack_3_power" in states)  # fmt: skip
        for key in (9054, 9058, 9059):
            del battery.values[key]

        await check_settings(hass, battery, entry_id)

        # RESTful sensors and template sensors that come back, while Dynamis has its own.
        await hass.stop()
        (folder / "restful.yaml").write_text(restful_config(battery.address))
        (folder / "templates.yaml").write_text(template_config())
        (folder / "configuration.yaml").write_text(CONFIG + REST + TEMPLATE)
        await hass.start()
        await hass.renew()
        await asyncio.sleep(12)
        states = await hass.states()
        both = [f"sensor.indevolt_api_master_battery_power{suffix}" for suffix in ("", "_2")]
        check("Dynamis keeps its own sensors when template sensors come back",
              ok=[states.get(key, {}).get("state") for key in both] == ["-379.9", "12.5"]
              and await template_issue(hass) is None)  # fmt: skip

        registry = await hass.registry()
        check("Dynamis keeps its own sensors when RESTful sensors come back",
              [key for key in ("battery_power", "battery_soc_total")
               if not {("rest", f"indevolt_api_{key}"), ("dynamis", f"indevolt_api_{key}")} <= set(registry)])  # fmt: skip

        # Back to the backup.
        await hass.stop()
        hass.folder = backup
        await hass.start()
        await hass.renew()
        await asyncio.sleep(12)
        restored = await hass.registry()
        states = await hass.states()
        differences = {}
        for definition in SENSORS:
            old = before["rest", definition.unique_id]
            new = restored.get(("rest", definition.unique_id), {})
            old_view, new_view = view(before_states[old["entity_id"]]), view(states.get(old["entity_id"]))
            if definition.key == 1505:
                old_view["state"] = "121.25"
            if old["entity_id"] != new.get("entity_id") or old_view != new_view:
                differences[definition.unique_id] = (old_view, new_view)
        check(f"all {len(SENSORS)} RESTful sensors are back with the backup", differences)
        old_history = await history(hass, ids, start, end)
        check(
            "the history is back with the backup", [key for key in ids if old_history.get(key) != new_history.get(key)]
        )
    finally:
        await hass.stop()
        battery.stop()
    log = (folder / "output.txt").read_text()
    # Home Assistant warns about every integration that is not tested, and about all platforms when its language changes.
    usual = ("has not been tested by", "Failed to load integration for translation", "it is still in use")
    odd = [line for line in log.splitlines()
           if (" ERROR " in line or " WARNING " in line) and "dynamis" in line and not any(text in line for text in usual)]  # fmt: skip
    check("no warnings of Dynamis in the log", odd)
    lines = [line for line in log.splitlines() if "[custom_components.dynamis" in line]
    traces = [line for line in lines if " TRACE " in line and "event=values" in line]
    reads = [line for line in lines if "event=read outcome=success" in line]
    check("the log tells which sensors are still in use", ok=any(usual[2] in line for line in lines))
    check("trace shows the values", ok=any("6000:" in line for line in traces))
    check("trace is off until it is asked", ok=0 < len(traces) < len(reads))
    check(
        "the debug log has the schedule", ok=any("event=schedule outcome=success group=fast" in line for line in lines)
    )
    check("the log tells that Dynamis starts and stops",
          ok=all(any(" INFO " in line and f"event={event} " in line for line in lines) for event in ("start", "stop")))  # fmt: skip
    check("the debug log has no address or serial number",
          [line for line in lines if any(word in line for word in ("TEST-", "127.0.0.1", INFO["mac"]))])  # fmt: skip


def main() -> None:
    """Run the test in a temporary folder."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--quick", action="store_true", help="do not wait for the statistics")
    quick = parser.parse_args().quick
    folder = Path(tempfile.mkdtemp(prefix="dynamis_"))
    asyncio.run(run(folder, quick=quick))
    print(f"\n{sum(results)} of {len(results)} checks passed. Configuration folder: {folder}")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
