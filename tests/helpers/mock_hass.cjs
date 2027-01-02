"use strict";

/**
 * Mocked Home Assistant for browser tests.
 *
 * `installMock(page, options)` mounts the card with the sensors of a charging battery with two packs and exposes it
 * as `window.card`. The names and the texts of the states are the same as in the integration.
 */

const CARD_FILE = require("node:path").join(__dirname, "../../custom_components/dynamis/frontend/dynamis_card.js");
const PREFIX = "sensor.indevolt_api_";

/** The texts that the integration can give, for each sensor with texts. */
const TEXTS = new Map(
  require("../integration/sensors.json")
    .filter((x) => x.codes)
    .map((x) => [x.unique_id.slice("indevolt_api_".length), Object.values(x.codes)]),
);

/** Refuses a text that the integration never gives, because a test with it would prove nothing. HTML is fine: it tests
 * that the card escapes a text. */
function real(states) {
  for (const [name, v] of Object.entries(states || {})) {
    const fine = ["unknown", "unavailable", "No Events", ...(TEXTS.get(name) || [])];
    if (
      TEXTS.has(name) &&
      typeof v === "string" &&
      !v.startsWith("<") &&
      !fine.includes(v) &&
      !/^Unknown \(\d+\)$/.test(v)
    )
      throw new Error(`The sensor ${name} never has the state ${v}`);
  }
  return states;
}

/** Values of one pack, which has two cells in series; `name` is the first part of the sensor names. */
function pack(name, v) {
  const all = {
    state: "Charging",
    soc: 55,
    soh: 99,
    voltage: 6.7,
    current: -31.3,
    cell_1_voltage: 3.34,
    cell_2_voltage: 3.34,
    temperature: 22,
    temperature_mos: 28,
    charge_cycle: 118,
    electric_heating_state: "OFF",
    electric_heating_power: 0,
    electric_heating_temperature: 21,
    bms_firmware_version: 11049,
    dc_dc_firmware_version: 10177,
    serial_number: `TEST-${name}`,
    ...v,
  };
  return Object.fromEntries(Object.entries(all).map(([k, x]) => [`${name}_${k}`, x]));
}

/** States of the sensors, by name without the prefix. 900 W comes in: 800 W to the battery, 20 W out, 80 W loss. */
function battery(over = {}) {
  const s = {
    battery_operating_state: "Charging",
    battery_power: -800,
    battery_soc_total: 55,
    battery_soc_high_precision: 55.4,
    battery_capacity: 5.38,
    number_of_solar_inputs: 4,
    transformer_temperature: 41,
    master_battery_dod: 90,
    ...pack("master_battery", {
      soh: 100,
      current: -56.7,
      cell_1_voltage: 3.33,
      bms_firmware_version: 10049,
      temperature: 24,
      temperature_mos: 31,
      charge_cycle: 120,
    }),
    ...pack("battery_pack_1", { soc: 56 }),
    ...pack("battery_pack_2", {}),
    pv_output: 400,
    backup_reserve_soc: 10,
    ac_input: 500,
    ac_output: 20,
    inverter_power: 480,
    inverter_apparant_power: 490,
    inverter_reactive_power: 97,
    inverter_power_factor: 1,
    inverter_frequency: 50,
    inverter_event: "No Events",
    inverter_input_power_limit: 1200,
    grid_voltage: 231.4,
    grid_frequency: 50.01,
    grid_feed_in_power_limit: 800,
    maximum_ac_output_limit: 800,
    grid_charging_status: "Enabled",
    p1_meter_connection_status: "Connected",
    p1_meter_power: 512,
    bypass_status: "Enabled",
    bypass_operating_mode: "EPS Mode",
    bypass_power: 0,
    bypass_output_daily_wh: 0,
    operating_mode: "Self-Consumption",
    system_event: "No Events",
    light_status_indicator: "ON",
    battery_charging_daily_kwh: 2.1,
    battery_discharging_daily_kwh: 1.4,
    battery_charging_total_kwh: 900,
    battery_discharging_total_kwh: 810,
    pv_generation_daily_kwh: 0.55,
    pv_generation_total_kwh: 171851, // Wh, as the battery reports it
    ac_input_total_kwh: 1000.5,
    ac_output_total_kwh: 800.2,
    device_serial_number: "TEST-DEVICE",
    // The integration calculates these. The sensor of the conversion loss is off by default.
    inverter_efficiency: 91.1,
    dc_round_trip_efficiency: 90,
    ac_round_trip_efficiency: 80,
    solar_panels_performance: 37.5,
    battery_lifespan_remaining_days: 7880,
  };
  const mppt = [
    [200, 36.2, 5.52, 30, "No Events"],
    [0, 0, 0, 31, "Disconnected"],
    [100, 33.1, 3.02, 32, "No Events"],
    [100, 33, 3.03, 33, "No Events"],
  ];
  mppt.forEach(([power, voltage, current, temperature, event], i) => {
    Object.entries({ power, voltage, current, temperature, event }).forEach(([k, v]) => (s[`mppt_${i + 1}_${k}`] = v));
  });
  return { ...s, ...over };
}

/** Launches Chromium. Set CHROMIUM_PATH to use an installed browser instead of the Playwright one. */
async function launch(viewport = { width: 1100, height: 900 }, contextOptions = {}) {
  const { chromium } = require("playwright-core");
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await browser.newPage({ viewport, ...contextOptions });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  return { browser, page, errors };
}

async function loadCard(page, dark = true) {
  await page.setContent(`<body style="margin:0;background:${dark ? "#111" : "#eee"}"><div id="host"></div></body>`);
  await page.addScriptTag({ path: CARD_FILE });
}

/**
 * Mounts the card with a mocked `hass`. `states` holds the values by name without the prefix (`battery()` by
 * default); `null` leaves a sensor out. `home` changes the place and the time zone of Home Assistant. `history` holds
 * the power of the battery before that, `weather` holds weather entities by their id, and `statistics` is the first day
 * of the long-term statistics. `setStates(page, changes)` changes them later, as Home Assistant does.
 */
async function installMock(
  page,
  config = {},
  { states = battery(), language = "en", dark = true, now, history, statistics, home = {}, weather = {} } = {},
) {
  real(states);
  if (now) await page.clock.setFixedTime(new Date(now));
  await loadCard(page, dark);
  await page.evaluate(
    ({ config, states, language, dark, prefix, history, statistics, home, weather }) => {
      const make = (v) => {
        const at = new Date().toISOString();
        return { state: String(v), attributes: {}, last_changed: at, last_updated: at };
      };
      const all = {};
      for (const [k, v] of Object.entries(states)) if (v !== null) all[prefix + k] = make(v);
      const outside = (list) =>
        Object.fromEntries(Object.entries(list).map(([id, entity]) => [id, { ...make(entity.state), ...entity }]));
      Object.assign(all, outside(weather));
      const card = document.createElement("dynamis-card");
      card.setConfig({ type: "custom:dynamis-card", ...config });
      const hass = {
        states: all,
        language,
        locale: { language, time_format: "24", number_format: "language" },
        config: { time_zone: "Europe/Amsterdam", latitude: 52.1, longitude: 5.18, ...home },
        themes: { darkMode: dark },
      };
      // Statistics as Home Assistant keeps them: every hour since `statistics` (a date), and every five minutes for ten
      // days. The battery charges with the sun and discharges in the evening; every value follows from the time.
      window.statAsks = [];
      // The value of a sensor at a moment, `half` a step later in hours: the middle of that step.
      const value = (name, t, half) => {
        // With `window.steady`, every value was always the same as it is now.
        if (window.steady) return Number(window.hassNow.states[prefix + name].state);
        const h = ((t / 36e5 + 1) % 24) + half;
        const sun = Math.max(0, Math.sin(((h - 8) / 9) * Math.PI)) * (h > 8 && h < 17 ? 1 : 0);
        const night = h >= 18 && h < 23 ? 450 : 0;
        const soc = h < 8 ? 20 : h < 17 ? 20 + ((h - 8) / 9) * 70 : h < 18 ? 90 : h < 23 ? 90 - (h - 18) * 14 : 20;
        const i = name.startsWith("master") ? 0 : Number((name.match(/pack_(\d)/) || [0, 0])[1]);
        if (name === "battery_power") return night - sun * 850;
        if (name === "pv_output") return sun * 900;
        if (name === "mppt_1_power") return sun * 600;
        if (name === "mppt_3_power") return sun * 300;
        const input = Number((name.match(/^mppt_(\d)/) || [0, 0])[1]);
        const feeds = { 1: 600, 3: 300 }[input] && sun > 0;
        if (name.endsWith("_temperature") && input) return 20 + sun * (feeds ? 12 : 2);
        if (input && name.endsWith("_voltage")) return feeds ? 36 : 0;
        if (input && name.endsWith("_current")) return feeds ? (sun * (input === 1 ? 600 : 300)) / 36 : 0;
        if (input) return 0;
        // Charging is a negative current. The main battery has a larger part of it than a pack.
        if (name.endsWith("_current")) return ((night - sun * 850) * (i ? 0.26 : 0.48)) / 6.7;
        if (name.endsWith("heating_power")) return 0;
        if (name.startsWith("battery_soc")) return soc;
        if (name === "backup_reserve_soc") return 10;
        if (name === "solar_panels_performance") return sun * (window.sunPart ?? 60);
        if (name === "inverter_frequency") return 50 + 0.02 * Math.sin(h);
        if (name === "inverter_power_factor") return night ? 0.98 : 1;
        if (name === "inverter_apparant_power") return night * 0.94 + 5;
        if (name === "inverter_reactive_power") return night * 0.2;
        if (name === "ac_input") return sun * 20;
        if (name === "ac_output") return night * 0.92 + 5;
        if (name.endsWith("_voltage") && !name.includes("cell")) return 6.4 + soc / 200 + i * 0.01;
        if (name.endsWith("_soh")) return 100 - i;
        if (name.endsWith("_soc")) return soc;
        if (name.endsWith("temperature_mos")) return 24 + sun * 12;
        // The meters go up with the power of the battery, and every day has the same energy.
        const day = Math.floor((t + 36e5) / 864e5) - 20000;
        if (name === "battery_charging_total_kwh") {
          const part = Math.min(1, Math.max(0, (h - 8) / 9));
          return ((day + (1 - Math.cos(part * Math.PI)) / 2) * 0.85 * 18) / Math.PI;
        }
        if (name === "battery_discharging_total_kwh") return (day * 5 + Math.min(5, Math.max(0, h - 18))) * 0.45;
        if (name === "transformer_temperature") return 28 + sun * 14 + (night ? 6 : 0);
        if (name.includes("cell")) return 3.2 + soc / 700 + (name.includes("cell_2") ? 0.004 : 0) + i * 0.003;
        return 17 - i * 2 + sun * 6 + (night ? 3 : 0);
      };
      // The history has a state every 30 seconds, or every `statesEvery` ms, with the value of the statistics of that
      // time.
      window.historyAsks = [];
      const states30 = (msg) => {
        window.historyAsks.push(msg);
        const out = {};
        for (const id of msg.entity_ids) {
          const list = [];
          const end = Math.min(Date.parse(msg.end_time), Date.now());
          for (let t = Date.parse(msg.start_time); t < end; t += window.statesEvery || 30000) {
            list.push({ s: String(value(id.slice(prefix.length), t, 0)), lu: t / 1000 });
          }
          if (all[id]) out[id] = list;
        }
        return out;
      };
      const read = (msg) => {
        window.statAsks.push(msg);
        const size = { "5minute": 3e5, hour: 36e5, day: 864e5, week: 6048e5, month: 2678400e3 }[msg.period];
        const now = Date.now();
        const oldest = Math.max(
          Date.parse(statistics),
          msg.period === "5minute" ? now - 10 * 864e5 : 0,
          Date.parse(msg.start_time),
        );
        const end = Math.min(Date.parse(msg.end_time), now);
        const mean = (name, t) => value(name, t, Math.min(size, 36e5) / 72e5);
        // A day starts at midnight in the winter time of Amsterdam, a week on Monday. Both hold the energy of the days.
        const long = (name) => {
          const rows = [];
          const day = 864e5;
          const from = Math.floor((oldest + 36e5) / day) * day - 36e5;
          for (let t = from; t < end; t += day) {
            const n = Math.round((t + 36e5) / day);
            const hours = Array.from({ length: 24 }, (_, i) => mean(name, t + i * 36e5));
            const wh = { pv: 1000, battery_c: 1, battery_d: 0.9 }[name.slice(0, name.startsWith("pv") ? 2 : 9)] || 0;
            const change = name.endsWith("total_kwh") ? wh * (2 + ((n * 37) % 30) / 10) : undefined;
            const avg = hours.reduce((a, b) => a + b, 0) / 24;
            const [min, max] = [Math.min(...hours), Math.max(...hours)];
            const p = new Date(t + 36e5);
            const month = Date.UTC(p.getUTCFullYear(), p.getUTCMonth(), 1) - 36e5;
            const start = size === day ? t : msg.period === "month" ? month : t - ((n + 3) % 7) * day;
            const last = rows[rows.length - 1];
            if (last && last.start === start) {
              last.change += change;
              last.mean = (last.mean + avg) / 2;
              [last.min, last.max] = [Math.min(last.min, min), Math.max(last.max, max)];
            } else rows.push({ start, end: start + size, mean: avg, change, min, max });
          }
          return rows;
        };
        // The energy of a short step, in the unit of the sensor.
        const energy = (name, t) => {
          const hours = size / 36e5;
          if (name === "battery_charging_total_kwh") return (Math.max(0, -mean("battery_power", t)) * hours) / 1000;
          if (name === "battery_discharging_total_kwh") return (Math.max(0, mean("battery_power", t)) * hours) / 1000;
          return name === "pv_generation_total_kwh" ? mean("pv_output", t) * hours : undefined;
        };
        const out = {};
        for (const id of msg.statistic_ids) {
          if (size >= 864e5) {
            if (all[id]) out[id] = long(id.slice(prefix.length));
            continue;
          }
          const rows = [];
          for (let t = Math.ceil(oldest / size) * size; t + size <= end; t += size) {
            const name = id.slice(prefix.length);
            rows.push({ start: t, end: t + size, mean: mean(name, t), max: mean(name, t), change: energy(name, t) });
          }
          if (rows.length && all[id]) out[id] = rows;
        }
        return out;
      };
      if (statistics) {
        hass.callWS = async (msg) => {
          if (msg.type === "history/history_during_period") return states30(msg);
          if (msg.type !== "recorder/statistics_during_period") return {};
          if (window.failStatistics) throw new Error("failed");
          return read(msg);
        };
      }
      // The history of the power of the battery: [seconds ago, watt].
      if (history) {
        hass.callWS = async (msg) => {
          if (msg.type !== "history/history_during_period") return {};
          window.asked = msg;
          return {
            [`${prefix}battery_power`]: history.map(([ago, w]) => ({ s: String(w), lu: Date.now() / 1000 - ago })),
          };
        };
      }
      window.hassNow = hass;
      card.hass = hass;
      window.setStates = (changes) => {
        const next = { ...window.hassNow.states };
        for (const [k, v] of Object.entries(changes)) next[prefix + k] = make(v);
        window.hassNow = { ...window.hassNow, states: next };
        card.hass = window.hassNow;
      };
      // The weather entities as they are from now on; none of them is left from before.
      window.setWeather = (list) => {
        const rest = Object.entries(window.hassNow.states).filter(([id]) => !id.startsWith("weather."));
        window.hassNow = { ...window.hassNow, states: { ...Object.fromEntries(rest), ...outside(list) } };
        card.hass = window.hassNow;
      };
      window.moreInfo = [];
      document.addEventListener("hass-more-info", (e) => window.moreInfo.push(e.detail.entityId));
      document.getElementById("host").appendChild(card);
      window.card = card;
    },
    { config, states, language, dark, prefix: PREFIX, history, statistics, home, weather },
  );
  await page.waitForTimeout(150);
}

/** Changes the states of sensors, by name without the prefix. */
async function setStates(page, changes) {
  await page.evaluate((c) => window.setStates(c), real(changes));
}

/** Mounts the visual editor and exposes it as `window.ed`. Config changes are applied back to it. */
async function installEditor(page, config = {}, language = "en") {
  await loadCard(page);
  await page.evaluate(
    ({ config, language }) => {
      const ed = document.createElement("dynamis-card-editor");
      ed.setConfig({ type: "custom:dynamis-card", ...config });
      ed.hass = { states: {}, language, locale: { language }, themes: { darkMode: true } };
      window.changes = [];
      ed.addEventListener("config-changed", (e) => {
        window.changes.push(e.detail.config);
        ed.setConfig(e.detail.config);
      });
      document.getElementById("host").appendChild(ed);
      window.ed = ed;
    },
    { config, language },
  );
  await page.waitForTimeout(150);
}

module.exports = { launch, installMock, installEditor, setStates, battery, pack };
