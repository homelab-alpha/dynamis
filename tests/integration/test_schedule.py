"""The time schedule with a simulated battery and a simulated clock.

The clock jumps to the next moment that something happens, so an hour takes less
than a second.
"""

from __future__ import annotations

import asyncio
from collections import Counter
from collections.abc import Callable, Coroutine
import logging
import selectors
from typing import Any
import unittest

from load import load
from mock_battery import VALUES

battery_module = load("battery")
schedule_module = load("schedule")
definitions = load("sensor_definitions")
const = load("const")
log = load("log")
Failure = schedule_module.Failure
Group = definitions.Group
ReadError = schedule_module.ReadError
Schedule = schedule_module.Schedule

INTERVALS = {Group.FAST: 5, Group.NORMAL: 60, Group.SLOW: 3600}
SENSORS = {item.unique_id.removeprefix("indevolt_api_"): item for item in definitions.SENSORS}


class JumpingSelector(selectors.DefaultSelector):
    """Skip the time that the event loop would wait."""

    jumped = 0.0

    def select(self, timeout: float | None = None) -> list:
        """Move the clock instead of waiting."""
        if timeout and timeout > 0:
            self.jumped += timeout
        return super().select(0)


class JumpingLoop(asyncio.SelectorEventLoop):
    """An event loop with a simulated clock."""

    def __init__(self) -> None:
        """Start at 1000 seconds."""
        self.jumping = JumpingSelector()
        super().__init__(self.jumping)

    def time(self) -> float:
        """Return the simulated time."""
        return 1000.0 + self.jumping.jumped


class FakeClient:
    """Answers like the battery, and keeps every request."""

    def __init__(self) -> None:
        """Start with a fast battery without faults."""
        self.values: dict[int, Any] = dict(VALUES)
        self.seconds = 0.05
        self.fault: Callable[[tuple[int, ...], float], Any] = lambda keys, now: None
        self.log: list[tuple[float, float, tuple[int, ...]]] = []
        self.active = 0
        self.most_active = 0
        self.info = battery_module.BatteryInfo("CMS-SF2000", "V1", "02:00:00:00:00:01")

    async def read_info(self) -> Any:
        """Answer the model and the firmware. The log has this request without keys."""
        await self._answer(())
        return self.info

    async def read(self, keys: Any) -> dict[int, Any]:
        """Answer the values of the keys."""
        keys = tuple(keys)
        await self._answer(keys)
        return {key: self.values[key] for key in keys if key in self.values}

    async def _answer(self, keys: tuple[int, ...]) -> None:
        """Answer after a while, or fail."""
        loop = asyncio.get_running_loop()
        start = loop.time()
        self.active += 1
        self.most_active = max(self.most_active, self.active)
        try:
            fault = self.fault(keys, start)
            await asyncio.sleep(const.REQUEST_TIMEOUT if fault is Failure.TIMEOUT else self.seconds)
            if fault:
                raise ReadError(fault, "simulated")
        finally:
            self.active -= 1
            self.log.append((start, loop.time(), keys))

    def reads(self, key: int, start: float = 0) -> list[float]:
        """Return the moments at which a key was asked."""
        return [moment for moment, _, keys in self.log if key in keys and moment >= start]


class BatteryTest(unittest.TestCase):
    """The schedule in practice."""

    def simulate(self, test: Callable[[Any, FakeClient], Coroutine], intervals: dict | None = None) -> None:
        """Run a test with a connected battery."""

        async def run() -> None:
            client = FakeClient()
            battery = battery_module.Battery(client, INTERVALS | (intervals or {}))
            await battery.async_connect()
            task = asyncio.create_task(battery.async_run())
            try:
                await test(battery, client)
                self.assertFalse(task.done(), "the schedule stopped")
                self.assertEqual(client.most_active, 1, "two requests at the same time")
            finally:
                task.cancel()

        with asyncio.Runner(loop_factory=JumpingLoop) as runner:
            runner.run(run())

    def setUp(self) -> None:
        """Keep the output clean."""
        logging.disable(logging.CRITICAL)

    def tearDown(self) -> None:
        """Use the log again."""
        logging.disable(logging.NOTSET)

    def test_everything_is_read_before_the_start(self) -> None:
        """All values are there when the sensors are added."""

        async def test(battery: Any, client: FakeClient) -> None:
            self.assertEqual(battery.packs, {1, 2})
            for item in definitions.SENSORS:
                self.assertEqual(battery.is_recent(item), item.pack in (0, 1, 2), item.unique_id)
            self.assertLess(asyncio.get_running_loop().time() - 1000, 5)

        self.simulate(test)

    def test_the_rhythm(self) -> None:
        """Each group keeps its interval, in small requests with a rest between them."""

        async def test(battery: Any, client: FakeClient) -> None:
            start = asyncio.get_running_loop().time()
            await asyncio.sleep(3600)
            fast = client.reads(6000, start)
            self.assertAlmostEqual(len(fast), 720, delta=2)
            gaps = [round(after - before, 1) for before, after in zip(fast, fast[1:], strict=False)]
            self.assertEqual(set(gaps), {5.0})
            self.assertAlmostEqual(len(client.reads(6004, start)), 60, delta=1)
            self.assertAlmostEqual(len(client.reads(0, start)), 1, delta=1)
            self.assertLessEqual(max(len(keys) for _, _, keys in client.log[1:]), 30)
            rests = [after[0] - before[1] for before, after in zip(client.log[1:], client.log[2:], strict=False)]
            self.assertGreaterEqual(min(rests), 0.49)
            print(f"\n      {len([1 for item in client.log if item[0] >= start]) / 60:.1f} requests per minute")

        self.simulate(test)

    def test_the_solar_inputs_belong_together(self) -> None:
        """The power, the voltage, and the current of a solar input come from the same request."""

        async def test(battery: Any, client: FakeClient) -> None:
            fast = [request for request in battery.schedule.requests if request.group is Group.FAST]
            self.assertEqual(len(fast), 1)
            for number in (1, 2, 3, 4):
                keys = {SENSORS[f"mppt_{number}_{part}"].key for part in ("power", "voltage", "current")}
                self.assertLessEqual(keys, set(fast[0].keys))

        self.simulate(test)

    def test_the_fastest_setting(self) -> None:
        """Every 3 seconds works too, and the other values are still read."""

        async def test(battery: Any, client: FakeClient) -> None:
            start = asyncio.get_running_loop().time()
            await asyncio.sleep(600)
            self.assertAlmostEqual(len(client.reads(6000, start)), 200, delta=2)
            self.assertAlmostEqual(len(client.reads(6004, start)), 20, delta=2)

        self.simulate(test, {Group.FAST: 3, Group.NORMAL: 30, Group.SLOW: 600})

    def test_a_slow_battery(self) -> None:
        """A battery that needs 2 seconds for an answer still gives all values."""

        async def test(battery: Any, client: FakeClient) -> None:
            client.seconds = 2
            start = asyncio.get_running_loop().time()
            await asyncio.sleep(3700)
            for key in {key for item in definitions.SENSORS if item.pack in (0, 1, 2) for key in item.keys}:
                self.assertTrue(client.reads(key, start), key)
            self.assertFalse(battery.is_away)
            self.assertGreater(len(client.reads(6004, start)), 40)

        self.simulate(test)

    def test_one_timeout_keeps_the_value(self) -> None:
        """One timeout changes nothing for the sensors."""

        async def test(battery: Any, client: FakeClient) -> None:
            start = asyncio.get_running_loop().time()
            client.fault = lambda keys, now: Failure.TIMEOUT if 6000 in keys and now < start + 5 else None
            await asyncio.sleep(12)
            self.assertEqual(battery.statistics["failures"][Failure.TIMEOUT], 1)
            self.assertTrue(battery.is_recent(SENSORS["battery_power"]))
            self.assertEqual(battery.values[6000], VALUES[6000])
            self.assertFalse(battery.schedule.is_calm(asyncio.get_running_loop().time()))

        self.simulate(test)

    def test_a_missed_slow_read_is_soon_repeated(self) -> None:
        """A serial number does not wait an hour for the next try."""

        async def test(battery: Any, client: FakeClient) -> None:
            start = asyncio.get_running_loop().time()
            client.fault = lambda keys, now: Failure.TIMEOUT if 0 in keys and now < start + 5 else None
            battery.refresh()
            await asyncio.sleep(40)
            self.assertGreaterEqual(len(client.reads(0, start)), 2)

        self.simulate(test)

    def test_timeouts_make_it_calm_for_a_while(self) -> None:
        """After two timeouts the fast values come every 10 seconds, and later every 5 again."""

        async def test(battery: Any, client: FakeClient) -> None:
            loop = asyncio.get_running_loop()
            start = loop.time()
            client.fault = lambda keys, now: Failure.TIMEOUT if now < start + 18 else None
            await asyncio.sleep(30)
            self.assertTrue(battery.schedule.is_calm(loop.time()))
            await asyncio.sleep(60)
            calm = client.reads(6000, start + 40)
            self.assertAlmostEqual(calm[1] - calm[0], 10, delta=0.2)
            await asyncio.sleep(400)
            self.assertFalse(battery.schedule.is_calm(loop.time()))
            normal = client.reads(6000, loop.time() - 30)
            self.assertAlmostEqual(normal[1] - normal[0], 5, delta=0.2)

        self.simulate(test)

    def test_the_battery_is_away(self) -> None:
        """Unavailable after 3 minutes, few requests while it is away, and back at once."""

        async def test(battery: Any, client: FakeClient) -> None:
            loop = asyncio.get_running_loop()
            start = loop.time()
            calls = []
            battery.listen([0], lambda: calls.append(loop.time()))
            client.fault = lambda keys, now: Failure.TIMEOUT if now < start + 7200 else None
            await asyncio.sleep(120)
            self.assertTrue(battery.is_recent(SENSORS["battery_power"]))
            await asyncio.sleep(120)
            self.assertFalse(battery.is_recent(SENSORS["battery_power"]))
            self.assertFalse(battery.is_recent(SENSORS["device_serial_number"]))
            self.assertTrue(calls, "the slow sensors were not told")
            await asyncio.sleep(3600)
            count = len([1 for item in client.log if item[0] > start + 1200])
            self.assertLess(count, 60)
            await asyncio.sleep(3600)
            self.assertFalse(battery.is_away)
            self.assertTrue(battery.is_recent(SENSORS["battery_power"]))
            await asyncio.sleep(120)
            self.assertTrue(all(battery.is_recent(item) for item in definitions.SENSORS if item.pack in (0, 1, 2)))

        self.simulate(test)

    def test_too_many_keys(self) -> None:
        """Requests become smaller when the battery refuses large ones."""

        async def test(battery: Any, client: FakeClient) -> None:
            client.fault = lambda keys, now: Failure.ERROR if len(keys) > 12 else None
            await asyncio.sleep(400)
            asked = [request for request in battery.schedule.requests if request.group is not Group.SLOW]
            self.assertLessEqual(max(len(request.keys) for request in asked), 12)
            loop = asyncio.get_running_loop()
            for name in ("battery_power", "battery_charging_daily_kwh", "grid_voltage"):
                self.assertTrue(battery.is_recent(SENSORS[name]), name)
            self.assertTrue(client.reads(6000, loop.time() - 11))

        self.simulate(test)

    def test_the_full_size_comes_back(self) -> None:
        """Requests that became smaller after errors get their full size again within a day."""

        async def test(battery: Any, client: FakeClient) -> None:
            start = asyncio.get_running_loop().time()
            size = len(battery.schedule.requests)
            client.fault = lambda keys, now: Failure.ERROR if now < start + 600 and len(keys) > 12 else None
            await asyncio.sleep(600)
            self.assertGreater(len(battery.schedule.requests), size)
            await asyncio.sleep(24000)
            self.assertEqual(len(battery.schedule.requests), size)

        self.simulate(test)

    def test_one_bad_key(self) -> None:
        """A key that breaks its request does not take the other keys with it."""

        async def test(battery: Any, client: FakeClient) -> None:
            client.fault = lambda keys, now: Failure.ERROR if 2612 in keys else None
            await asyncio.sleep(1800)
            self.assertFalse(battery.is_recent(SENSORS["grid_frequency"]))
            others = [item for item in definitions.SENSORS if item.pack in (0, 1, 2) and item.key != 2612]
            self.assertEqual([item.unique_id for item in others if not battery.is_recent(item)], [])

        self.simulate(test)

    def test_an_empty_answer_keeps_the_values(self) -> None:
        """An empty answer is a failure, not a battery without values."""

        async def test(battery: Any, client: FakeClient) -> None:
            start = asyncio.get_running_loop().time()
            client.fault = lambda keys, now: Failure.EMPTY if now < start + 20 else None
            await asyncio.sleep(15)
            self.assertEqual(battery.values[6000], VALUES[6000])
            self.assertTrue(battery.is_recent(SENSORS["battery_power"]))

        self.simulate(test)

    def test_a_new_battery_pack(self) -> None:
        """A pack that is added is found within a minute or so, and a sleeping pack stays."""

        async def test(battery: Any, client: FakeClient) -> None:
            calls = []
            battery.listen_packs(lambda: calls.append(True))
            self.assertFalse(client.reads(9059))
            client.values |= {9054: 50, 9058: 51.0, 9059: 3.3}
            await asyncio.sleep(90)
            self.assertEqual(battery.packs, {1, 2, 3})
            self.assertEqual(calls, [True])
            self.assertEqual(battery.values[9059], 3.3)
            client.values |= {9054: None, 9058: None}
            await asyncio.sleep(90)
            self.assertEqual(battery.packs, {1, 2, 3})

        self.simulate(test)

    def test_refresh(self) -> None:
        """The button reads everything within a few seconds."""

        async def test(battery: Any, client: FakeClient) -> None:
            await asyncio.sleep(300)
            start = asyncio.get_running_loop().time()
            battery.refresh()
            await asyncio.sleep(8)
            for key in (0, 6000, 6004, 1118, 9018):
                self.assertTrue(client.reads(key, start), key)

        self.simulate(test)

    def test_the_model_and_the_firmware(self) -> None:
        """They are read once an hour between the other requests, and again soon after a failure."""

        async def test(battery: Any, client: FakeClient) -> None:
            told = []
            battery.listen_info(lambda: told.append(battery.info.firmware))
            await asyncio.sleep(7200)
            moments = [start for start, _, keys in client.log if not keys]
            self.assertAlmostEqual(len(moments), 2, delta=1)
            self.assertEqual(told, ["V1"])
            rests = [after[0] - before[1] for before, after in zip(client.log[1:], client.log[2:], strict=False)]
            self.assertGreaterEqual(min(rests), 0.49)

            client.info = battery_module.BatteryInfo("CMS-SF2000", "V2")
            client.fault = lambda keys, now: None if keys else Failure.TIMEOUT
            battery.refresh()
            await asyncio.sleep(20)
            self.assertEqual(battery.info.firmware, "V1")
            self.assertFalse(battery.is_away)
            self.assertEqual(sum(battery.statistics["failures"].values()), 0)
            client.fault = lambda keys, now: None
            await asyncio.sleep(700)
            self.assertEqual(told, ["V1", "V2"])

        self.simulate(test)

    def test_a_password_that_is_refused(self) -> None:
        """The user is asked once, and the requests stay whole."""

        async def test(battery: Any, client: FakeClient) -> None:
            asked = []
            stop = battery.listen_refused(lambda: asked.append(1))
            size = len(battery.schedule.requests)
            client.fault = lambda keys, now: Failure.REFUSED
            await asyncio.sleep(600)
            self.assertEqual(len(asked), 1)
            self.assertEqual(len(battery.schedule.requests), size)
            client.fault = lambda keys, now: None
            await asyncio.sleep(120)
            self.assertFalse(battery.is_away)
            stop()
            client.fault = lambda keys, now: Failure.REFUSED
            await asyncio.sleep(600)
            self.assertEqual(len(asked), 1)

        self.simulate(test)

    def test_an_unexpected_error(self) -> None:
        """The schedule goes on after an error in the program."""

        async def test(battery: Any, client: FakeClient) -> None:
            def broken(keys: tuple[int, ...], now: float) -> None:
                raise RuntimeError("broken")

            client.fault = broken
            await asyncio.sleep(20)
            client.fault = lambda keys, now: None
            await asyncio.sleep(120)
            self.assertFalse(battery.is_away)

        self.simulate(test)

    def test_the_debug_log(self) -> None:
        """The log tells what happens, without the serial numbers."""

        async def test(battery: Any, client: FakeClient) -> None:
            for key in const.SERIAL_KEYS:
                client.values[key] = "SECRET"
            battery.refresh()
            client.values[7101] = 99
            await asyncio.sleep(20)
            client.fault = lambda keys, now: Failure.TIMEOUT
            await asyncio.sleep(400)
            client.fault = lambda keys, now: None
            await asyncio.sleep(400)

        logging.disable(logging.NOTSET)
        with self.assertLogs(const.LOGGER, logging.DEBUG) as logs:
            self.simulate(test)
        text = "\n".join(logs.output)
        for part in (
            "Schedule: event=schedule outcome=success group=fast interval_s=5 keys=28",
            "event=packs outcome=success packs=1,2",
            "Read the battery: event=read outcome=success group=fast keys=28 duration_s=0.05",
            "event=refresh outcome=success",
            "event=unknown_code outcome=success key=7101 code=99 sensor=indevolt_api_operating_mode",
            "event=read outcome=failure group=fast keys=28 reason=timeout detail=simulated failures_in_a_row=1",
            "event=interval outcome=success interval_s=10",
            "event=interval outcome=success interval_s=5",
            f"WARNING:{const.LOGGER.name}:The battery does not answer: event=connection outcome=failure",
            f"INFO:{const.LOGGER.name}:The battery answers again: event=connection outcome=success away_min=",
        ):
            self.assertIn(part, text)
        self.assertEqual(text.count("key=7101 code=99"), 1, "an unknown code is logged once")
        self.assertNotIn("SECRET", text)

    def test_the_log_of_a_divided_request(self) -> None:
        """The log tells when a request is divided, and when it gets its full size back."""

        async def test(battery: Any, client: FakeClient) -> None:
            client.fault = lambda keys, now: Failure.TIMEOUT if len(keys) > 20 else None
            await asyncio.sleep(600)
            client.fault = lambda keys, now: None
            await asyncio.sleep(6 * 3600)

        logging.disable(logging.NOTSET)
        with self.assertLogs(const.LOGGER, logging.DEBUG) as logs:
            self.simulate(test)
        text = "\n".join(logs.output)
        self.assertIn("event=divide outcome=success keys=28", text)
        self.assertIn("event=full_size outcome=success", text)

    def levels(self, logs: Any) -> list[str]:
        """Return the level and the event of every line above debug."""
        return [
            f"{record.levelname} {record.getMessage().split('event=')[1].split()[0]}"
            for record in logs.records
            if record.levelno > logging.DEBUG
        ]

    def test_the_levels_of_a_long_failure(self) -> None:
        """A warning after three minutes, one error after an hour, and then the good news."""

        async def test(battery: Any, client: FakeClient) -> None:
            client.fault = lambda keys, now: Failure.TIMEOUT
            await asyncio.sleep(3 * 3600)
            client.fault = lambda keys, now: None
            await asyncio.sleep(120)

        logging.disable(logging.NOTSET)
        with self.assertLogs(const.LOGGER, logging.DEBUG) as logs:
            self.simulate(test)
        self.assertEqual(self.levels(logs), ["WARNING connection", "ERROR connection", "INFO connection"])

    def test_the_level_of_an_unexpected_error(self) -> None:
        """An error in the program has a traceback."""

        async def test(battery: Any, client: FakeClient) -> None:
            def broken(keys: tuple[int, ...], now: float) -> None:
                client.fault = lambda keys, now: None
                raise RuntimeError("broken")

            for _ in range(2):
                client.fault = broken
                await asyncio.sleep(20)

        logging.disable(logging.NOTSET)
        with self.assertLogs(const.LOGGER, logging.INFO) as logs:
            self.simulate(test)
        # The first request after the start is the one for the model and the firmware.
        self.assertEqual(self.levels(logs), ["ERROR read_info", "ERROR read"])
        self.assertTrue(all(record.exc_info for record in logs.records))

    def test_the_level_trace(self) -> None:
        """Trace shows the values without the serial numbers, and debug does not show them."""

        async def test(battery: Any, client: FakeClient) -> None:
            for key in const.SERIAL_KEYS:
                client.values[key] = "SECRET"
            client.values[6000] = 1234567
            battery.refresh()
            await asyncio.sleep(20)

        logging.disable(logging.NOTSET)
        with self.assertLogs(const.LOGGER, logging.DEBUG) as logs:
            self.simulate(test)
        self.assertNotIn("1234567", "\n".join(logs.output))
        self.assertNotIn("TRACE", {record.levelname for record in logs.records})

        with self.assertLogs(log.TRACE_LOGGER, log.TRACE) as logs:
            self.simulate(test)
        text = "\n".join(logs.output)
        self.assertEqual({record.levelname for record in logs.records}, {"TRACE"})
        self.assertIn("event=values outcome=success group=fast values=", text)
        self.assertIn("6000:1234567", text)
        self.assertIn("0:REDACTED", text)
        self.assertNotIn("SECRET", text)

    def test_a_value_cannot_forge_a_line(self) -> None:
        """Characters that do not print are escaped, so a value stays on its own line of the log."""
        with self.assertLogs(log.LOGGER, logging.INFO) as logs:
            logging.disable(logging.NOTSET)
            log.log_event(logging.INFO, "Test", "test", code="a\r\n\x1b[31m\u2028b", name="Zürich")
        text = logs.records[0].getMessage()
        self.assertTrue(text.isprintable(), text)
        self.assertIn("name=Zürich", text)

    def test_the_schedule_stops(self) -> None:
        """A fatal error is critical, and the sensors do not keep old values."""

        async def run() -> None:
            battery = battery_module.Battery(FakeClient(), INTERVALS)
            await battery.async_connect()
            sensor = SENSORS["battery_power"]
            self.assertTrue(battery.is_recent(sensor))
            told = []
            battery.listen(sensor.keys, lambda: told.append(battery.is_recent(sensor)))

            def broken(now: float) -> None:
                raise RuntimeError("broken")

            battery.schedule.next = broken
            await battery.async_run()
            self.assertEqual(told, [False])

        logging.disable(logging.NOTSET)
        with (
            self.assertLogs(const.LOGGER, logging.INFO) as logs,
            asyncio.Runner(loop_factory=JumpingLoop) as runner,
        ):
            runner.run(run())
        self.assertEqual(self.levels(logs), ["CRITICAL stopped"])
        self.assertTrue(logs.records[0].exc_info)

    def test_the_battery_stops_during_the_start(self) -> None:
        """Dynamis starts with the values that it has, and reads the others when the battery answers again."""

        async def run() -> None:
            client = FakeClient()
            client.fault = lambda keys, now: Failure.TIMEOUT if len(client.log) >= 2 else None
            battery = battery_module.Battery(client, INTERVALS)
            await battery.async_connect()
            self.assertEqual(len(client.log), 3, "it does not wait for more requests that fail")
            self.assertEqual(battery.packs, {1, 2})
            installed = [item for item in definitions.SENSORS if item.pack in (0, 1, 2)]
            known = [battery.is_recent(item) for item in installed]
            self.assertTrue(any(known) and not all(known))

            client.fault = lambda keys, now: None
            task = asyncio.create_task(battery.async_run())
            await asyncio.sleep(120)
            self.assertTrue(all(battery.is_recent(item) for item in installed))
            task.cancel()

        with asyncio.Runner(loop_factory=JumpingLoop) as runner:
            runner.run(run())

    def test_no_battery_at_the_start(self) -> None:
        """Home Assistant has to try again later."""

        async def run() -> None:
            client = FakeClient()
            client.fault = lambda keys, now: Failure.TIMEOUT
            with self.assertRaises(ReadError):
                await battery_module.Battery(client, INTERVALS).async_connect()

        with asyncio.Runner(loop_factory=JumpingLoop) as runner:
            runner.run(run())


class DivideTest(unittest.TestCase):
    """The keys over the requests."""

    def test_every_key_once(self) -> None:
        """No key is lost or read twice in a round."""
        for count in (1, 29, 30, 31, 76, 127):
            schedule = Schedule({Group.NORMAL: range(count)}, INTERVALS, 0)
            keys = Counter(key for request in schedule.requests for key in request.keys)
            self.assertEqual(keys, Counter(range(count)))
            self.assertLessEqual(max(len(request.keys) for request in schedule.requests), 30)


if __name__ == "__main__":
    unittest.main()
