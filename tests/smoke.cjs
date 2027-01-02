"use strict";

/**
 * Browser smoke test: the card renders its views, reads the sensors correctly, and the editor behaves.
 * Run with `npm run test:smoke` (needs Chromium: `npx playwright-core install chromium`). For a part of the tests, add
 * their names: `node tests/smoke.cjs testStreet testSky`.
 */

const fs = require("node:fs");
const path = require("node:path");
const { launch, installMock, installEditor, setStates, battery, pack } = require("./helpers/mock_hass.cjs");

const NOW = "2026-12-27T10:45:00+01:00";
/** All extra views, which are off by default. */
const EXTRA = { show_data: true, show_api: true, show_help: true };
const DATA = { view: "data", show_data: true };
/** Goes to a part of the traces, such as `compare`. */
async function openPart(page, id) {
  await page.evaluate((p) => window.card.shadowRoot.querySelector(`[data-part="${p}"]`).click(), id);
  await page.waitForTimeout(150);
}
// Steps of 15 minutes, so the tests have few bars. "steps of a day" tests the defaults.
const TRACES = {
  view: "traces",
  resolution_today: "15min",
  resolution_other_days: "15min",
  // Off by default.
  show_chart_type_button: true,
};
/** The charts of the whole battery that show without a choice, in their order. */
const BATTERY = "Voltage,Current,Power,Apparent power,Power factor,Frequency,Solar,SoC,Energy";
const STATISTICS = "2026-11-20T00:00:00Z";

let failed = 0;
function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  ${detail}`}`);
  if (!ok) failed += 1;
}

/** Text of a part of the card, with single spaces. */
function text(page, sel = "#root") {
  return page.evaluate((s) => {
    const el = window.card.shadowRoot.querySelector(s);
    return el ? el.innerText.replace(/\s+/g, " ").trim() : null;
  }, sel);
}

/** Text of a value: "m" with a bar, "r" in a list, or "d" in a table, by its name or its sensor. */
function part(page, sensor, kind = "m") {
  return text(page, `[data-f="${kind}:${sensor}"]`);
}

/** Width of the bar below a value of the Dashboard, in %. */
function bar(page, name) {
  return page.evaluate((n) => window.card.shadowRoot.querySelector(`[data-f="m:${n}"] .meter span`).style.width, name);
}

/** Runs one test on its own page and checks that no page error was raised. */
async function withCard(name, config, options, viewport, fn) {
  const { browser, page, errors } = await launch({ width: viewport || 1100, height: 900 });
  await installMock(page, config, { now: NOW, ...options });
  await fn(page);
  check(`${name}: no page errors`, errors.length === 0, errors.join(" | "));
  await browser.close();
}

/** The words on the buttons of the views, with the present view between brackets. */
function tabs(page) {
  return page.evaluate(() =>
    [...window.card.shadowRoot.querySelectorAll('[data-k="view"]')]
      .map((b) => (b.getAttribute("aria-current") === "page" ? `[${b.textContent}]` : b.textContent))
      .join(),
  );
}

/** Opens a view with its button. */
async function open(page, view) {
  await page.evaluate((v) => window.card.shadowRoot.querySelector(`[data-k="view"][data-v="${v}"]`).click(), view);
  await page.waitForTimeout(60);
}

async function testDashboard() {
  await withCard("dashboard", {}, {}, 1100, async (page) => {
    check("the charge has two decimals", (await text(page, ".soc")) === "55.40%", await text(page, ".soc"));
    const say = await text(page, ".say");
    check(
      "the end time and the power stand next to it",
      say === "Full at 13:45 Charging with 800 W, 3 h 0 min to go",
      say,
    );
    const facts = await text(page, ".facts");
    check(
      "the energy in the battery",
      facts === "In the battery 2.98 kWh of 5.38 kWh Ready to use 2.44 kWh above reserve",
      facts,
    );
    const main = await text(page, "#main");
    check(
      "the power that comes in, with its total",
      /Power in 900 W Solar 400 W From grid 500 W From battery 0 W/.test(main),
      main,
    );
    check(
      "the power that goes out, with its total",
      /Power out 900 W To battery 800 W To home 20 W Conversion loss 80 W/.test(main),
      main,
    );
    const bars = [await bar(page, "from_grid"), await bar(page, "from_battery"), await bar(page, "to_battery")].join();
    check("a full bar is the total", bars === "55.6%,0%,88.9%", bars);
    check(
      "the main unit has its values",
      main.includes(
        `Main 380 W, 6.7 V 3.33 V Cell 1 3.34 V Cell 2 SoC 55 % SoH 100 % DoD 45 % 24 °C Battery 31 °C MOS 21 °C ` +
          `Heating`,
      ),
      main,
    );
    check("every pack has a tile", /Pack 1 210 W, 6.7 V.*Pack 2 210 W/.test(main) && !main.includes("Pack 3"), main);
    check("an input without a panel shows its event", main.includes("MPPT 2 Disconnected"), main);
    check("the performance of the panels comes from its sensor", main.includes("Panel performance 38 %"), main);
    check("the energy of today", main.includes("Solar 0.55 kWh Charged 2.10 kWh Discharged 1.40 kWh"), main);
    check(
      "the efficiency and the life",
      main.includes(
        `System efficiency 91.1 % Round trip DC 90.0 % Round trip AC 80.0 % Charge cycles 120 of 8,000 Expected end ` +
          `of life Jul 2048`,
      ),
      main,
    );
    check("the card starts in the dashboard, with two views", (await tabs(page)) === "[Dashboard],Traces");
    check("the header does not repeat the charge", (await text(page, "#head")) === "Dynamis Dashboard Traces");
  });
}

async function testTiles() {
  // The green line on top of the charge never runs through the voltage.
  const crossed = [];
  for (const soc of [0, 5, 10, 18, 25, 33, 34, 60, 100]) {
    await withCard(`cells at ${soc}%`, {}, { states: battery({ master_battery_soc: soc }) }, 402, async (page) => {
      const bad = await page.evaluate(() => {
        const can = window.card.shadowRoot.querySelector(".can");
        const [line, box] = [can.querySelector("span"), can.querySelector("b")].map((e) => e.getBoundingClientRect());
        const [outer, half] = [can.getBoundingClientRect(), 6];
        // The digits are lower than the box of the text.
        const middle = (box.top + box.bottom) / 2;
        const inside = box.top >= outer.top && box.bottom <= outer.bottom;
        return !inside || (line.top < middle + half && line.top + 3 > middle - half);
      });
      if (bad) crossed.push(soc);
    });
  }
  check("the line of the charge does not cross the voltage of a cell", !crossed.length, crossed.join());
  const count = (page, sel) => page.evaluate((x) => window.card.shadowRoot.querySelectorAll(x).length, sel);
  // The width of the tiles of each number of packs: no row has a hole.
  const more = battery({ ...pack("battery_pack_3", {}), ...pack("battery_pack_4", {}), ...pack("battery_pack_5", {}) });
  for (const [width, columns] of [
    [1100, 3],
    [760, 2],
    [402, 1],
  ]) {
    for (const packs of [0, 1, 2, 3, 4, 5]) {
      await withCard(`${packs} packs at ${width} px`, { packs }, { states: more }, width, async (page) => {
        const rows = await page.evaluate(() => {
          const tiles = [...window.card.shadowRoot.querySelectorAll(".dash>.tile")].map((t) =>
            t.getBoundingClientRect(),
          );
          const by = {};
          tiles.forEach((t) => (by[Math.round(t.top)] = by[Math.round(t.top)] || []).push(t));
          const ends = Object.values(by).map((row) => [Math.round(row[0].left), Math.round(row[row.length - 1].right)]);
          return { ends: new Set(ends.map(String)).size, most: Math.max(...Object.values(by).map((x) => x.length)) };
        });
        check(
          `${packs} packs at ${width} px: every row is full`,
          rows.ends === 1 && rows.most <= columns,
          JSON.stringify(rows),
        );
      });
    }
  }
  const time = { now: "2026-12-27T20:20:00+01:00", statistics: STATISTICS };
  await withCard("energy of today", {}, time, 1100, async (page) => {
    const hours = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".hours i")]
        .map((i) => (i.children[0] ? i.children[0].className : "-"))
        .join(""),
    );
    check("a bar for every hour with energy", hours === "--------upupupupupupupupup-dndndn---", hours);
    check(
      "a full bar of an input is the highest power of today",
      (await bar(page, "mppt_1")) === "33.3%",
      await bar(page, "mppt_1"),
    );
    const asked = () =>
      page.evaluate(() => window.statAsks.map((a) => `${a.period} ${a.types} ${a.statistic_ids.length}`).join("|"));
    check("the card asks for the hours once", (await asked()) === "5minute change,max,mean 9", await asked());
    await setStates(page, { battery_power: -500 });
    check("a new state asks for nothing", (await asked()) === "5minute change,max,mean 9");
    await page.clock.setFixedTime(new Date("2026-12-27T20:25:15+01:00"));
    await setStates(page, { battery_power: -510 });
    check("after five minutes it asks again", (await asked()).split("|").length === 2, await asked());
  });
  await withCard("no statistics for the hours", {}, {}, 1100, async (page) => {
    check(
      "without statistics there are no bars",
      (await count(page, ".hours i")) === 24 && (await count(page, ".hours b")) === 0,
    );
  });
  await withCard("no chart", { show_energy_chart: false }, {}, 1100, async (page) => {
    check(
      "the chart of the energy can be off",
      (await count(page, ".hours")) === 0 &&
        (await part(page, "battery_charging_daily_kwh", "r")) === "Charged 2.10 kWh",
    );
  });
  await withCard("no tiles below", { show_stats: false, show_summary: false }, time, 1100, async (page) => {
    check("the three tiles can be off", (await count(page, ".dash>.tile")) === 4);
    check("then the card does not ask for the statistics", (await page.evaluate(() => window.statAsks.length)) === 0);
  });
  // A value opens its chart. One without a chart opens the history of Home Assistant.
  await withCard("charts of the values", {}, time, 1100, async (page) => {
    const click = async (key) => {
      await page.evaluate((k) => window.card.shadowRoot.querySelector(`[data-f="${k}"]`).click(), key);
      await page.waitForTimeout(60);
    };
    for (const [key, chart] of [
      ["m:solar", "solar"],
      ["m:to_battery", "power"],
      ["m:soc:1", "pack_soc-1"],
      ["m:soh:0", "pack_soh-0"],
      ["m:dod:0", "pack_dod-0"],
      ["c1:0", "pack_cells-0"],
      ["c2:1", "pack_cells-1"],
      ["p:1", "pack_power-1"],
      ["temp_battery:2", "temperature_packs-2"],
      ["temp_mos:0", "temperature_packs-0"],
      ["temp_heating:0", "temperature_packs-0"],
      ["r:battery_charging_daily_kwh", "charge"],
    ]) {
      await click(key);
      const got = await page.evaluate((id) => {
        const box = window.card.shadowRoot.querySelector(`[data-chart="${id}"]`).getBoundingClientRect();
        const focus = window.card.shadowRoot.activeElement;
        return `${box.top >= 0 && box.bottom <= window.innerHeight} ${focus && focus.dataset.chart}`;
      }, chart);
      check(`${key} opens the chart ${chart}`, got === `true ${chart}` && (await tabs(page)).includes("[Traces]"), got);
      await open(page, "dashboard");
    }
    await click("m:from_grid");
    const info = await page.evaluate(() => window.moreInfo.join());
    const want = "sensor.indevolt_api_ac_input";
    check("a value without a chart opens its history", info === want, info);
    check("a value without a sensor is not a button", (await count(page, 'button[data-f="m:loss"]')) === 0);
  });
  await withCard("no way back", { show_view_button: false }, time, 1100, async (page) => {
    await page.evaluate(() => window.card.shadowRoot.querySelector('[data-f="m:solar"]').click());
    const info = await page.evaluate(() => window.moreInfo.join());
    check(
      "without the views, a value opens its history",
      info === "sensor.indevolt_api_pv_output" && (await count(page, ".dash")) === 1,
      info,
    );
  });
}

/** The street: the kind of each house of today, how many are of yesterday, and the names. */
function street(page) {
  return page.evaluate(() => {
    const svg = window.card.shadowRoot.querySelector(".street svg");
    const houses = [...svg.querySelectorAll("g[class]")].map((g) => g.getAttribute("class").slice(2));
    const now = svg.querySelector(".s-now .s-win");
    return {
      today: houses
        .filter((h) => h !== "old")
        .map((h) => h[0] + h[1])
        .join(" "),
      old: houses.filter((h) => h === "old").length,
      names: [...svg.querySelectorAll("text")].map((t) => t.textContent.replace(/\u202f/g, " ")).join(),
      windows: now ? (now.getAttribute("d").match(/z/g) || []).length : 0,
      inside: [...svg.querySelectorAll("text")].every((t) => {
        const [a, b] = [t.getBoundingClientRect(), svg.getBoundingClientRect()];
        return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
      }),
    };
  });
}

async function testStreet() {
  const at = (time) => ({ now: `2026-12-27T${time}:00+01:00`, statistics: STATISTICS });
  await withCard("street", {}, at("11:45"), 1100, async (page) => {
    const got = await street(page);
    const want = `${"pa ".repeat(11)}no ne ne ne`;
    check("the street has the past, now, and the hours until the battery is full", got.today === want, got.today);
    check(
      "yesterday is behind it",
      got.old === 24 && got.names === "Yesterday,11:45,00:00,06:00,12:00,18:00,24:00",
      JSON.stringify(got),
    );
    check("a row of two windows is 10%", got.windows === 10, String(got.windows));
    const fact = await text(page, ".facts");
    check("the charge of yesterday at this time", fact.startsWith("Yesterday 49.49 % at this time"), fact);
    const label = await page.evaluate(() =>
      window.card.shadowRoot.querySelector("button.street").getAttribute("aria-label"),
    );
    check("a screen reader gets the name of the street", label.startsWith("The charge of each hour"), label);
    await page.evaluate(() => window.card.shadowRoot.querySelector("button.street").click());
    check("the street opens the chart of the charge", (await tabs(page)).includes("[Traces]"));
  });
  await withCard(
    "street at night",
    { axis_minutes: true },
    { ...at("23:50"), states: battery({ battery_power: 700 }) },
    1100,
    async (page) => {
      const got = await street(page);
      check(
        "the last hour of the day has no hours to come",
        got.today.endsWith("pa no") && got.names === "23:50,00:00,06:00,12:00,18:00,24:00",
        JSON.stringify(got),
      );
      check("every name stays inside the street", got.inside);
      await page.clock.setFixedTime(new Date("2026-12-28T00:00:20+01:00"));
      await setStates(page, { battery_power: 690 });
      await page.waitForTimeout(80);
      const next = await street(page);
      check("the next day starts by itself", next.today.startsWith("no") && next.old === 24, JSON.stringify(next));
    },
  );
  await withCard("street on a smartphone", {}, at("14:20"), 390, async (page) => {
    const got = await street(page);
    check(
      "on a narrow card a house is two hours",
      got.old === 12 && got.today === `${"pa ".repeat(7)}no ne`,
      JSON.stringify(got),
    );
    check("every name stays inside a narrow street", got.inside);
  });
  for (const [time, width, there] of [
    ["19:17", 1564, true],
    ["20:50", 1100, true],
    ["21:30", 1100, false],
    ["19:17", 402, false],
  ]) {
    const options = { ...at(time), states: battery({ battery_power: 0 }) };
    await withCard(`street at ${time}, ${width} px`, {}, options, width, async (page) => {
      const got = await page.evaluate(() => {
        const names = [...window.card.shadowRoot.querySelectorAll(".street text")];
        const box = (t) => t.getBoundingClientRect();
        const svg = box(window.card.shadowRoot.querySelector(".street svg"));
        const touch = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        return {
          there: names.some((t) => t.textContent === "Yesterday"),
          out: names.some((t) => box(t).right > svg.right),
          touch: names.some((a, i) => names.slice(i + 1).some((b) => touch(box(a), box(b)))),
        };
      });
      check(
        `at ${time} the street ${there ? "still names" : "has no room for"} yesterday`,
        got.there === there && !got.touch && !got.out,
        JSON.stringify(got),
      );
    });
  }
  await withCard("street without yesterday", { show_yesterday: false }, at("11:45"), 1100, async (page) => {
    const got = await street(page);
    check(
      "yesterday can be off",
      got.old === 0 && !got.names.includes("Yesterday") && !(await text(page, ".facts")).includes("Yesterday"),
    );
  });
  await withCard("street without statistics", {}, { now: NOW }, 1100, async (page) => {
    const got = await street(page);
    check("an hour without data has no house", got.old === 0 && got.today === "no ne ne ne", JSON.stringify(got));
  });
  // The clock goes one hour ahead on this day, and back on the other.
  for (const [day, name] of [
    ["2026-03-29", "ahead"],
    ["2026-10-25", "back"],
  ]) {
    const old = { now: `${day}T14:20:00+0${name === "back" ? 1 : 2}:00`, statistics: `${day.slice(0, 8)}01T00:00:00Z` };
    await withCard(`street, clock ${name}`, {}, old, 1100, async (page) => {
      const got = await street(page);
      const past = (got.today.match(/pa/g) || []).length;
      check(
        `the hours stay in their place when the clock goes ${name}`,
        past === (name === "back" ? 14 : 13) && got.names.includes("14:20,00:00,06:00,12:00,18:00,24:00"),
        JSON.stringify(got),
      );
    });
  }
  await withCard(
    "street, half an hour",
    {},
    { ...at("11:45"), home: { time_zone: "Asia/Kolkata", latitude: 28.6, longitude: 77.2 } },
    1100,
    async (page) => {
      const got = await street(page);
      check("a time zone with half an hour works", got.names.includes("16:15") && got.old === 24, JSON.stringify(got));
    },
  );
}

async function testSky() {
  const icon = (page) =>
    page.evaluate(() => {
      const svg = window.card.shadowRoot.querySelector(".sky svg");
      return svg ? svg.getAttribute("aria-label") : "";
    });
  const at = (now, more = {}) => ({ now, statistics: "2026-11-20T00:00:00Z", ...more });
  // The part of the installed power that the panels give at noon. A clear sky gives about 43% in December.
  for (const [part, name] of [
    [60, "Sunny"],
    [25, "Few clouds"],
    [16, "Half cloudy"],
    [8, "Cloudy"],
    [2, "Heavy clouds"],
  ]) {
    await withCard(
      name,
      {},
      at("2026-12-27T12:30:00+01:00", { states: battery({ solar_panels_performance: part }) }),
      1100,
      async (page) => {
        await page.evaluate((v) => {
          window.sunPart = v;
          window.card.setConfig({ type: "custom:dynamis-card" });
        }, part);
        await page.waitForTimeout(80);
        check(`${part}% of the installed power is: ${name}`, (await icon(page)) === name, await icon(page));
        await setStates(page, { battery_soc_high_precision: 100 });
        check(`with a full battery the sky is clear, ${name}`, (await icon(page)) === "Sunny", await icon(page));
      },
    );
  }
  await withCard("clouds do not jump", {}, at("2026-12-27T12:30:00+01:00"), 1100, async (page) => {
    await setStates(page, { solar_panels_performance: 2 });
    check("one low value brings no clouds", (await icon(page)) === "Sunny", await icon(page));
  });
  await withCard(
    "no installed power",
    {},
    at("2026-12-27T12:30:00+01:00", {
      statistics: undefined,
      states: battery({ solar_panels_performance: "unknown" }),
    }),
    1100,
    async (page) =>
      check("without the installed power the sky is clear", (await icon(page)) === "Sunny", await icon(page)),
  );
  // The published moments of the phases (UTC), and an hour in that night at which the moon is up in De Bilt.
  for (const [now, name] of [
    ["2027-01-11T18:30:00Z", "Waxing crescent"],
    ["2027-01-15T19:00:00Z", "First quarter"],
    ["2027-01-18T20:00:00Z", "Waxing gibbous"],
    ["2027-01-22T21:00:00Z", "Full moon"],
    ["2027-01-26T01:00:00Z", "Waning gibbous"],
    ["2027-01-29T04:00:00Z", "Last quarter"],
    ["2027-02-02T05:30:00Z", "Waning crescent"],
  ]) {
    await withCard(name, {}, { now }, 1100, async (page) =>
      check(`the moon of ${now} is: ${name}`, (await icon(page)) === name, await icon(page)),
    );
  }
  await withCard("new moon", {}, { now: "2027-01-07T21:00:00Z" }, 1100, async (page) => {
    check("a new moon is not up at night", (await icon(page)) === "", await icon(page));
    const name = await page.evaluate(() =>
      window.card._t(`moon_${window.eval("dynamisMoonPhase")(Date.UTC(2027, 0, 7, 20, 24)).n}`),
    );
    check("the eighth phase is the new moon", name === "New moon", name);
  });
  // Published times of sunrise and sunset, in UTC. The sun shows from the rise to the set.
  const places = [
    ["De Bilt", { latitude: 52.1, longitude: 5.18 }, "2026-12-31T07:47:00Z", "2026-12-31T15:37:00Z"],
    [
      "Sydney",
      { latitude: -33.87, longitude: 151.21, time_zone: "Australia/Sydney" },
      "2026-12-30T18:48:00Z",
      "2026-12-31T09:09:00Z",
    ],
  ];
  for (const [name, home, rise, set] of places) {
    const { browser, page } = await launch();
    await installMock(page, {}, { now: NOW, home });
    const off = await page.evaluate(
      ([lat, lon, a, b]) => {
        const alt = (ms) => window.eval("dynamisSunAt")(ms, { lat, lon }).alt;
        const cross = (ms) => {
          let best = [99, 0];
          for (let k = -30; k <= 30; k += 1)
            best = [Math.abs(alt(ms + k * 60000) + 0.833), k].map((v, i) =>
              Math.abs(alt(ms + k * 60000) + 0.833) < best[0] ? v : best[i],
            );
          return best[1];
        };
        return [cross(Date.parse(a)), cross(Date.parse(b))];
      },
      [home.latitude, home.longitude, rise, set],
    );
    check(
      `${name}: the sun rises and sets within 3 minutes of the published time`,
      off.every((k) => Math.abs(k) <= 3),
      off.join(),
    );
    await browser.close();
  }
  const north = { latitude: 69.65, longitude: 18.96 };
  await withCard("polar night", {}, { now: "2026-12-27T11:00:00Z", home: north }, 1100, async (page) =>
    check("no sun in the polar night", !(await icon(page)).includes("unny"), await icon(page)),
  );
  await withCard("midnight sun", {}, { now: "2026-06-21T22:30:00Z", home: north }, 1100, async (page) =>
    check("the sun at midnight in the polar summer", (await icon(page)) === "Sunny", await icon(page)),
  );
  await withCard("no sun", { show_sun: false }, { now: "2026-12-27T11:30:00Z" }, 1100, async (page) =>
    check("the sun can be off", (await icon(page)) === ""),
  );
  await withCard("no moon", { show_moon: false }, { now: "2027-01-22T21:00:00Z" }, 1100, async (page) =>
    check("the moon can be off", (await icon(page)) === ""),
  );
  await withCard(
    "no place",
    { show_panel_angle: true },
    { now: NOW, home: { latitude: undefined, longitude: undefined } },
    1100,
    async (page) => {
      check(
        "without a location there is no sky and no angle",
        (await icon(page)) === "" && !(await text(page, "#main")).includes("Best panel angle"),
      );
    },
  );
  const angle = (page) => text(page, ".list:has(h4)");
  for (const [name, config, home, want] of [
    ["south", {}, {}, "Best panel angle to the south 70°Winter 36°Spring 20°Summer 56°Autumn 36°All year"],
    [
      "east or west",
      { panel_direction: "east_west" },
      {},
      "Best panel angle to the east or west 0°Flat gives the most in every season",
    ],
    ["custom", { panel_direction: "custom", panel_azimuth: 210 }, {}, "Best panel angle to 210°, southwest"],
    [
      "below the equator",
      {},
      { latitude: -33.87, longitude: 151.21 },
      "Best panel angle to the north 55°Winter 20°Spring 5°Summer 41°Autumn 29°All year",
    ],
  ]) {
    await withCard(`angle ${name}`, { show_panel_angle: true, ...config }, { now: NOW, home }, 1100, async (page) => {
      const got = (await angle(page)).replace(/° /g, "°");
      check(`the best angle: ${name}`, got.replace(/(\d+°)(\S)/g, "$1$2").includes(want), got);
      const here = await page.evaluate(
        () => (window.card.shadowRoot.querySelector(".angles [aria-current]") || { textContent: "" }).textContent,
      );
      const season = { south: "Winter", "below the equator": "Summer" }[name];
      if (season) check(`the present season is marked: ${name}`, here.includes(season), here);
    });
  }
  await withCard("angle off", {}, {}, 1100, async (page) =>
    check("the best angle is off by default", !(await text(page, "#main")).includes("angle")),
  );
}

async function testHeader() {
  await withCard("header", EXTRA, {}, 1100, async (page) => {
    check("every extra view has a button", (await tabs(page)) === "[Dashboard],Traces,Data,API,Help", await tabs(page));
    for (const [view, name, sel] of [
      ["data", "Data", ".tables"],
      ["traces", "Traces", ".traces"],
      ["api", "API", "#api"],
      ["help", "Help", "#help"],
    ]) {
      await open(page, view);
      const there = await page.evaluate((x) => !!window.card.shadowRoot.querySelector(x), sel);
      check(`the button opens ${name}`, there && (await tabs(page)).includes(`[${name}]`), await tabs(page));
      check(
        `${name} has no summary and no tiles`,
        (await text(page, "#sum")) === "" &&
          !(await page.evaluate(() => !!window.card.shadowRoot.querySelector(".dash"))),
      );
    }
    await open(page, "dashboard");
    check("the dashboard is back", (await text(page, "#sum")).includes("55.40"));
    await page.evaluate(() => window.card.shadowRoot.querySelector('[data-v="traces"]').focus());
    await page.keyboard.press("Enter");
    await setStates(page, { battery_power: -790 });
    const at = await page.evaluate(() => {
      const a = window.card.shadowRoot.activeElement;
      return `${a.dataset.v} ${a.getAttribute("aria-current")}`;
    });
    check("a key opens a view, and its button keeps the focus", at === "traces page", at);
    await setStates(page, { inverter_event: "Ground Fault" });
    check("every view shows a warning in the header", (await text(page, "#head")).endsWith("Ground Fault"));
    const role = await page.evaluate(() => window.card.shadowRoot.querySelector(".hw").getAttribute("role"));
    check("a screen reader reads the warning", role === "status", String(role));
  });
  for (const [name, config, want] of [
    ["a view that is off", { view: "data" }, "[Dashboard],Traces"],
    ["the data view", DATA, "Dashboard,Traces,[Data]"],
    ["the traces", { view: "traces" }, "Dashboard,[Traces]"],
  ]) {
    await withCard(name, config, {}, 1100, async (page) =>
      check(`${name}: the card starts in the right view`, (await tabs(page)) === want, await tabs(page)),
    );
  }
  await withCard("a view goes off", { ...EXTRA }, {}, 1100, async (page) => {
    await open(page, "help");
    await page.evaluate(() => window.card.setConfig({ type: "custom:dynamis-card" }));
    check("the dashboard replaces a view that goes off", (await tabs(page)) === "[Dashboard],Traces");
  });
  await withCard("no summary", { show_summary: false }, {}, 1100, async (page) => {
    const head = await text(page, "#head");
    check("without the summary, the header has the charge", head.endsWith("Charging 800 W 55.40 %"), head);
    await open(page, "traces");
    check("but only on the dashboard", (await text(page, "#head")) === "Dynamis Dashboard Traces");
  });
  const none = { show_header: false, show_view_button: false };
  await withCard("no header", none, {}, 1100, async (page) => {
    const empty = await page.evaluate(() =>
      ["head", "ctl"].every((p) => window.card.shadowRoot.getElementById(p).innerHTML === ""),
    );
    check("every part can be hidden", empty);
    await setStates(page, { inverter_event: "Ground Fault" });
    check("a warning shows without the header too", (await text(page, "#head")) === "Ground Fault");
  });
  // The header stays on top, below the bar of Home Assistant, but not in the preview of a dialog.
  await withCard("sticky header", DATA, {}, 760, async (page) => {
    const top = () => page.evaluate(() => Math.round(window.card._el.head.getBoundingClientRect().top));
    await page.evaluate(() => document.documentElement.style.setProperty("--header-height", "56px"));
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(150);
    check("the header stays below the bar of Home Assistant", (await top()) === 56, String(await top()));
    await page.evaluate(() => (window.card.preview = true));
    check("the header moves along in a preview", (await top()) < 0, String(await top()));
  });
  await withCard("views on a very narrow card", { ...DATA, ...EXTRA }, {}, 240, async (page) => {
    const [moved, right] = await page.evaluate(() => {
      const nav = window.card.shadowRoot.querySelector(".tabs");
      return [nav.scrollLeft, nav.querySelector("[aria-current]").getBoundingClientRect().right];
    });
    check("the card starts with its view button in sight", moved > 0 && right <= 240, `${moved} ${right}`);
  });
  await withCard("views on a smartphone", { ...DATA, ...EXTRA }, { language: "nl" }, 320, async (page) => {
    const seen = () =>
      page.evaluate(() => {
        const button = window.card.shadowRoot.querySelector("[aria-current]").getBoundingClientRect();
        return button.left >= 0 && button.right <= window.innerWidth;
      });
    check("the button of the start view is in sight", await seen());
    await open(page, "help");
    check("the button of another view too", await seen());
  });
  const off = Object.fromEntries(Object.keys(battery()).map((k) => [k, "unavailable"]));
  await withCard("no answer", EXTRA, { states: off }, 1100, async (page) => {
    await open(page, "help");
    check("Help does not need the battery", (await text(page, "#main")).includes("MOSFET"));
    await open(page, "data");
    check("Data does", (await text(page, "#main")).startsWith("The battery does not answer"));
  });
}

async function testDischarging() {
  const states = battery({
    battery_operating_state: "Discharging",
    battery_power: 700,
    pv_output: 0,
    mppt_1_power: 0,
    mppt_3_power: 0,
    mppt_4_power: 0,
    ac_input: 0,
    ac_output: 640,
    inverter_power: -640,
  });
  await withCard("discharging", EXTRA, { states }, 1100, async (page) => {
    const say = await text(page, ".say");
    check(
      "the time until the reserve",
      say === "At the reserve at 14:14 Discharging with 700 W, 3 h 29 min to go",
      say,
    );
    const main = await text(page, "#main");
    check(
      "the battery is a part of the power in",
      /Power in 700 W Solar 0 W From grid 0 W From battery 700 W/.test(main),
      main,
    );
    check(
      "loss is what does not come out",
      /Power out 700 W To battery 0 W To home 640 W Conversion loss 60 W/.test(main),
      main,
    );
    await open(page, "data");
    const factor = () => part(page, "inverter_power_factor", "d");
    check("a power factor of 1 is a ratio", (await factor()) === "1.00", await factor());
    await setStates(page, { inverter_power_factor: 98 });
    check("a power factor above 1 is a percentage", (await factor()) === "98 %", await factor());
  });
}

async function testStandby() {
  const states = battery({ battery_operating_state: "Standby", battery_power: 0, inverter_efficiency: "unknown" });
  await withCard("standby", EXTRA, { states }, 1100, async (page) => {
    const say = () => text(page, ".say");
    check(
      "the footer shows the last change, not the last request",
      (await text(page, "#foot")).startsWith("Last change"),
    );
    check(
      "standby shows no power and no end time",
      (await say()) === "Standby No power in or out of the battery",
      await say(),
    );
    await open(page, "data");
    const efficiency = (await calculated(page))["System efficiency"];
    check("standby has no efficiency", efficiency === "–", efficiency);
    await open(page, "dashboard");
    await setStates(page, { battery_power: -26, pv_output: 59, ac_input: 0, ac_output: 0 });
    const low = "Full in more than 24 h Charging with 26 W";
    check("a battery that charges a little is not on standby", (await say()) === low, await say());
    check("the power agrees with the state", (await part(page, "to_battery")) === "To battery 26 W");
    await setStates(page, { battery_operating_state: "Charging", battery_power: -3 });
    const into = "Standby Only 3 W into the battery";
    check("a few watts are standby, whatever the battery reports", (await say()) === into, await say());
    await setStates(page, { battery_power: 4 });
    const from = "Standby Only 4 W out of the battery";
    check("the words agree with the power on standby", (await say()) === from, await say());
    await setStates(page, { battery_power: 30, ac_output: 20 });
    const out = "At the reserve in more than 24 h Discharging with 30 W";
    check("a long time until the reserve has no end time", (await say()) === out, await say());
    await setStates(page, { battery_soc_high_precision: 100, battery_power: -40 });
    check("a full battery says so", (await say()) === "Fully charged Charging with 40 W", await say());
    await setStates(page, { battery_power: 0, pv_output: 300 });
    check("then the sun can feed the home", (await say()) === "Fully charged The sun feeds the home", await say());
    check("a full battery has no decimals", (await text(page, ".soc")) === "100%", await text(page, ".soc"));
    await setStates(page, { battery_soc_high_precision: 99.996 });
    check("an almost full battery is not 100", (await text(page, ".soc")) === "99.99%", await text(page, ".soc"));
  });
}

async function testPacks() {
  const packs = (page) => text(page, ".o-t_packs thead");
  const three = battery(pack("battery_pack_3", { soc: 48 }));
  await withCard("three packs", DATA, { states: three }, 1100, async (page) => {
    check("a third pack shows by itself", (await packs(page)) === "Main 1 2 3", await packs(page));
  });
  const zeros = battery({ ...pack("battery_pack_3", { soc: 0, voltage: 0 }), battery_pack_2_soc: "unavailable" });
  await withCard("missing packs", DATA, { states: zeros }, 1100, async (page) => {
    const got = await packs(page);
    check("a pack with only zeros and an unavailable pack are hidden", got === "Main 1", got);
  });
  await withCard("packs option", { ...DATA, packs: 0 }, {}, 1100, async (page) => {
    const got = await packs(page);
    check("packs: 0 shows the main unit only", got === "Main", got);
  });
}

async function testData() {
  // The sensor of the depth of discharge is off in a new installation. The card calculates that value.
  await withCard("no DoD sensor", DATA, { states: battery({ master_battery_dod: null }) }, 1100, async (page) => {
    const dod = await text(page, "#main");
    check(
      "the depth of discharge does not need its sensor",
      dod.includes("Depth of discharge 44.60 %"),
      dod.slice(0, 80),
    );
  });
  await withCard("data", DATA, {}, 1100, async (page) => {
    const all = await text(page, "#main");
    check(
      "data view shows the tables",
      ["Battery packs", "Solar inputs", "Energy", "System"].every((t) => all.includes(t)),
    );
    const kwh = all.match(/[\d.,]+ kWh/g);
    check(
      "every energy value has two decimals",
      kwh.length >= 9 && kwh.every((v) => /\.\d\d kWh$/.test(v)),
      kwh.join(),
    );
    const solar = await part(page, "pv_generation_total_kwh", "d");
    check("the solar total is converted from Wh to kWh", solar === "171.85 kWh", solar);
    const power = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".o-t_packs tbody tr")]
        .find((row) => row.textContent.startsWith("Power, W"))
        .innerText.replace(/\s+/g, " "),
    );
    check("pack power is voltage times current", power.startsWith("Power, W -380 -210 -210"), power);
    const dod = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll("#main tbody tr")]
        .map((row) => row.innerText.replace(/\s+/g, " ").trim())
        .filter((row) => row.startsWith("Depth of discharge"))
        .join(),
    );
    check("the card calculates the depth of discharge", dod === "Depth of discharge 44.60 %", dod);
    const none = await part(page, "mppt_2_event", "d");
    check("an input without a panel shows its event", none === "Disconnected", none);
    check("serial numbers are hidden by default", !all.includes("TEST-") && !all.includes("Serial"), "found a serial");
    const odd = () =>
      page.evaluate(() =>
        [...window.card.shadowRoot.querySelectorAll("#main .odd")].map((e) => e.closest("[data-f]").dataset.f),
      );
    check("nothing stands out for a healthy battery", (await odd()).length === 0, String(await odd()));

    await page.evaluate(() => window.card.shadowRoot.getElementById("flt").focus());
    await page.keyboard.type("9023");
    const rows = () =>
      page.evaluate(() => [...window.card.shadowRoot.querySelectorAll("tbody tr")].map((r) => r.children[0].innerText));
    check("the filter finds a row by the key of a pack", String(await rows()) === "Cell 2, V", String(await rows()));
    await setStates(page, { battery_pack_1_cell_2_voltage: 3.4 });
    const focus = await page.evaluate(
      () => window.card.shadowRoot.activeElement && window.card.shadowRoot.activeElement.id,
    );
    check("the filter keeps its focus and text when a value changes", focus === "flt" && (await rows()).length === 1);
    check(
      "a cell that differs stands out",
      String(await odd()) === "d:battery_pack_1_cell_2_voltage",
      String(await odd()),
    );
    await page.keyboard.type("xyz");
    check("a filter without a result says so", (await text(page, "#main")) === "Nothing matches this filter.");
  });
  await withCard("serials", { ...DATA, show_serials: true }, {}, 1100, async (page) => {
    check("show_serials shows the serial numbers", (await text(page, "#main")).includes("TEST-battery_pack_1"));
  });
}

/** The rows of the data view and the API key that each one shows, by sensor. */
function dataKeys(page) {
  return page.evaluate(() =>
    [...window.card.shadowRoot.querySelectorAll(".tbl:not(.packs) tr")]
      .filter((r) => r.querySelector("[data-e]") && r.querySelector("td.dim"))
      .map((r) => [r.querySelector("[data-e]").dataset.e, r.querySelector("td.dim").textContent]),
  );
}

/** Every sensor that the card can open belongs to the integration, and the data view shows its key. */
async function testSensors() {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, `integration/${name}.json`), "utf8"));
  // The same entity ID as Home Assistant makes from the name.
  const id = (s) =>
    `sensor.${s.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")}`;
  const keys = new Map([...read("sensors"), ...read("calculated")].map((s) => [id(s), String(s.key)]));
  const states = Object.fromEntries([...keys.keys()].map((k) => [k.slice("sensor.indevolt_api_".length), 20]));
  const all = { states };
  for (const config of [{}, { ...DATA, show_serials: true }]) {
    await withCard(`sensors of ${config.view || "dashboard"}`, config, all, 1100, async (page) => {
      const opens = await page.evaluate(() =>
        [...window.card.shadowRoot.querySelectorAll("[data-e]")].map((b) => b.dataset.e),
      );
      const wrong = opens.filter((e) => !keys.has(e));
      check("the card opens only sensors of the integration", opens.length > 5 && wrong.length === 0, wrong.join());
      const bad = (await dataKeys(page)).filter(([e, key]) => keys.get(e) !== key);
      check("the data view shows the key of each sensor", bad.length === 0, bad.join(" | "));
    });
  }
}

/** The API keys of all sensors of the integration, from the fixed list of the integration tests. */
function sensorKeys() {
  const sensors = JSON.parse(fs.readFileSync(path.join(__dirname, "integration/sensors.json"), "utf8"));
  return [...new Set(sensors.flatMap((sensor) => [sensor.key, sensor.old_key]).filter((key) => key !== undefined))].map(
    String,
  );
}

async function testReference() {
  const act = async (page, sel) => {
    await page.evaluate((x) => window.card.shadowRoot.querySelector(x).click(), sel);
    await page.waitForTimeout(60);
  };
  const root = async (page, fn, arg) => (await page.evaluateHandle(() => window.card.shadowRoot)).evaluate(fn, arg);
  const numbers = (page) =>
    root(page, (r) =>
      [...r.querySelectorAll("#api .ky")].flatMap((c) =>
        ((c.querySelector(".mk") || c).firstChild.nodeValue.match(/\d+(–\d+)?/g) || []).map(String),
      ),
    );
  const views = (page) =>
    root(page, (r) => [...r.querySelectorAll('[data-k="view"]')].map((b) => b.textContent).join());
  const API = '[data-k="view"][data-v="api"]';
  await withCard("API reference", { ...DATA, ...EXTRA }, {}, 1100, async (page) => {
    check("there are five views", (await views(page)) === "Dashboard,Traces,Data,API,Help", await views(page));
    check("the data view has no reference", !(await root(page, (r) => !!r.querySelector("#api,.foot button"))));
    await act(page, API);
    check("API has no last change", (await text(page, "#foot")) === "");
    const all = new Set(await numbers(page));
    check("it starts with the keys of the sensors and of the docs", all.size === 213, String(all.size));
    const buttons = () =>
      root(page, (r) =>
        [...r.querySelectorAll(".cps button")].map((b) => `${b.dataset.v} ${b.lastChild.textContent}`).join(),
      );
    const counts = await buttons();
    check("the buttons count the keys", counts === "all 213,same 173,several 0,absent 5,extra 35", counts);
    const off = await root(page, (r) => [...r.querySelectorAll(".cps button:disabled")].map((b) => b.dataset.v).join());
    check("a state without keys has no active button", off === "several", off);
    const marks = (state) =>
      root(page, (r, s) => [...r.querySelectorAll(`#api td .k-${s}`)].map((m) => m.firstChild.nodeValue), state);
    const extra = new Set(await marks("extra"));
    const missing = sensorKeys().filter((key) => !all.has(key) || extra.has(key));
    check("every sensor has a key that is not only in the docs", missing.length === 0, missing.join());
    check("no other key counts as tested", sensorKeys().length === all.size - extra.size, String(sensorKeys().length));
    const colored = [...(await marks("several")), ...(await marks("absent"))];
    const confirmed = ["19177", "2107", "2108", "11005", "1501", "11042", "9085", "9101", "9117", "9133", "9270"];
    check("a confirmed key has no color", !confirmed.some((n) => colored.includes(n)) && colored.length === 5);
    await act(page, '[data-v="absent"]');
    const absent = await numbers(page);
    check("a button shows only its keys", absent.length === 5 && absent.includes("9001"), absent.join());
    await root(page, (r) => r.querySelector('[data-v="same"]').focus());
    await page.keyboard.press("ArrowRight");
    const next = await root(page, (r) => r.activeElement.dataset.v);
    check("the arrow keys skip a button that is off", next === "absent", next);
    await act(page, '[data-v="extra"]');
    const rows = await root(page, (r) => r.querySelectorAll("#api tbody tr").length);
    check("the docs have 35 keys without a sensor", (await marks("extra")).length === 35 && rows === 31, String(rows));
    // WebKit jumps to the top when the tables get other elements.
    await root(page, (r) => (window.tables = r.querySelector("#api .tables")));
    await act(page, '[data-k="api_keys"][data-v="docs"]');
    const kept = await root(page, (r) => window.tables === r.querySelector("#api .tables"));
    check("another list keeps the tables in place", kept);
    const docs = await numbers(page);
    const read = await root(page, (r) =>
      [...r.querySelectorAll("#api section:not(.o-a_t_write) .ky")].map((c) => c.firstChild.nodeValue),
    );
    check("the list of the docs has no colors", (await root(page, (r) => r.querySelectorAll("#api .mk").length)) === 0);
    check("the docs have 200 keys and one range to read", new Set(read).size === 201, String(new Set(read).size));
    check("and keys that only write", docs.includes("47005") && docs.includes("12197–12244"));
    const calls = await text(page, "#api");
    check(
      "the docs have the four calls of the HTTP API",
      ["Indevolt.GetData", "Indevolt.SetData", "Sys.GetConfig", "WiFi.GetStatus"].every((c) => calls.includes(c)) &&
        calls.includes('Request POST /rpc/Indevolt.GetData?config={"t":[1664,1665]}'),
      calls.slice(0, 300),
    );
    await act(page, '[data-k="api_tab"][data-v="modbus"]');
    const modbus = await numbers(page);
    check("Modbus has its own registers", modbus.includes("7593") && !modbus.includes("9016"), String(modbus.length));
    check("another interface keeps the list of the docs", await root(page, (r) => !r.querySelector("#api .cps")));
    const row = (start) =>
      root(
        page,
        (r, w) =>
          [...r.querySelectorAll("#api tr")]
            .map((t) =>
              [...t.querySelectorAll("th,td")].map((c) => [...c.childNodes].map((n) => n.textContent).join("; ")),
            )
            .map((cells) => cells.join(" | "))
            .filter((t) => t.startsWith(w))
            .join(),
        start,
      );
    const reserve = await row("Reserve");
    check(
      "Modbus shows the name, the type, and the access",
      reserve === "Reserve, %; BackUpSoc, uint16, writable | 1142",
      reserve,
    );
    // The sensors with their registers.
    await act(page, '[data-k="api_keys"][data-v="tested"]');
    const registers = await buttons();
    check(
      "the buttons count the registers",
      registers === "all 219,tested 0,untested 137,absent 37,extra 45",
      registers,
    );
    const names = [await row("Reserve"), await row("Transformer"), await row("Power factor")].join(" / ");
    check(
      "a sensor shows its register, or that there is none",
      names ===
        "Reserve; HTTP key 6105 | 1142 / Transformer; HTTP key 11005 | none, No register / " +
          "Power factor; HTTP key 2099 | 122",
      names,
    );
    await act(page, '[data-k="api_show"][data-v="absent"]');
    const without = await root(page, (r) => r.querySelectorAll("#api td .k-absent").length);
    check("a button shows the sensors without a register", without === 37, String(without));
    await act(page, '[data-k="api_tab"][data-v="mqtt"]');
    const points = await buttons();
    check("the points of MQTT are the keys", points === "all 213,tested 0,over_http 173,absent 5,extra 35", points);
    const again = await root(page, (r) => r.querySelector('[data-g="api_show"] [aria-checked="true"]').dataset.v);
    check("another interface shows all keys again", again === "all", again);
    // The BK1600, for reference.
    await act(page, '[data-k="api_model"][data-v="bk"]');
    check(
      "the BK1600 has no list for MQTT",
      (await text(page, "#main")).startsWith("The pages of Indevolt about Modbus"),
    );
    check("and then no filter", !(await root(page, (r) => !!r.querySelector('#flt,[data-g="api_keys"]'))));
    await act(page, '[data-k="api_tab"][data-v="http"]');
    const other = await buttons();
    check("the BK1600 has its own keys", other === "all 94,tested 0,untested 33,other 10,absent 50,extra 1", other);
    const meter = [await row("P1 meter power"), await row("AC input |")].join(" / ");
    check(
      "a key shows that of the SolidFlex 2000 when it differs",
      meter.startsWith("P1 meter power; SolidFlex 2000: 11016 | 21028, Other key, not tested / AC input | 2101"),
      meter,
    );
    check(
      "Dynamis does not support the BK1600",
      (await text(page, "#api .an")).includes("does not support these batteries"),
    );
    await act(page, '[data-k="api_keys"][data-v="docs"]');
    const old = new Set(await numbers(page));
    check(
      "the docs of the BK1600 have its own keys",
      ["7620", "10114–10122", "47015"].every((n) => old.has(n)),
      [...old].join(),
    );
    await act(page, '[data-k="api_model"][data-v="sf"]');
    await act(page, '[data-k="api_tab"][data-v="mqtt"]');
    const mqtt = await text(page, "#api");
    check(
      "MQTT shows the topics",
      mqtt.includes("/test/subtopic/control_ack") && mqtt.includes("not use MQTT") && mqtt.includes("commandString"),
    );
    await root(page, (r) => r.querySelector('[data-k="api_tab"][data-v="mqtt"]').focus());
    await page.keyboard.press("ArrowLeft");
    const focus = await root(page, (r) => r.activeElement.dataset.v + r.activeElement.getAttribute("aria-checked"));
    check("the arrow keys choose a tab and keep the focus", focus === "modbustrue", focus);
    await setStates(page, { battery_power: -300 });
    const still = await root(page, (r) => r.activeElement.dataset.v);
    check(
      "a new value keeps the list and the focus",
      still === "modbus" && (await numbers(page)).includes("7593"),
      still,
    );
    const found = async (word) => {
      await page.evaluate((w) => {
        const el = window.card.shadowRoot.getElementById("flt");
        el.value = w;
        el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      }, word);
      return String(await numbers(page));
    };
    check("the filter searches the reference", (await found("7599")) === "7599", await found("7599"));
    check("a number finds its range", (await found("7100")) === "7080–7127", await found("7100"));
    await found("xyz");
    check("no result says so", (await text(page, "#api")).endsWith("Nothing matches this filter."));
    await found("");
    await act(page, '[data-k="view"][data-v="data"]');
    check(
      "the data view is back",
      (await text(page, "#main")).includes("Battery packs") && !(await text(page, "#api")),
    );
    await act(page, API);
    check("API keeps its choice", (await numbers(page)).includes("7593"));
  });
  for (const [name, config, width] of [
    ["a wall display", { ...EXTRA, kiosk: true }, 1920],
    ["a card without controls", { ...EXTRA, show_controls: false }, 1100],
  ]) {
    await withCard(name, config, {}, width, async (page) =>
      check(`${name} has no buttons for API and Help`, (await views(page)) === "", await views(page)),
    );
  }
  await withCard("reference on a smartphone", EXTRA, {}, 390, async (page) => {
    await act(page, API);
    for (const [tab, keys, model = "sf"] of [
      ["http", "tested"],
      ["http", "docs"],
      ["modbus", "tested"],
      ["modbus", "docs"],
      ["mqtt", "tested"],
      ["mqtt", "docs"],
      ["http", "tested", "bk"],
      ["http", "docs", "bk"],
    ]) {
      await act(page, `[data-k="api_model"][data-v="${model}"]`);
      await act(page, `[data-k="api_tab"][data-v="${tab}"]`);
      await act(page, `[data-k="api_keys"][data-v="${keys}"]`);
      const wide = await root(
        page,
        (r) => [...r.querySelectorAll("#api .tw")].filter((t) => t.scrollWidth > t.clientWidth + 1).length,
      );
      check(`every table fits on a smartphone, ${tab} ${keys} ${model}`, wide === 0, String(wide));
    }
  });
}

async function testHelp() {
  const root = async (page, fn, arg) => (await page.evaluateHandle(() => window.card.shadowRoot)).evaluate(fn, arg);
  const words = (page) => root(page, (r) => [...r.querySelectorAll("#help th")].map((t) => t.textContent));
  const find = async (page, word) => {
    await root(
      page,
      (r, w) => {
        const el = r.getElementById("flt");
        el.value = w;
        el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      },
      word,
    );
    return (await words(page)).join();
  };
  await withCard("Help", EXTRA, {}, 1100, async (page) => {
    await open(page, "help");
    const all = await words(page);
    check("Help explains 55 words", all.length === 55 && all.includes("MOSFET"), String(all.length));
    check("a word has no unit", !all.some((w) => /, (%|°C|A|V)$/.test(w)), all.join());
    const colors = await root(page, (r) => [...r.querySelectorAll("#help .mk")].map((m) => m.className).join());
    check(
      "Help shows the colors",
      colors.startsWith("mk,mk col k-several,mk col k-absent,mk col k-extra,mk col k-tested,"),
      colors,
    );
    check("Help has no last change", (await text(page, "#foot")) === "");
    check("the filter finds a word", (await find(page, "mosfet")) === "MOSFET,MOSFET", await find(page, "mosfet"));
    check("the filter finds a confirmed key", (await find(page, "11042")) === "MOSFET", await find(page, "11042"));
    const second = (await find(page, "2278")) + (await text(page, "#help"));
    check("a confirmed key names its second key", second.includes("2108 The docs also have 2278."), second);
    const codes = ((await find(page, "9278")) + (await text(page, "#help"))).replaceAll("\u00a0", " ");
    const own = "1000 = Standby, 1001 = Charging, 1002 = Discharging, 1003 = Protection.";
    check("Help has the codes that are wrong in the docs", codes.includes(`Docs: 0, 1, 2. Battery: ${own}`), codes);
    const input = ((await find(page, "26910")) + (await text(page, "#help"))).replaceAll("\u00a0", " ");
    check(
      "Help has the codes of the solar inputs",
      input.includes("Docs: 1000–1011. Battery: 1 = Powered Off, 4 = Running, 7 = Standby, 8 = Fault."),
      input,
    );
    check("the filter finds an explanation", (await find(page, "guards")) === "BMS", await find(page, "guards"));
    await find(page, "xyz");
    check("no word says so", (await text(page, "#help")).endsWith("Nothing matches this filter."));
  });
  for (const language of ["en", "nl"]) {
    await withCard(`Help in ${language}`, EXTRA, { language }, 320, async (page) => {
      await open(page, "help");
      const wide = await root(page, (r) =>
        [...r.querySelectorAll("#help .tw")]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.textContent.slice(0, 20))
          .join(),
      );
      check(`Help fits on the smallest smartphone in ${language}`, wide === "", wide);
    });
  }
  const { browser, page } = await launch({ width: 600, height: 600 });
  await installMock(page, {}, {});
  const said = await page.evaluate(() => {
    try {
      window.card.setConfig({ type: "custom:dynamis-card", view: "help" });
      return "accepted";
    } catch (e) {
      return e.message;
    }
  });
  check("the card does not start in Help", said.includes("view"), said);
  await browser.close();
}

async function testLimits() {
  const orange = (page) =>
    page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll("#main .odd")].map((e) => e.closest("[data-f]").dataset.f).join(),
    );
  const cases = [
    ["battery_pack_1_soc", 40],
    ["battery_pack_1_soh", 70],
    ["battery_pack_1_temperature", 50],
    ["battery_pack_1_temperature", 2],
    ["battery_pack_1_temperature_mos", 65],
    ["battery_pack_1_state", "Protection"],
    ["mppt_1_event", "Short Circuit"],
    ["inverter_event", "Ground Fault"],
  ];
  await withCard("limits", DATA, {}, 1100, async (page) => {
    for (const [sensor, value] of cases) {
      const before = battery()[sensor];
      await setStates(page, { [sensor]: value });
      const odd = await page.evaluate(() =>
        [...window.card.shadowRoot.querySelectorAll("#main .odd")].map((e) => e.closest("[data-f]").dataset.f),
      );
      check(`${sensor} ${value} stands out`, String(odd) === `d:${sensor}`, String(odd));
      await setStates(page, { [sensor]: before });
    }
    await setStates(page, { battery_pack_1_bms_firmware_version: 11050 });
    const both = await orange(page);
    check(
      "without a version that most packs have, all packs stand out",
      both === "d:battery_pack_1_bms_firmware_version,d:battery_pack_2_bms_firmware_version",
      both,
    );
    await setStates(page, pack("battery_pack_3", {}));
    const one = await orange(page);
    check("only the pack with other firmware stands out", one === "d:battery_pack_1_bms_firmware_version", one);
    await setStates(page, { inverter_event: "Ground Fault" });
    check("an inverter event shows in the header", (await text(page, "#head")).includes("Ground Fault"));
  });
  // Every limit, with a value that only stands out with the own limit, and one that only does with the default.
  const own = {
    limit_cell_spread: 0.1,
    limit_charge_spread: 20,
    limit_health_low: 90,
    limit_temperature_low: -5,
    limit_temperature_high: 40,
    limit_electronics_high: 50,
  };
  await withCard("own limits", { ...DATA, ...own }, {}, 1100, async (page) => {
    for (const [field, value, odd] of [
      ["cell_2_voltage", 3.4, false],
      ["cell_2_voltage", 3.45, true],
      ["soc", 45, false],
      ["soc", 30, true],
      ["soh", 85, true],
      ["temperature", 2, false],
      ["temperature", 42, true],
      ["temperature_mos", 55, true],
    ]) {
      const sensor = `battery_pack_1_${field}`;
      await setStates(page, { [sensor]: value });
      const got = await orange(page);
      check(
        `own limit: ${field} ${value} ${odd ? "stands" : "does not stand"} out`,
        got === (odd ? `d:${sensor}` : ""),
        got,
      );
      await setStates(page, { [sensor]: battery()[sensor] });
    }
  });
}

/** What stands out: the list on the Dashboard, the tiles, the traces, the header, and the wall display. */
async function testAttention() {
  const time = { now: "2026-12-27T14:20:00+01:00", statistics: "2026-11-20T00:00:00Z" };
  const count = (page, sel) => page.evaluate((q) => window.card.shadowRoot.querySelectorAll(q).length, sel);
  const act = (page, sel) => page.evaluate((q) => window.card.shadowRoot.querySelector(q).click(), sel);
  /** The warning in the header. */
  const head = async (page) => ((await count(page, ".hs")) ? text(page, ".hs") : "");
  const list = (page) =>
    page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".stand .row")].map((r) =>
        [...r.children].map((c) => c.textContent).join(" | "),
      ),
    );
  const flags = (page) =>
    page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll("#main .odd")].map(
        (e) => `${e.closest("[data-f]").dataset.f} ${e.textContent}`,
      ),
    );
  const states = battery({
    ...pack("battery_pack_3", { soc: 46, cell_1_voltage: 3.28 }),
    ...pack("battery_pack_4", { soc: 54, temperature: 47 }),
    battery_pack_1_temperature_mos: 63,
    battery_pack_2_soh: 70,
    mppt_3_event: "Short Circuit",
  });
  await withCard("what stands out", {}, { ...time, states }, 1100, async (page) => {
    const got = await list(page);
    const want = [
      "MPPT 3, Event | Short Circuit",
      "Pack 1, MOS temperature | 60 °C or warmer | 63 °C",
      "Pack 2, SoH | below 80 % | 70 %",
      "Pack 3, Cell 1 | 0.06 V below the other cells | 3.28 V",
      "Pack 3, SoC | 9 % below the other packs | 46 %",
      "Pack 4, Battery temperature | 45 °C or warmer | 47 °C",
    ];
    check("the Dashboard lists what stands out, and why", got.join() === want.join(), got.join(" / "));
    const tiles = await flags(page);
    const values = [
      "temp_mos:1 63 °C, 60 °C or warmer",
      "m:soh:2 70 %, below 80 %",
      "c1:3 3.28 V, 0.06 V below the other cells",
      "m:soc:3 46 %, 9 % below the other packs",
      "temp_battery:4 47 °C, 45 °C or warmer",
      "m:mppt_3 Short Circuit, an event of the battery",
    ];
    check("the same values are orange in the tiles", tiles.join() === values.join(), tiles.join(" / "));
    const lines = await page.evaluate(() => {
      const b = window.card.shadowRoot.querySelector(".dash .cell>b");
      return b.getBoundingClientRect().height / parseFloat(getComputedStyle(b).fontSize);
    });
    check("an orange cell voltage stays on one line", lines > 0 && lines < 2, lines);
    const green = await page.evaluate(() => window.card.shadowRoot.querySelectorAll(".can .odd").length);
    check("no orange on the green of a cell", green === 0, String(green));
    check("a high value is not a warning in the header", (await head(page)) === "", await head(page));
    await page.evaluate(() => window.card.shadowRoot.querySelector('[data-f="o:battery_pack_3_soc"]').click());
    await page.waitForTimeout(80);
    const focus = await page.evaluate(() => window.card.shadowRoot.activeElement.dataset.chart);
    check("a row of the list opens its chart", focus === "pack_soc-3", focus);
    await open(page, "dashboard");
    await setStates(page, battery({ ...pack("battery_pack_3", {}), ...pack("battery_pack_4", {}) }));
    check("without them the list is gone", (await count(page, ".stand,.odd")) === 0);
  });
  await withCard("one pack", {}, { ...time, states: battery({ battery_pack_1_soc: 40 }) }, 1100, async (page) => {
    const got = (await list(page)).join();
    check(
      "the charge is compared with the middle of all packs",
      got === "Pack 1, SoC | 15 % below the other packs | 40 %",
      got,
    );
  });
  // The events.
  await withCard(
    "alarms",
    {},
    { ...time, states: battery({ battery_pack_2_state: "Protection" }) },
    1100,
    async (page) => {
      check("a pack in protection shows in the header", (await head(page)) === "Pack 2: Protection", await head(page));
      const tile = await page.evaluate(() => window.card.shadowRoot.querySelector('[data-f="p:2"]').textContent);
      check("and in its tile", tile.startsWith("Protection"), tile);
      await setStates(page, { system_event: "Current Limiting" });
      check("an event of the system goes first", (await head(page)) === "Current Limiting", await head(page));
      await setStates(page, { inverter_event: "Ground Fault" });
      check("and an event of the inverter before that", (await head(page)) === "Ground Fault", await head(page));
      const rows = await list(page);
      const want = [
        "Inverter, Event | Ground Fault",
        "System, Event | Current Limiting",
        "Pack 2, State | The pack protects itself | Protection",
      ];
      check("the list has all of them", rows.join() === want.join(), rows.join(" / "));
      await setStates(page, {
        system_event: "Grid Charging",
        inverter_event: "No Events",
        battery_pack_2_state: "Charging",
      });
      check("a normal event of the system is no alarm", (await list(page)).length === 0 && (await head(page)) === "");
    },
  );
  const sensors = JSON.parse(fs.readFileSync(path.join(__dirname, "integration/sensors.json"), "utf8"));
  const events = Object.values(sensors.find((s) => s.name.endsWith("Inverter Event")).codes);
  await withCard("Dutch events", {}, { ...time, language: "nl" }, 1100, async (page) => {
    const same = await page.evaluate((all) => all.filter((e) => window.card._state(e) === e), events);
    check(`all ${events.length} events of the inverter have a Dutch text`, same.length === 0, same.join());
  });
  // The main unit rests while the packs feed the home, as measured with a real battery.
  const evening = (main) =>
    battery({
      ...pack("master_battery", { soc: 10, current: main, cell_1_voltage: 3.28, cell_2_voltage: 3.28 }),
      ...pack("battery_pack_1", { soc: 11, current: 15.3, cell_1_voltage: 3.22, cell_2_voltage: 3.21 }),
      ...pack("battery_pack_2", { soc: 11, current: 14.5, cell_1_voltage: 3.22, cell_2_voltage: 3.22 }),
      battery_power: 191,
    });
  await withCard("a unit at rest", DATA, { ...time, states: evening(0) }, 1100, async (page) => {
    check("a cell of a unit at rest does not stand out", (await count(page, ".odd")) === 0);
    await setStates(page, { battery_pack_2_cell_1_voltage: 3.15 });
    const data = await count(page, ".odd");
    check("a low cell of a busy pack does", data === 1, String(data));
    await open(page, "dashboard");
    const weak = await list(page);
    check(
      "the reason names the busy cells",
      /^Pack 2, Cell 1 \| 0\.0[67] V below the other cells/.test(weak.join()),
      weak.join(),
    );
  });
  await withCard("units that all work", {}, { ...time, states: evening(15) }, 1100, async (page) => {
    check("with the same work, the cells are compared", (await list(page)).length === 2, (await list(page)).join());
  });
  // The traces compare every pack at the same step.
  const strict = { view: "traces", resolution_today: "15min", limit_cell_spread: 0.004, limit_temperature_high: 15 };
  await withCard("orange in the traces", strict, time, 1100, async (page) => {
    const odd = (id) =>
      page.evaluate(
        (tile) =>
          [...window.card.shadowRoot.querySelectorAll(`[data-tile="${tile}"] .lg`)]
            .map((e) =>
              e.querySelector("b").classList.contains("odd")
                ? `${e.textContent.trim()} (${e.querySelector("b").title})`
                : "",
            )
            .filter(Boolean)
            .join(),
        id,
      );
    await openPart(page, "compare");
    const cells = await odd("cell_1");
    check(
      "a cell stands out above its chart, with the reason",
      /^Main 3\.\d\d V \(0\.\d\d V below the other cells\)/.test(cells),
      cells,
    );
    const known = await page.evaluate(() => window.card._drawn.s.current_1.some((v) => v !== null));
    check("the charts of the cells know which pack works", known);
    await act(page, '[data-jump="temperature"]');
    await page.waitForTimeout(150);
    await page.evaluate(() => window.card._choose(2, true, "temperature"));
    const night = await odd("temperature");
    await page.evaluate(() => window.card._choose(50, true, "temperature"));
    const noon = await odd("temperature");
    const say = await text(page, "#say");
    check(
      "a value follows the chosen moment",
      !night.includes("Pack 2") && noon.includes("Pack 2"),
      `${night} / ${noon}`,
    );
    check("a screen reader gets the reason", say.includes("15 °C or warmer"), say);
    await openPart(page, "pack-0");
    const own = await odd("pack_cells-0");
    check("the chart of one pack also says why", /^Cell 1 3\.\d\d V \(0\.\d\d V below/.test(own), own);
  });
  // Messages.
  const off = Object.fromEntries(Object.keys(battery()).map((k) => [k, "unavailable"]));
  await withCard("no answer", {}, { ...time, states: off }, 1100, async (page) => {
    check("the header says that there is no answer", (await head(page)) === "No answer", await text(page, "#head"));
    const main = await text(page, "#main");
    check("the message says since when", main.includes("No answer since 14:20."), main);
    await act(page, '[data-f="off"]');
    await page.waitForTimeout(100);
    await openPart(page, "compare");
    const chips = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".pk")].map((b) => b.textContent).join(),
    );
    check("the traces stay there, with all packs", (await count(page, "svg.c .li")) > 5 && chips === "Main,1,2", chips);
    await open(page, "dashboard");
    check("the Dashboard has the message again", (await text(page, "#main")).startsWith("The battery does not answer"));
  });
  await withCard("no answer on the wall", { kiosk: true }, { ...time, states: off }, 1280, async (page) => {
    check("a wall display has no button", (await count(page, "button")) === 0 && (await count(page, ".msg")) === 1);
  });
  await withCard("no data", { view: "traces" }, time, 1100, async (page) => {
    await page.evaluate(() => {
      const { card } = window;
      card._hass = { ...card._hass, callWS: async () => ({}) };
      card._past.clear();
      card._trace = null;
      card._update();
    });
    await page.waitForTimeout(100);
    const note = await text(page, "#tnote");
    const shown = await page.evaluate(() => getComputedStyle(window.card.shadowRoot.querySelector("#plot")).visibility);
    check(
      "a period without data has a message in place of the charts",
      note === "No data for this period." && shown === "hidden",
      `${note} ${shown}`,
    );
  });
}

async function testUnavailable() {
  await withCard("one request missed", {}, { now: undefined }, 1100, async (page) => {
    await setStates(page, { ac_input: "unavailable" });
    check("a value stays when one request is missed", (await part(page, "from_grid")) === "From grid 500 W");
    await page.evaluate(() => {
      const real = Date.now;
      Date.now = () => real() + 61000;
      window.card._update();
    });
    check(
      "the value is gone after a minute",
      (await part(page, "from_grid")) === "From grid – W",
      await part(page, "from_grid"),
    );
  });
  const off = Object.fromEntries(Object.keys(battery()).map((k) => [k, "unavailable"]));
  await withCard("all unavailable", {}, { states: off }, 1100, async (page) => {
    check(
      "an unreachable battery shows a message",
      (await text(page, "#main")).startsWith("The battery does not answer"),
    );
    await setStates(page, battery());
    check("the card comes back by itself", (await text(page, "#sum")).includes("55.40"));
  });
  await withCard("no sensors", {}, { states: {} }, 1100, async (page) => {
    const main = await text(page, "#main");
    check(
      "missing sensors show what the card looks for",
      main.includes("sensor.indevolt_api_battery_operating_state"),
      main,
    );
  });
  await withCard(
    "unknown values",
    DATA,
    { states: battery({ battery_soc_high_precision: "unknown", battery_capacity: null }) },
    1100,
    async (page) => {
      const bad = /NaN|null|undefined|Infinity/;
      check("no NaN, null, or undefined in the tables", !bad.test(await text(page)), await text(page));
      await open(page, "dashboard");
      const sum = await text(page, "#sum");
      check("the summary falls back to the rounded charge", sum.startsWith("55% Charging 800 W"), sum);
      check("no NaN, null, or undefined in the text", !bad.test(await text(page)), await text(page));
    },
  );
}

/** The rows of the table with calculated values: name and value. */
function calculated(page) {
  return page.evaluate(() =>
    Object.fromEntries(
      [...window.card.shadowRoot.querySelectorAll(".o-t_calculated tbody tr")].map((r) =>
        [...r.children].map((c) => c.innerText.replace(/\s+/g, " ").trim()),
      ),
    ),
  );
}

async function testCalculated() {
  const same = (name, got, want) => {
    const bad = Object.entries(want).filter(([k, v]) => got[k] !== v);
    check(name, bad.length === 0, JSON.stringify(bad.map(([k, v]) => [k, v, got[k]])));
  };
  const opens = (page, sel) =>
    page.evaluate((x) => [...window.card.shadowRoot.querySelectorAll(x)].map((b) => b.dataset.f), sel);
  await withCard("calculated", DATA, {}, 1100, async (page) => {
    same("the card shows every calculated value", await calculated(page), {
      "Usable energy": "2.44 kWh",
      "Time remaining": "3 h 0 min",
      "End time": "13:45",
      "System efficiency": "91.1 %",
      "Conversion loss": "80 W",
      "Round trip DC": "90.0 %",
      "Round trip AC": "80.0 %",
      "Solar panel performance": "37.5 %",
      "Battery life left": "21 y 6 mo 27 d",
      "Estimated end of life": "Jul 24, 2048",
    });
    const buttons = (await opens(page, ".o-t_calculated button")).join();
    const own = [
      "inverter_efficiency",
      "dc_round_trip_efficiency",
      "ac_round_trip_efficiency",
      "solar_panels_performance",
    ];
    const want = [...own, "battery_lifespan_remaining_days"].map((x) => `d:${x}`).join();
    check("a calculated value without a sensor is not a button", buttons === want, buttons);
    await setStates(page, { conversion_loss: 80, ac_output: 21 });
    check(
      "a calculated value with a sensor of its own opens a history",
      (await part(page, "conversion_loss", "d")) === "79 W",
    );
    await setStates(page, { battery_soc_high_precision: 6 });
    check("a low charge shows what is wrong", (await calculated(page))["Usable energy"] === "Shutdown imminent");
    await setStates(page, { battery_soc_high_precision: 20, backup_reserve_soc: 50 });
    check("a charge below the reserve says so", (await calculated(page))["Usable energy"] === "Backup reserve");
  });
  const own = {
    ...battery(),
    master_battery_power: -380,
    battery_pack_1_power: -210,
  };
  await withCard("power of the packs", DATA, { states: own }, 1100, async (page) => {
    const power = (await opens(page, ".o-t_packs button")).filter(
      (f) => f.endsWith("_power") && !f.includes("heating"),
    );
    const want = "d:master_battery_power,d:battery_pack_1_power";
    check("the power of a pack opens its own sensor", power.join() === want, power.join());
    const twice = (await opens(page, ".o-t_packs button")).filter((f) => f === "d:battery_pack_2_voltage").length;
    check("the power of a pack without a sensor opens the voltage", twice === 2, String(twice));
  });
  await withCard("life at the end of a month", DATA, { now: "2027-01-31T23:30:00+01:00" }, 1100, async (page) => {
    const got = await page.evaluate(() => [0, 1, 28, 29, 365, 7936].map((n) => window.card._durDays(n)).join(", "));
    check("days become years, months, and days", got === "0 d, 1 d, 1 mo, 1 mo 1 d, 1 y, 21 y 8 mo 23 d", got);
    const cells = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".o-t_packs tbody tr")]
        .filter((r) => r.textContent.startsWith("Cell "))
        .flatMap((r) => [...r.children].slice(1).map((c) => c.textContent.trim())),
    );
    check(
      "every cell voltage has two decimals",
      cells.length > 4 && cells.every((t) => /^\d\.\d\d$/.test(t)),
      cells.join(),
    );
  });
  const less = battery({
    ...pack("battery_pack_2", { soc: 0, voltage: 0 }),
    battery_capacity: null,
    battery_lifespan_remaining_days: 0,
    solar_panels_performance: "unavailable",
  });
  await withCard("calculated, one pack", DATA, { states: less }, 1100, async (page) => {
    const got = await calculated(page);
    check("an old battery has no life left", got["Battery life left"] === "0 d");
    check("no panel performance without a value of its sensor", got["Solar panel performance"] === undefined);
    await open(page, "dashboard");
    check("without the capacity there is no end time", (await text(page, ".say")) === "Charging 800 W");
    await setStates(page, { battery_power: 700 });
    check("also while the battery discharges", (await text(page, ".say")) === "Discharging 700 W");
  });
}

async function testAverage() {
  const at = async (page, time, changes = {}) => {
    await page.clock.setFixedTime(new Date(`2026-12-27T${time}+01:00`));
    await setStates(page, { battery_charging_daily_kwh: Math.random(), ...changes });
    return text(page, ".say");
  };
  await withCard("average", {}, {}, 1100, async (page) => {
    const first = await at(page, "10:45:30", { battery_power: -200 });
    check(
      "the end time stays when the power changes",
      first === "Full at 13:45 Charging with 200 W, 2 h 59 min to go",
      first,
    );
    const minute = await at(page, "10:46:00");
    check(
      "the first minutes use the average until then",
      minute.startsWith("Full at 15:34 ") && minute.endsWith(", 4 h 48 min to go"),
      minute,
    );
    for (const t of ["10:47:00", "10:48:00", "10:49:00"]) await at(page, t);
    const five = await at(page, "10:50:00");
    check(
      "after five minutes the average is complete",
      five.startsWith("Full at 20:04 ") && five.endsWith(", 9 h 14 min to go"),
      five,
    );
    for (const t of ["10:51:00", "10:52:00"]) await at(page, t);
    await at(page, "10:52:00", { battery_power: -800 });
    for (const t of ["10:53:00", "10:54:00"]) await at(page, t);
    const same = await at(page, "10:54:30");
    check("the end time stays for five minutes", same === "Full at 20:04 Charging with 800 W, 9 h 9 min to go", same);
    const next = await at(page, "10:55:00");
    check(
      "then it follows the average of five minutes",
      next.startsWith("Full at 15:12 ") && next.endsWith(", 4 h 17 min to go"),
      next,
    );
    const turn = await at(page, "10:55:10", { battery_power: 700 });
    check(
      "a change to discharging counts at once",
      turn.startsWith("At the reserve at 14:25 ") && turn.endsWith(", 3 h 29 min to go"),
      turn,
    );
    const reserve = await at(page, "10:55:20", { backup_reserve_soc: 50 });
    check(
      "a new reserve counts at once",
      reserve.startsWith("At the reserve at 11:20 ") && reserve.endsWith(", 25 min to go"),
      reserve,
    );
  });
  const history = [
    [400, -100],
    [200, -700],
  ];
  await withCard("average from the history", {}, { history }, 1100, async (page) => {
    const sum = await text(page, ".say");
    check(
      "the history gives the average at once",
      sum.startsWith("Full at 15:33 ") && sum.endsWith(", 4 h 48 min to go"),
      sum,
    );
    const asked = await page.evaluate(() => `${window.asked.type} ${window.asked.entity_ids}`);
    check(
      "the card only asks for the power of the battery",
      asked === "history/history_during_period sensor.indevolt_api_battery_power",
      asked,
    );
  });
}

async function testTraces() {
  const count = (page, sel) => page.evaluate((x) => window.card.shadowRoot.querySelectorAll(x).length, sel);
  const time = { now: "2026-12-27T14:20:00+01:00", statistics: STATISTICS };
  // The period, and the step of the values that show.
  const when = (page) =>
    page.evaluate(() => {
      const card = window.card;
      const d = card._drawn;
      const at = card._at;
      return `${card._spanText(d.span)} · ${at === null ? "latest " : ""}${card._stepText(at === null ? d.last : at)}`;
    });
  const moment = (page) => text(page, "#moment");
  const act = async (page, sel) => {
    await page.evaluate((x) => window.card.shadowRoot.querySelector(x).click(), sel);
    await page.waitForTimeout(60);
  };
  /** The names and values above the charts, by the name of the chart. */
  const values = (page) =>
    page.evaluate(() =>
      Object.fromEntries(
        [...window.card.shadowRoot.querySelectorAll(".tc")].map((tile) => [
          tile.dataset.tile,
          [...tile.querySelectorAll(".lg")].map((e) => e.textContent.replace(/\s+/g, " ").trim()).join(),
        ]),
      ),
    );
  const steps = (page) =>
    page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll('[data-g="res"] button')].map((b) => b.dataset.v).join(),
    );
  await withCard("traces", TRACES, time, 1100, async (page) => {
    const names = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll('[data-tp="battery"] h3')]
        .map((e) => e.firstChild.textContent.trim())
        .join(),
    );
    check("the traces start with the whole battery", names === BATTERY, names);
    check("a day has steps of 15 minutes", (await when(page)) === "Today · latest 14:15 – 14:30", await when(page));
    check("the buttons show the period", (await text(page, ".cbtn")) === "Today");
    check("the time of the latest values stands next to them", (await moment(page)) === "Latest: 14:15 – 14:30");
    const first = await values(page);
    check("charging has its own value", /^Charging 6\d\d W,Discharging 0 W$/.test(first.power), first.power);
    check(
      "the voltage is that of all packs together",
      first.battery_voltage === "Total 20.26 V",
      first.battery_voltage,
    );
    check(
      "the current is the average of all packs",
      /^Charging 3\d\.\d A,Discharging 0\.0 A$/.test(first.battery_current),
      first.battery_current,
    );
    const product = (20.26 * parseFloat(first.battery_current.slice(9))) / parseFloat(first.power.slice(9));
    check("together they give the power", Math.abs(product - 1) < 0.02, String(product));
    await page.evaluate(() => window.card.shadowRoot.querySelector('[data-jump="charge"]').click());
    await page.waitForTimeout(150);
    const { charge } = await values(page);
    check("the energy since midnight", /^Charged 3\.\d\d kWh,Discharged 0\.00 kWh$/.test(charge), charge);
    const asks = () =>
      page.evaluate(() => window.statAsks.map((a) => `${a.period} ${a.types} ${a.statistic_ids.length}`).join());
    const loaded = () => page.evaluate(() => [...window.card._trace.loaded].join());
    await openPart(page, "compare");
    const packs = await values(page);
    check("every pack has a value", /^Main 6\.74 V,Pack 1 6\.75 V,Pack 2 6\.76 V$/.test(packs.voltage), packs.voltage);
    const near = await loaded();
    check("only the charts near the screen load", near.includes("cell_2") && !near.includes("heating"), near);
    const dim = await page.evaluate(() => window.card.shadowRoot.querySelectorAll(".tc:first-child .wait").length);
    check("a chart with values of another chart is ready", dim === 0);
    await page.evaluate(() => window.card.shadowRoot.querySelector('[data-jump="heating"]').click());
    await page.waitForTimeout(120);
    const late = await page.evaluate(() => {
      const all = window.statAsks.flatMap((a) => (a.period === "5minute" ? a.statistic_ids : []));
      return { twice: all.length - new Set(all).size, probe: all.filter((id) => id.endsWith("battery_power")).length };
    });
    const heating = await values(page);
    check(
      "the others load when they come near",
      (await loaded()).includes("heating") && /^Main 2\d\.\d °C/.test(heating.heating),
      heating.heating,
    );
    // The power of the battery also tells whether the short steps are still there.
    check("and no sensor is asked for twice", late.twice === late.probe - 1, JSON.stringify(late));
    const spy = () => page.evaluate(() => window.card.shadowRoot.querySelector(".rj[aria-current]").dataset.jump);
    check("the list marks the chart on the screen", /^(temperature|mos|heating)$/.test(await spy()), await spy());
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(80);
    check("and goes back with the page", (await spy()) === "battery_voltage", await spy());
    await openPart(page, "battery");
    const want = await asks();
    await setStates(page, { battery_power: -500 });
    check("a new state asks for nothing", (await asks()) === want);
    const left = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll("svg.c .grid:not(.v)")].map((p) => p.getAttribute("d").split(" ")[0]),
    );
    check("all charts have the same left edge", new Set(left).size === 1, String([...new Set(left)]));

    await page.evaluate(() => window.card.shadowRoot.querySelector('[data-chart="power"]').focus());
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("PageUp");
    check("the keys choose a moment", (await when(page)) === "Today · 13:15 – 13:30", await when(page));
    const say = await text(page, "#say");
    check("a chosen moment is read out", /^13:15 – 13:30: Power\. Charging \d+ W, Discharging 0 W$/.test(say), say);
    const cursors = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll("svg.c.on .cur")].map((e) => e.getAttribute("transform")),
    );
    check("one cursor goes through every chart", cursors.length > 3 && new Set(cursors).size === 1, String(cursors));
    await setStates(page, { battery_power: -510 });
    const kept = await page.evaluate(() => window.card.shadowRoot.activeElement.dataset.chart);
    check("the moment and the focus stay with a new state", kept === "power" && (await when(page)).includes("13:15"));
    await page.keyboard.press("Escape");
    check("Escape goes back to the latest values", (await when(page)).includes("latest"));

    await act(page, '[data-act="back"]');
    check("the arrow goes one day back", (await when(page)) === "Yesterday · latest 23:45 – 00:00", await when(page));
    await page.evaluate(() => window.card._choose(19 * 4, true));
    const evening = await values(page);
    check("discharging has its own value", evening.power === "Charging 0 W,Discharging 450 W", evening.power);
    check("the chosen time stands next to the buttons", (await moment(page)) === "19:00 – 19:15", await moment(page));
    await act(page, '[data-act="forward"]');
    check(
      "today is the last day",
      await page.evaluate(() => window.card.shadowRoot.querySelector('[data-act="forward"]').disabled),
    );

    const period = async (id) => {
      if (id[0] !== "q") {
        await act(page, `[data-k="period"][data-v="${id}"]`);
        return;
      }
      await act(page, '[data-act="calendar"]');
      await act(page, `[data-period="${id}"]`);
    };
    await period("week");
    const week = "Dec 21 – 27 · latest Sun, Dec 27, 13:00 – 14:00";
    check("a week has steps of an hour", (await when(page)) === week, await when(page));
    check("a week can have steps of 15 minutes", (await steps(page)) === "15min,hour,day", await steps(page));
    await act(page, '[data-k="res"][data-v="15min"]');
    const quarters = await page.evaluate(() => window.card._drawn.count);
    check("a week has 672 quarters of an hour", quarters === 672, String(quarters));
    await act(page, '[data-act="back"]');
    await act(page, '[data-act="back"]');
    await page.waitForTimeout(100);
    check("an older week has no short steps", (await steps(page)) === "hour,day", await steps(page));
    check(
      "an older week opens in steps of an hour",
      (await when(page)).startsWith("Dec 7 – 13 · latest Sun, Dec 13, 23:00"),
    );
    check("the time has its day", (await moment(page)) === "Latest: Sun, Dec 13, 23:00 – 00:00", await moment(page));
    await period("month");
    check("the steps of a month", (await steps(page)) === "hour,day,week", await steps(page));
    check("a month shows its name", (await when(page)).startsWith("December 2026 · latest"), await when(page));
    await act(page, '[data-act="back"]');
    check("the arrow goes one month back", (await when(page)).startsWith("November 2026"), await when(page));
    const nothing = await page.evaluate(() => window.card.shadowRoot.querySelector('[data-act="back"]').disabled);
    check("there is nothing before the first statistics", nothing);
    await period("year");
    check("a year has steps of a week", (await when(page)) === "2026 · latest Dec 21 – 27", await when(page));
    const long = await values(page);
    check(
      "a long period shows energy, and the highest power",
      /^Charging 8\d\d W,Discharging 450 W$/.test(long.power) &&
        /^Charging 4\d\.\d A,Discharging 2\d\.\d A$/.test(long.battery_current) &&
        /^Charged \d+\.\d\d kWh,Discharged \d+\.\d\d kWh$/.test(long.charge),
      JSON.stringify(long),
    );
    const kind = await page.evaluate(() => window.card.shadowRoot.querySelector("#plot").dataset.style);
    check("steps of a week are bars by themselves", kind === "bars", kind);
    check("the steps of a year", (await steps(page)) === "day,week,month", await steps(page));
    await period("q4");
    const quarter = await when(page);
    const dates = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll('[data-chart="power"] .ax[text-anchor="middle"]')]
        .map((e) => e.textContent)
        .join(),
    );
    check("a quarter has dates below the charts", dates.startsWith("Sep 28,Oct 12,Oct 26"), dates);
    check("the steps of a quarter", (await steps(page)) === "day,week,month", await steps(page));
    check("a quarter has steps of a week", quarter === "Fourth quarter 2026 · latest Dec 21 – 27", quarter);
    await act(page, '[data-k="res"][data-v="month"]');
    const months = await page.evaluate(() => window.card._drawn.count);
    check(
      "a quarter can have steps of a month",
      months === 3 && (await when(page)) === "Fourth quarter 2026 · latest December 2026",
      `${months} ${await when(page)}`,
    );
    const none = await page.evaluate(
      () => window.card.shadowRoot.querySelectorAll('[data-g="period"] [aria-checked="true"]').length,
    );
    check("a quarter is none of the four periods", none === 0, String(none));
    await period("day");
    check("Day goes back to today", (await when(page)) === "Today · latest 14:15 – 14:30", await when(page));
  });
  await withCard("calendar", TRACES, time, 1100, async (page) => {
    const count = (sel) => page.evaluate((x) => window.card.shadowRoot.querySelectorAll(x).length, sel);
    const cell = (v) => page.evaluate((x) => window.card.shadowRoot.querySelector(`[data-pick="${x}"]`).ariaLabel, v);
    await act(page, '[data-act="calendar"]');
    const rows = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".qs button")].map((b) => b.innerText.trim()).join(),
    );
    check("the calendar has the quarters with data", rows === "Q4 2026", rows);
    const turns = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll("[data-turn]")].map((b) => b.disabled).join(),
    );
    check("the calendar does not go to the future", turns === "false,true", turns);
    check("the calendar offers no future days", (await count(".pg button:not(:disabled)")) === 27);
    const day = await cell(26);
    check("a day shows its energy", /^Saturday, December 26, 2026, Discharged \d\.\d kWh$/.test(day), day);
    const today = await cell(27);
    check("today shows the value of its sensor", today === "Sunday, December 27, 2026, Discharged 1.4 kWh", today);
    await act(page, '[data-turn="-1"]');
    check("the calendar offers only days with data", (await count(".pg button:not(:disabled)")) === 11);
    await act(page, '[data-pick="25"]');
    const note = await text(page, ".pf");
    check(
      "the first tap asks for the last day",
      note === "Now choose the last day. The same day again is one day.",
      note,
    );
    await act(page, '[data-pick="25"]');
    const old = await when(page);
    check("the same day twice is one day, with steps of an hour", old === "Wed, Nov 25 · latest 23:00 – 00:00", old);
    check("a day with one step has no buttons for it", (await steps(page)) === "", await steps(page));
    check("the calendar closes", (await count(".pop")) === 0);
    await act(page, '[data-act="calendar"]');
    await act(page, '[data-pick="28"]');
    await act(page, '[data-pick="26"]');
    const own = await when(page);
    check("two days are a period", own.startsWith("Nov 26 – 28 · latest Sat, Nov 28"), own);
    await act(page, '[data-act="calendar"]');
    check("the calendar marks the period", (await count(".pg .inr")) === 3);
    await act(page, '[data-act="calendar"]');
    await act(page, '[data-act="forward"]');
    const next = await when(page);
    check("the arrow goes forward by the length of the period", next.startsWith("Nov 29 – Dec 1"), next);
    await act(page, '[data-act="calendar"]');
    await act(page, "[data-up]");
    check("the title goes up to the months", (await count(".pg button:not(:disabled)")) === 2);
    await page.keyboard.press("Escape");
    const closed = await page.evaluate(() => window.card.shadowRoot.activeElement.dataset.act);
    check("Escape closes the calendar", closed === "calendar" && (await count(".pop")) === 0, closed);
    await act(page, '[data-act="calendar"]');
    await page.mouse.click(1000, 40);
    check("a click next to the calendar closes it", (await count(".pop")) === 0);
  });
  await withCard("solar inputs", { ...TRACES, period: "year" }, time, 1100, async (page) => {
    await openPart(page, "mppt");
    const long = (await values(page)).solar;
    const [total, one, three] = (/^Total ([\d.]+) kWh,MPPT 1 ([\d.]+) kWh,MPPT 3 ([\d.]+)/.exec(long) || [])
      .slice(1)
      .map(Number);
    check(
      "the inputs together are the total energy",
      total > 0 && Math.abs(one + three - total) < 0.02 && Math.abs(one / three - 2) < 0.02,
      long,
    );
  });
  await withCard("solar total", { ...TRACES, show_mppt: false }, time, 1100, async (page) => {
    await openPart(page, "mppt");
    const got = await values(page);
    check("without the inputs there is only the total", /^Solar 7\d\d W$/.test(got.solar), got.solar);
  });
  // The energy of the meters: since midnight in the chart, and the same as in the calendar.
  await withCard(
    "energy",
    { ...TRACES, traces: ["charge"], resolution_today: "1min", resolution_other_days: "1min" },
    time,
    1100,
    async (page) => {
      const day = async () => {
        const d = await page.evaluate(() => {
          const { s, last } = window.card._drawn;
          return [s.charged_day[last], s.discharged_day[last], s.charged_day[10]].map((v) => Number(v.toFixed(2)));
        });
        return d.join();
      };
      await act(page, '[data-act="back"]');
      await page.waitForTimeout(100);
      const minute = await day();
      await act(page, '[data-k="res"][data-v="5min"]');
      await page.waitForTimeout(100);
      const five = await day();
      check(
        "a day has the same energy in steps of 1 and 5 minutes",
        minute === five && minute === "4.87,2.25,0",
        `${minute} ${five}`,
      );
      await act(page, '[data-k="period"][data-v="week"]');
      await page.waitForTimeout(100);
      const week = await page.evaluate(() => {
        const { s, starts } = window.card._drawn;
        // The last hour of each day, and the first one.
        return [23, 24, 47].map((i) => Number(s.discharged_day[i].toFixed(2))).join() + ` ${starts.length}`;
      });
      check("the energy starts at zero every midnight", week === "2.25,0,2.25 169", week);
    },
  );
  await withCard(
    "list of charts",
    { ...TRACES, show_checkboxes: true, traces: ["cell_1", "soc"] },
    time,
    1100,
    async (page) => {
      const tiles = () =>
        page.evaluate(() => [...window.card.shadowRoot.querySelectorAll(".tc")].map((e) => e.dataset.tile).join());
      check("a part without charts is not on the page", (await count(page, ".tp")) === 1);
      await openPart(page, "compare");
      check("the option chooses the charts", (await tiles()) === "cell_1,soc", await tiles());
      await act(page, '[data-show="mos"]');
      check("the list turns a chart on", (await tiles()) === "cell_1,soc,mos", await tiles());
      await act(page, '[data-show="cell_1"]');
      check("and off", (await tiles()) === "soc,mos", await tiles());
      const row = await page.evaluate(() => {
        const box = window.card.shadowRoot.querySelector('[data-show="cell_1"]');
        return (
          `${box.getAttribute("aria-checked")} ${box.ariaLabel} ` +
          `${window.card.shadowRoot.querySelector('[data-jump="cell_1"]').disabled}`
        );
      });
      check("the box says which chart it is", row === "false Show Cell 1 true", row);
      for (const id of ["mos", "soc"]) await act(page, `[data-show="${id}"]`);
      const main = await text(page, "#main");
      check(
        "without charts the card says so",
        main.includes("All charts are off. Turn one on in the list.") && !main.includes("Loading"),
        main.slice(-120),
      );
      await open(page, "dashboard");
      await page.evaluate(() => window.card.shadowRoot.querySelector('[data-f="m:soh:1"]').click());
      await page.waitForTimeout(80);
      check("a value on the Dashboard turns its chart on", (await tiles()).includes("pack_soh-1"), await tiles());
      check(
        "a chart of a pack counts for all packs",
        (await tiles()) === "pack_soh-0,pack_soh-1,pack_soh-2",
        await tiles(),
      );
    },
  );
  await withCard("parts of the traces", TRACES, time, 1100, async (page) => {
    const list = () =>
      page.evaluate(() => [...window.card.shadowRoot.querySelectorAll(".rp")].map((e) => e.textContent).join());
    const names = () =>
      page.evaluate(() => [...window.card.shadowRoot.querySelectorAll(".rj")].map((e) => e.textContent).join());
    check(
      "the list has every part",
      (await list()) === "Battery,MPPT,Main,Pack 1,Pack 2,Compare packs,Temperature",
      await list(),
    );
    const packs = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".pks")].map((e) => e.closest(".tp").dataset.tp).join(),
    );
    check("the packs to hide are only there to compare", packs === "compare", packs);
    const heads = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".tp h2")].map((e) => e.textContent).join(),
    );
    check("all parts stand below each other with their names", heads === (await list()), heads);
    for (const [id, want] of [
      ["battery", BATTERY],
      ["pack-1", "Cell voltage,Voltage,Current,Power,SoC,SoH,DoD"],
      ["compare", "Cell 1,Cell 2,Voltage,Current,Power,SoC,SoH,DoD,Battery,MOS,Heating"],
      ["mppt", "Voltage,Current,Power,Total"],
      ["heat", "Inverter,Main,Pack 1,Pack 2,MPPT"],
    ]) {
      await openPart(page, id);
      check(`the charts of ${id}`, (await names()) === want, await names());
      const empty = await page.evaluate((part) => {
        const first = window.card.shadowRoot.querySelector(`[data-tp="${part}"] .tc`);
        return [
          first.querySelectorAll(".li").length > 0,
          /undefined|NaN/.test(window.card.shadowRoot.innerHTML),
        ].join();
      }, id);
      check(`${id} draws its values`, empty === "true,false", empty);
    }
    const heat = await values(page);
    check(
      "a pack has its three temperatures in one chart",
      /^Battery 2\d\.\d °C,MOS 3\d\.\d °C,Heating 2\d\.\d °C$/.test(heat["temperature_packs-0"]),
      heat["temperature_packs-0"],
    );
    await openPart(page, "mppt");
    const sun = await values(page);
    check(
      "the inputs of the sun stand next to their total",
      /^Total 7\d\d W,MPPT 1 4\d\d W,MPPT 3 2\d\d W$/.test(sun.solar),
      sun.solar,
    );
    check("an input has its current", /^MPPT 1 13\.\d\d A,MPPT 3 6\.\d\d A$/.test(sun.mppt_current), sun.mppt_current);
    await openPart(page, "pack-0");
    const main = await values(page);
    check(
      "the power of a pack has its heating",
      /^Charging 3\d\d W,Discharging 0 W,Heating 0 W$/.test(main["pack_power-0"]),
      main["pack_power-0"],
    );
    // The period, the steps, and the zoom belong to all parts.
    await page.evaluate(() => window.card._applyZoom(0.2, 0.3));
    await page.waitForTimeout(60);
    await openPart(page, "pack-2");
    check(
      "the zoom stays in another part",
      (await page.evaluate(() => window.card._zoom && window.card._zoom.a)) === 0.2,
    );
    await page.evaluate(() => window.scrollTo(0, 900));
    await openPart(page, "compare");
    const top = await page.evaluate(() => {
      const at = (q) => window.card.shadowRoot.querySelector(q).getBoundingClientRect();
      return at('[data-tp="compare"]').top - at("#ctl").bottom;
    });
    check("another part starts at its name", top >= 0 && top < 40, String(top));
    // The list goes along with the page.
    const seen = await page.evaluate(async () => {
      const root = window.card.shadowRoot;
      const list = [];
      window.scrollTo(0, 0);
      for (let y = 0; y <= document.documentElement.scrollHeight; y += 300) {
        window.scrollTo(0, y);
        await new Promise((done) => setTimeout(done, 40));
        const now = root.querySelector('[aria-expanded="true"]').dataset.part;
        if (now !== list[list.length - 1]) list.push(now);
      }
      return list.join();
    });
    check("scrolling opens one part after another", seen === "battery,mppt,pack-0,pack-1,pack-2,compare,heat", seen);
  });
  await withCard("charge and sun of the battery", TRACES, time, 1100, async (page) => {
    await page.evaluate(() =>
      window.card.shadowRoot.querySelector('[data-tile="battery_soc"]').scrollIntoView({ block: "center" }),
    );
    await page.waitForTimeout(200);
    const got = await values(page);
    check("the charge of the battery has two decimals", /^Total \d\d\.\d\d %$/.test(got.battery_soc), got.battery_soc);
    check("the sun of the battery is the total", /^Total 7\d\d W$/.test(got.battery_solar), got.battery_solar);
    await open(page, "dashboard");
    await page.evaluate(() =>
      window.card.shadowRoot.querySelector('#sum [data-go],#sum button[data-go="battery_soc"]').click(),
    );
    await page.waitForTimeout(80);
    const on = await page.evaluate(() => window.card.shadowRoot.activeElement?.dataset.chart);
    check("the street opens the charge of the battery", on === "battery_soc", on);
    const whole = await page.evaluate(() => {
      const card = window.card;
      const span = card._span();
      const row = (mean) => [{ start: card._starts(span, "15min")[4], mean }];
      const list = (rows) => card._traceData(span, "15min", [0], rows).s.battery_soc[4];
      const names = ["battery_soc_high_precision", "battery_soc_total"];
      return [list({ [names[0]]: row(51.25), [names[1]]: row(51) }), list({ [names[1]]: row(51) })].join();
    });
    check("without the precise sensor the charge has whole numbers", whole === "51.25,51", whole);
  });
  await withCard("parts on a narrow card", TRACES, time, 402, async (page) => {
    const place = () =>
      page.evaluate(() => {
        const root = window.card.shadowRoot;
        const r = (q) => root.querySelector(q).getBoundingClientRect();
        const open = root.querySelector('[aria-expanded="true"]');
        const [nav, b] = [r(".rail"), open.getBoundingClientRect()];
        return {
          part: open.dataset.part,
          head: Math.round(nav.top - r("#head").bottom),
          seen: b.left >= nav.left && b.right <= nav.right,
          name: Math.round(r(`[data-tp="${open.dataset.part}"]`).top - nav.bottom),
        };
      });
    for (const id of ["compare", "heat", "pack-1"]) {
      await openPart(page, id);
      const got = await place();
      check(
        `the row with the parts stays on top at ${id}`,
        got.part === id && Math.abs(got.head) <= 2 && got.seen && got.name >= 0 && got.name < 30,
        JSON.stringify(got),
      );
    }
  });
  for (const safari of [false, true]) {
    const name = safari ? "a browser that does not keep the page in place" : "a browser that keeps the page in place";
    await withCard(name, TRACES, time, 402, async (page) => {
      const got = await page.evaluate(async (without) => {
        const root = window.card.shadowRoot;
        const wait = (ms) => new Promise((done) => setTimeout(done, ms));
        if (without) {
          document.documentElement.style.overflowAnchor = "none";
          const { supports } = CSS;
          CSS.supports = (...a) => a[0] !== "overflow-anchor" && supports.apply(CSS, a);
        }
        const name = (id) => root.querySelector(`[data-tp="${id}"]`).getBoundingClientRect().top;
        const low = () => root.querySelector(".rail").getBoundingClientRect().bottom;
        const jumps = [];
        let most = 0;
        let steps = 0;
        // The charts of the sun get higher when they know their inputs. Above the temperatures are the most charts.
        for (const part of ["mppt", "heat"]) {
          root.querySelector(`[data-part="${part}"]`).click();
          await wait(600);
          jumps.push(Math.round(name(part) - low()));
          // Then the charts above the screen load one by one, and what the user reads stays where it is.
          document.dispatchEvent(new Event("wheel"));
          for (let n = 0; n < 50 && window.scrollY > 60; n += 1) {
            const line = low() + 5;
            const tile = [...root.querySelectorAll(".tc")].find((e) => e.getBoundingClientRect().top > line);
            const from = tile.getBoundingClientRect().top;
            window.scrollBy(0, -60);
            await wait(40);
            most = Math.max(most, Math.abs(tile.getBoundingClientRect().top - from - 60));
            steps += 1;
          }
        }
        return { jumps, most: Math.round(most), steps };
      }, safari);
      check(
        `${name}: a chosen part stays on top while it loads`,
        got.jumps.every((v) => v >= 0 && v < 30),
        JSON.stringify(got),
      );
      check(`${name}: nothing jumps while scrolling back`, got.most <= 2 && got.steps > 80, JSON.stringify(got));
    });
  }
  await withCard("buttons of the traces", { view: "traces" }, time, 1100, async (page) => {
    const extra = await count(page, '.rc,[data-k="chart_style"]');
    check("checkboxes and the button for bars are off by default", extra === 0, String(extra));
  });
  await withCard("parts without charts", { ...TRACES, traces: ["cell_1", "solar"] }, time, 1100, async (page) => {
    const got = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".rp,.tc h3")].map((e) => e.firstChild.textContent.trim()).join(),
    );
    check("a part without charts is not in the list", got === "MPPT,Compare packs,Solar,Cell 1", got);
  });
  await withCard("no charts", { ...TRACES, traces: [] }, time, 1100, async (page) => {
    const main = await text(page, "#main");
    check("without any chart the card names the editor", main.includes("All charts are off."), main.slice(-120));
  });
  await withCard("one battery", { ...TRACES, packs: "0" }, time, 1100, async (page) => {
    const got = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".rp")].map((e) => e.textContent).join(),
    );
    check("one battery has nothing to compare", got === "Battery,MPPT,Main,Temperature", got);
  });
  await withCard("packs in the traces", TRACES, time, 1100, async (page) => {
    const lines = () =>
      page.evaluate(() => window.card.shadowRoot.querySelectorAll('[data-chart="voltage"] .li').length);
    await openPart(page, "compare");
    check("every pack has a line", (await lines()) === 3, String(await lines()));
    await act(page, '[data-pack="1"]');
    const got = await values(page);
    check("a pack can hide in all charts", (await lines()) === 2 && !got.cell_1.includes("Pack 1"), got.cell_1);
    await act(page, '[data-pack="0"]');
    await act(page, '[data-pack="2"]');
    check("one pack always stays", (await lines()) === 1, String(await lines()));
    await act(page, '[data-pack="1"]');
    check("a pack comes back", (await lines()) === 2, String(await lines()));
  });
  await withCard("limits in the traces", { ...TRACES, traces: ["soc", "dod"] }, time, 1100, async (page) => {
    const got = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".tc")]
        .map((tile) => {
          const g = window.card._geo.charts[tile.dataset.tile];
          const at = [...tile.querySelectorAll(".ru")].map((p) => Number(p.getAttribute("d").match(/ ([\d.]+)H/)[1]));
          const value = (y) => Math.round(100 - ((y - g.top) / (g.bottom - g.top)) * 100);
          return `${tile.querySelector(".ab").textContent}: ${at.map(value).join()}`;
        })
        .join(" | "),
    );
    const want =
      "state of charge, reserve 10 %, stops at 5 %: 10,5 | depth of discharge, reserve 90 %, stops at 95 %: 90,95";
    check("the SoC and the DoD have a line at the reserve and at the stop", got === want, got);
    // The line of pack 2 is orange and dotted.
    const same = await page.evaluate(() => {
      const color = (el) => getComputedStyle(el).stroke;
      const packs = [...window.card.shadowRoot.querySelectorAll(".tc .li")].map(color);
      return [...window.card.shadowRoot.querySelectorAll(".ru")].filter((el) => packs.includes(color(el))).length;
    });
    check("those lines do not look like a pack", same === 0, String(same));
  });
  await withCard("a full battery in the traces", { ...TRACES, traces: ["soc"] }, time, 1100, async (page) => {
    const got = await page.evaluate(() =>
      [100, 99.98, 60]
        .map((v) => window.card._legendValue({ kind: "soc", dec: 1, unit: "%" }, { get: () => v }, 0))
        .join(),
    );
    check("only a full battery is 100", got === "100 %,99.9 %,60.0 %", got);
  });
  await withCard("calendar solar", { ...TRACES, calendar_value: "solar" }, time, 1100, async (page) => {
    await act(page, '[data-act="calendar"]');
    const got = await page.evaluate(() => window.card.shadowRoot.querySelector('[data-pick="26"]').ariaLabel);
    check("the calendar can show the sun in kWh", /, Solar \d\.\d kWh$/.test(got), got);
  });
  await withCard("zoom", { ...TRACES, show_hour_grid: true }, time, 1100, async (page) => {
    const zoom = () => page.evaluate(() => (window.card._zoom ? window.card._zoom.b - window.card._zoom.a : 1));
    const bar = () => page.evaluate(() => !window.card.shadowRoot.querySelector(".zb").classList.contains("off"));
    const box = await page.evaluate(() => {
      const r = window.card.shadowRoot.querySelector("svg.c").getBoundingClientRect();
      return { x: r.x + 300, y: r.y + 80 };
    });
    const settle = () => page.waitForTimeout(60);
    check("there is no zoom bar without zoom", !(await bar()));
    await page.mouse.move(box.x, box.y);
    check("the pointer chooses a moment", /Today · \d\d:\d\d/.test(await when(page)), await when(page));
    await page.mouse.wheel(0, -600);
    await settle();
    check("the wheel alone does not zoom", (await zoom()) === 1);
    await page.mouse.down();
    await page.mouse.move(box.x + 250, box.y, { steps: 4 });
    const wide = await page.evaluate(() => Number(window.card.shadowRoot.querySelector(".sel").getAttribute("width")));
    check("a drag selects a part", Math.abs(wide - 250) < 2, String(wide));
    await page.mouse.up();
    await settle();
    const part = await zoom();
    const width = await page.evaluate(() => window.card._geo.pw);
    const out = await page.evaluate(() => {
      const { ml, pw } = window.card._geo;
      return [...window.card.shadowRoot.querySelectorAll(".grid.v")]
        .map((p) => Number(p.getAttribute("d").slice(1).split(" ")[0]))
        .filter((x) => x < ml - 0.5 || x > ml + pw + 0.5).length;
    });
    check("no line of the time axis is outside the charts", out === 0, String(out));
    const axes = await page.evaluate(() => {
      const card = window.card.shadowRoot;
      const times = [...card.querySelectorAll("svg.c")].map((c) =>
        [...c.querySelectorAll('.ax:not([text-anchor="end"])')].map((e) => e.textContent).join(),
      );
      return { bars: card.querySelectorAll(".zb").length, times };
    });
    check(
      "all charts zoom together, with one bar",
      axes.bars === 1 && axes.times.length >= 4 && new Set(axes.times).size === 1 && !axes.times[0].includes("22"),
      JSON.stringify(axes),
    );
    const apart = await page.evaluate(() => {
      const card = window.card;
      card._choose(4, true);
      const root = card.shadowRoot;
      const on = root.querySelectorAll("svg.c.on").length;
      card._choose(null);
      return on;
    });
    check("a moment outside the zoom has no mark", apart === 0, String(apart));
    check("and zooms to it", Math.abs(part - 250 / width) < 0.02 && (await bar()), String(part));
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, 120);
    await page.keyboard.up("Control");
    await settle();
    const wheel = await zoom();
    check("Ctrl and the wheel zoom", wheel > part && wheel < 1, String(wheel));
    const grip = await page.evaluate(() => {
      const r = window.card.shadowRoot.querySelector('[data-zoom="end"]').getBoundingClientRect();
      return { x: r.x + 10, y: r.y + 10 };
    });
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x + 100, grip.y, { steps: 4 });
    await page.mouse.up();
    await settle();
    check("a handle of the bar changes the zoom", (await zoom()) > wheel + 0.05, `${wheel} ${await zoom()}`);
    await page.evaluate(() => window.card.shadowRoot.querySelector('[data-zoom="range"]').focus());
    const before = await page.evaluate(() => window.card._zoom.a);
    await page.keyboard.press("ArrowRight");
    await settle();
    check("the arrow keys move the bar", (await page.evaluate(() => window.card._zoom.a)) > before);
    const label = await page.evaluate(() =>
      window.card.shadowRoot.querySelector('[data-zoom="range"]').getAttribute("aria-valuetext"),
    );
    check("the bar tells which part shows", /^\d+(\.\d)? % – \d+(\.\d)? %$/.test(label), label);
    await act(page, '[data-act="unzoom"]');
    check("reset ends the zoom and hides the bar", (await zoom()) === 1 && !(await bar()));
    await page.mouse.dblclick(box.x, box.y);
    await settle();
    check("a double click zooms to 30%", Math.abs((await zoom()) - 0.3) < 0.001, String(await zoom()));
    await page.waitForTimeout(500);
    await page.mouse.dblclick(box.x, box.y);
    await settle();
    check("a double click shows everything again", (await zoom()) === 1);
    await page.evaluate(() => window.card.shadowRoot.querySelector('[data-chart="power"]').focus());
    await page.keyboard.press("+");
    await settle();
    check("the plus key zooms in", (await zoom()) === 0.5, String(await zoom()));
    await act(page, '[data-act="back"]');
    check("another day starts without zoom", (await zoom()) === 1);
  });
  // The bar of a step goes from the start to the end of that step, with half a pixel of room on both sides.
  for (const [name, config, width] of [
    ["a day", { ...TRACES, chart_style: "bars" }, 1100],
    ["a week", { ...TRACES, period: "week", chart_style: "bars" }, 1400],
    ["a month", { ...TRACES, period: "month" }, 2100],
    ["a year", { ...TRACES, period: "year" }, 1100],
  ]) {
    await withCard(`full bars ${name}`, config, time, width, async (page) => {
      // A chart draws when it comes close to the screen.
      await page.evaluate(() => {
        const id = window.card._drawn.energy ? "charge" : "power";
        window.card.shadowRoot.querySelector(`[data-chart="${id}"]`).scrollIntoView({ block: "center" });
      });
      await page.waitForTimeout(150);
      const off = (zoom) =>
        page.evaluate(async (zoom) => {
          const card = window.card;
          if (zoom) card._applyZoom(...zoom);
          // The card draws in the next frame.
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          const g = card._geo;
          const [a, b] = card._inView(g);
          let most = 0;
          let bars = 0;
          for (let i = a + 1; i < Math.min(b, card._drawn.last); i += 1) {
            card._choose(i);
            const bar = card.shadowRoot.querySelector(
              `[data-chart="${card._drawn.energy ? "charge" : "power"}"] .hi .ba`,
            );
            if (!bar) continue;
            const box = bar.getBBox();
            bars += 1;
            most = Math.max(most, Math.abs(box.x - g.x0(i)), Math.abs(box.x + box.width - g.x1(i)));
          }
          card._choose(null);
          return { bars, most, wide: g.x1(a + 1) - g.x0(a + 1) };
        }, zoom);
      const all = await off();
      check(`the bars of ${name} fill their step`, all.bars > 2 && all.most <= 0.6, JSON.stringify(all));
      const part = await off([0.45, 0.55]);
      check(
        `also after zooming in on ${name}`,
        part.bars > 0 && part.most <= 0.6 && part.wide > all.wide * 1.5,
        JSON.stringify([all, part]),
      );
    });
  }
  await withCard("values of a zoom", TRACES, time, 1100, async (page) => {
    const show = (a, b) =>
      page.evaluate(
        async ([a, b]) => {
          const card = window.card;
          card._applyZoom(a, b);
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          const tile = card.shadowRoot.querySelector('[data-tile="power"]');
          return `${tile.querySelector(".lg b").textContent} ${card.shadowRoot.querySelector("#moment").textContent}`;
        },
        [a, b],
      );
    const early = await show(0.3, 0.1);
    check("after zooming in the values are of the last step that shows", /^\d{3} W 09:15 – 09:30$/.test(early), early);
    const all = await show(0, 1);
    check("without zoom they are the latest again", all.includes("Latest: "), all);
  });
  await withCard("no statistics", TRACES, { now: time.now }, 1100, async (page) => {
    const note = await text(page, "#tnote");
    check("without statistics the card says so", note === "The history could not be read. The card tries again.", note);
  });
  await withCard("empty statistics", TRACES, { ...time, statistics: "2026-12-28T00:00:00Z" }, 1100, async (page) => {
    check("an empty period says so", (await text(page, "#tnote")) === "No data for this period.");
  });
  await withCard(
    "traces without buttons",
    { ...TRACES, period: "week", show_controls: false },
    time,
    1920,
    async (page) => {
      check(
        "a card without buttons shows the period of the options",
        (await when(page)).startsWith("Dec 21 – 27"),
        await when(page),
      );
      await page.clock.setFixedTime(new Date("2026-12-28T10:20:00+01:00"));
      await setStates(page, { battery_power: -520 });
      await page.waitForTimeout(100);
      check(
        "a card without buttons goes to the next period by itself",
        (await when(page)).startsWith("Dec 28"),
        await when(page),
      );
    },
  );
  // In a new year, the dates of the year before have their year.
  const newYear = { now: "2027-01-11T12:00:00+01:00", statistics: "2026-09-01T00:00:00Z", home: { country: "NL" } };
  await withCard("dates of last year", TRACES, newYear, 402, async (page) => {
    const title = () => text(page, ".cbtn");
    const fits = () =>
      page.evaluate(() => {
        const button = window.card.shadowRoot.querySelector(".cbtn");
        return button.scrollWidth <= button.clientWidth + 1 && document.body.scrollWidth <= window.innerWidth;
      });
    const back = async (n) => {
      for (let i = 0; i < n; i += 1) await act(page, '[data-act="back"]');
      return title();
    };
    const day = [await title(), await back(1), await back(1), await back(9)];
    const want = "Today,Yesterday,Sat, Jan 9,Thu, Dec 31, 2026";
    check("a day of last year has its year", day.join() === want, day.join());
    await act(page, '[data-k="period"][data-v="week"]');
    const week = [await back(2), await back(1), await back(1)];
    check(
      "a week has its year when it is not only in this year",
      /^Dec 28, 2026 – Jan 3, 2027,Dec 21 – 27, 2026,Dec 14 – 20, 2026$/.test(week.join()),
      week.join(),
    );
    await act(page, '[data-act="forward"]');
    await act(page, '[data-act="forward"]');
    check("the longest dates fit on a smartphone", await fits(), await title());
  });
  // The clock changes on March 29, 2026: that day has 23 hours.
  const spring = { now: "2026-03-29T20:00:00+02:00", statistics: "2026-03-01T00:00:00Z" };
  await withCard("summer time", TRACES, spring, 1100, async (page) => {
    const got = await page.evaluate(() => `${window.card._drawn.count} ${window.card._drawn.span.t0}`);
    check("the day of the clock change has 23 hours", got === `92 ${Date.parse("2026-03-28T23:00:00Z")}`, got);
  });
}

/** The latest value in the traces is the value on the Dashboard, for every pack and every solar input. */
async function testSameValues() {
  const states = battery({
    ...pack("master_battery", {
      ...{ voltage: 6.61, current: -56.7, soc: 51, soh: 99, temperature: 24, temperature_mos: 31 },
      ...{ electric_heating_temperature: 19, cell_1_voltage: 3.31, cell_2_voltage: 3.3 },
    }),
    ...pack("battery_pack_1", {
      ...{ voltage: 6.72, current: -31.3, soc: 56, soh: 98, temperature: 22, temperature_mos: 28 },
      ...{ electric_heating_temperature: 17, cell_1_voltage: 3.35, cell_2_voltage: 3.37 },
    }),
    ...pack("battery_pack_2", {
      ...{ voltage: 6.53, current: -28.4, soc: 54, soh: 97, temperature: 20, temperature_mos: 26 },
      ...{ electric_heating_temperature: 15, cell_1_voltage: 3.26, cell_2_voltage: 3.27 },
    }),
  });
  const options = { states, now: "2026-12-27T14:20:00+01:00", statistics: STATISTICS };
  await withCard("the same values", { resolution_today: "15min" }, options, 1100, async (page) => {
    await page.evaluate(() => (window.steady = true));
    const shown = await page.evaluate(() =>
      Object.fromEntries(
        [...window.card.shadowRoot.querySelectorAll("[data-f]")].map((e) => [e.dataset.f, e.innerText]),
      ),
    );
    await open(page, "traces");
    // A chart reads its values when it comes into view.
    for (const part of ["battery", "pack-0", "pack-1", "pack-2", "compare", "mppt", "heat"]) await openPart(page, part);
    const { last, s } = await page.evaluate(() => ({ last: window.card._drawn.last, s: window.card._drawn.s }));
    const now = (name) => s[name][last];
    // The first number with its unit, without the thousands separator.
    const number = (key) => Number(shown[key].replace(/,(?=\d{3})/g, "").match(/-?[\d.]+(?= ?(W|V|%|°C))/)[0]);
    const wrong = [];
    const same = (key, name, decimals = 0) => {
      const got = now(name) === null ? "no value" : Math.abs(now(name)).toFixed(decimals);
      if (Number(got) !== number(key)) wrong.push(`${key}: ${number(key)} and ${got}`);
    };
    for (const i of [0, 1, 2]) {
      for (const [key, name, decimals] of [
        ["p", "watt"],
        ["c1", "cell_1", 2],
        ["c2", "cell_2", 2],
        ["m:soc", "soc"],
        ["m:soh", "soh"],
        ["m:dod", "dod"],
        ["temp_battery", "temperature"],
        ["temp_mos", "mos"],
        ["temp_heating", "heating"],
      ])
        same(`${key}:${i}`, `${name}_${i}`, decimals);
      const volt = `${now(`voltage_${i}`).toFixed(1)} V`;
      if (!shown[`p:${i}`].endsWith(volt)) wrong.push(`voltage ${i}: ${shown[`p:${i}`]} and ${volt}`);
    }
    for (const n of [1, 3, 4]) same(`m:mppt_${n}`, `mppt_${n}`);
    same("m:solar", "solar");
    same("m:to_battery", "power");
    check("the traces have the values of the Dashboard", wrong.length === 0, wrong.join(" | "));
  });
}

/** A battery without solar inputs (the SolidFlex 2000 ECO) shows nothing about them, and they are in no calculation. */
async function testNoInputs() {
  const empty = Object.fromEntries(
    [1, 2, 3, 4].flatMap((n) =>
      ["power", "voltage", "current", "temperature", "event"].map((field) => [`mppt_${n}_${field}`, "unknown"]),
    ),
  );
  const eco = { number_of_solar_inputs: 0, pv_output: 0, ...empty };
  // An older version of the integration has no sensor with the number of inputs.
  const older = { ...eco, number_of_solar_inputs: null, pv_output: "unknown" };
  const time = { now: "2026-12-27T14:20:00+01:00", statistics: STATISTICS };
  const words = (page) => page.evaluate(() => window.card.shadowRoot.querySelector("#main").innerText);
  for (const [name, states] of [
    ["the ECO", eco],
    ["an older integration", older],
  ]) {
    await withCard(name, { ...DATA, view: "dashboard" }, { ...time, states: battery(states) }, 1100, async (page) => {
      const main = await words(page);
      check(
        `${name}: the Dashboard has no solar inputs`,
        !/MPPT|Solar/.test(main),
        (main.match(/.*(MPPT|Solar).*/) || [])[0],
      );
      const total = await page.evaluate(() => window.card.shadowRoot.querySelector(".bal .tot").textContent);
      check(`${name}: the power in is without the sun`, total === "Power in500 W", total);
      const wide = await page.evaluate(() => {
        const root = window.card.shadowRoot;
        const all = [...root.querySelectorAll(".dash .third")].map((e) => e.getBoundingClientRect());
        const end = root.querySelector(".dash").getBoundingClientRect().right;
        return `${all.length} ${all[0].top === all[1].top} ${Math.round(all[1].right - end)}`;
      });
      check(`${name}: two tiles fill the last row`, wide === "2 true 0", wide);
      await open(page, "traces");
      const parts = await page.evaluate(() =>
        [...window.card.shadowRoot.querySelectorAll(".rp")].map((e) => e.textContent).join(),
      );
      const want = "Battery,Main,Pack 1,Pack 2,Compare packs,Temperature";
      check(`${name}: the traces have no solar inputs`, parts === want, parts);
      const charts = await page.evaluate(() =>
        [...window.card.shadowRoot.querySelectorAll(".tc")].map((e) => e.dataset.tile).join(),
      );
      check(`${name}: and no charts of the sun`, !/solar|mppt/.test(charts), charts);
      await open(page, "data");
      check(`${name}: the data has no table for them`, !(await words(page)).includes("MPPT 1"));
    });
    const roof = ["sensor.a", { entity: "sensor.b", name: "Shed" }];
    for (const [list, want] of [
      [[], ""],
      [roof, "Solar 1,240 W,Roof 1 700 W,Shed 540 W"],
    ])
      for (const real_size of [false, true]) {
        const title = `${name}, ${list.length} inverters${real_size ? ", real size" : ""}`;
        const watt = (state, unit) => ({ state, attributes: { unit_of_measurement: unit } });
        const weather = { "sensor.a": watt("700", "W"), "sensor.b": watt("0.54", "kW") };
        const options = { states: battery(states), weather };
        await withWall(title, { roof_entities: list, real_size }, options, [1280, 800], async (page) => {
          const got = await page.evaluate(() => {
            const root = window.card.shadowRoot;
            const all = (q) => [...root.querySelectorAll(q)];
            return {
              list: all(".scene .say")
                .map((e) => [...e.querySelectorAll("text")].map((t) => t.textContent).join(" "))
                .filter((t) => /^(Solar|MPPT|Roof|Shed)/.test(t))
                .join(),
              ground: all(".scene .glass").filter((e) => !e.closest(".home")).length,
              roof: all(".scene .home .glass.on").length,
              beams: all(".scene g:has(> .beam)")
                .map((g) => g.style.getPropertyValue("--c"))
                .join(),
              bad: /NaN|undefined/.test(root.querySelector(".scene").innerHTML),
            };
          });
          const light = got.beams.startsWith("var(--solar)");
          const ok = got.list === want && !got.ground && got.roof > 0 === !!want && !light && !got.bad;
          check(`${title}: only the roof has panels`, ok, JSON.stringify(got));
        });
      }
  }
  // At night all inputs can say that there is no panel. The battery still has them.
  const night = Object.fromEntries([1, 2, 3, 4].map((n) => [`mppt_${n}_event`, "Disconnected"]));
  await withCard("inputs at night", {}, { states: battery(night) }, 1100, async (page) => {
    check("inputs without a panel still show", (await words(page)).includes("MPPT 4"));
  });
}

/** The power between the grid, the home, and the battery, with the smart meter. The roof has 1,800 W. */
async function testNet() {
  const weather = { "sensor.a": { state: "1800", attributes: { unit_of_measurement: "W" } } };
  const full = {
    battery_soc_total: 100,
    battery_soc_high_precision: 100,
    battery_operating_state: "Standby",
    battery_power: 0,
  };
  const sun = { pv_output: 400, ac_input: 0, ac_output: 384 };
  const roof = ["sensor.a"];
  const GONE = { p1_meter_connection_status: "Disconnected", p1_meter_power: 0 };
  const CUT = { system_event: "Off-grid Charging", p1_meter_power: 0 };
  // For each line: its color, and whether its light runs to the home (+), or away from it (-). `meter` is that of the
  // grid.
  for (const [name, config, states, want] of [
    [
      "a full battery",
      {},
      { ...full, ...sun, p1_meter_power: -150 },
      "To grid 150 W;Home 234 W;home +solar;meter -green",
    ],
    [
      "with the roof",
      { roof_entities: roof },
      { ...full, ...sun, p1_meter_power: -1750 },
      "To grid 1,750 W;Home 434 W;home +solar;meter -green;roof",
    ],
    [
      "the home uses more",
      {},
      { ...full, ...sun, p1_meter_power: 300 },
      "From grid 300 W;Home 684 W;home +solar;meter +grid",
    ],
    [
      "charging with the roof",
      { roof_entities: roof },
      { p1_meter_power: -900 },
      "To grid 900 W;Home 420 W;home -solar;meter -green;roof",
    ],
    [
      "charging with both",
      { roof_entities: roof },
      { ac_input: 2000, p1_meter_power: 700 },
      "From grid 700 W;Home 520 W;home -solar;meter +grid;roof",
    ],
    [
      "charging mostly from the grid",
      { roof_entities: roof },
      { ac_input: 2000, p1_meter_power: 1500 },
      "From grid 1,500 W;Home 1,320 W;home -grid;meter +grid;roof",
    ],
    ["panels without a sensor", {}, { p1_meter_power: -900 }, "To grid 900 W;;home -solar;meter -green"],
    ["charging from the grid", {}, { p1_meter_power: 912 }, "From grid 912 W;Home 432 W;home -grid;meter +grid"],
    [
      "the battery follows the home",
      {},
      { ...sun, pv_output: 0, battery_power: 420, p1_meter_power: -8 },
      "To grid 8 W;Home 376 W;home +home;meter -home",
    ],
    ["a little from the grid", {}, { ...sun, p1_meter_power: 1 }, "From grid 1 W;Home 385 W;home +solar;meter +grid"],
    ["less than one watt", {}, { ...sun, p1_meter_power: 0.4 }, "Grid 0 W;Home 384 W;home +solar"],
    [
      "a full battery helps the sun",
      {},
      { ...full, ...sun, battery_power: 100, ac_output: 480, p1_meter_power: 0 },
      "Grid 0 W;Home 480 W;home +solar",
    ],
    [
      "the battery comes first",
      { solar_first: "battery" },
      { ...sun, battery_power: -300, ac_output: 80, p1_meter_power: 200 },
      "From grid 200 W;Home 280 W;home +home;meter +grid",
    ],
    [
      "the home comes first",
      {},
      { ...sun, battery_power: -300, ac_output: 80, p1_meter_power: 200 },
      "From grid 200 W;Home 280 W;home +solar;meter +grid",
    ],
    [
      "the home comes first, with little sun",
      {},
      { ...sun, pv_output: 90, battery_power: 420, ac_output: 480, p1_meter_power: 0 },
      "Grid 0 W;Home 480 W;home +home",
    ],
    [
      "the battery feeds the grid",
      {},
      { ...sun, pv_output: 0, battery_power: 420, p1_meter_power: -200 },
      "To grid 200 W;Home 184 W;home +home;meter -home",
    ],
    ["without a meter", {}, GONE, "Grid 500 W;;home -grid;meter +grid"],
    [
      "an older integration",
      {},
      { p1_meter_connection_status: undefined, p1_meter_power: undefined },
      "Grid 500 W;;home -grid;meter +grid",
    ],
    ["a power cut", {}, { ...CUT, ac_input: 0, ac_output: 0 }, "Grid 0 W;"],
  ])
    for (const real_size of [false, true]) {
      const title = `the grid, ${name}${real_size ? ", real size" : ""}`;
      const data = { states: battery(states), weather };
      await withWall(title, { ...config, real_size }, data, [1280, 800], async (page) => {
        const got = await page.evaluate(() => {
          const root = window.card.shadowRoot;
          const say = [...root.querySelectorAll(".scene .say")].map((e) =>
            [...e.querySelectorAll("text")].map((t) => t.textContent),
          );
          const grid = say.find(([title]) => /grid/i.test(title));
          const use = say.find(([title]) => title === "AC output").find((t) => t.startsWith("Home")) || "";
          const line = (pace) => root.querySelector(`.scene .beam ~ [data-pace="${pace}"]`);
          const way = (pace) => {
            const el = line(pace);
            if (!el) return [];
            const path = el.lastElementChild;
            const up = path.getPointAtLength(path.getTotalLength()).y < path.getPointAtLength(0).y;
            return `${pace} ${up ? "+" : "-"}${el.parentNode.style.getPropertyValue("--c").slice(6, -1)}`;
          };
          const rest = ["roof"].filter(line);
          return {
            text: [`${grid[0]} ${grid[1]}`, use, ...[way("home"), way("meter")].flat(), ...rest].join(";"),
            bad: /NaN|undefined/.test(root.querySelector(".scene").innerHTML),
            over: [...root.querySelectorAll(".w-main *")].some((e) => e.scrollWidth > e.clientWidth + 1),
            // Only lines have light: the panels and the charge of a pack have none.
            loose: root.querySelectorAll(".lattice + [data-pace], .level + [data-pace]").length,
          };
        });
        check(title, got.text === want && !got.bad && !got.over && !got.loose, JSON.stringify(got));
      });
    }
  // With less than 50 W of the solar inputs, a full battery keeps that power. With more, it gives all to the home.
  for (const [pv, battery_power, ac_output, want] of [
    [40, -38, 0, "Charging with 38 W;solar,grid,green"],
    [60, 0, 58, "The sun feeds the home;solar,grid,solar"],
  ]) {
    const little = { ...full, battery_power, pv_output: pv, ac_input: 0, ac_output, p1_meter_power: 260 };
    for (const n of [1, 3, 4]) little[`mppt_${n}_power`] = pv / 3;
    await withWall(`a full battery with ${pv} W`, {}, { states: battery(little) }, [1280, 800], async (page) => {
      const got = await page.evaluate(() => {
        const root = window.card.shadowRoot;
        const color = (e) => e.parentNode.style.getPropertyValue("--c").slice(6, -1);
        const text = root.querySelector(".w-main").innerText.split("\n").filter(Boolean);
        return `${text.join("|")};${[...root.querySelectorAll(".scene .beam")].map(color).join()}`;
      });
      const [say, beams] = want.split(";");
      const good = got.includes("Fully charged") && got.includes(say) && got.endsWith(`;${beams}`);
      check(`a full battery with ${pv} W of the sun`, good, got);
    });
  }
  // On a narrow screen the values stand below the picture.
  const back = { states: battery({ ...full, ...sun, p1_meter_power: -1250 }), language: "nl" };
  await withWall("the grid on a narrow screen", {}, back, [600, 960], async (page) => {
    const text = await page.evaluate(() => {
      const values = window.card.shadowRoot.querySelectorAll(".val, .w-main");
      return [...values].map((e) => e.textContent).join("|");
    });
    const good = text.includes("Naar het net1.250 W") && text.includes("De zon voedt het huis en het net");
    check("the direction of the grid in Dutch", good, text);
  });
}

/** The wall display fits every screen: nothing is outside it, no text is over another one, and no text is too small. */
async function testFit() {
  const unit = (state, unit_of_measurement) => ({ state, attributes: { unit_of_measurement } });
  const weather = {
    "sensor.a": unit("3134", "W"),
    "sensor.b": unit("1190", "W"),
    "sensor.v": unit("612.4", "V"),
    "weather.home": { state: "partlycloudy", attributes: { temperature: 22.8, temperature_unit: "°C" } },
  };
  const roof = [
    { entity: "sensor.a", name: "Garage Southwest", voltage: "sensor.v" },
    { entity: "sensor.b", name: "Shed", voltage: "sensor.v" },
    { entity: "sensor.a", name: "House east" },
    "sensor.b",
  ];
  const five = Object.assign({}, ...[3, 4, 5].map((n) => pack(`battery_pack_${n}`, { soc: 100 })));
  const much = { ...five, pv_output: 1840, ac_input: 0, ac_output: 1766, bypass_power: 320, p1_meter_power: -8250 };
  // The window, and the screen when the window is smaller, such as next to the sidebar of Home Assistant.
  const sizes = [
    [600, 600, "side"],
    [800, 600, "side"],
    [768, 712, "side", [1024, 768]],
    [768, 544, "side", [1024, 600]],
    [1280, 544, "side", [1280, 600]],
    [1000, 1000, "side"],
    [600, 960, "stack"],
    [768, 1024, "stack"],
    [834, 1112, "stack"],
    [1440, 2560, "stack"],
    [960, 600, "wide"],
    [1024, 768, "wide"],
    [1920, 1080, "wide"],
    [3440, 1440, "wide"],
    [5120, 1440, "wide"],
    [3840, 2160, "wide"],
  ];
  const look = (page) =>
    page.evaluate(() => {
      const root = window.card.shadowRoot;
      const wall = root.querySelector(".wall");
      const parts = ".scene .say text, .w-main *, .w-clock *, .live *, .val *";
      const texts = [...root.querySelectorAll(parts)]
        .filter((e) => !e.children.length && e.textContent.trim() && e.getClientRects().length)
        .map((e) => {
          const { left, right, top, bottom, height } = e.getBoundingClientRect();
          const size = Number.parseFloat(getComputedStyle(e).fontSize) * (e.ownerSVGElement ? e.getScreenCTM().a : 1);
          // The height of the letters, without the room around them.
          return { text: e.textContent, left, right, top: top + height * 0.18, bottom: bottom - height * 0.18, size };
        });
      const out = (a) => a.left < -1 || a.right > innerWidth + 1 || a.top < -1 || a.bottom > innerHeight + 1;
      const over = (a, b) =>
        a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const pairs = texts.flatMap((a, i) => texts.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => over(a, b));
      return {
        mode: ["side", "stack"].find((name) => wall.classList.contains(name)) || "wide",
        outside: texts.filter(out).map((a) => a.text).join(), // prettier-ignore
        over: pairs.map(([a, b]) => `${a.text} ${b.text}`).join(),
        // prettier-ignore
        small: texts.filter((a) => a.size < 10.9).map((a) => `${a.text} ${a.size.toFixed(1)}`).join(),
        scroll: Math.max(0, document.documentElement.scrollHeight - innerHeight),
      };
    });
  for (const [name, config, states] of [
    ["much to show", { roof_entities: roof, weather_entity: "weather.home" }, much],
    ["much to show, real size", { roof_entities: roof, weather_entity: "weather.home", real_size: true }, much],
    ["little to show", {}, {}],
  ])
    await withWall(name, config, { states: battery(states), weather, language: "nl" }, [1280, 800], async (page) => {
      for (const [width, height, mode, screen = [width, height]] of sizes) {
        await page.evaluate(([w, h]) => {
          Object.defineProperty(window, "screen", { configurable: true, value: { width: w, height: h } });
        }, screen);
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(150);
        const got = await look(page);
        const fits = !got.outside && !got.over && !got.small && !got.scroll;
        check(`${name}: it fits ${width} x ${height}`, fits && got.mode === mode, JSON.stringify(got).slice(0, 300));
      }
    });
}

/** The pace and the direction of the light on the wall display. */
async function checkPace(page) {
  const read = (pace) =>
    page.evaluate((name) => {
      const all = [...window.card.shadowRoot.querySelectorAll(`.scene [data-pace="${name}"]`)];
      const light = all.length && all[0].lastElementChild;
      const [motion] = light ? light.getAnimations() : [];
      const y = (part) => light.getPointAtLength(light.getTotalLength() * part).y;
      return {
        count: all.length,
        rate: motion ? motion.playbackRate : 0,
        // How far the light is, in rounds.
        place: motion ? (motion.currentTime / 2400) % 1 : 0,
        start: motion ? motion.startTime : 0,
        now: Number(document.timeline.currentTime),
        down: light ? y(1) > y(0) : null,
      };
    }, pace);
  const go = async (states) => {
    await setStates(page, states);
    await page.waitForTimeout(60);
  };
  await go({ battery_power: -300, ac_input: 300 });
  const calm = await read("battery");
  check("charging runs down to the packs", calm.down && calm.count === 1, JSON.stringify(calm));
  await go({ battery_power: -2300, ac_input: 2400 });
  const fast = await read("battery");
  check("more power runs faster", fast.rate > calm.rate * 1.5, `${calm.rate} ${fast.rate}`);
  // The place that the light would have without the change, on a circle.
  const ahead = ((fast.now - calm.now) * fast.rate) / 2400;
  const jump = Math.abs(((fast.place - calm.place - ahead + 1.5) % 1) - 0.5);
  check("and goes on from where it was", jump < 0.08, String(jump));
  const grid = await read("meter");
  const step = (v) => Math.abs(v / (100 / 3) - Math.round(v / (100 / 3)));
  check("all lights take their steps together", step(grid.start) < 0.01 && step(fast.start) < 0.01, String(grid.start));
  await go({ battery_power: 700, ac_input: 0, ac_output: 640, p1_meter_power: 0 });
  const out = await read("battery");
  const color = await page.evaluate(() =>
    window.card.shadowRoot
      .querySelector('.scene .beam + [data-pace="battery"]')
      .parentNode.style.getPropertyValue("--c"),
  );
  check("discharging runs up to the inverter", out.down === false && color === "var(--home)", `${out.down} ${color}`);
  check("and the grid has no light", (await read("meter")).count === 0);
  await go({ battery_power: 0 });
  check("without power the battery rests", (await read("battery")).count === 0);
  await go({ battery_power: -800, ac_input: 500, ac_output: 20, p1_meter_power: 512 });
}

/** The buttons that hide a pack work with a real mouse and a finger, although they stand between the charts. */
async function testPackButtons() {
  const states = { now: "2026-12-27T14:20:00+01:00", statistics: STATISTICS };
  for (const touch of [false, true]) {
    const { browser, page, errors } = await launch({ width: 1100, height: 900 }, { hasTouch: touch });
    await installMock(page, TRACES, states);
    await page.waitForTimeout(200);
    await openPart(page, "compare");
    await page.waitForTimeout(300);
    const hidden = () => page.evaluate(() => [...window.card._hidden].join());
    const press = async (pack) => {
      const at = await page.evaluate((i) => {
        const r = window.card.shadowRoot.querySelector(`[data-pack="${i}"]`).getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
      }, pack);
      if (touch) await page.touchscreen.tap(...at);
      else await page.mouse.click(...at, { delay: 40 });
      await page.waitForTimeout(40);
    };
    const got = [];
    for (const pack of [1, 1, 2, 0, 1, 0, 2]) {
      await press(pack);
      got.push((await hidden()) || "-");
    }
    const name = touch ? "a finger" : "a mouse";
    // The last pack that shows cannot be hidden.
    check(`${name} hides a pack and shows it again`, got.join(" ") === "1 - 2 2,0 2,0 2 -", got.join(" "));
    const zoom = await page.evaluate(() => window.card._zoom);
    check(`pressing twice with ${name} does not zoom`, zoom === null, JSON.stringify(zoom));
    check(`${name}: no page errors`, errors.length === 0, errors.join(" | "));
    await browser.close();
  }
}

/** The values of the inverter in the traces. The reactive power is off, because the battery gives it no values. */
async function testInverter() {
  const time = { now: "2026-12-27T20:20:00+01:00", statistics: STATISTICS };
  const IDS = ["apparent_power", "frequency", "power_factor", "reactive_power"];
  const read = (page) =>
    page.evaluate(
      (ids) =>
        ids.map((id) => {
          const tile = window.card.shadowRoot.querySelector(`[data-tile="${id}"]`);
          return tile ? tile.querySelector(".lg").textContent.replace(/\s+/g, " ").trim() : "-";
        }),
      IDS,
    );
  const show = async (page) => {
    await page.evaluate(() =>
      window.card.shadowRoot.querySelector('[data-tile="power_factor"]').scrollIntoView({ block: "center" }),
    );
    await page.waitForTimeout(200);
  };
  await withCard("the inverter", TRACES, time, 1100, async (page) => {
    await show(page);
    const got = await read(page);
    const ok = /^Inverter 428 VA,Inverter (49|50)\.\d\d Hz,Inverter 98 %,-$/.test(got.join());
    check("the traces have three values of the inverter", ok, got.join());
  });
  await withCard("the inverter with all charts", { ...TRACES, traces: "all" }, time, 1100, async (page) => {
    await show(page);
    const got = await read(page);
    check("with all charts there is the reactive power too", got[3] === "Inverter 90 var", got.join());
  });
  await withCard("the inverter in a month", { ...TRACES, period: "month" }, time, 1100, async (page) => {
    await show(page);
    const got = await read(page);
    check("a month has the averages of the inverter", /VA,.* Hz,Inverter (99|100) %/.test(got.join()), got.join());
  });
  const none = { ...time, states: battery({ inverter_reactive_power: null }) };
  await withCard(
    "no reactive power",
    { ...TRACES, traces: ["power_factor", "reactive_power"] },
    none,
    1100,
    async (page) => {
      await show(page);
      const got = await read(page);
      check("without values the chart is empty", got[3] === "Inverter – var", got.join());
    },
  );
}

/** After zooming in far, the part that shows has the states of the history, down to steps of a second. */
async function testSeconds() {
  const time = { now: "2026-12-27T14:20:02+01:00", statistics: STATISTICS };
  const at = (h, m = 0, s = 0) => (h * 3600 + m * 60 + s) / 86400;
  const zoom = async (page, from, seconds) => {
    await page.evaluate(([a, w]) => window.card._applyZoom(a, w), [from, seconds / 86400]);
    await page.waitForTimeout(300);
  };
  const state = (page) =>
    page.evaluate(() => {
      const card = window.card;
      const d = card._drawn;
      const g = card._geo;
      const [a, b] = card._inView(g);
      const svg = card.shadowRoot.querySelector("svg.c");
      return {
        step: d.detail || 0,
        shows: Math.round((g.v1 - g.v0) / 1000),
        steps: b - a + 1,
        empty: d.s.power.slice(a, b + 1).filter((v) => v === null).length,
        power: d.s.power[a],
        names: [...svg.querySelectorAll('.ax:not([text-anchor="end"])')].map((e) => e.textContent).join(),
        moment: card.shadowRoot.querySelector("#moment").textContent,
        asks: window.historyAsks.filter((q) => q.entity_ids.length > 1).length,
      };
    });
  for (const res of ["1min", "15min"]) {
    await withCard(`seconds from ${res}`, { ...TRACES, resolution_today: res }, time, 1100, async (page) => {
      await page.evaluate(() => (window.statesEvery = 5000));
      await zoom(page, at(10), 5400);
      const far = await state(page);
      check(`${res}: an hour and a half keeps its steps`, far.step === 0, JSON.stringify(far));
      await zoom(page, at(10), 1500);
      const near = await state(page);
      check(
        `${res}: 25 minutes have steps of 5 seconds`,
        near.step === 5000 && near.steps === 300,
        JSON.stringify(near),
      );
      await zoom(page, at(10), 1);
      const all = await state(page);
      const ok = all.step === 1000 && all.shows === 30 && all.steps === 30 && !all.empty;
      check(`${res}: it zooms in to 30 seconds, second by second`, ok, JSON.stringify(all));
      check(
        "the time axis and the moment have seconds",
        all.names.startsWith("10:00:00,10:00:05,10:00:10") && all.moment === "10:00:29",
        JSON.stringify(all),
      );
      check("the value is the state of that second", Math.abs(all.power - 546) < 3, String(all.power));
      const asks = all.asks;
      await zoom(page, at(10, 0, 10), 30);
      check("a small move asks for nothing", (await state(page)).asks === asks, String((await state(page)).asks));
      await zoom(page, at(10, 5), 30);
      const moved = await state(page);
      check("a large move reads the next part", moved.asks === asks + 1 && !moved.empty, JSON.stringify(moved));
      // A chart further down has its states when it comes into view.
      await openPart(page, "pack-1");
      await page.waitForTimeout(300);
      const pack = await page.evaluate(() => {
        const detail = window.card._detail;
        return (detail.rows.battery_pack_1_current || []).filter((v) => v !== null).length;
      });
      check("another chart gets its states too", pack === 90, String(pack));
      await page.evaluate(() => window.card._choose(window.card._drawn.last - 5, true));
      const chosen = () => page.evaluate(() => window.card._drawn.starts[window.card._at]);
      const before = await chosen();
      await page.evaluate(() => window.card._applyZoom(0, 1));
      await page.waitForTimeout(200);
      await page.evaluate(() => window.card._update());
      await page.waitForTimeout(100);
      const end = await state(page);
      const off = Math.abs((await chosen()) - before);
      check("without the zoom the steps are as before", end.step === 0, JSON.stringify(end));
      check("the chosen moment stays", off <= (res === "1min" ? 60000 : 900000), String(off));
    });
  }
  await withCard("the newest seconds", { ...TRACES, resolution_today: "1min" }, time, 1100, async (page) => {
    await page.evaluate(() => (window.statesEvery = 5000));
    await zoom(page, at(14, 19), 120);
    const last = () =>
      page.evaluate(() => {
        const d = window.card._drawn;
        return new Date(d.starts[d.last]).toISOString().slice(14, 19);
      });
    check("the line goes on to this moment", (await last()) === "20:01", await last());
    await page.clock.setFixedTime(new Date("2026-12-27T14:20:09+01:00"));
    await setStates(page, { battery_power: -505 });
    await page.waitForTimeout(300);
    const ask = await page.evaluate(() => {
      const q = window.historyAsks[window.historyAsks.length - 1];
      return Math.round((Date.parse(q.end_time) - Date.parse(q.start_time)) / 1000);
    });
    check("new states follow within seconds", (await last()) === "20:08", await last());
    check("only the last seconds are read again", ask < 10, String(ask));
  });
  await withCard("no history", { ...TRACES, resolution_today: "15min" }, time, 1100, async (page) => {
    await page.evaluate(() => {
      const call = window.hassNow.callWS;
      window.hassNow.callWS = (msg) => (msg.type.startsWith("history") ? Promise.reject(new Error("no")) : call(msg));
    });
    await zoom(page, at(10), 30);
    const got = await page.evaluate(() => {
      const note = window.card.shadowRoot.querySelector("#tnote").lastElementChild.textContent;
      return `${window.card._failed} ${note} ${window.card.shadowRoot.querySelectorAll("svg.c .li").length > 0}`;
    });
    check("without the history the charts keep their own steps", got === "false  true", got);
  });
  await withCard("an old day", TRACES, time, 1100, async (page) => {
    await page.evaluate(() => {
      window.card._ui.date = "2026-12-01";
      window.card._update();
    });
    await page.waitForTimeout(300);
    const got = await page.evaluate(() => `${window.card._drawn.res} ${window.card._hasDetail(window.card._drawn)}`);
    check("an old day has no seconds", got === "hour false", got);
  });
  const am = { ...TRACES, time_format: "12", axis_am_pm: false };
  await withCard("seconds without AM and PM", am, time, 1100, async (page) => {
    await zoom(page, at(13), 30);
    const got = (await state(page)).names;
    check("the seconds follow the clock of the user", /^0?1:00:00,0?1:00:05/.test(got) && !got.includes("M"), got);
  });
}

async function testCharts() {
  const time = { now: "2026-12-27T14:20:00+01:00", statistics: STATISTICS };
  const count = (page, sel) => page.evaluate((x) => window.card.shadowRoot.querySelectorAll(x).length, sel);
  const act = async (page, sel) => {
    await page.evaluate((x) => window.card.shadowRoot.querySelector(x).click(), sel);
    await page.waitForTimeout(80);
  };
  await withCard("steps of a day", { view: "traces" }, time, 1100, async (page) => {
    const step = () => page.evaluate(() => `${window.card._drawn.res} ${window.card._drawn.count}`);
    check("today opens with steps of 1 minute", (await step()) === "1min 1440", await step());
    await act(page, '[data-act="back"]');
    check("another day opens with steps of 5 minutes", (await step()) === "5min 288", await step());
    await act(page, '[data-act="forward"]');
    check("and today has 1 minute again", (await step()) === "1min 1440", await step());
    await act(page, '[data-k="res"][data-v="15min"]');
    await act(page, '[data-act="back"]');
    check("a chosen step stays for another day", (await step()) === "15min 96", await step());
  });
  const own = { view: "traces", resolution_today: "5min", resolution_other_days: "1min" };
  await withCard("own steps of a day", own, time, 1100, async (page) => {
    const step = () => page.evaluate(() => window.card._drawn.res);
    check("the option for today applies", (await step()) === "5min", await step());
    await act(page, '[data-act="back"]');
    check("the option for other days applies", (await step()) === "1min", await step());
  });
  await withCard("a minute", { ...TRACES, resolution_today: "1min" }, time, 1100, async (page) => {
    const state = () =>
      page.evaluate(() => {
        const d = window.card._drawn;
        // The average power of the summary asks for one sensor.
        const asks = window.historyAsks.filter((a) => a.entity_ids.length > 1);
        const { start_time: from, end_time: to } = asks[asks.length - 1];
        const asked = Math.round((Date.parse(to) - Date.parse(from)) / 60000);
        return { count: d.count, last: d.last, power: Math.round(d.s.power[600]), n: asks.length, asked };
      });
    const first = await state();
    check("a day has 1440 minutes", first.count === 1440 && first.last === 859, JSON.stringify(first));
    check("the average of a minute comes from the states", first.power > 500 && first.power < 600, String(first.power));
    check("short steps are lines", (await count(page, ".ba")) === 0 && (await count(page, ".li")) > 6);
    await page.clock.setFixedTime(new Date("2026-12-27T14:22:00+01:00"));
    await setStates(page, { battery_power: -505 });
    await page.waitForTimeout(100);
    const next = await state();
    check("a new minute reads only the last minutes", next.n === first.n + 1 && next.asked <= 4, JSON.stringify(next));
    check("and keeps the earlier ones", next.last === 861 && next.power === first.power, JSON.stringify(next));
    await act(page, '[data-k="chart_style"][data-v="bars"]');
    check("a minute is too thin for a bar", (await count(page, ".ba")) === 0);
    await page.evaluate(() => window.card._applyZoom(0.4, 0.05));
    await page.waitForTimeout(60);
    check("after zooming in there is room for bars", (await count(page, ".ba")) > 1);
  });
  await withCard("defaults", TRACES, time, 1100, async (page) => {
    check("short steps start with lines", (await count(page, ".ba")) === 0 && (await count(page, ".ar")) > 1);
    const on = () =>
      page.evaluate(() =>
        [...window.card.shadowRoot.querySelectorAll('.when [aria-checked="true"]')].map((b) => b.dataset.v).join(),
      );
    check("the buttons show the choice", (await on()) === "day,15min,line", await on());
    await act(page, '[data-k="period"][data-v="month"]');
    check(
      "steps of a day start with bars",
      (await count(page, ".ba")) > 3 && (await on()) === "month,day,bars",
      await on(),
    );
    await openPart(page, "compare");
    check("the packs are always lines", (await count(page, '[data-chart="voltage"] .li')) === 3);
    await act(page, '[data-k="chart_style"][data-v="line"]');
    check("the button changes the bars to lines", (await count(page, ".ba")) === 0);
    check("a period of days has no line of now", (await count(page, ".nowline")) === 0);
  });
  // The first day of a month with little energy, as measured with a real battery.
  const month = { ...TRACES, period: "month", chart_style: "line" };
  await withCard("little energy", month, time, 1100, async (page) => {
    // In a wide font, this chart is too far below the screen to be drawn.
    await act(page, '[data-jump="charge"]');
    const drawn = await page.evaluate(() => {
      const d = window.card._trace;
      // prettier-ignore
      for (const [name, v] of [["charged", 0.84], ["used", -0.1]]) d.s[name] = d.s[name].map((_, i) => (i ? null : v));
      d.version = window.card._version += 1;
      window.card._drawTraces();
      const chart = window.card.shadowRoot.querySelector('[data-chart="charge"]');
      return [...chart.querySelectorAll(".li")].map((e) => /--(\w+)/.exec(e.getAttribute("style"))[1]).join();
    });
    check("0.10 kWh out of the battery has its line", drawn === "green,home", drawn);
    const parts = await page.evaluate(() => {
      const s = { solar: [0, 9, 0, null], mppt_1: [0, 6, 0, null], mppt_2: [0, 3, 0, null] };
      window.card._splitSolar(s, [1, 2], [0, 0.3, 0.05, null]);
      const round = (v) => (v === null ? null : Math.round(v * 1000) / 1000);
      return JSON.stringify([s.mppt_kwh_1.map(round), s.mppt_kwh_2.map(round)]);
    });
    check("a day without sun is 0 kWh for each input", parts === "[[0,0.2,null,null],[0,0.1,null,null]]", parts);
  });
  const bars = { ...TRACES, chart_style: "bars" };
  await withCard("chart style", bars, time, 1100, async (page) => {
    const bars = (ids) =>
      page.evaluate(
        (list) =>
          list.map((id) => window.card.shadowRoot.querySelectorAll(`[data-chart="${id}"] .ba:not(.nil)`).length).join(),
        ids,
      );
    await openPart(page, "mppt");
    const sun = await bars(["solar", "mppt_voltage"]);
    check("the inputs of the sun can be bars", sun === "2,0", sun);
    await openPart(page, "battery");
    const got = await bars(["battery_voltage", "battery_current", "power", "charge"]);
    check("the current and the power can be bars", got === "0,1,1,0", got);
    const flat = await page.evaluate(() => {
      const { x0, zero } = window.card._geo.charts.power;
      const d = window.card.shadowRoot.querySelector('[data-chart="power"] .nil').getAttribute("d");
      const steps = d.split("M").slice(1).map((m) => m.split(" ").map(parseFloat)); // prettier-ignore
      return [steps.length, Math.abs(steps[0][0] - x0(0)) < 1, Math.abs(steps[0][1] + 1 - zero) < 0.2].join();
    });
    check("a step of 0 W has a flat bar", flat === "32,true,true", flat);
    check("every chart has the line of now", (await count(page, ".nowline")) === (await count(page, "svg.c")));
    await page.evaluate(() => window.card._choose(45, true));
    const chosen = await page.evaluate(() => {
      const svg = window.card.shadowRoot.querySelector('[data-chart="power"] svg');
      const opacity = (sel) => getComputedStyle(svg.querySelector(sel)).opacity;
      return `${opacity(".ba")} ${opacity(".hi .ba")} ${getComputedStyle(svg.querySelector(".lit")).display}`;
    });
    check("the chosen bar keeps its color, and the others are paler", chosen === "0.45 1 inline", chosen);
    const asked = await page.evaluate(() => window.statAsks.length);
    await act(page, '[data-k="chart_style"][data-v="line"]');
    check("another chart type asks for nothing", asked === (await page.evaluate(() => window.statAsks.length)));
    await act(page, '[data-act="back"]');
    check("yesterday has no line of now", (await count(page, ".nowline")) === 0);
  });
  await withCard(
    "colors at zero",
    { ...TRACES, traces: ["power"] },
    { ...time, now: "2026-12-27T21:20:00+01:00" },
    1100,
    async (page) => {
      const got = await page.evaluate(() => {
        const { x0 } = window.card._geo;
        const step = (d, k) => (Number(d.match(k ? /([\d.]+) [\d.]+$/ : /M([\d.]+)/)[1]) - x0(0)) / (x0(1) - x0(0)) / 4;
        return [...window.card.shadowRoot.querySelectorAll(".li")]
          .map((p) => {
            const d = p.getAttribute("d");
            return `${p.style.stroke} ${step(d, 0).toFixed(1)}-${step(d, 1).toFixed(1)}`;
          })
          .join();
      });
      // The battery charges from 8 to 17 and discharges from 18. At zero the line is gray.
      const [, a, b, c, d] = /label2\) .*green\) ([\d.]+)-([\d.]+),var\(--home\) ([\d.]+)-([\d.]+)/.exec(got) || [];
      check("a side has its color only while it has power", a > 7.4 && b < 17.6 && c > 17.4 && d < 21.6, got);
      // One minute out of the battery between rest and charging, as measured with a real battery.
      const parts = await page.evaluate(() => {
        const d = window.card._trace;
        d.s.power = d.s.power.map((v, i) => (v === null ? null : [0, 0, -40, 460, 900, 0, 0, 300, 0, -300][i] || 0));
        d.version = window.card._version += 1;
        window.card._drawTraces();
        return [...window.card.shadowRoot.querySelectorAll('[data-chart="power"] .li')]
          .flatMap((p) => {
            const runs = p.getAttribute("d").split("M").slice(1);
            return runs.map((run) => [run.split("C")[0], run.split(/[C ]/).slice(-2).join(" ")]);
          })
          .sort((p, q) => parseFloat(p[0]) - parseFloat(q[0]));
      });
      const joined = parts.every(([from], i) => !i || from === parts[i - 1][1]);
      check("the power is one line without a space", parts.length === 7 && joined, parts.join(" | "));
    },
  );
  await withCard("place on the page", TRACES, time, 1100, async (page) => {
    await openPart(page, "compare");
    const got = await page.evaluate(async () => {
      const card = window.card;
      const wait = () => new Promise((done) => setTimeout(done, 200));
      const all = () => [...card.shadowRoot.querySelectorAll(".cv")].map((e) => e.offsetHeight);
      const put = card._put;
      const changed = [];
      const low = [];
      card._put = function (part, html) {
        const is = put.call(this, part, html);
        if (is) changed.push(part);
        low.push(...all());
        return is;
      };
      const high = Math.min(...all());
      const go = async () => {
        for (const y of [1400, 300, 9999]) {
          window.scrollTo(0, y);
          await wait();
          card._update();
        }
      };
      // The first time, the charts of the sun find out which inputs have a panel.
      await go();
      changed.length = 0;
      await go();
      const before = changed.includes("main");
      const at = window.scrollY;
      // A chart above the screen goes away, so the page does change.
      card._toggleChart("voltage");
      return { before, after: changed.includes("main"), same: Math.min(...low) === high, at };
    });
    check("new values after a scroll leave the page as it is", !got.before && got.at > 1000, JSON.stringify(got));
    check("the charts keep their height when the page changes", got.after && got.same, JSON.stringify(got));
  });
  await withCard("cursor", TRACES, time, 1100, async (page) => {
    await openPart(page, "compare");
    const box = await page.evaluate(() => {
      const el = window.card.shadowRoot.querySelector('[data-chart="cell_1"]');
      el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y };
    });
    const marks = () => count(page, "svg.c.on");
    check("there is no mark without a chosen moment", (await marks()) === 0);
    await page.mouse.move(box.x + 300, box.y + 50);
    // In one call, because a chart that comes into sight can be drawn between two calls.
    const without = () =>
      page.evaluate(() => {
        const charts = [...window.card.shadowRoot.querySelectorAll("svg.c")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.bottom > 0 && r.top < window.innerHeight;
        });
        return charts.length ? charts.filter((el) => !el.classList.contains("on")).length : "no charts";
      });
    check(
      "the pointer marks the moment in every chart on the screen",
      (await without()) === 0,
      String(await without()),
    );
    await page.mouse.move(box.x - 60, box.y + 50);
    check("next to the charts there is no mark", (await marks()) === 0);
    await page.mouse.click(box.x + 300, box.y + 50);
    const clicked = await page.evaluate(() => window.card._at);
    await page.mouse.move(box.x + 500, box.y + 50);
    const moved = await page.evaluate(() => window.card._at);
    check("after a click the moment still follows the mouse", moved > clicked, `${clicked} ${moved}`);
    await page.mouse.move(box.x - 60, box.y + 50);
    check("a click does not keep the moment", (await marks()) === 0);
    await page.evaluate(() => window.card.shadowRoot.querySelector('[data-chart="cell_1"]').focus());
    await page.keyboard.press("ArrowLeft");
    check("the keys do keep it", (await without()) === 0, String(await without()));
    await page.mouse.move(box.x + 300, box.y + 50);
    check("until the mouse chooses another one", (await page.evaluate(() => window.card._at)) === clicked);
  });
  for (const [width, want] of [
    [402, 207],
    [1100, 252],
    [1800, 252],
  ]) {
    await withCard(`height ${width}`, TRACES, time, width, async (page) => {
      const got = await page.evaluate(() => {
        const round = (list) => [...new Set(list.map((v) => Math.round(v)))].join();
        const all = (q) => [...window.card.shadowRoot.querySelectorAll(q)];
        return (
          `${round(all(".cv").map((e) => e.getBoundingClientRect().height))} ` +
          `${round(all("svg.c").map((e) => e.getBoundingClientRect().height))}`
        );
      });
      check(`all charts are equally high at ${width} px`, got === `${want} ${want}`, got);
    });
  }
  await withCard("width after a resize", TRACES, time, 1100, async (page) => {
    const width = () =>
      page.evaluate(() => window.card.shadowRoot.querySelector("svg.c").getBoundingClientRect().width);
    const before = await width();
    await page.evaluate(() => {
      window.card.style.width = "1700px";
    });
    await page.waitForTimeout(400);
    check(
      "the charts grow when the card becomes wider",
      (await width()) === before + 600,
      `${before} ${await width()}`,
    );
  });
  await withCard("small steps", { ...bars, resolution_today: "5min" }, time, 402, async (page) => {
    check("bars that are too thin become a line", (await count(page, ".ba")) === 0);
  });
  await withCard("no tiles", TRACES, time, 1100, async (page) => {
    const tiles = () => page.evaluate(() => window.card.shadowRoot.querySelector(".dash") !== null);
    check("the traces have no tiles", !(await tiles()));
    await open(page, "dashboard");
    check("the dashboard has the tiles", await tiles());
    await open(page, "traces");
    check("the tiles go away in the traces", !(await tiles()));
  });
  const off = {
    show_hour_grid: false,
    show_now_marker: false,
    show_legend: false,
    show_period_button: false,
    show_resolution_button: false,
    show_chart_type_button: false,
  };
  await withCard("elements off", { ...TRACES, ...off }, time, 1100, async (page) => {
    const left = await count(page, ".grid.v,.nowline,.lg,.seg,.cbtn");
    check("the elements and the buttons can be off", left === 0, String(left));
  });
  const all = {
    show_extremes: true,
    show_average_line: true,
    axis_minutes: false,
    bar_opacity: 0,
    chart_style: "bars",
  };
  await withCard(
    "elements on",
    { ...TRACES, ...all, traces: ["solar", "voltage", "cell_1", "temperature"] },
    time,
    1100,
    async (page) => {
      const charts = (q) =>
        page.evaluate(
          (q) =>
            [...window.card.shadowRoot.querySelectorAll(q)].map((e) => e.closest("[data-chart]").dataset.chart).join(),
          q,
        );
      const ends = await charts(".ex");
      check(
        "only cells and temperature have the highest and lowest value",
        ends === "cell_1,cell_1,temperature,temperature",
        ends,
      );
      const mean = await charts(".ref");
      check("only cells and temperature have an average", mean === "cell_1,temperature", mean);
      const values = await page.evaluate(() =>
        [...window.card.shadowRoot.querySelectorAll(".lg")]
          .map((e) => e.textContent.replace(/\s+/g, " ").trim())
          .filter((t) => t.startsWith("Average")),
      );
      check(
        "the values above the charts have that average",
        /^Average ?3\.2\d V,Average ?1\d\.\d °C$/.test(values.join()),
        values.join(),
      );
      const line = await page.evaluate(() => {
        const g = window.card._geo.charts.temperature;
        const ref = window.card.shadowRoot.querySelector('[data-chart="temperature"] .ref').getAttribute("d");
        const text = [...window.card.shadowRoot.querySelectorAll('[data-tile="temperature"] .lg b')].pop().textContent;
        return Math.abs(g.y(parseFloat(text)) - Number(ref.split(" ")[1].split("H")[0])) < 1.5;
      });
      check("that value is the place of the line", line);
      const volt = await page.evaluate(() => {
        const card = window.card;
        const root = card.shadowRoot.querySelector('[data-chart="cell_1"]');
        // A small range, as after zooming in: the axis keeps two decimals, and no value is there twice.
        const near = [3.34, 3.341, 3.342];
        const small = card._axis({ lines: [{ v: near }], bars: [], areas: [], span: 0.02, dec: 2 }, 0, 2, 200);
        const axis = [...root.querySelectorAll('.ax[text-anchor="end"]')].map((e) => e.textContent);
        return {
          labels: [...root.querySelectorAll(".lbl")].map((e) => e.textContent).join(),
          axis: axis.every((t) => /^\d\.\d{1,2}$/.test(t)),
          small: small.dec === 2 && new Set(small.ticks.map((t) => t.toFixed(2))).size === small.ticks.length,
        };
      });
      check(
        "the cell voltage has two decimals",
        /^3\.\d\d,3\.\d\d$/.test(volt.labels) && volt.axis,
        JSON.stringify(volt),
      );
      check("its axis has no value twice", volt.small, JSON.stringify(volt));
      // A label never hides the end of a peak: it stands outside it, or next to it when there is no room.
      const places = await page.evaluate(() => {
        const card = window.card;
        const scale = { ml: 40, pw: 400, k: 1, top: 10, bottom: 210, i0: 0, i1: 40, x: (i) => 40 + i * 10 };
        const at = (peak, level = 20, where = 20) => {
          const v = Array.from({ length: 41 }, (_, i) => (i === where ? peak : level));
          const y = (value) => 210 - value * 5;
          const box = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          const end = { v: peak, i: where };
          const other = { v: level, i: 0 };
          const ends = peak > level ? { hi: end, lo: other } : { hi: other, lo: end };
          box.innerHTML = card._extremeLabels({ main: [v], dec: 1 }, ends, { ...scale, y });
          const [dot, rect] = [".ex", ".lblbg"].map((q) => box.querySelectorAll(q)[peak > level ? 0 : 1]);
          const [cx, cy] = ["cx", "cy"].map((a) => Number(dot.getAttribute(a)));
          const [left, up, w, high] = ["x", "y", "width", "height"].map((a) => Number(rect.getAttribute(a)));
          if (left > cx) return "right";
          if (left + w < cx) return "left";
          return up > cy ? "below" : up + high < cy ? "above" : "over";
        };
        return [at(35), at(5), at(40), at(0), at(40, 20, 39), at(40, 39.9, 0)].join();
      });
      check("the label of a peak does not hide the line", places === "above,below,right,right,left,below", places);
      const zoomed = await page.evaluate(async () => {
        const card = window.card;
        card._applyZoom(0, 0.1);
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const inside = [...card.shadowRoot.querySelectorAll(".ref")].map((e, n) => {
          const at = Number(e.getAttribute("d").split(" ")[1].split("H")[0]);
          const { top, bottom } = card._geo.charts[["cell_1", "temperature"][n]];
          return at >= top && at <= bottom;
        });
        const value = [...card.shadowRoot.querySelectorAll('[data-tile="temperature"] .lg b')].pop().textContent;
        card._applyZoom(0, 1);
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return `${inside.join()} ${value}`;
      });
      check("after zooming in the average is of the part that shows", zoomed === "true,true 15.0 °C", zoomed);
      const axis = await page.evaluate(() =>
        [...window.card.shadowRoot.querySelectorAll('[data-chart="temperature"] .ax')].map((e) => e.textContent).join(),
      );
      check("the axis can leave the minutes out", axis.includes("00,02,04,06") && axis.endsWith("22,24"), axis);
      await openPart(page, "mppt");
      check(
        "without a fill the bars keep their outline",
        (await count(page, ".bo")) === 2 && (await count(page, ".ba:not(.nil)")) === 0,
      );
    },
  );
  const half = { ...TRACES, time_format: "12", traces: ["temperature"], axis_minutes: false };
  for (const [name, config, want] of [
    ["the 12 hour clock without AM and PM", half, "12,02,04,06,08,10,12,02"],
    ["the 12 hour clock with AM and PM", { ...half, axis_am_pm: true }, "12 AM,02 AM"],
  ]) {
    await withCard(name, config, time, 1100, async (page) => {
      const axis = await page.evaluate(() =>
        [...window.card.shadowRoot.querySelectorAll('[data-chart="temperature"] .ax')].map((e) => e.textContent).join(),
      );
      check(`the axis shows ${name}`, axis.replace(/\u202f/g, " ").includes(want), axis);
    });
  }
  await withCard("no controls", { ...TRACES, show_controls: false }, time, 1100, async (page) => {
    check(
      "all buttons can be off",
      (await count(page, "#ctl button,.rail button")) === 0 && (await count(page, ".tc")) === 50,
    );
  });
}
async function testTouch() {
  const { browser, page, errors } = await launch({ width: 402, height: 1300 }, { hasTouch: true });
  await installMock(page, TRACES, { now: "2026-12-27T14:20:00+01:00", statistics: STATISTICS });
  await page.waitForTimeout(100);
  const at = await page.evaluate(() => {
    const r = window.card.shadowRoot.querySelector("svg.c").getBoundingClientRect();
    return [r.x + 150, r.y + 60];
  });
  await page.touchscreen.tap(...at);
  const one = await text(page, ".wh");
  check("a tap chooses a moment and keeps it", /^\d\d:\d\d – /.test(one), one);
  const about = await page.evaluate(() => getComputedStyle(window.card.shadowRoot.querySelector(".ab")).display);
  check("on a narrow card the time stands in every chart", about === "none", about);
  await page.waitForTimeout(500);
  await page.touchscreen.tap(...at);
  check("a second tap lets it go", (await text(page, ".wh")) === "");
  await page.waitForTimeout(500);
  await page.touchscreen.tap(...at);
  await page.touchscreen.tap(...at);
  await page.waitForTimeout(100);
  check("a double tap zooms in", await page.evaluate(() => !!window.card._zoom));
  await page.waitForTimeout(500);
  await page.touchscreen.tap(...at);
  await page.touchscreen.tap(...at);
  await page.waitForTimeout(100);
  check("a double tap shows everything again", await page.evaluate(() => !window.card._zoom));
  const pinch = await page.evaluate(async () => {
    const plot = window.card.shadowRoot.querySelector(".cv");
    const r = plot.querySelector("svg.c").getBoundingClientRect();
    const send = (type, pointerId, x) =>
      plot.dispatchEvent(
        new PointerEvent(type, {
          pointerId,
          clientX: r.x + x,
          clientY: r.y + 60,
          pointerType: "touch",
          bubbles: true,
          composed: true,
        }),
      );
    send("pointerdown", 21, 150);
    send("pointerdown", 22, 200);
    const from = window.card._pinch.slice();
    send("pointermove", 21, 100);
    send("pointermove", 22, 250);
    await new Promise((done) => setTimeout(done, 60));
    const to = [100, 250].map((x) => window.card._place(r.x + x));
    send("pointerup", 21, 100);
    send("pointerup", 22, 250);
    return { from, to, w: window.card._zoom.b - window.card._zoom.a };
  });
  const near = pinch.from.every((v, i) => Math.abs(v - pinch.to[i]) < 0.01);
  check("a pinch zooms, and the moments stay under the fingers", near && pinch.w < 0.4, JSON.stringify(pinch));
  check("touch raises no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
}

/**
 * WebKit (Safari, iPhone, iPad) jumps to the top when a whole part is replaced. Chromium does not, so this test checks
 * the cause: a new value may only change the texts and attributes that differ.
 */
async function testPatch() {
  for (const [name, config] of [
    ["dashboard", {}],
    ["data", DATA],
  ]) {
    await withCard(`patch ${name}`, config, {}, 402, async (page) => {
      const got = await page.evaluate(async () => {
        const main = window.card.shadowRoot.getElementById("main");
        const before = [...main.querySelectorAll("*")];
        let removed = 0;
        new MutationObserver((list) => list.forEach((m) => (removed += m.removedNodes.length))).observe(
          window.card.shadowRoot.getElementById("root"),
          { childList: true, subtree: true },
        );
        const text = main.innerText;
        window.setStates({ battery_power: -640, pv_output: 410, battery_pack_1_temperature: 23, grid_voltage: 233.3 });
        await new Promise((r) => setTimeout(r, 20));
        const same = [...main.querySelectorAll("*")].every((e, i) => e === before[i]);
        return { same, removed, changed: main.innerText !== text };
      });
      check(
        `${name}: a new value keeps every element`,
        got.same && got.removed === 0 && got.changed,
        JSON.stringify(got),
      );
    });
  }
  // At 320 px the table of the packs is wider than the card.
  const four = battery({ ...pack("battery_pack_3", { soc: 0, voltage: 0 }), ...pack("battery_pack_4", { soc: 52 }) });
  await withCard("patch packs", DATA, { states: four }, 320, async (page) => {
    const got = await page.evaluate(async () => {
      const root = window.card.shadowRoot;
      const box = root.querySelector(".tbl.packs .tw") || root.querySelector(".tw");
      box.scrollLeft = 30;
      const left = box.scrollLeft;
      root.querySelector('[data-f="d:battery_pack_2_soc"]').focus();
      window.setStates({ battery_pack_3_soc: 50, battery_pack_3_voltage: 6.7, battery_pack_1_voltage: 0 });
      await new Promise((r) => setTimeout(r, 20));
      return {
        focus: root.activeElement && root.activeElement.dataset.f,
        kept: left === 30 && box.scrollLeft === left,
      };
    });
    check("the focus goes along when the packs change", got.focus === "d:battery_pack_2_soc", String(got.focus));
    check("a table keeps its sideways scroll", got.kept);
  });
}

async function testControls() {
  await withCard("controls", {}, {}, 1100, async (page) => {
    const click = (sensor) =>
      page.evaluate((x) => window.card.shadowRoot.querySelector(`[data-f="m:${x}"]`).click(), sensor);
    await click("from_grid");
    const info = await page.evaluate(() => window.moreInfo.join());
    check("a part opens the history of its sensor", info === "sensor.indevolt_api_ac_input", info);
    await page.evaluate(() => window.card.shadowRoot.querySelector('[data-f="m:from_grid"]').focus());
    await setStates(page, { ac_input: 470 });
    const focus = await page.evaluate(() => (window.card.shadowRoot.activeElement || { dataset: {} }).dataset.f);
    check("a part keeps the focus when its value changes", focus === "m:from_grid", String(focus));
  });
}

async function testRenders() {
  await withCard("rendering", {}, {}, 1100, async (page) => {
    const count = await page.evaluate(() => {
      let n = 0;
      const own = window.card._model.bind(window.card);
      window.card._model = () => ((n += 1), own());
      window.setStates({ something_else: 1 });
      const other = n;
      window.setStates({ battery_power: -790 });
      return [other, n];
    });
    check("the card only renders for its own sensors", count[0] === 0 && count[1] === 1, count.join());
  });
}

/** The wall display on a screen of its own: the card has the whole window. */
async function withWall(name, config, options, [width, height], fn) {
  const { browser, page, errors } = await launch({ width, height }, { screen: { width, height } });
  await installMock(page, { kiosk: true, ...config }, { now: NOW, statistics: STATISTICS, ...options });
  await fn(page);
  check(`${name}: no page errors`, errors.length === 0, errors.join(" | "));
  await browser.close();
}

async function testWall() {
  const read = (page) =>
    page.evaluate(() => {
      const root = window.card.shadowRoot;
      const all = (sel) => [...root.querySelectorAll(sel)];
      const words = (e) => e.textContent.replace(/\s+/g, " ").trim();
      return {
        wall: root.querySelector(".wall") !== null,
        small: root.querySelector(".wall.small") !== null,
        scheme: root.getElementById("root").dataset.scheme,
        buttons: all("button").length,
        soc: (root.querySelector(".w-soc") || { textContent: "" }).textContent,
        say: all(".w-when, .w-more > span").map(words).join(" | "),
        clock: all(".w-time, .w-date").map(words).join(" | "),
        lives: all(".live")
          .map((e) => [...e.children].slice(0, 2).map(words).join(" "))
          .join(" | "),
        names: all(".scene .say")
          .map((e) => [...e.querySelectorAll("text")].map(words).join(" ").trim())
          .join(" | "),
        vals: all(".val")
          .map((e) => [...e.children].map(words).filter(Boolean).join(" "))
          .join(" | "),
        tower: all(".scene text.on").map(words).join(" "),
        cross: all(".scene .cross").length,
        lit: all(".scene .pane.on").length,
        // The color of each line of light.
        beams: all(".scene g:has(> .beam)")
          .map((g) => `${g.style.getPropertyValue("--c").slice(6, -1)}`)
          .join(),
        width: all(".scene .beam").map((e) => Number(e.getAttribute("stroke-width"))),
        sr: (root.querySelector(".wall .sr") || { textContent: "" }).textContent,
        lines: all(".live svg")
          .map((e) => [...e.querySelectorAll("path")].filter((p) => p.getAttribute("d")).length)
          .join(),
        high: root.querySelector(".wall") ? root.querySelector(".wall").getBoundingClientRect().height : 0,
        scroll: document.documentElement.scrollHeight - window.innerHeight,
        over: all(".live, .live *, .w-main, .w-clock, .val, .val *, .w-strip")
          .filter((e) => e.scrollWidth > e.clientWidth + 1 && !e.closest("svg"))
          .map((e) => e.className + e.textContent)
          .join(),
      };
    });
  await withWall("wall display", {}, {}, [1920, 1080], async (page) => {
    const got = await read(page);
    check("the wall display has no buttons", got.wall && !got.small && got.buttons === 0 && (await tabs(page)) === "");
    check("it is dark", got.scheme === "dark", got.scheme);
    check("it fills the window without scrolling", got.high === 1080 && got.scroll === 0, `${got.high} ${got.scroll}`);
    check("the charge has two decimals", got.soc === "55.40%", got.soc);
    check("the end time and the power", got.say === "Full at 14:14 | Charging with 800 W | 3 h 29 min to go", got.say);
    check("the clock and the date", got.clock === "10:45 | Sunday, December 27", got.clock);
    const lives =
      "Battery 2.98 kWh | Charging 800 W | Voltage 20.10 V | Current 39.8 A | Loss 80 W | Transformer 41 °C";
    check("six values, with the total voltage and the average current", got.lives === lives, got.lives);
    check("each value has its line of today, and the charge that of yesterday", got.lines === "3,2,2,2,2,2", got.lines);
    const names =
      "Solar 400 W | MPPT 1 200 W 36.2 V | MPPT 2 – | MPPT 3 100 W 33.1 V | MPPT 4 100 W 33.0 V | " +
      "Inverter 480 W AC to DC | AC output 20 W 231.4 V Home 32 W | " +
      "From grid 512 W 231.4 V, 50.01 Hz | Bypass 0 W";
    check("the values stand next to the parts", got.names === names, got.names);
    check("the tower has a layer for each pack", got.tower === "Pack 2 55 % Pack 1 56 % Main 55 % Inverter", got.tower);
    check("an input without a panel has a cross", got.cross === 1, String(got.cross));
    check(
      "light runs from the sun and the grid, to the home and the packs",
      got.beams === "solar,grid,grid,green",
      got.beams,
    );
    check("the home has light", got.lit === 5, String(got.lit));
    const words =
      "Solar 400 W, From grid 512 W, To battery 800 W, To home 20 W, Home 32 W, Main 55 %, Pack 1 56 %, Pack 2 55 %";
    check("the picture also exists in words", got.sr === words, got.sr);
    const asked = await page.evaluate(() => window.statAsks.map((a) => a.statistic_ids.length).join());
    check("one question for all lines", asked === "20", asked);
    const before = got.width;
    await setStates(page, {
      pv_output: 1500,
      ac_input: 0,
      ac_output: 0,
      bypass_power: 200,
      p1_meter_power: 0,
      inverter_event: "Grid Connection Disconnected",
    });
    await page.waitForTimeout(80);
    const next = await read(page);
    check("more power has a thicker line", next.width[0] > before[0] + 3, `${before} ${next.width}`);
    check(
      "the bypass has light, and the home and the grid are dark",
      next.beams === "solar,home,green" && next.lit === 0,
      next.beams,
    );
    check("a warning stands next to the charge", next.say.includes("Grid Connection Disconnected"), next.say);
  });
  const night = {
    battery_operating_state: "Discharging",
    battery_power: 700,
    pv_output: 0,
    mppt_1_power: 0,
    mppt_3_power: 0,
    mppt_4_power: 0,
    mppt_1_event: "Disconnected",
    ac_input: 0,
    ac_output: 640,
  };
  const evening = { states: battery(night), now: "2026-12-27T20:20:00+01:00", language: "nl" };
  await withWall(
    "wall display at night",
    { color_scheme: "light", show_yesterday: false },
    evening,
    [1280, 800],
    async (page) => {
      const got = await read(page);
      check("the reserve has a short text", got.say.startsWith("Reserve om ma 01:46 | Ontlaadt met 700 W"), got.say);
      check("it can be light", got.scheme === "light", got.scheme);
      check("a panel that sleeps has no cross", got.cross === 1, String(got.cross));
      check("the direction in words", got.names.includes("Omvormer 640 W DC naar AC"), got.names);
      check("yesterday can be off", got.lines === "2,2,2,2,2,2", got.lines);
      check("every name fits, Dutch", got.over === "", got.over);
      await page.clock.setFixedTime(new Date("2026-12-28T00:00:20+01:00"));
      await setStates(page, { battery_power: 690 });
      await page.waitForTimeout(80);
      check(
        "the next day starts by itself",
        (await read(page)).clock === "00:00 | maandag 28 december",
        (await read(page)).clock,
      );
    },
  );
  await withWall("wall display, 12 hours", { time_format: "12", show_date: false }, {}, [1280, 800], async (page) =>
    check("the clock has a small AM", (await read(page)).clock === "10:45AM", (await read(page)).clock),
  );
  await withWall(
    "wall display without a clock",
    { show_clock: false, show_date: false },
    {},
    [1280, 800],
    async (page) => check("the clock can be off", (await read(page)).clock === ""),
  );
  await withWall("wall display without data", {}, { statistics: undefined }, [1280, 800], async (page) => {
    const got = await read(page);
    check("without statistics there are no lines", got.wall && got.lines === "0,0,0,0,0,0", got.lines);
  });
  const gone = battery({
    battery_operating_state: "unavailable",
    battery_soc_total: "unavailable",
    battery_power: "unavailable",
  });
  await withWall("wall display without an answer", {}, { states: gone }, [1280, 800], async (page) => {
    const got = await read(page);
    const main = await text(page, "#main");
    check(
      "a battery that does not answer says so",
      main.startsWith("The battery does not answer") && got.high === 800,
      main,
    );
  });
  // Screens from small to large, with 0 to 5 packs. The small and the high ones have the values below the picture.
  const five = Object.assign({}, ...[3, 4, 5].map((n) => pack(`battery_pack_${n}`, { soc: 48 })));
  for (const [width, height, packs, small] of [
    [600, 960, 5, true],
    [820, 1180, 3, true],
    [960, 600, 2, false],
    [1080, 1920, 1, true],
    [1276, 800, 0, false],
    [1500, 1000, 4, false],
    [1920, 1200, 5, false],
    [2560, 1080, 2, false],
  ]) {
    for (const language of ["en", "nl"]) {
      const name = `wall display ${width} x ${height}, ${packs} packs, ${language}`;
      await withWall(name, { packs }, { language, states: battery(five) }, [width, height], async (page) => {
        const got = await read(page);
        check(
          `${name}: nothing is too wide, and it fits`,
          got.over === "" && got.scroll <= 0,
          `${got.over} ${got.scroll}`,
        );
        const layers = (got.tower.match(/%/g) || []).length;
        check(
          `${name}: the layout`,
          got.small === small && layers === packs + 1,
          JSON.stringify([got.small, got.tower]),
        );
        if (small)
          check(`${name}: every value stands below the picture`, got.vals.split(" | ").length === 9 + packs, got.vals);
      });
    }
  }
  // A smartphone also has a small screen when it lies on its side.
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ]) {
    await withWall(`kiosk on a smartphone, ${width} px`, { show_data: true }, {}, [width, height], async (page) => {
      const got = await read(page);
      check(
        `a smartphone shows the views, ${width} px`,
        !got.wall && (await tabs(page)) === "[Dashboard],Traces,Data",
        await tabs(page),
      );
    });
  }
  await withCard("wall display in a column", { kiosk: true }, {}, 1100, async (page) => {
    await page.evaluate(() => (window.card.parentElement.style.width = "500px"));
    await page.waitForTimeout(120);
    const got = await read(page);
    check("a wall display in a narrow column fits", got.small && got.over === "", got.over);
    await page.evaluate(() => (window.card.parentElement.style.width = ""));
    await page.setViewportSize({ width: 1100, height: 700 });
    await page.waitForTimeout(120);
    const next = await read(page);
    check("it follows the height of the window", !next.small && next.high === 700, String(next.high));
    await page.evaluate(() => (window.card.preview = true));
    await page.waitForTimeout(120);
    check(
      "while a dashboard is edited it is 16:9",
      Math.round((await read(page)).high) === 619,
      String((await read(page)).high),
    );
  });
  const still = await launch({ width: 1280, height: 800 }, { reducedMotion: "reduce" });
  await installMock(still.page, { kiosk: true });
  const running = await still.page.evaluate(() => window.card.shadowRoot.getAnimations({ subtree: true }).length);
  check("with less motion the light stands still", running === 0, String(running));
  await still.browser.close();
}

/** A device on the bypass, with the values of a real battery: the AC output counts it too. */
async function testBypass() {
  const real = {
    ...Object.fromEntries([1, 2, 3, 4].map((n) => [`mppt_${n}_power`, 0])),
    battery_operating_state: "Discharging",
    battery_power: 228,
    pv_output: 0,
    ac_input: 0,
    ac_output: 184,
    bypass_power: 44,
  };
  const all = (page) =>
    page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".bal .tot, .bal .parts > *")]
        .map((e) => e.textContent.replace(/\s+/g, " ").trim())
        .join(" | "),
    );
  await withCard("device on the bypass", {}, { states: battery(real) }, 1100, async (page) => {
    const got = await all(page);
    check(
      "a device has a part of its own, and the home the rest",
      /To home ?140 W \| To a device ?44 W/.test(got),
      got,
    );
    check("the total stays the same", /Power out ?228 W/.test(got) && /Conversion loss ?44 W/.test(got), got);
    await setStates(page, { bypass_power: 0, ac_output: 133, battery_power: 182 });
    await page.waitForTimeout(60);
    const none = await all(page);
    check("without a device there is no part for it", /To home ?133 W/.test(none) && !none.includes("device"), none);
    await setStates(page, { bypass_operating_mode: "Microinverter Mode", bypass_power: 100 });
    await page.waitForTimeout(60);
    const sun = await all(page);
    check("a microinverter is no output", /To home ?133 W/.test(sun) && !sun.includes("device"), sun);
  });
  await withWall(
    "only a device on the bypass",
    {},
    { states: battery({ ...real, ac_output: 44, p1_meter_power: 0 }) },
    [1280, 800],
    async (page) => {
      const got = await page.evaluate(() => {
        const root = window.card.shadowRoot;
        return `${root.querySelectorAll(".pane.on").length} ${root.querySelectorAll(".scene g:has(> .beam)").length}`;
      });
      check("the home stays dark when only the device takes power", got === "0 2", got);
    },
  );
}

/** The real weather on the Dashboard and on the wall display. */
async function testWeather() {
  const ID = "weather.buienradar";
  const NL = { country: "NL" };
  const entity = (state, more = {}) => ({
    [ID]: {
      state,
      attributes: {
        temperature: 4.5,
        apparent_temperature: 0.1,
        temperature_unit: "°C",
        wind_speed: 22.68,
        wind_speed_unit: "km/h",
        wind_bearing: 137,
        ...more,
      },
    },
  });
  const show = async (page, list) => {
    await page.evaluate((x) => window.setWeather(x), list);
    await page.waitForTimeout(60);
  };
  const read = (page) =>
    page.evaluate(() => {
      const root = window.card.shadowRoot;
      const one = (sel) => root.querySelector(sel);
      const words = (e) => (e ? [...e.children].map((x) => x.textContent).join(" ") : "");
      return {
        text: words(one(".wx")),
        title: one(".skybox") ? one(".skybox").title : "",
        icon: one(".sky svg") ? one(".sky svg").getAttribute("aria-label") : "",
        clouds: root.querySelectorAll(".sky .cloud").length,
        falls: [".drop", ".flake", ".haze", ".bolt"].map((x) => (one(`.sky ${x}`) ? 1 : 0)).join(""),
        bad: /NaN|undefined/.test(root.innerHTML),
      };
    });
  const day = { now: "2027-01-05T13:00:00+01:00", home: NL };
  await withCard("weather on the Dashboard", {}, day, 1100, async (page) => {
    const before = await read(page);
    check(
      "without the entity there is no weather",
      before.text === "" && before.icon === "Sunny",
      JSON.stringify(before),
    );
    const foot = () => text(page, "#foot");
    const changed = await foot();
    await page.clock.setFixedTime(new Date("2027-01-05T13:20:00+01:00"));
    await show(page, entity("cloudy"));
    const got = await read(page);
    check("the temperature and the weather stand next to the charge", got.text.startsWith("4.5 °C Cloudy"), got.text);
    check("with how it feels and the wind", got.title === "Feels like 0.1 °C, Wind 23 km/h", got.title);
    check("the picture follows the weather", got.icon === "Cloudy" && got.clouds === 1, JSON.stringify(got));
    check("the weather is no change of the battery", (await foot()) === changed, await foot());
    for (const [state, name, clouds, falls] of [
      ["sunny", "Sunny", 0, "0000"],
      ["partlycloudy", "Partly cloudy", 1, "0000"],
      ["fog", "Fog", 1, "0010"],
      ["rainy", "Rain", 2, "1000"],
      ["pouring", "Heavy rain", 2, "1000"],
      ["snowy", "Snow", 2, "0100"],
      ["snowy-rainy", "Sleet", 2, "1100"],
      ["hail", "Hail", 2, "0100"],
      ["lightning", "Thunder", 2, "0001"],
      ["lightning-rainy", "Thunderstorm", 2, "1001"],
      ["windy", "Windy", 1, "0010"],
      ["windy-variant", "Windy and cloudy", 1, "0010"],
      ["exceptional", "Extreme weather", 2, "0010"],
      ["clear-night", "Clear", 0, "0000"],
    ]) {
      await show(page, entity(state));
      const now = await read(page);
      check(
        `weather: ${state}`,
        !now.bad && now.icon === name && now.clouds === clouds && now.falls === falls,
        JSON.stringify(now),
      );
    }
    await show(page, entity("rainy", { temperature: null, apparent_temperature: undefined, wind_speed: null }));
    const bare = await read(page);
    check("without a temperature the weather has its name", bare.text === "Rain" && !bare.bad, JSON.stringify(bare));
    for (const state of ["unavailable", "unknown", "raining cats"]) {
      await show(page, entity(state));
      check(`no weather shows while it is ${state}`, (await read(page)).text === "", JSON.stringify(await read(page)));
    }
    await show(page, entity("rainy"));
    await page.evaluate(() => window.card.setConfig({ show_weather: false }));
    check("the weather can be off", (await read(page)).text === "");
    await page.evaluate(() => window.card.setConfig({ show_sun: false }));
    const plain = await read(page);
    check(
      "without the sun the words stay",
      plain.text.startsWith("4.5 °C Rain") && plain.icon === "",
      JSON.stringify(plain),
    );
    await page.evaluate(() => window.card.setConfig({ weather_entity: "weather.home" }));
    check("another entity does not count", (await read(page)).text === "");
  });
  // In the evening of December 24, 2026 the moon is full, and on January 5, 2027 there is no moon.
  for (const [name, now, state, icon, moon] of [
    ["clear with a moon", "2026-12-24T22:00:00+01:00", "clear-night", "Helder, Volle maan", 1],
    ["some clouds and a moon", "2026-12-24T22:00:00+01:00", "partlycloudy", "Half bewolkt, Volle maan", 1],
    ["clouds cover the moon", "2026-12-24T22:00:00+01:00", "rainy", "Regen, Volle maan", 0],
    ["clouds without a moon", "2027-01-05T21:00:00+01:00", "cloudy", "Bewolkt", 0],
    ["clear without a moon", "2027-01-05T21:00:00+01:00", "clear-night", "", 0],
  ]) {
    const options = { now, home: NL, language: "nl", weather: entity(state) };
    await withCard(`weather at night, ${name}`, {}, options, 1100, async (page) => {
      const got = await read(page);
      const moons = await page.evaluate(() => window.card.shadowRoot.querySelectorAll(".sky .moon").length);
      check(`at night: ${name}`, got.icon === icon && moons === moon, `${JSON.stringify(got)} ${moons}`);
    });
  }
  // The wall display.
  const wall = (page) =>
    page.evaluate(() => {
      const root = window.card.shadowRoot;
      const count = (sel) => root.querySelectorAll(`.scene ${sel}`).length;
      const running = root.getAnimations({ subtree: true }).filter((a) => a.effect.target.closest(".sky-real"));
      return {
        clock: root.querySelector(".w-out") ? root.querySelector(".w-out").textContent : "",
        drawn: count(".sky-real > *"),
        clouds: count(".drift"),
        drops: count(".drops"),
        stones: count(".stones"),
        flakes: count(".sky-real .flakes circle"),
        fog: count(".fog"),
        flash: count(".flash"),
        gusts: count(".gust"),
        white: count(".snowy"),
        running: running.length,
        bad: /NaN|undefined/.test(root.innerHTML),
      };
    });
  await withWall(
    "weather on the wall display",
    {},
    { ...day, weather: entity("pouring") },
    [1280, 800],
    async (page) => {
      const got = await wall(page);
      check("the weather stands below the clock", got.clock === "4.5 °C Heavy rain", got.clock);
      check("a large battery has no weather in the picture by default", got.drawn === 0, String(got.drawn));
      const set = (config) =>
        page.evaluate((c) => window.card.setConfig({ type: "custom:dynamis-card", kiosk: true, ...c }), config);
      await set({ real_size: true });
      const rain = await wall(page);
      check("in proportion it has", rain.drops === 2 && rain.clouds === 5 && rain.running > 10, JSON.stringify(rain));
      for (const [state, sure] of [
        ["cloudy", { clouds: 4, drops: 0 }],
        ["snowy", { flakes: 68, white: 1 }],
        ["snowy-rainy", { flakes: 34, drops: 2, white: 1 }],
        ["hail", { stones: 2 }],
        ["fog", { fog: 4 }],
        ["lightning", { flash: 1, drops: 0 }],
        ["windy", { gusts: 4 }],
        ["sunny", { clouds: 0, drops: 0, running: 0 }],
      ]) {
        await show(page, entity(state));
        const now = await wall(page);
        check(
          `the picture: ${state}`,
          !now.bad && Object.entries(sure).every(([key, value]) => now[key] === value),
          JSON.stringify(now),
        );
      }
      await show(page, entity("lightning"));
      const flash = await page.evaluate(() => {
        const el = window.card.shadowRoot.querySelector(".flash");
        return parseFloat(getComputedStyle(el).animationDuration);
      });
      check("it never flashes more than once in nine seconds", flash >= 9, String(flash));
      await set({ weather_effects: "still" });
      await show(page, entity("pouring"));
      const still = await wall(page);
      check("the weather can stand still", still.drops === 2 && still.running === 0, JSON.stringify(still));
      await set({ real_size: true, weather_effects_real_size: "off" });
      check("and be off in each size", (await wall(page)).drawn === 0 && (await wall(page)).clock !== "");
      await set({ real_size: true });
      await show(page, entity("rainy", { wind_speed: 10, wind_speed_unit: "m/s" }));
      const lean = (sel) => page.evaluate((x) => window.card._weather()[x], sel);
      check("the wind has its own unit", Math.abs((await lean("kmh")) - 36) < 0.01, String(await lean("kmh")));
      check("wind from the east blows to the left", (await lean("lean")) < 0, String(await lean("lean")));
      await set({ show_clock: false, show_date: false });
      check("the weather stays without the clock", (await wall(page)).clock !== "");
    },
  );
  const christmas = { now: "2027-12-25T12:00:00+01:00", home: NL, weather: entity("pouring") };
  await withWall("weather at Christmas", { real_size: true }, christmas, [1280, 800], async (page) => {
    const got = await wall(page);
    check("on Christmas it always snows", got.drops === 0 && got.white === 1 && got.drawn === 0, JSON.stringify(got));
  });
  // On a small screen, the weather goes on behind the charge and the clock, and the masts stay below them.
  const high = { ...day, weather: entity("pouring") };
  await withWall(
    "weather on a high tablet",
    { real_size: true, grid_type_real_size: "station_lattice" },
    high,
    [820, 1180],
    async (page) => {
      const got = await page.evaluate(() => {
        const root = window.card.shadowRoot;
        const box = (sel) => root.querySelector(sel).getBoundingClientRect();
        const masts = [...root.querySelectorAll(".behind .mast")].map((e) => e.getBoundingClientRect());
        const shown = masts.filter((r) => r.right > 0 && r.left < innerWidth);
        const top = root.elementFromPoint(box(".w-soc").left + 20, box(".w-soc").top + 20);
        return {
          rain: box(".drops").top <= 0,
          masts: shown.length >= 6 && shown.every((r) => r.top >= box(".w-top").bottom - 2),
          text: !!top.closest(".w-top"),
          wide: document.documentElement.scrollWidth <= innerWidth,
        };
      });
      check(
        "the rain falls behind the charge, and no mast stands there",
        Object.values(got).every(Boolean),
        JSON.stringify(got),
      );
    },
  );
  for (const [width, height] of [
    [820, 1180],
    [960, 600],
    [1276, 800],
  ]) {
    const options = { ...day, language: "nl", weather: entity("windy-variant", { temperature: -12.5 }) };
    await withWall(`weather, ${width} px`, {}, options, [width, height], async (page) => {
      const over = await page.evaluate(() => {
        const root = window.card.shadowRoot;
        const list = [...root.querySelectorAll(".live, .live *, .w-main, .w-clock, .w-clock *, .w-strip, .w-top")];
        const wide = list.filter((e) => e.scrollWidth > e.clientWidth + 1 && !e.closest("svg"));
        const high = [...root.querySelectorAll(".w-strip")].filter((e) => e.scrollHeight > e.clientHeight + 1);
        return [...wide, ...high].map((e) => e.className).join();
      });
      check(`a long name fits, ${width} px`, over === "", over);
    });
  }
}

/** The bypass, the grid, the picture in proportion, and the vehicles. */
async function testScene() {
  const { browser, page, errors } = await launch(
    { width: 1280, height: 800 },
    { screen: { width: 1280, height: 800 } },
  );
  await installMock(page, { kiosk: true }, { now: "2027-04-08T12:00:00+02:00", home: { country: "NL" } });
  const set = async (config) => {
    await page.evaluate((c) => window.card.setConfig({ type: "custom:dynamis-card", kiosk: true, ...c }), config);
    await page.waitForTimeout(40);
  };
  const count = (sel) => page.evaluate((x) => window.card.shadowRoot.querySelectorAll(x).length, sel);
  /** The text next to the bypass, its look, what is in the socket, and what a screen reader says. */
  const read = () =>
    page.evaluate(() => {
      const root = window.card.shadowRoot;
      const words = (e) => [...e.querySelectorAll("text")].map((t) => t.textContent).join(" ");
      const say = [...root.querySelectorAll(".scene .say")].find((e) => words(e).startsWith("Bypass"));
      const lights = [...root.querySelectorAll(".scene g:has(> .beam)")];
      return {
        text: words(say),
        look: say.getAttribute("class").replace(/^say ?/, ""),
        plug: root.querySelectorAll(".socket .plug.front").length,
        thing: root.querySelector(".thing .shade") ? "lamp" : root.querySelector(".thing .glass") ? "panel" : "",
        glass: !!root.querySelector(".thing .glass.on"),
        off: !!root.querySelector(".socket.off"),
        cut: root.querySelectorAll(".scene .gone").length,
        beams: lights.map((g) => g.style.getPropertyValue("--c").slice(6, -1)).join(),
        sr: root.querySelector(".wall .sr").textContent,
        bad: /NaN|undefined/.test(root.querySelector(".scene").innerHTML),
      };
    });
  const MICRO = { bypass_operating_mode: "Microinverter Mode" };
  const CUT = { system_event: "Off-grid Discharging", ac_input: 0, ac_output: 0 };
  const rest = {
    bypass_status: "Enabled",
    bypass_operating_mode: "EPS Mode",
    bypass_power: 0,
    battery_operating_state: "Charging",
    system_event: "No Events",
    ac_input: 500,
    ac_output: 20,
  };
  for (const real_size of [false, true]) {
    await set({ real_size });
    const size = real_size ? "in proportion" : "a large battery";
    for (const [name, states, want] of [
      ["on", {}, { text: "Bypass 0 W", look: "", plug: 0, thing: "", beams: "solar,grid,grid,green" }],
      ["off", { bypass_status: "Disabled" }, { text: "Bypass 0 W", look: "idle", plug: 0, thing: "", off: true }],
      [
        "a device",
        { bypass_power: 320, ac_output: 340 },
        { text: "Bypass 320 W To a device", plug: 1, thing: "lamp", beams: "solar,grid,grid,home,green" },
      ],
      [
        "a microinverter",
        { ...MICRO, bypass_power: -640 },
        { text: "Bypass 640 W Microinverter", thing: "panel", glass: true, beams: "solar,grid,grid,solar,solar,green" },
      ],
      ["a microinverter at night", MICRO, { text: "Bypass 0 W Microinverter", plug: 1, thing: "panel", glass: false }],
      [
        "much power with the grid",
        { bypass_power: 2620, ac_output: 2640 },
        { text: "Bypass 2,620 W To a device", look: "", cut: 0 },
      ],
      [
        "a power cut",
        { ...CUT, bypass_power: 320 },
        { text: "Bypass 320 W Emergency power", look: "", cut: 1, beams: "solar,home,green" },
      ],
      [
        "too much power",
        { ...CUT, bypass_power: 2620 },
        { text: "Bypass 2,620 W More than 2,400 W", look: "odd", cut: 1 },
      ],
    ]) {
      await setStates(page, { ...rest, ...states });
      await page.waitForTimeout(60);
      const got = await read();
      // In proportion, the battery is too small for a light of its own, and the lines have another order.
      const order = (text) => text.split(",").sort().join(); // prettier-ignore
      if (want.beams) want.beams = order(real_size ? want.beams.replace(",green", "") : want.beams);
      got.beams = order(got.beams);
      check(
        `bypass, ${size}: ${name}`,
        !got.bad && Object.entries(want).every(([key, value]) => got[key] === value),
        JSON.stringify(got),
      );
      if (name === "off") check("a screen reader says that it is off", got.sr.includes("Bypass: disabled"), got.sr);
      if (name === "a power cut") {
        check("and that the grid has no power", got.sr.includes("Grid: No power"), got.sr);
        check("without the grid the home is dark", (await count(".pane.on")) === 0);
      }
    }
    await setStates(page, rest);
  }
  // All lights of the sun move as one, also when a new one joins them.
  await set({});
  await setStates(page, { ...rest, mppt_2_power: 0, mppt_2_event: "No Events" });
  await page.waitForTimeout(700);
  await setStates(page, { mppt_2_power: 150 });
  await page.waitForTimeout(100);
  const lights = await page.evaluate(() => {
    const all = [...window.card.shadowRoot.querySelectorAll(".scene .pulse")].flatMap((e) => e.getAnimations());
    return `${all.length} ${new Set(all.map((a) => a.startTime)).size}`;
  });
  // Three dashes for the lines of the inputs, the home, the grid, and the packs.
  check("the lights of a flow move in step", lights === "21 1", lights);
  await checkPace(page);
  const thick = await page.evaluate(() => {
    const root = window.card.shadowRoot;
    const sun = [...root.querySelectorAll(".scene g:has(> .beam)")][0];
    return sun.querySelectorAll(".beam").length;
  });
  check("the sun has one line with the same thickness everywhere", thick === 1, String(thick));
  // The grid: every kind in both sizes.
  const looks = new Set();
  for (const real_size of [false, true]) {
    const kinds = await page.evaluate(
      (real) => window.eval(real ? "Object.keys(DYNAMIS_GRIDS)" : "DYNAMIS_GRIDS_NEAR"),
      real_size,
    );
    for (const kind of kinds) {
      await set({ real_size, [real_size ? "grid_type_real_size" : "grid_type"]: kind });
      const got = await page.evaluate(() => {
        const root = window.card.shadowRoot;
        const html = root.querySelector(".scene").innerHTML;
        return {
          net: [...root.querySelectorAll(".net, .behind")].map((e) => e.innerHTML).join(),
          lines: root.querySelectorAll(".behind").length,
          ok: !/NaN|undefined/.test(html),
        };
      });
      looks.add(`${real_size}${got.net}`);
      check(
        `the grid, ${real_size ? "in proportion" : "large"}: ${kind}`,
        got.ok && got.lines === (kind.includes("_") ? 1 : 0),
        String(got.lines),
      );
    }
  }
  // The masts behind the home never stand in it, or only their feet would show.
  const inside = await page.evaluate(() => {
    const base = /class="mast/;
    const html = [false, true].map((small) => window.eval("dynamisHighVoltage")("lattice", small)).join("");
    const iso = window.eval("dynamisIso");
    const feet = [...html.matchAll(/<path d="M([\d.-]+) ([\d.-]+)L/g)].map((m) => [Number(m[1]), Number(m[2])]);
    // Back from the picture to the floor.
    const places = feet.map(([px, py]) => {
      const [a, b] = [(px - iso(0, 0)[0]) / Math.cos(Math.PI / 6), (py - iso(0, 0)[1]) / 0.5];
      return [(a + b) / 2, (b - a) / 2];
    });
    const homes = Object.values(window.eval("DYNAMIS_HOMES")).map((h) => h.floor || [-140, -424, 176, -250]);
    const hit = places.filter(([x, y]) =>
      homes.some(([x1, y1, x2, y2]) => x > x1 - 15 && x < x2 + 15 && y > y1 - 15 && y < y2 + 15),
    );
    return `${base.test(html)} ${places.length >= 14} ${hit.length}`;
  });
  check("no mast stands in a home", inside === "true true 0", inside);
  check("every kind of the grid is different", looks.size === 10, String(looks.size));
  await set({ real_size: true, grid_type: "pole" });
  check("each size has its own grid", (await count(".net .door")) === 2, String(await count(".net .door")));
  // In proportion, the values of the battery stand in a list.
  await set({ real_size: true });
  const names = await page.evaluate(() =>
    [...window.card.shadowRoot.querySelectorAll(".scene .say")]
      .map((e) => [...e.querySelectorAll("text")].map((t) => t.textContent).join(" "))
      .join(" | "),
  );
  check(
    "the values of the battery stand in a list",
    names.includes("Inverter 480 W AC to DC | Main 55 % | Pack 1 56 % | Pack 2 55 %"),
    names,
  );
  // The space between the post and what is next to it, and between the charger and the vehicle.
  const gap = (a, b) =>
    page.evaluate(
      ([x, y]) => {
        const root = window.card.shadowRoot;
        const box = (sel) => root.querySelector(sel).getBoundingClientRect();
        const [p, q] = [box(x), box(y)];
        const scale = root.querySelector(".scene").getScreenCTM().a;
        return Math.max(p.left - q.right, q.left - p.right) / scale;
      },
      [a, b],
    );
  const spaces = [];
  for (const real_size of [false, true])
    for (const states of [{ bypass_power: 320 }, { ...MICRO, bypass_power: 640 }]) {
      await set({ real_size });
      await setStates(page, { ...rest, ...states });
      await page.waitForTimeout(60);
      spaces.push(Math.round(await gap(".thing :is(.glass,.shade)", ".socket .plate")));
    }
  const [lamp, panel, smallLamp, smallPanel] = spaces;
  check("a lamp has the same space in every picture", Math.min(lamp, smallLamp) >= 20, spaces.join());
  check("a panel does not stand in front of the socket", Math.min(panel, smallPanel) >= 5, spaces.join());
  await setStates(page, rest);
  // The vehicles: each home has its own, next to its charger.
  const homes = await page.evaluate(() => window.eval("Object.keys(DYNAMIS_HOMES)"));
  const cars = new Set();
  for (const home of homes) {
    await page.clock.setFixedTime(new Date("2027-04-08T05:00:00+02:00"));
    await set({ home_type: home, show_car: true });
    const got = await page.evaluate(() => {
      const el = window.card.shadowRoot.querySelector(".vehicle");
      return el ? el.innerHTML : "";
    });
    check(`${home}: a vehicle of its own`, got.length > 500 && !/NaN|undefined/.test(got), String(got.length));
    cars.add(got);
  }
  check("every home has another vehicle", cars.size === homes.length, String(cars.size));
  // A year of each vehicle: it charges once a day, never on the road, and the same moment gives the same picture.
  const year = await page.evaluate(() => {
    const day = window.eval("dynamisVehicleDay");
    const first = Date.UTC(2027, 0, 1) / 86400000;
    return Object.keys(window.eval("DYNAMIS_HABITS")).map((name) => {
      const sum = { name, starts: 0, wrong: 0, trips: 0, light: 0 };
      let was = day(name, first - 1, 1435, true);
      for (let d = 0; d < 365; d += 1)
        for (let t = 0; t < 1440; t += 5) {
          const now = day(name, first + d, t, d < 59 || d > 333);
          if (now.charging && !was.charging) sum.starts += 1;
          if (now.away && !was.away) sum.trips += 1;
          if (now.away && (now.plugged || now.charging)) sum.wrong += 1;
          if (now.lights) sum.light += 1;
          was = now;
        }
      return sum;
    });
  });
  const odd = year.filter((v) => v.wrong || v.starts < 355 || v.starts > 375 || v.light > 365 * 4);
  check("every vehicle charges about once a day", odd.length === 0, JSON.stringify(odd));
  const [boat, others] = [year.filter((v) => v.name === "sloop"), year.filter((v) => v.name !== "sloop")];
  check(
    "they make trips",
    others.every((v) => v.trips > 340) && boat[0].trips > 40 && boat[0].trips < 110,
    JSON.stringify(year),
  );
  // The lights of a vehicle are only on in the dark.
  const moment = await page.evaluate(() => {
    const day = window.eval("dynamisVehicleDay");
    const d = Date.UTC(2027, 0, 5) / 86400000;
    for (let t = 1000; t < 1100; t += 1) if (day("hatchback", d, t, true).lights) return t;
    for (let t = 940; t < 1100; t += 1) if (day("wagon", d, t, true).lights) return -t;
    return 0;
  });
  const clock = Math.abs(moment);
  const at = `${String(Math.floor(clock / 60)).padStart(2, "0")}:${String(clock % 60).padStart(2, "0")}`;
  await page.clock.setFixedTime(new Date(`2027-01-05T${at}:00+01:00`));
  await set({ home_type: moment < 0 ? "semi_detached" : "terraced", show_car: true });
  check(
    "a vehicle that comes back in the dark has its lights on",
    (await count(".vehicle .lamp:not(.rest)")) === 2,
    at,
  );
  check("scene: no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
}

async function testHomes() {
  const NL = { country: "NL" };
  const evening = "2026-10-09T20:10:00+02:00";
  const count = (page, sel) => page.evaluate((x) => window.card.shadowRoot.querySelectorAll(x).length, sel);
  const { browser, page, errors } = await launch(
    { width: 1280, height: 800 },
    { screen: { width: 1280, height: 800 } },
  );
  const sun = { "sensor.roof": { state: "850", attributes: { unit_of_measurement: "W" } } };
  await installMock(page, { kiosk: true }, { now: evening, home: NL, weather: sun });
  const set = async (config) => {
    await page.evaluate((c) => window.card.setConfig({ type: "custom:dynamis-card", kiosk: true, ...c }), config);
    await page.waitForTimeout(40);
  };
  const names = await page.evaluate(() => Object.keys(window.eval("DYNAMIS_HOMES")));
  check("there are thirteen homes", names.length === 13, names.join());
  const shared = await page.evaluate(() => window.eval("DYNAMIS_SHARED_HOMES"));
  const seen = new Set();
  for (const home of names) {
    await set({ home_type: home, show_neighbors: true });
    const got = await page.evaluate(() => {
      const el = window.card.shadowRoot.querySelector(".scene .home");
      return {
        html: el.innerHTML,
        bad: /NaN|undefined|null/.test(window.card.shadowRoot.querySelector(".scene").innerHTML),
      };
    });
    seen.add(got.html);
    const [lit, dark] = [await count(page, ".pane.on"), await count(page, ".pane:not(.on)")];
    check(`${home}: the picture is complete, and the user has light`, !got.bad && lit > 2, `${lit}`);
    if (shared.includes(home)) check(`${home}: the neighbors have their own windows`, dark > 3, String(dark));
    await set({ home_type: home, roof_entities: ["sensor.roof"] });
    const bad = await page.evaluate(() =>
      /NaN|undefined/.test(window.card.shadowRoot.querySelector(".scene").innerHTML),
    );
    const roof = await count(page, ".home .glass.on");
    check(
      `${home}: panels on the roof, next to those of the battery`,
      !bad && roof >= 4 && (await count(page, ".glass")) === roof + 4,
      String(roof),
    );
    // All panels have the same size, and none of them lies over another one.
    const sizes = await page.evaluate((type) => {
      const all = window
        .eval("DYNAMIS_HOMES")
        [type].roof.map(({ glass: [a, b, , d] }) =>
          [b, d].map((p) => Math.round(Math.hypot(...p.map((v, k) => v - a[k])))).sort((x, y) => x - y),
        );
      return [...new Set(all.map(String))].join(" ");
    }, home);
    check(`${home}: the panels have one size`, ["20,32", "19,32"].includes(sizes), sizes);
    // The line of their power starts at the panels, and runs over the wall beside the windows.
    const wire = await page.evaluate(() => {
      const root = window.card.shadowRoot;
      const line = root.querySelector(".home .lights .beam");
      const inside = (el, { x, y }) => el.isPointInFill(Object.assign(el.ownerSVGElement.createSVGPoint(), { x, y }));
      const windows = [...root.querySelectorAll(".home .pane.on")];
      const long = line.getTotalLength();
      const hit = Array.from({ length: 200 }, (_, i) => line.getPointAtLength((long * i) / 200)).filter((p) =>
        windows.some((el) => inside(el, p)),
      );
      return `${line.closest("g").style.getPropertyValue("--c")} ${long > 20} ${hit.length}`;
    });
    check(`${home}: the power of the roof runs beside the windows`, wire === "var(--solar) true 0", wire);
  }
  check("every home is different", seen.size === names.length);
  const beams = () =>
    page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".scene g:has(> .beam)")]
        .map((g) => g.style.getPropertyValue("--c").slice(6, -1))
        .join(),
    );
  check("the panels of the battery keep their light", (await beams()) === "solar,grid,grid,solar,green", await beams());
  // The panels on the roof have a sensor of their own, which another integration gives.
  const roof = async (state, unit_of_measurement = "W") => {
    await page.evaluate(
      ([value, unit]) =>
        window.setWeather({ "sensor.roof": { state: value, attributes: { unit_of_measurement: unit } } }),
      [state, unit_of_measurement],
    );
    await page.waitForTimeout(60);
    return `${(await roofs()).join()} ${await count(page, ".home .glass.on")}`;
  };
  /** The list of the solar power: the total, the four inputs, and the rows of the roof. */
  const solar = () =>
    page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".scene .say")]
        .filter((e, i) => !i || e.querySelector(".watt"))
        .map((e) => [...e.querySelectorAll("text")].map((t) => t.textContent).join(" ")),
    );
  const roofs = async () => (await solar()).slice(5);
  await set({ roof_entities: ["sensor.roof"] });
  const many = await count(page, ".home .glass");
  check("the roof shows its power in W", (await roof("850")) === `Roof 850 W ${many}`, await roof("850"));
  check("a sensor in kW counts too", (await roof("3.42", "kW")) === `Roof 3,420 W ${many}`, await roof("3.42", "kW"));
  check("a large installation shows kW", (await roof("12340")) === `Roof 12.3 kW ${many}`, await roof("12340"));
  check("at night the panels are dark", (await roof("0")) === "Roof 0 W 0" && (await roof("-4")) === "Roof 0 W 0");
  check("without a value there is a dash", (await roof("unavailable")) === "Roof – 0", await roof("unavailable"));
  check("another unit than a power is not read", (await roof("5", "kWh")) === "Roof – 0", await roof("5", "kWh"));
  // The mocked inputs give 400 W together.
  await roof("850");
  check(
    "the total is the power of the inputs and of the roof",
    (await solar())[0] === "Solar 1,250 W",
    (await solar())[0],
  );
  // Several inverters: a row for each of them. The list stays free from the panels on the ground.
  await page.evaluate(() => {
    const entity = (state, unit_of_measurement = "W") => ({ state, attributes: { unit_of_measurement } });
    window.setWeather({
      "sensor.a": entity("700"),
      "sensor.b": entity("unavailable"),
      "sensor.c": entity("540"),
      "sensor.va": entity("388.24", "V"),
      "sensor.vb": entity("36400", "mV"),
      "sensor.vc": entity("1.0124", "kV"),
      "sensor.vx": entity("unavailable", "V"),
    });
  });
  const abc = ["sensor.a", "sensor.b", "sensor.c"];
  await set({ roof_entities: abc });
  const three = (await roofs()).join();
  check("several inverters have a row each", three === "Roof 1 700 W,Roof 2 –,Roof 3 540 W", three);
  check("and all of them count for the total", (await solar())[0] === "Solar 1,640 W", (await solar())[0]);
  for (const width of [1280, 1600])
    for (const list of [
      ["sensor.a"],
      abc,
      [...abc, "sensor.d"],
      [...abc, { entity: "sensor.d", name: "A long name for it" }],
      [...abc, { entity: "sensor.a", name: "Shed", voltage: "sensor.va" }],
      [...abc, { entity: "sensor.a", name: "A long name for it", voltage: "sensor.vc" }],
    ]) {
      await page.setViewportSize({ width, height: 800 });
      await set({ roof_entities: list });
      await page.waitForTimeout(80);
      const room = await page.evaluate(() => {
        const root = window.card.shadowRoot;
        const row = [...root.querySelectorAll(".scene .say :is(.watt, .volt)")].pop();
        const text = row.getBoundingClientRect();
        // The first panel of the battery, whose left edge goes down to the left.
        const glass = [...root.querySelectorAll(".scene .glass")].filter((e) => !e.closest(".home"))[0];
        const point = glass.ownerSVGElement.createSVGPoint();
        const turn = glass.getScreenCTM().inverse();
        const hit = [0, 4, 8].some((more) =>
          [text.top, text.bottom].some((y) => {
            [point.x, point.y] = [text.right + more, y];
            return glass.isPointInFill(point.matrixTransform(turn));
          }),
        );
        return hit ? "over a panel" : "free";
      });
      const { name, voltage } = list.at(-1);
      const named = name ? ` with the name ${name}${voltage ? " and a voltage" : ""}` : "";
      check(`${list.length} inverters${named} stay free from the panels at ${width} px`, room === "free", room);
    }
  await page.setViewportSize({ width: 1280, height: 800 });
  const named = async (...names) => {
    await set({ roof_entities: names.map((name, i) => (name ? { entity: abc[i], name } : abc[i])) });
    await page.waitForTimeout(40);
    return (await roofs()).join();
  };
  const south = await named("South");
  check("one inverter with a name takes the place of the roof", south === "South 700 W", south);
  const mixed = await named("East", "", "A very long name <b>");
  const known = await named("south_east", "flat_roof", "garage");
  check("a name from the list shows in the language", known === "South-east 700 W,Flat roof –,Garage 540 W", known);
  const dutch = await page.evaluate(() => {
    const names = window.eval("Object.values(DYNAMIS_INVERTERS).flat()");
    const show = (lang) => names.map((name) => window.eval("dynamisInverter")(name, lang));
    const all = [...show("en"), ...show("nl")];
    return `${show("nl").slice(0, 4)} ${all.every((text) => text && text.length <= 15)} ${show("de")[0]}`;
  });
  check("the names have a translation that fits", dutch === "Noord,Noordoost,Oost,Zuidoost true North", dutch);
  check("a name takes the place of a number", mixed === "East 700 W,Roof 2 –,A very long na… 540 W", mixed);
  const end = (q) =>
    page.evaluate((x) => window.card.shadowRoot.querySelectorAll(".scene .say .watt")[x].getAttribute("x"), q);
  // The voltage of an inverter is a choice of its own.
  const volts = async (...list) => {
    await set({ roof_entities: list.map((voltage, i) => (voltage ? { entity: abc[i], voltage } : abc[i])) });
    await page.waitForTimeout(40);
    return (await roofs()).join();
  };
  const volt = await volts("sensor.va", "sensor.vb", "sensor.vc");
  check("an inverter shows its voltage", volt === "Roof 1 700 W 388.2 V,Roof 2 – 36.4 V,Roof 3 540 W 1,012 V", volt);
  const some = await volts("sensor.va", "", "sensor.vx");
  check("without a voltage there is only the power", some === "Roof 1 700 W 388.2 V,Roof 2 –,Roof 3 540 W", some);
  const columns = async (name, voltage) => {
    await set({ roof_entities: [{ entity: "sensor.a", name, voltage }] });
    await page.waitForTimeout(40);
    return page.evaluate(() => {
      const all = (q) => [...window.card.shadowRoot.querySelectorAll(`.scene .say ${q}`)];
      const places = (q) => [...new Set(all(q).map((e) => e.getAttribute("x")))].length;
      const boxes = all("text").map((e) => e.getBoundingClientRect());
      const over = boxes.some((a, i) =>
        boxes.some(
          (b, n) =>
            n > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 6 && b.top < a.bottom - 6,
        ),
      );
      return `${places(".watt")} ${places(".volt")} ${over}`;
    });
  };
  for (const name of ["", "Carport", "A very long name"])
    for (const voltage of ["sensor.va", "sensor.vc"]) {
      const got = await columns(name, voltage);
      check(`the voltages stand below each other: ${name || "no name"}, ${voltage}`, got === "1 1 false", got);
    }
  // How far the value of the roof is to the right of those of the solar inputs. A device with a wide font has less room
  // for a name, and then the value stands below the voltages.
  const shift = async (name) => {
    await named(name);
    return Math.round((await end(4)) - (await end(0)));
  };
  const short = await shift("Shed");
  check("the values stand below each other", short === 0, String(short));
  const longer = await shift("Carport");
  check("the value of a longer name stands in a column", [0, 86].includes(longer), String(longer));
  await set({ roof_entities: [...abc, "sensor.d", "sensor.e"] });
  check("many inverters have one row", (await roofs()).join() === "Roof 1,240 W", (await roofs()).join());
  await set({});
  check("without a sensor the roof is empty", (await count(page, ".home .glass")) === 0);
  check("the garden and the car are off by default", (await count(page, ".wheel, [class^=lawn], .branch")) === 0);
  await set({ show_garden: true, show_car: true });
  check(
    "the garden has two trees, two bushes, and grass",
    (await count(page, ".leaf-autumn")) === 2 &&
      (await count(page, ".bush")) === 2 &&
      (await count(page, ".lawn-autumn")) === 1,
  );
  check("the car has two wheels", (await count(page, ".wheel")) === 2);
  await set({ show_garden: true, home_type: "houseboat" });
  check(
    "a home on the water has no grass and no bushes",
    (await count(page, "[class^=lawn], .bush")) === 0 && (await count(page, ".water")) === 1,
  );
  // The light of the user: the power, or the night.
  await setStates(page, { ac_output: 0, p1_meter_power: 500 });
  await set({});
  check("without power the windows are dark", (await count(page, ".pane.on")) === 0);
  await set({ light_at_night: true });
  check("with light_at_night they have light in the dark", (await count(page, ".pane.on")) === 5);
  await page.clock.setFixedTime(new Date("2026-10-09T13:00:00+02:00"));
  await set({ light_at_night: true });
  check("and not by day", (await count(page, ".pane.on")) === 0);
  // The routine of the user: each room has its own light, and no room has light by day or without the grid.
  const routine = async (time, home_type, more = {}) => {
    await page.clock.setFixedTime(new Date(time));
    await set({ home_type, home_routine: true, ...more });
    const which = await page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".pane")].map((e) => (e.classList.contains("on") ? 1 : 0)).join(""),
    );
    return [await count(page, ".pane.on"), await count(page, ".pane.on.tv"), which];
  };
  for (const home_type of names) {
    const [noon] = await routine("2026-10-09T13:00:00+02:00", home_type);
    const evening = [];
    for (const t of ["19:30", "20:20", "21:10", "22:00", "23:20"])
      evening.push((await routine(`2026-10-09T${t}:00+02:00`, home_type))[2]);
    const rooms = new Set(evening);
    check(
      `${home_type}: with a routine the rooms have their own light, and none by day`,
      noon === 0 && evening.every((w) => w.includes("1") && w.includes("0")) && rooms.size > 1,
      `${noon} / ${evening.join(" ")}`,
    );
  }
  check("somebody watches television", (await routine("2026-10-09T21:10:00+02:00", "modern"))[1] === 1);
  const asleep = await routine("2026-10-10T03:30:00+02:00", "detached", { light_at_night: true });
  check("everybody sleeps at night, also with light_at_night", asleep[0] <= 1, asleep.join());
  const hall = await routine("2026-10-10T03:30:00+02:00", "penthouse");
  check("the hall of a building has light all night", hall[0] >= 1, hall.join());
  // The neighbors: dark by day and late at night, and the same picture for the same time.
  const tower = { home_type: "penthouse", show_neighbors: true };
  const lights = async (time) => {
    await page.clock.setFixedTime(new Date(time));
    await set(tower);
    return page.evaluate(() =>
      [...window.card.shadowRoot.querySelectorAll(".pane")].map((e) => (e.classList.contains("near") ? 1 : 0)).join(""),
    );
  };
  const sum = (text) => [...text].filter((c) => c === "1").length;
  const [day, dusk, again, late] = [
    await lights("2026-10-09T13:00:00+02:00"),
    await lights("2026-10-09T20:10:00+02:00"),
    await lights("2026-10-09T20:10:30+02:00"),
    await lights("2026-10-10T03:30:00+02:00"),
  ];
  check("the neighbors have no light by day", sum(day) === 0, String(sum(day)));
  check("some of them have light in the evening", sum(dusk) > 10 && sum(dusk) < 60, String(sum(dusk)));
  check("their lights stay the same when the card draws again", dusk === again);
  check("at night almost all are dark", sum(late) <= 3, String(sum(late)));
  // More neighbors are at home on a free day: at dusk on New Year's Day, and on a Tuesday of the same week.
  const atDusk = async (time) => {
    let all = 0;
    for (const home_type of shared) {
      await page.clock.setFixedTime(new Date(time));
      await set({ home_type, show_neighbors: true });
      all += await count(page, ".pane.near");
    }
    return all;
  };
  const [holiday, working] = [await atDusk("2027-01-01T16:50:00+01:00"), await atDusk("2027-01-05T16:50:00+01:00")];
  check(
    "at dusk, more neighbors have light on a free day than on a working day",
    working > 0 && holiday > 2 * working,
    `${holiday} ${working}`,
  );
  await set({ ...tower, show_neighbors: false });
  check("without the option the neighbors are dark", (await count(page, ".pane.near")) === 0);
  check("homes: no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
  // Other places: the seasons turn around below the equator, and a home without a location still has a night.
  for (const [name, home, now, season] of [
    ["winter", NL, "2027-01-20T12:00:00Z", "winter"],
    ["spring", NL, "2027-04-10T12:00:00Z", "spring"],
    [
      "Sydney in January",
      { latitude: -33.87, longitude: 151.21, time_zone: "Australia/Sydney" },
      "2027-01-20T01:00:00Z",
      "summer",
    ],
    ["no location", { latitude: undefined, longitude: undefined }, "2027-07-10T20:30:00Z", "summer"],
  ]) {
    await withWall(
      `garden, ${name}`,
      { show_garden: true, light_at_night: true },
      { now, home },
      [1280, 800],
      async (p) => {
        check(`the garden: ${name}`, (await count(p, `.lawn-${season}`)) === 1);
        if (name === "no location") check("without a location it is dark at 22:30", (await count(p, ".pane.on")) === 5);
      },
    );
  }
}

async function testHolidays() {
  // The moment, the holiday, and something that only its picture has. Easter Sunday is on March 28, 2027.
  const days = [
    ["2026-12-31T17:59:00+01:00", "", ""],
    ["2026-12-31T21:00:00+01:00", "New Year's Eve", ".rocket", 2],
    ["2027-01-01T00:20:00+01:00", "New Year", ".rocket", 7],
    ["2027-01-01T03:00:00+01:00", "", ""],
    ["2027-01-06T19:00:00+01:00", "Epiphany", ".parade .bob", 3],
    ["2027-02-07T13:00:00+01:00", "Carnival", ".flakes rect", 46],
    ["2027-02-14T19:00:00+01:00", "Valentine's Day", ".float", 9],
    ["2027-03-26T13:00:00+01:00", "Good Friday", '[fill="#6f4aa8"]', 1],
    ["2027-03-28T12:00:00+02:00", "Easter", ".hare", 1],
    ["2027-04-27T12:00:00+02:00", "King's Day", ".cloth", 2],
    ["2027-04-27T23:00:00+02:00", "", ""],
    ["2027-05-04T17:30:00+02:00", "", ""],
    ["2027-05-04T19:30:00+02:00", "Remembrance Day", ".half .cloth", 1],
    ["2027-05-04T22:30:00+02:00", "", ""],
    ["2027-05-05T12:00:00+02:00", "Liberation Day", ".cloth", 1],
    ["2027-05-06T09:00:00+02:00", "Ascension Day", ".mist", 1],
    ["2027-05-09T12:00:00+02:00", "Mother's Day", ".beat", 1],
    ["2027-05-16T12:00:00+02:00", "Pentecost", ".glide .bird", 4],
    ["2027-06-20T18:00:00+02:00", "Father's Day", ".smoke", 1],
    ["2027-06-26T12:00:00+02:00", "Veterans' Day", '[fill="#ffffff"][stroke="#cfd4de"]', 9],
    ["2027-09-21T13:00:00+02:00", "Budget Day", ".parade .bob", 2],
    ["2027-10-04T12:00:00+02:00", "World Animal Day", ".wag", 2],
    ["2027-10-31T16:00:00+01:00", "", ""],
    ["2027-10-31T20:00:00+01:00", "Halloween", ".bat", 4],
    ["2027-11-11T18:00:00+01:00", "Saint Martin", ".parade .bob", 5],
    ["2027-12-05T19:30:00+01:00", "Sinterklaas", '[stroke-width="2.4"]', 7],
    ["2027-12-25T12:00:00+01:00", "Christmas", ".twinkle", 15],
  ];
  const { browser, page, errors } = await launch(
    { width: 1280, height: 800 },
    { screen: { width: 1280, height: 800 } },
  );
  await installMock(page, { kiosk: true }, { now: NOW, home: { country: "NL" } });
  const draw = async (time, config = {}) => {
    await page.clock.setFixedTime(new Date(time));
    await page.evaluate((c) => window.card.setConfig({ type: "custom:dynamis-card", kiosk: true, ...c }), config);
  };
  const count = (sel) => page.evaluate((x) => window.card.shadowRoot.querySelectorAll(`.feast ${x}`).length, sel);
  const running = () =>
    page.evaluate(
      () =>
        window.card.shadowRoot.getAnimations({ subtree: true }).filter((a) => a.effect.target.closest(".feast")).length,
    );
  for (const [time, name, sel, n] of days) {
    await draw(time);
    const got = await count(sel || "*");
    const bad = await page.evaluate(() =>
      /NaN|undefined/.test(window.card.shadowRoot.querySelector(".scene").innerHTML),
    );
    check(`${time}: ${name || "nothing"}`, got === (n || 0) && !bad, `${got}`);
    if (!name) continue;
    await draw(time, { holidays: "still" });
    check(`${name}: a still picture`, (await count(sel)) === n && (await running()) === 0, String(await running()));
  }
  // Moments at which two days fall together, or at which a day moves.
  for (const [time, name, sel] of [
    ["2025-04-26T12:00:00+02:00", "King's Day is on April 26 when April 27 is a Sunday", ".cloth"],
    ["2035-05-13T12:00:00+02:00", "Pentecost goes before Mother's Day", ".bird"],
    ["2027-03-29T12:00:00+02:00", "Easter Monday", ".hare"],
    ["2027-12-24T18:00:00+01:00", "Christmas Eve", ".twinkle"],
  ]) {
    await draw(time);
    check(name, (await count(sel)) > 0);
  }
  const christmas = "2027-12-25T12:00:00+01:00";
  await draw(christmas, { holidays: "off" });
  check("the holidays can be off", (await count("*")) === 0);
  await draw(christmas, { holiday_days: ["easter"] });
  check("only the chosen holidays show", (await count("*")) === 0);
  await draw("2035-05-13T12:00:00+02:00", { holiday_days: ["mothers_day"] });
  check("a day that is off makes room for the other", (await count(".beat")) === 1);
  await draw(christmas);
  const order = await page.evaluate(() => {
    const root = window.card.shadowRoot;
    const [snow, tower] = [[...root.querySelectorAll(".feast > .flakes")].pop(), root.querySelector(".led")];
    return snow && !!(snow.compareDocumentPosition(tower) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  check("the snow falls behind the battery", order === true, String(order));
  const same = await page.evaluate(() => {
    const flake = window.card.shadowRoot.querySelector(".flakes circle");
    window.setStates({ battery_power: -555 });
    return flake === window.card.shadowRoot.querySelector(".flakes circle");
  });
  check("the snow goes on when a value changes", same);
  check("holidays: no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
  // Outside the Netherlands only some days are on.
  for (const [name, home, language, time, want] of [
    ["Germany", { country: "DE" }, "nl", "2027-04-27T12:00:00+02:00", 0],
    ["Germany at Christmas", { country: "DE" }, "de", christmas, 15],
    ["an unknown country in Dutch", {}, "nl", "2027-12-05T19:30:00+01:00", 7],
    ["an unknown country in English", {}, "en", "2027-12-05T19:30:00+01:00", 0],
  ]) {
    await withWall(`holidays in ${name}`, {}, { now: time, home, language }, [1280, 800], async (p) => {
      const got = await p.evaluate(
        () => window.card.shadowRoot.querySelectorAll('.feast :is(.twinkle,.cloth,[stroke-width="2.4"])').length,
      );
      check(`the holidays of ${name}`, got === want, String(got));
    });
  }
}

async function testDisplayMode() {
  const cases = [
    ["desktop auto at 600 px is compact", 600, false, {}, "compact"],
    ["desktop auto at 900 px is regular", 900, false, {}, "regular"],
    ["desktop auto at 1800 px is regular", 1800, false, {}, "regular"],
    ["desktop option applies with a mouse", 1200, false, { display_mode_desktop: "compact" }, "compact"],
    ["touch option is ignored with a mouse", 1200, false, { display_mode_touch: "compact" }, "regular"],
    ["touch option applies on a touch screen", 1200, true, { display_mode_touch: "compact" }, "compact"],
    ["desktop option is ignored on a touch screen", 1200, true, { display_mode_desktop: "compact" }, "regular"],
    ["a wall display has its own mode", 1200, false, { kiosk: true }, "wall"],
    [
      "the options for a desktop do not change it",
      1200,
      false,
      { kiosk: true, display_mode_desktop: "compact" },
      "wall",
    ],
    [
      "the options for a touch screen do not change it",
      1200,
      true,
      { kiosk: true, display_mode_touch: "compact" },
      "wall",
    ],
  ];
  for (const [name, width, touch, config, want] of cases) {
    const { browser, page, errors } = await launch({ width, height: 800 }, touch ? { hasTouch: true } : {});
    await installMock(page, config);
    const got = await page.evaluate(() => window.card.shadowRoot.getElementById("root").dataset.mode);
    check(name, got === want && errors.length === 0, `got ${got} ${errors.join(" | ")}`);
    await browser.close();
  }
  for (const [name, config, moves] of [
    ["pixel_shift moves a wall display", { kiosk: true, pixel_shift: true }, true],
    ["pixel_shift does nothing on a desktop", { pixel_shift: true }, false],
    ["without pixel_shift nothing moves", { kiosk: true }, false],
  ]) {
    const { browser, page } = await launch({ width: 1920, height: 900 });
    await page.clock.install();
    await installMock(page, config);
    await page.evaluate(() => (Math.random = () => 1));
    await page.clock.runFor(301000);
    const x = await page.evaluate(() => window.card.shadowRoot.getElementById("root").style.getPropertyValue("--sx"));
    check(name, x === (moves ? "4px" : "0px"), x);
    await browser.close();
  }
}

async function testLayout() {
  const cases = [
    [402, {}, "compact", "tall"],
    [500, EXTRA, "compact", "tall"],
    [760, {}, "regular", "tall"],
    [760, DATA, "regular", "tall"],
    [1100, EXTRA, "regular", "wide"],
    [1100, { ...DATA, display_mode_desktop: "compact" }, "compact", "tall"],
    [402, DATA, "compact", "tall"],
    [320, TRACES, "compact", "tall"],
    [760, TRACES, "regular", "tall"],
    [1276, TRACES, "regular", "wide"],
    [320, EXTRA, "compact", "tall"],
    [320, { ...EXTRA, show_summary: false }, "compact", "tall"],
    [1700, {}, "regular", "wide"],
    [900, { packs: 1, show_panel_angle: true }, "regular", "wide"],
    [320, { show_panel_angle: true }, "compact", "tall"],
    [1920, DATA, "regular", "wide"],
  ];
  for (const language of ["en", "nl"]) {
    for (const [width, config, mode, flow] of cases) {
      const name = `${width} px ${language} ${config.view || "dashboard"} ${config.display_mode_desktop || ""}`.trim();
      await withCard(name, config, { language, statistics: STATISTICS }, width, async (page) => {
        const got = await page.evaluate(() => {
          const root = window.card.shadowRoot.getElementById("root");
          return {
            mode: root.dataset.mode,
            flow: root.dataset.flow,
            over: document.body.scrollWidth - window.innerWidth,
            names: [
              ...window.card.shadowRoot.querySelectorAll(
                ".dash :is(h3,.ml,.row,.temp,.can,.cell,.ph3),.brand,.hs,.soc,.facts>div,.facts,.say",
              ),
            ].filter((e) => e.scrollWidth > e.clientWidth + 1).length,
          };
        });
        check(`${name}: layout`, got.mode === mode && got.flow === flow, JSON.stringify(got));
        check(`${name}: nothing is wider than the card`, got.over <= 0, String(got.over));
        check(`${name}: every name fits in its tile`, got.names === 0, String(got.names));
      });
    }
  }
}

async function testDutch() {
  const { browser, page } = await launch();
  await installMock(page, DATA, { language: "nl", now: NOW });
  const main = await text(page);
  check("Dutch texts and decimal comma", main.includes("Accupacks") && main.includes("171,85 kWh"), main.slice(0, 200));
  const missing = await page.evaluate(() => {
    const en = window.eval("DYNAMIS_I18N_EN");
    const nl = window.eval("DYNAMIS_I18N_NL");
    const edEn = window.eval("DYNAMIS_ED_EN");
    const edNl = window.eval("DYNAMIS_ED_NL");
    const out = Object.keys(en).filter((k) => nl[k] === undefined);
    for (const g of ["label", "hint", "opt", "page", "group", "ui"]) {
      for (const k of Object.keys(edEn[g])) if (edNl[g][k] === undefined) out.push(`${g}.${k}`);
    }
    const pages = window.eval("DYNAMIS_PAGES");
    const options = [];
    for (const page of pages) {
      if (!edEn.page[page.id]) out.push(`page.${page.id}`);
      for (const group of page.groups) {
        if (!edEn.group[group.id]) out.push(`group.${group.id}`);
        for (const r of group.rows) {
          options.push(r.k);
          if (!edEn.label[r.k] || !edEn.hint[r.k]) out.push(`row.${r.k}`);
        }
      }
    }
    if (new Set(options).size !== options.length) out.push("an option is there twice");
    for (const k of Object.keys(window.eval("DYNAMIS_DEFAULTS"))) if (!options.includes(k)) out.push(`option.${k}`);
    const tables = window.eval("DYNAMIS_TABLES");
    for (const rows of Object.values(tables)) for (const [k] of rows) if (!en[`r_${k}`]) out.push(`r_${k}`);
    for (const k of Object.keys(window.eval("DYNAMIS_PACK_KEYS"))) if (!en[`p_${k}`]) out.push(`p_${k}`);
    return out;
  });
  check("every text exists in English and Dutch, every option in the editor", missing.length === 0, missing.join());
  await browser.close();
}

async function testConfig() {
  const { browser, page } = await launch();
  await installMock(page);
  const bad = await page.evaluate(() => {
    const list = [
      { view: "graph" },
      { panel_direction: "up" },
      { solar_first: "grid" },
      { home_type: "castle" },
      { grid_type: "windmill" },
      { weather_effects: "yes" },
      { weather_entity: "sensor.rain" },
      { weather_entity: 5 },
      { roof_entities: ["weather.home"] },
      { roof_entities: "sensor.roof" },
      { roof_entities: [{ name: "South" }] },
      { roof_entities: [{ entity: "sensor.roof", name: 5 }] },
      { roof_entities: [{ entity: "sensor.roof", voltage: 5 }] },
      { roof_entities: [{ entity: "sensor.roof", voltage: "switch.roof" }] },
      { grid_type: "station_lattice" },
      { grid_type_real_size: "none" },
      { holidays: "yes" },
      { traces: "power" },
      { traces: ["cells"] },
      { holiday_days: "easter" },
      { holiday_days: ["birthday"] },
      { panel_azimuth: 360 },
      { view: "api" },
      { packs: 6 },
      { time_format: "13" },
      { color_scheme: "blue" },
      { display_mode_desktop: "wall" },
      { display_mode_touch: "large" },
      { entity_prefix: "light.x_" },
      { entity_prefix: 'sensor."><img>' },
      { title: 5 },
      { limit_charge_spread: "5" },
      { limit_cell_spread: 0 },
      { period: "decade" },
      { calendar_value: "grid" },
      { resolution_today: "day" },
      { resolution_other_days: "1h" },
      { chart_style: "pie" },
      { average_line_size: 3 },
      { bar_opacity: 101 },
      { line_opacity: 7.5 },
      { limit_health_low: 101 },
      null,
    ];
    return list.filter((c) => {
      try {
        window.card.setConfig(c);
        return true;
      } catch (err) {
        return false;
      }
    });
  });
  check("invalid options are rejected", bad.length === 0, JSON.stringify(bad));
  // An option or a view of a version before v0.13.0 stops the card, and the message names every one of them.
  const old = await page.evaluate(() => {
    const say = (options) => {
      try {
        window.card.setConfig({ type: "custom:dynamis-card", ...options });
        return "no error";
      } catch (err) {
        return err.message;
      }
    };
    const gone = window.eval("DYNAMIS_GONE");
    return {
      each: gone.filter((key) => !say({ [key]: 1 }).includes(`v0.13.0: ${key}.`)),
      both: say({ mode: "advanced", solar_power_1: 350 }),
      view: say({ view: "schematic" }),
      usual: say({ view: "traces" }),
    };
  });
  check(
    "an option of an older version gives an error that names it",
    old.each.length === 0 && old.both.includes("mode, solar_power_1. Remove them") && old.usual === "no error",
    JSON.stringify(old),
  );
  check(
    "the view of an older version gives an error",
    old.view === "view must be one of: dashboard, traces, data",
    old.view,
  );
  await page.evaluate(() => window.card.setConfig({ title: "<img src=x onerror=alert(1)>" }));
  const img = await page.evaluate(() => window.card.shadowRoot.querySelectorAll("img").length);
  check("a title is shown as text", img === 0 && (await text(page, "#head")).startsWith("<img"));
  await setStates(page, { inverter_event: "<img src=x>" });
  check(
    "a state is shown as text",
    (await page.evaluate(() => window.card.shadowRoot.querySelectorAll("img").length)) === 0,
  );
  await browser.close();
}

async function testEditor() {
  const { browser, page, errors } = await launch({ width: 420, height: 900 });
  await page.clock.setFixedTime(new Date("2026-12-31T12:00:00+01:00"));
  await installEditor(page);
  const act = (sel) => page.evaluate((s) => window.ed.shadowRoot.querySelector(s).click(), sel);
  const last = () => page.evaluate(() => window.changes[window.changes.length - 1]);
  const count = (sel) => page.evaluate((s) => window.ed.shadowRoot.querySelectorAll(s).length, sel);
  const texts = (sel) =>
    page.evaluate(
      (s) => [...window.ed.shadowRoot.querySelectorAll(s)].map((e) => e.innerText.replace(/\s+/g, " ").trim()),
      sel,
    );
  const rows = () =>
    page.evaluate(() => [...window.ed.shadowRoot.querySelectorAll("[data-row]")].map((e) => e.dataset.row).join());
  const config = (c) => page.evaluate((x) => window.ed.setConfig({ type: "custom:dynamis-card", ...x }), c);
  const go = async (id) => {
    if (await count('[data-act="back"]')) await act('[data-act="back"]');
    if (id) await act(`[data-page="${id}"]`);
  };
  const focus = () =>
    page.evaluate(() => {
      const el = window.ed.shadowRoot.activeElement;
      return el ? el.dataset.page || el.dataset.b || el.id || el.tagName : "";
    });
  // The menu and the pages.
  const menu = await texts(".link");
  check("the menu has seven pages", menu.length === 7 && menu[0].startsWith("Battery Sensors"), menu.join(" / "));
  await go("general");
  check("a page puts the focus on its title", (await focus()) === "H2", await focus());
  await act('[data-k="view"][data-v="traces"]');
  check("the editor sets the start view", (await last()).view === "traces");
  check("the serial numbers belong to the view Data", !(await rows()).includes("show_serials"), await rows());
  await act('[data-b="show_data"]');
  const child = await page.evaluate(() => window.ed.shadowRoot.querySelector('[data-row="show_serials"]').className);
  check("with that view they show below it", child === "er child" && (await last()).show_data === true, child);
  check("then the card can also start there", (await count('[data-k="view"][data-v="data"]')) === 1);
  await act('[data-b="show_data"]');
  check("a default is not saved", (await last()).show_data === undefined && (await last()).view === "traces");
  await act('[data-k="time_format"][data-v="24"]');
  check("AM and PM are not there with a 24-hour clock", !(await rows()).includes("axis_am_pm"));
  await act('[data-b="show_header"]');
  check(
    "the title is gone while the header is off",
    !(await rows()).includes("title") && (await last()).show_header === false,
  );
  // Escape goes back, and does not reach the dialog of Home Assistant.
  await page.evaluate(() => {
    window.escaped = 0;
    window.addEventListener("keydown", (e) => (window.escaped += e.key === "Escape" ? 1 : 0));
  });
  await page.keyboard.press("Escape");
  check("Escape goes back to the menu", (await focus()) === "general" && (await count(".link")) === 7, await focus());
  check("and does not close the dialog", (await page.evaluate(() => window.escaped)) === 0);
  await page.keyboard.press("Escape");
  check("in the menu Escape does close it", (await page.evaluate(() => window.escaped)) === 1);
  const changed = await texts('[data-page="general"] em');
  check("the menu counts the changed options", changed.join() === "3 changed", changed.join());
  await go("general");
  await act('[data-act="reset"]');
  const clean = JSON.stringify(await last());
  check("a page goes back to its defaults", clean === '{"type":"custom:dynamis-card"}', clean);
  check("without changes there is no button for that", (await count('[data-act="reset"]')) === 0);
  // The search.
  const find = async (word) => {
    await page.evaluate((w) => {
      const el = window.ed.shadowRoot.getElementById("find");
      el.focus();
      el.value = w;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, word);
    return texts(".found h3, .found .t, .found .link > span");
  };
  await go("");
  check("the search finds an option by its hint", (await find("burn-in")).join() === "Wall display,Pixel shift");
  const legend = (await find("legend")).join();
  check("and by its name", legend === "Traces,Legend", legend);
  const days = (await find("easter")).join();
  check("a list only shows the names that fit", days === "Holidays,Easter", days);
  const degrees = (await find("degrees")).join();
  check(
    "an option that is not there leads to the one above it",
    degrees === "Battery,Direction of the panels",
    degrees,
  );
  const villa = (await find("villa")).join();
  check("a home leads to its page", villa === "Wall display,Wall display The picture, the home, and the grid", villa);
  await find("pixel");
  await act('[data-b="pixel_shift"]');
  check("a found option works", (await last()).pixel_shift === true && (await count(".found .er")) === 1);
  check("no result says so", (await find("xyz")).length === 0 && (await texts(".none")).join() === "No setting found.");
  await page.evaluate(() => window.ed.shadowRoot.getElementById("find").focus());
  await page.keyboard.press("Escape");
  check("Escape ends the search", (await count(".link")) === 7 && (await focus()) === "find", await focus());
  // The homes.
  await config({});
  await go("wall");
  const homes = await page.evaluate(() => {
    const all = [...window.ed.shadowRoot.querySelectorAll('[data-g="home_type"] button')];
    return (
      `${all.length} ` +
      `${all.filter((b) => b.querySelectorAll("path").length > 5 && b.querySelector(".pane.on")).length}`
    );
  });
  check("every home has a picture with light", homes === "13 13", homes);
  check("a home alone has no neighbors", !(await rows()).includes("show_neighbors"));
  await page.evaluate(() => window.ed.shadowRoot.querySelector('[data-v="modern"]').focus());
  for (let i = 0; i < 3; i += 1) await page.keyboard.press("ArrowRight");
  const terraced = await page.evaluate(() => window.ed.shadowRoot.activeElement.dataset.v);
  check("the arrow keys choose a home", terraced === "terraced" && (await last()).home_type === "terraced", terraced);
  check("a building with more homes has neighbors", (await rows()).includes("show_neighbors"));
  // The weather: a list with the entities of Home Assistant, and a message when the chosen one is gone.
  await go("general");
  const sensors = () =>
    page.evaluate(() =>
      [...window.ed.shadowRoot.querySelectorAll('[data-s="weather_entity"] option')].map((o) => o.textContent).join(),
    );
  check("a missing weather sensor says so", (await sensors()) === "weather.buienradar" && (await count(".gone")) === 1);
  await page.evaluate(() => {
    const entity = (friendly_name) => ({ state: "sunny", attributes: { friendly_name } });
    const states = {
      "weather.home": entity("Home"),
      "weather.buienradar": entity("Buienradar"),
      "sun.sun": entity("Sun"),
    };
    window.ed.hass = { ...window.ed._hass, states };
  });
  const found = await sensors();
  check(
    "the list has the weather sensors of Home Assistant",
    found === "Buienradar (weather.buienradar),Home (weather.home)" && (await count(".gone")) === 0,
    found,
  );
  await page.evaluate(() => {
    const el = window.ed.shadowRoot.querySelector('[data-s="weather_entity"]');
    el.value = "weather.home";
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  check("another sensor can be chosen", (await last()).weather_entity === "weather.home", JSON.stringify(await last()));
  await act('[data-b="show_weather"]');
  check("without the weather there is no sensor to choose", !(await rows()).includes("weather_entity"));
  await go("wall");
  // The panels on the roof: only sensors of a power that are not those of the battery.
  await page.evaluate(() => {
    const entity = (friendly_name, unit_of_measurement, device_class = "power") => ({
      state: "1",
      attributes: { friendly_name, unit_of_measurement, device_class },
    });
    const states = {
      ...window.ed._hass.states,
      "sensor.solar_roof": entity("Solar roof", "W"),
      "sensor.garage": entity("Garage", "kW"),
      "sensor.energy": entity("Energy", "kWh", "energy"),
      "sensor.indevolt_api_pv_output": entity("Battery", "W"),
      "sensor.roof_voltage": entity("Roof voltage", "V", "voltage"),
      "sensor.indevolt_api_mppt_1_voltage": entity("Input", "V", "voltage"),
    };
    window.ed.hass = { ...window.ed._hass, states };
  });
  const lists = () =>
    page.evaluate(() =>
      [...window.ed.shadowRoot.querySelectorAll('[data-l="roof_entities"]')].map((el) =>
        [...el.options].map((o) => `${o.selected ? "*" : ""}${o.textContent.split(" (")[0]}`).join(),
      ),
    );
  const choose = (i, value) =>
    page.evaluate(
      ([n, v]) => {
        const el = window.ed.shadowRoot.querySelector(`[data-l="roof_entities"][data-i="${n}"]`);
        el.value = v;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      },
      [i, value],
    );
  const chosen = async () => String((await last()).roof_entities);
  const none = (await lists()).join(" | ");
  check(
    "the list has the sensors of a power",
    none === "*Add a sensor,Garage,Solar roof" && !(await count(".gone")),
    none,
  );
  await choose(0, "sensor.solar_roof");
  const one = (await lists()).join(" | ");
  check(
    "a sensor gets a list of its own, and there is one more",
    one === "*Solar roof,Garage | *Add a sensor,Garage",
    one,
  );
  await choose(1, "sensor.garage");
  const two = (await lists()).join(" | ");
  check("no sensor can be chosen twice", two === "*Solar roof | *Garage", two);
  check("every inverter has its sensor", (await chosen()) === "sensor.solar_roof,sensor.garage", await chosen());
  const call = (i, name) =>
    page.evaluate(
      ([n, v]) => {
        const el = window.ed.shadowRoot.querySelector(`[data-m="roof_entities"][data-i="${n}"]`);
        el.value = v;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      },
      [i, name],
    );
  const json = async () => JSON.stringify((await last()).roof_entities);
  // The name of an inverter: a list with names that have a translation, and a field for another one.
  const pick = (i, value) =>
    page.evaluate(
      ([n, v]) => {
        const root = window.ed.shadowRoot;
        const list = () => root.querySelector(`[data-w="roof_entities"][data-i="${n}"]`);
        if (v !== undefined) {
          list().value = v;
          list().dispatchEvent(new Event("change", { bubbles: true }));
        }
        const field = root.querySelector(`[data-m="roof_entities"][data-i="${n}"]`);
        const focus = !!field && root.activeElement === field;
        return [list().selectedOptions[0].textContent, field ? field.value : "no field", focus].join();
      },
      [i, value],
    );
  check("a sensor has no name at first", (await pick(1)) === "Name (optional),no field,false", await pick(1));
  const choice = await pick(1, "south_west");
  check("a name from the list has no field", choice === "South-west,no field,false", choice);
  check(
    "it is saved in a form without a language",
    (await json()) === '["sensor.solar_roof",{"entity":"sensor.garage","name":"south_west"}]',
    await json(),
  );
  const mine = await pick(1, "*");
  check("a name of the user starts with the one that was there", mine === "Custom,South-west,true", mine);
  await call(1, "");
  check("the field stays while it is empty", (await pick(1)).startsWith("Custom,,"), await pick(1));
  await call(1, " West ");
  const west = '["sensor.solar_roof",{"entity":"sensor.garage","name":"West"}]';
  check("a sensor can have a name", (await json()) === west, await json());
  // The voltage of an inverter: only sensors of a voltage that are not those of the battery.
  const volts = (i, value) =>
    page.evaluate(
      ([n, v]) => {
        const el = window.ed.shadowRoot.querySelector(`[data-u="roof_entities"][data-i="${n}"]`);
        if (v !== undefined) {
          el.value = v;
          el.dispatchEvent(new Event("change", { bubbles: true }));
        }
        const now = window.ed.shadowRoot.querySelector(`[data-u="roof_entities"][data-i="${n}"]`);
        return [...now.options].map((o) => `${o.selected ? "*" : ""}${o.textContent.split(" (")[0]}`).join();
      },
      [i, value],
    );
  check("the voltage is optional", (await volts(1)) === "*Voltage,Roof voltage", await volts(1));
  const picked = await volts(1, "sensor.roof_voltage");
  const both = '["sensor.solar_roof",{"entity":"sensor.garage","name":"West","voltage":"sensor.roof_voltage"}]';
  check("an inverter can have a voltage", picked === "Voltage,*Roof voltage" && (await json()) === both, await json());
  const gone = await pick(1, "");
  check("without a name the field is gone", gone === "Name (optional),no field,false", gone);
  const bare = '["sensor.solar_roof",{"entity":"sensor.garage","voltage":"sensor.roof_voltage"}]';
  check("the voltage stays without a name", (await json()) === bare, await json());
  await volts(1, "");
  check(
    "without a name and a voltage only the sensor stays",
    (await json()) === '["sensor.solar_roof","sensor.garage"]',
    await json(),
  );
  await act('[data-off="roof_entities"][data-i="0"]');
  check("a sensor can be taken away", (await chosen()) === "sensor.garage", await chosen());
  await act('[data-off="roof_entities"][data-i="0"]');
  check("without a sensor the option is gone", (await last()).roof_entities === undefined, await chosen());
  await config({ roof_entities: ["sensor.old"] });
  await go("wall");
  check("a sensor that is gone says so", (await count(".gone")) === 1);
  await config({ roof_entities: [{ entity: "sensor.garage", voltage: "sensor.old" }] });
  await go("wall");
  check(
    "a voltage that is gone says so, and stays",
    (await count(".gone")) === 1 && (await volts(0)).startsWith("Voltage,*sensor.old"),
    await volts(0),
  );
  await config({ show_weather: false });
  await go("wall");
  check("and no weather in the picture", !(await rows()).includes("weather_effects"), await rows());
  await config({});
  await go("wall");
  check(
    "each size has its own weather",
    /weather_effects(?!_real)/.test(await rows()) && !(await rows()).includes("weather_effects_real_size"),
    await rows(),
  );
  // The two sizes, which each have their own grid.
  const grids = () =>
    page.evaluate(() =>
      [...window.ed.shadowRoot.querySelectorAll('[data-g^="grid_type"] button')].map((b) => b.dataset.v).join(),
    );
  check(
    "a large battery has four kinds of the grid",
    (await grids()) === "lattice,wintrack,pole,station",
    await grids(),
  );
  await act('[data-g="grid_type"] [data-v="wintrack"]');
  await act('[data-g="real_size"] [data-v="true"]');
  const sized = await last();
  check(
    "a picture turns a switch on",
    sized.real_size === true && sized.grid_type === "wintrack",
    JSON.stringify(sized),
  );
  check("in proportion, the grid has six kinds", (await grids()).split(",").length === 6, await grids());
  const drawn = await page.evaluate(() =>
    [...window.ed.shadowRoot.querySelectorAll(".pics .scene")].every(
      (e) => e.innerHTML.length > 200 && !/NaN|undefined/.test(e.innerHTML),
    ),
  );
  check("every choice has a picture", drawn);
  await act('[data-g="real_size"] [data-v="false"]');
  check("and off again is the default", (await last()).real_size === undefined, JSON.stringify(await last()));
  // The holidays.
  await go("holidays");
  const list = await texts('.er:has([data-d="holiday_days"])');
  const first = list.slice(0, 3).join(" / ");
  check(
    "the holidays have their next date, with the first one on top",
    list.length === 20 &&
      first ===
        "New Year Thursday, December 31, 2026 / Epiphany Wednesday, January 6, 2027 / " +
          "Carnival Sunday, February 7, 2027",
    first,
  );
  const on = () =>
    page.evaluate(() =>
      [...window.ed.shadowRoot.querySelectorAll('[data-d="holiday_days"][aria-checked="true"]')]
        .map((b) => b.dataset.v)
        .join(),
    );
  check("the editor shows the holidays of the country", (await on()) === "new_year,easter,christmas", await on());
  await act('[data-d="holiday_days"][data-v="easter"]');
  const less = JSON.stringify((await last()).holiday_days);
  check("a holiday can be off", less === '["new_year","christmas"]', less);
  await act('[data-d="holiday_days"][data-v="easter"]');
  check("the automatic list is not saved", (await last()).holiday_days === undefined);
  await act('[data-all="on"]');
  check("all holidays can be on", (await last()).holiday_days.length === 20);
  await act('[data-all="off"]');
  check("and off", (await last()).holiday_days.length === 0 && (await on()) === "", await on());
  await act('[data-k="holidays"][data-v="off"]');
  check("without decorations there is no list", (await count("[data-d]")) === 0);
  // The dates of the list are those on which the wall display has the decorations.
  const dates = await page.evaluate(() => {
    const next = window.eval("dynamisNextHolidays")(new Date(2027, 0, 7));
    return Object.entries(next).map(([k, v]) => `${k} ${new Date(v).toISOString().slice(0, 10)}`);
  });
  const known = [
    "epiphany 2028-01-06",
    "easter 2027-03-28",
    "kings_day 2027-04-27",
    "princes_day 2027-09-21",
    "veterans_day 2027-06-26",
  ];
  check(
    "a day that is over has the date of next year",
    dates.length === 20 && known.every((d) => dates.includes(d)),
    dates.join(),
  );
  // The charts.
  await config({});
  await go("traces");
  const charts = async () => count('[data-d="traces"][aria-checked="true"]');
  const all = await charts();
  await act('[data-d="traces"][data-v="voltage"]');
  const left = (await last()).traces.length;
  await act('[data-d="traces"][data-v="voltage"]');
  check(
    "the editor turns charts on and off",
    all === 34 && left === 33 && (await last()).traces === undefined,
    `${all} ${left}`,
  );
  check("the reactive power is off by default", (await count('[data-v="reactive_power"][aria-checked="false"]')) === 1);
  await act('[data-d="traces"][data-v="reactive_power"]');
  check("and the editor turns it on", (await charts()) === 35 && (await last()).traces.includes("reactive_power"));
  await config({ traces: "all" });
  await go("traces");
  check("with all, every chart is on", (await charts()) === 35, String(await charts()));
  await config({});
  await go("traces");
  const groups = await page.evaluate(() =>
    [...window.ed.shadowRoot.querySelectorAll("h4")].map((e) => e.textContent).join(),
  );
  check("the charts stand in their parts", groups === "Battery,MPPT,Main and packs,Compare packs,Temperature", groups);
  const label = await page.evaluate(() => window.ed.shadowRoot.querySelector('[data-v="pack_voltage"]').ariaLabel);
  check("a switch of a chart also names its part", label === "Main and packs: Voltage", label);
  const slide = (value, event) =>
    page.evaluate(
      ([v, e]) => {
        const el = window.ed.shadowRoot.querySelector('[data-r="bar_opacity"]');
        el.value = v;
        el.dispatchEvent(new Event(e, { bubbles: true }));
        return `${el.closest(".er").querySelector("b").textContent} ${window.changes.length}`;
      },
      [value, event],
    );
  const saved = await page.evaluate(() => window.changes.length);
  const moving = await slide("40", "input");
  check("the value moves along with the slider", moving === `40 % ${saved}`, moving);
  await slide("40", "change");
  check("and is saved at the end", (await last()).bar_opacity === 40);
  // Fields.
  const type = (sel, value) =>
    page.evaluate(
      ([q, v]) => {
        const root = window.ed.shadowRoot;
        root.querySelector(q).value = v;
        root.querySelector(q).dispatchEvent(new Event("change", { bubbles: true }));
        const el = root.querySelector(q);
        return `${el.value} ${el.getAttribute("aria-invalid")} ${el.closest(".er").querySelector(".d").textContent}`;
      },
      [sel, value],
    );
  await go("battery");
  const before = await page.evaluate(() => window.changes.length);
  const wrong = await type('[data-t="entity_prefix"]', "Sensor.My Battery");
  check(
    "an invalid prefix is flagged and not saved",
    wrong.startsWith("Sensor.My Battery true Enter the start") &&
      before === (await page.evaluate(() => window.changes.length)),
    wrong,
  );
  await type('[data-t="entity_prefix"]', "sensor.battery_");
  check("a valid prefix is saved", (await last()).entity_prefix === "sensor.battery_");
  await act('[data-k="packs"][data-v="3"]');
  check("the number of packs is saved", String((await last()).packs) === "3");
  await page.evaluate(() => {
    const el = window.ed.shadowRoot.querySelector('[data-s="panel_direction"]');
    el.value = "custom";
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  const whole = await type('[data-n="panel_azimuth"]', "10.5");
  check("an invalid number is flagged", whole === "10.5 true Enter a whole number from 0 to 359.", whole);
  check("and not saved", (await last()).panel_azimuth === undefined);
  await act('[data-k="packs"][data-v="2"]');
  const stay = await page.evaluate(() => window.ed.shadowRoot.querySelector('[data-n="panel_azimuth"]').value);
  check("it stays in its field after another change", stay === "10.5", stay);
  await go("limits");
  await type('[data-n="limit_temperature_low"]', "-5");
  check("a limit below zero is saved", (await last()).limit_temperature_low === -5);
  await type('[data-n="limit_cell_spread"]', "0,05");
  check("a number with a decimal comma is saved", (await last()).limit_cell_spread === 0.05);
  await type('[data-n="limit_cell_spread"]', "");
  const back = await page.evaluate(() => window.ed.shadowRoot.querySelector('[data-n="limit_cell_spread"]').value);
  check("an empty field is the default again", (await last()).limit_cell_spread === undefined && back === "0.03", back);
  const valid = await page.evaluate(
    (c) => {
      try {
        document.createElement("dynamis-card").setConfig(c);
        return true;
      } catch (err) {
        return String(err);
      }
    },
    await last(),
  );
  check("the card accepts the config of the editor", valid === true, String(valid));
  check("the editor raises no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
  // Every page fits in a narrow dialog, in both languages.
  for (const language of ["en", "nl"]) {
    const small = await launch({ width: 320, height: 900 });
    await installEditor(small.page, { panel_direction: "custom", show_data: true, home_type: "terraced" }, language);
    const wide = await small.page.evaluate(() => {
      const root = window.ed.shadowRoot;
      const out = [];
      for (const id of ["battery", "general", "dashboard", "traces", "limits", "wall", "holidays"]) {
        root.querySelector(`[data-page="${id}"]`).click();
        const edge = root.getElementById("ed").getBoundingClientRect().right + 0.5;
        const bad = [...root.querySelectorAll("#ed *")].filter(
          (e) => !e.closest("svg") && e.getBoundingClientRect().right > edge,
        );
        const cut = [...root.querySelectorAll(".seg button")].filter((e) => e.scrollWidth > e.clientWidth + 1);
        if (bad.length + cut.length) out.push(`${id}: ${[...bad, ...cut][0].textContent.slice(0, 30)}`);
        root.querySelector('[data-act="back"]').click();
      }
      return out.join();
    });
    check(`every page of the editor fits at 320 px, ${language}`, wide === "", wide);
    await small.browser.close();
  }
}

(async () => {
  const tests = [
    testDashboard,
    testTiles,
    testStreet,
    testSky,
    testHeader,
    testDischarging,
    testStandby,
    testPacks,
    testData,
    testSensors,
    testReference,
    testHelp,
    testLimits,
    testAttention,
    testUnavailable,
    testCalculated,
    testAverage,
    testTraces,
    testSameValues,
    testSeconds,
    testInverter,
    testPackButtons,
    testNoInputs,
    testNet,
    testFit,
    testCharts,
    testTouch,
    testPatch,
    testControls,
    testRenders,
    testWall,
    testScene,
    testBypass,
    testWeather,
    testHomes,
    testHolidays,
    testDisplayMode,
    testLayout,
    testDutch,
    testConfig,
    testEditor,
  ];
  // Names of tests, such as `testStreet testSky`, run only those.
  const names = process.argv.slice(2);
  for (const test of tests) if (!names.length || names.includes(test.name)) await test();
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
})();
