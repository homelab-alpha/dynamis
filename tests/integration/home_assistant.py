#!/usr/bin/env python3

# Filename:    home_assistant.py
# Author:      Homelab-Alpha
# Date:        2026-12-29
# Version:     1.0.0

# Description: Tests the integration in a real Home Assistant with a simulated
#              battery. It starts Home Assistant with the RESTful sensors, adds
#              Dynamis next to them with temporary names, compares all sensors,
#              removes the RESTful files, and lets Dynamis take over. After that
#              every sensor must have the same entity ID, name, unit, classes,
#              icon, state, history, and statistics as before.
#
#              Run it by hand before a change of the integration is merged. It
#              needs a Python environment with Home Assistant, the recorder and
#              the frontend (`pip install homeassistant==<version>`), port 8123,
#              and about 15 minutes, because Home Assistant makes the statistics
#              every 5 minutes.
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

from mock_battery import MockBattery  # noqa: E402

from custom_components.dynamis.sensor_definitions import SENSORS  # noqa: E402

BASE = "http://127.0.0.1:8123"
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
REST = "rest: !include_dir_merge_list rest/indevolt-api\n"
ATTRIBUTES = ("unit_of_measurement", "device_class", "state_class", "icon", "friendly_name")
REGISTRY = ("entity_id", "unique_id", "name", "icon", "area_id", "original_name", "original_icon", "disabled_by", "id")
RENAMED = "indevolt_api_battery_soc_total"
TOTAL = "sensor.indevolt_api_pv_generation_total_kwh"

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

    async def start(self) -> None:
        """Start, and wait until everything is loaded."""
        hass = Path(sys.executable).parent / "hass"
        self._log = (self.folder / "output.txt").open("a")
        self._process = subprocess.Popen([hass, "-c", self.folder], stdout=self._log, stderr=self._log)
        self._session = aiohttp.ClientSession()
        for _ in range(240):
            try:
                async with self._session.get(f"{BASE}/api/onboarding") as response:
                    if response.status == 200:
                        break
            except aiohttp.ClientError:
                pass
            await asyncio.sleep(1)
        if not self.token:
            await self._onboard()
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

    async def renew(self) -> None:
        """Get a new token, because a token is valid for half an hour."""
        async with self._session.post(f"{BASE}/auth/token", data=self._refresh) as response:
            self.token = (await response.json())["access_token"]

    async def get(self, path: str) -> Any:
        """Read from the REST API of Home Assistant."""
        async with self._session.get(BASE + path, headers={"Authorization": f"Bearer {self.token}"}) as response:
            return await response.json()

    async def post(self, path: str, data: dict[str, Any]) -> Any:
        """Send to the REST API of Home Assistant."""
        headers = {"Authorization": f"Bearer {self.token}"}
        async with self._session.post(BASE + path, headers=headers, json=data) as response:
            return await response.json()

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
    return await hass.call(
        "recorder/statistics_during_period",
        start_time=start.isoformat(),
        end_time=end.isoformat(),
        statistic_ids=entity_ids,
        period=period,
        types=["sum", "state", "mean", "min", "max"],
    )


async def wait_for_statistics() -> None:
    """Wait until Home Assistant has made the next statistics of 5 minutes."""
    seconds = 300 - time.time() % 300 + 25
    print(f"      waiting {seconds:.0f} s for the statistics", flush=True)
    await asyncio.sleep(seconds)


async def run(folder: Path, *, quick: bool) -> None:
    """Run all checks."""
    battery = MockBattery()
    battery.start()
    (folder / "custom_components").mkdir()
    shutil.copytree(ROOT / "custom_components/dynamis", folder / "custom_components/dynamis")
    shutil.copytree(ROOT / "config/rest", folder / "rest")
    (folder / "secrets.yaml").write_text(f'indevolt_api_resource: "{battery.address}"\n')
    (folder / "configuration.yaml").write_text(CONFIG + REST)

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
        step = await hass.post(path, {"address": f"127.0.0.1:{battery.port}"})
        check("the form finds the RESTful sensors", ok=step.get("step_id") == "existing"
              and step["description_placeholders"]["count"] == str(len(SENSORS)))  # fmt: skip
        step = await hass.post(path, {"mode": "normal"})
        check("no takeover while the files are there", ok=step.get("errors") == {"base": "restful_in_config"})
        step = await hass.post(path, {"mode": "test"})
        check("Dynamis is set up with temporary names", ok=step["type"] == "create_entry")
        entry_id = step["result"]["entry_id"]
        await asyncio.sleep(12)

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
            expected = "Dynamis Test - " + definition.name.removeprefix("Indevolt API - ")
            if test.pop("friendly_name") != expected:
                differences[definition.unique_id] = "friendly_name"
            restful.pop("friendly_name")
            if definition.unique_id == RENAMED:
                restful["icon"] = test["icon"]
            if test != restful:
                differences[definition.unique_id] = (restful, test)
        check(f"{count} sensors give the same as the RESTful sensors", differences)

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
        (folder / "configuration.yaml").write_text(CONFIG)
        shutil.rmtree(folder / "rest")
        menu = await hass.post("/api/config/config_entries/options/flow", {"handler": entry_id})
        check("the menu offers the takeover", ok=menu.get("menu_options") == ["schedule", "takeover"])
        path = f"/api/config/config_entries/options/flow/{menu['flow_id']}"
        await hass.post(path, {"next_step_id": "takeover"})
        step = await hass.post(path, {})
        check("no takeover before the restart", ok=step.get("errors") == {"base": "restart_first"})

        await hass.stop()
        # A backup with the RESTful files, to go back to at the end.
        backup = folder.with_name(folder.name + "_backup")
        shutil.copytree(folder, backup)
        shutil.copytree(ROOT / "config/rest", backup / "rest")
        (backup / "configuration.yaml").write_text(CONFIG + REST)
        battery.values[1505] = 121.25
        await hass.start()
        await hass.renew()
        states = await hass.states()
        check("the RESTful sensors wait for the takeover",
              {key: states[key]["state"] for key in ids if key in states and states[key]["state"] != "unavailable"})  # fmt: skip
        menu = await hass.post("/api/config/config_entries/options/flow", {"handler": entry_id})
        path = f"/api/config/config_entries/options/flow/{menu['flow_id']}"
        await hass.post(path, {"next_step_id": "takeover"})
        step = await hass.post(path, {})
        check("the takeover starts", ok=step["type"] == "create_entry")
        await asyncio.sleep(12)

        for moment in ("after the takeover", "after another restart"):
            after = await hass.registry()
            states = await hass.states()
            differences = {}
            for definition in SENSORS:
                old = before["rest", definition.unique_id]
                new = after.get(("dynamis", definition.unique_id), {})
                changed = {name: (old[name], new.get(name)) for name in REGISTRY if old[name] != new.get(name)}
                if old["options"] != new.get("options"):
                    changed["options"] = (old["options"], new.get("options"))
                old_view, new_view = view(before_states[old["entity_id"]]), view(states.get(old["entity_id"]))
                if definition.key == 1505:
                    old_view["state"] = "121.25"
                if old_view != new_view:
                    changed["state"] = (old_view, new_view)
                if changed:
                    differences[definition.unique_id] = changed
            check(f"all {len(SENSORS)} sensors are the same {moment}", differences)
            check(f"no RESTful or test sensor is left {moment}",
                  [key for key in after if key[0] == "rest" or key[1].startswith("dynamis_test_")])  # fmt: skip
            check(f"no second sensors (_2) {moment}", [key for key in states if key.endswith("_2")])
            if moment == "after the takeover":
                await hass.stop()
                await hass.start()
                await hass.renew()
                await asyncio.sleep(12)

        new_history = await history(hass, ids, start, end)
        check("the history is the same", [key for key in ids if old_history.get(key) != new_history.get(key)])
        check("there is history for every sensor with a value", ok=len(old_history) >= count)
        new_statistics = await statistics(hass, ids, end - timedelta(days=3), end, "hour")
        check("the old statistics are the same",
              [key for key in old_statistics if old_statistics[key] != new_statistics.get(key)])  # fmt: skip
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
        check("the diagnostics have no address or serial number", ok="TEST-" not in text and "127.0.0.1" not in text)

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
    odd = [line for line in log.splitlines()
           if (" ERROR " in line or " WARNING " in line) and "dynamis" in line and "has not been tested by" not in line]  # fmt: skip
    check("no warnings of Dynamis in the log", odd)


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
