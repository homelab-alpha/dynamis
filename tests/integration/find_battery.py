#!/usr/bin/env python3

# Filename:    find_battery.py
# Author:      Homelab-Alpha
# Date:        2026-12-29
# Version:     1.0.0

# Description: Tests in a real Home Assistant if Dynamis finds the battery in
#              the network. A simulated battery reports itself with mDNS, as an
#              Indevolt battery does, at different addresses of this computer.
#
#              The workflow smoke_test.yml runs it. Run it by hand after a
#              change of the setup; it takes about five minutes. It needs the same
#              Python environment as home_assistant.py, the ports 8123 and 8080,
#              and Linux, because it uses the addresses 127.0.0.2 and higher.
#
# Usage:
#   <environment>/bin/python tests/integration/find_battery.py

from __future__ import annotations

import asyncio
from pathlib import Path
import shutil
import sys
import tempfile
from typing import Any

from home_assistant import CALCULATED_SENSORS, ROOT, SENSORS, HomeAssistant, check, results
from mock_battery import MockBattery
from zeroconf import IPVersion
from zeroconf.asyncio import AsyncServiceInfo, AsyncZeroconf

CONFIG = """
frontend:
config:
zeroconf:
logger:
  logs:
    custom_components.dynamis: debug
"""
KIND = "_http._tcp.local."
FLOWS = "/api/config/config_entries"
STATE = "sensor.indevolt_api_battery_soc_total"


class Network:
    """The messages of a battery in the network."""

    def __init__(self) -> None:
        """Start without a battery."""
        self._zeroconf = AsyncZeroconf(ip_version=IPVersion.V4Only)
        self._info: AsyncServiceInfo | None = None

    async def report(self, address: str, serial: str) -> None:
        """Report a battery at an address, and stop the previous report."""
        await self.silence()
        self._info = AsyncServiceInfo(
            KIND, f"igen_fw_test.{KIND}", port=80, server=f"{serial}.local.", parsed_addresses=[address]
        )
        await (await self._zeroconf.async_register_service(self._info))
        await asyncio.sleep(14)

    async def silence(self) -> None:
        """Stop the report."""
        if self._info:
            await (await self._zeroconf.async_unregister_service(self._info))
            self._info = None
            await asyncio.sleep(3)

    async def close(self) -> None:
        """Stop."""
        await self.silence()
        await self._zeroconf.async_close()


async def run(folder: Path) -> None:
    """Run all checks."""
    battery = MockBattery(8080, "0.0.0.0")
    battery.start()
    serial = battery.values[0]
    # The first part is with the protocol HTTP Digest.
    battery.lock()
    shutil.copytree(ROOT / "custom_components/dynamis", folder / "custom_components/dynamis")
    (folder / "configuration.yaml").write_text(CONFIG)
    hass = HomeAssistant(folder)
    network = Network()
    await hass.start()

    async def found() -> list[dict[str, Any]]:
        """Return the batteries that Home Assistant shows as found."""
        flows = await hass.call("config_entries/flow/progress")
        return [flow for flow in flows if flow["handler"] == "dynamis"]

    async def entries() -> list[dict[str, Any]]:
        """Return the batteries that are set up."""
        return [item for item in await hass.get(f"{FLOWS}/entry") if item["domain"] == "dynamis"]

    async def reads(address: str) -> bool:
        """Return if the sensors have values when only one address answers."""
        battery.silent = {f"127.0.0.{number}" for number in range(2, 6)} - {address}
        await hass.post("/api/services/button/press", {"entity_id": "button.dynamis_refresh_all_values"})
        await asyncio.sleep(3)
        before = len(battery.requests)
        await asyncio.sleep(12)
        return len(battery.requests) > before

    try:
        await network.report("127.0.0.2", serial)
        flows = await found()
        check("the battery is found", ok=len(flows) == 1 and flows[0]["step_id"] == "discovered"
              and flows[0]["context"]["title_placeholders"] == {"address": "127.0.0.2"})  # fmt: skip
        step = await hass.post(f"{FLOWS}/flow/{flows[0]['flow_id']}", {})
        check("a battery that is found asks for its password", ok=step["step_id"] == "password")
        step = await hass.post(f"{FLOWS}/flow/{flows[0]['flow_id']}", {"password": battery.password})
        check("the battery is added without an address to fill in", ok=step["type"] == "create_entry")
        await asyncio.sleep(10)
        check("the sensors have values", ok=(await hass.states())[STATE]["state"] == str(battery.values[6002]))
        check("the unique ID of the battery is its serial number", ok=await hass.unique_id() == serial)
        check("nothing is found any more", await found())
        registry = await hass.registry()
        sensors = {item["unique_id"]: item for (platform, _), item in registry.items() if platform == "dynamis"}
        installed = [item for item in (*SENSORS, *CALCULATED_SENSORS) if item.pack <= 2]
        check("a new installation has only the usual sensors on",
              [item.unique_id for item in installed
               if (sensors[item.unique_id]["disabled_by"] is None) != item.is_on_by_default])  # fmt: skip

        step = await hass.post(f"{FLOWS}/flow", {"handler": "dynamis"})
        check("Dynamis is added only once", ok=step.get("reason") == "single_instance_allowed")

        await network.report("127.0.0.3", serial)
        check("the address stays while it answers", ok=await reads("127.0.0.2"))

        battery.silent = {"127.0.0.2"}
        battery.values[0] = "ANOTHER"
        await network.report("127.0.0.4", "ANOTHER")
        battery.values[0] = serial
        check("another battery does not take the place", ok=not await reads("127.0.0.4"))

        battery.silent = {"127.0.0.2"}
        await network.report("127.0.0.5", serial)
        check("the new address of the battery is used", ok=await reads("127.0.0.5"))
        battery.password = None
        check("there is still one battery", ok=len(await entries()) == 1 and not await found())

        entry_id = (await entries())[0]["entry_id"]
        battery.silent = set()
        step = await hass.post(f"{FLOWS}/flow", {"handler": "dynamis", "entry_id": entry_id})
        await hass.post(f"{FLOWS}/flow/{step['flow_id']}", {"address": "localhost"})
        await asyncio.sleep(5)
        await network.report("127.0.0.3", serial)
        check("a hostname stays, because the network follows it", ok=await reads("127.0.0.1"))

        battery.silent = set()
        await hass.delete(f"{FLOWS}/entry/{(await entries())[0]['entry_id']}")
        await network.report("127.0.0.2", serial)
        flows = await found()
        check("a battery that was removed is found again", ok=len(flows) == 1)
        await hass.call("config_entries/ignore_flow", flow_id=flows[0]["flow_id"], title="Battery")
        await network.report("127.0.0.2", serial)
        check("a battery that is ignored stays away", await found())
        step = await hass.post(f"{FLOWS}/flow", {"handler": "dynamis"})
        step = await hass.post(f"{FLOWS}/flow/{step['flow_id']}", {"address": "127.0.0.2"})
        check("a battery that was ignored can be added by hand", ok=step["type"] == "create_entry")
        await asyncio.sleep(5)

        battery.silent = {"127.0.0.2"}
        entry = next(item for item in await entries() if item["source"] == "user")
        await hass.delete(f"{FLOWS}/entry/{entry['entry_id']}")
        await network.report("127.0.0.2", "SILENT")
        check("something that does not answer is not shown", await found())

        battery.silent = set()
        await network.report("fd00::2", "NEW")
        check("a battery without an IPv4 address is not shown", await found())
        await network.report("127.0.0.2", "NEW")
        flows = await found()
        check("another battery is found", ok=len(flows) == 1)
        # Its serial number is not the one that it reports, so Home Assistant keeps both forms.
        step = await hass.post(f"{FLOWS}/flow", {"handler": "dynamis"})
        step = await hass.post(f"{FLOWS}/flow/{step['flow_id']}", {"address": "127.0.0.3"})
        check("a battery is added by hand while another form is open", ok=step["type"] == "create_entry")
        step = await hass.post(f"{FLOWS}/flow/{flows[0]['flow_id']}", {})
        added = [item for item in await entries() if item["source"] != "ignore"]
        check("the form that is still open adds no second battery",
              ok=step.get("reason") == "single_instance_allowed" and len(added) == 1)  # fmt: skip
    finally:
        await network.close()
        await hass.stop()
        battery.stop()
    lines = [line for line in (folder / "output.txt").read_text().splitlines() if "[custom_components.dynamis" in line]
    private = ("127.0.0", serial, *battery.passwords)
    check("the log has no address, serial number, or password",
          [line for line in lines if any(text in line for text in private)])  # fmt: skip


def main() -> None:
    """Run the test in a temporary folder."""
    folder = Path(tempfile.mkdtemp(prefix="dynamis_find_"))
    asyncio.run(run(folder))
    print(f"\n{sum(results)} of {len(results)} checks passed. Configuration folder: {folder}")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
