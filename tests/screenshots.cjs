// Makes the screenshots of README.md in docs/images/, with the simulated battery of the tests. Build the card first.
//
//   node tests/screenshots.cjs             every picture
//   node tests/screenshots.cjs traces      only the pictures with this word in their name
//
// Set CHROMIUM_PATH to use an installed browser, as for tests/smoke.cjs.
const path = require("node:path");
const { launch, installMock, installEditor, battery, pack } = require("./helpers/mock_hass.cjs");

const OUT = path.join(__dirname, "../docs/images");
/** The first day with statistics, and the place of the Netherlands in the calendar of the holidays. */
const PAST = { statistics: "2026-11-20T00:00:00Z", home: { country: "NL" } };
const NOON = { ...PAST, now: "2026-12-27T14:20:00+01:00" };
const WEATHER = {
  "weather.buienradar": {
    state: "partlycloudy",
    attributes: {
      temperature: 6.5,
      temperature_unit: "°C",
      wind_speed: 14,
      wind_speed_unit: "km/h",
      wind_bearing: 240,
    },
  },
};
/** The sensors of solar panels that are not connected to the battery, with their power and their voltage. */
const roof = (watt, volt) => ({
  "sensor.solar_roof": { state: String(watt), attributes: { unit_of_measurement: "W" } },
  "sensor.solar_roof_voltage": { state: String(volt), attributes: { unit_of_measurement: "V" } },
});
const ROOF = [{ entity: "sensor.solar_roof", name: "house", voltage: "sensor.solar_roof_voltage" }];
const VIEWS = { show_data: true, show_api: true, show_help: true };

/** The values of 14:20, that fit the simulated history of that day: 904 W comes in, 684 W goes to the battery. */
const DAY = battery({
  ...pack("master_battery", {
    soc: 69,
    soh: 100,
    current: -48.5,
    cell_1_voltage: 3.33,
    bms_firmware_version: 10049,
    temperature: 24,
    temperature_mos: 31,
    charge_cycle: 120,
  }),
  ...pack("battery_pack_1", { soc: 70, current: -26.8 }),
  ...pack("battery_pack_2", { soc: 69, current: -26.8 }),
  battery_power: -684,
  battery_soc_total: 69,
  battery_soc_high_precision: 69.24,
  pv_output: 724,
  mppt_1_power: 483,
  mppt_1_current: 13.34,
  mppt_3_power: 241,
  mppt_3_current: 7.28,
  mppt_4_power: 0,
  mppt_4_voltage: 0,
  mppt_4_current: 0,
  mppt_4_event: "Disconnected",
  ac_input: 180,
  ac_output: 160,
  inverter_power: 20,
  inverter_apparant_power: 53,
  inverter_reactive_power: 49,
  inverter_power_factor: 0.38,
  p1_meter_power: 192,
  inverter_efficiency: 93.4,
  conversion_loss: 60,
  solar_panels_performance: 67.9,
  battery_charging_daily_kwh: 3.88,
  battery_discharging_daily_kwh: 0,
  pv_generation_daily_kwh: 4.12,
});
/** The evening: the battery feeds the home. */
const EVENING = battery({
  ...DAY,
  battery_operating_state: "Discharging",
  battery_power: 450,
  battery_soc_total: 82,
  battery_soc_high_precision: 82.17,
  master_battery_soc: 82,
  battery_pack_1_soc: 83,
  battery_pack_2_soc: 82,
  pv_output: 0,
  mppt_1_power: 0,
  mppt_1_voltage: 0,
  mppt_1_current: 0,
  mppt_3_power: 0,
  mppt_3_voltage: 0,
  mppt_3_current: 0,
  ac_input: 0,
  ac_output: 412,
});
const ODD = {
  ...DAY,
  battery_pack_1_temperature_mos: 63,
  battery_pack_2_soc: 61,
  battery_pack_2_cell_1_voltage: 3.28,
};

/** Selects something in the card, by its attribute. */
const press = (selector) => (page) =>
  page.evaluate((s) => window.card.shadowRoot.querySelector(s).click(), selector).then(() => page.waitForTimeout(300));
const view = (name) => press(`[data-k="view"][data-v="${name}"]`);
const calendar = press(".cbtn");

/** Name, configuration, options of the simulated Home Assistant, width, height, and what happens before the picture. */
const CARDS = [
  ["desktop_dashboard", VIEWS, { ...NOON, states: DAY, weather: WEATHER }, 1276, 1385],
  ["desktop_stands_out", {}, { ...NOON, states: ODD }, 1276, 1190],
  ["desktop_traces", { ...VIEWS, view: "traces" }, { ...NOON, states: DAY }, 1276, 1190],
  ["desktop_calendar", { view: "traces", period: "month" }, { ...NOON, states: DAY }, 1276, 760, calendar],
  ["desktop_data", { ...VIEWS, view: "data" }, { ...NOON, states: DAY }, 1276, 1030],
  ["desktop_api", VIEWS, { ...NOON, states: DAY }, 1276, 1030, view("api")],
  ["desktop_help", VIEWS, { ...NOON, states: DAY }, 1276, 1030, view("help")],
  ["wall_display", { kiosk: true }, { ...NOON, states: DAY }, 1276, 718],
  [
    "wall_display_christmas",
    {
      kiosk: true,
      home_type: "terraced",
      roof_entities: ROOF,
      show_garden: true,
      show_neighbors: true,
      home_routine: true,
    },
    { ...PAST, now: "2026-12-25T19:30:00+01:00", states: EVENING, weather: roof(0, 0) },
    1276,
    718,
  ],
  [
    "wall_display_proportion",
    {
      kiosk: true,
      real_size: true,
      home_type: "detached",
      grid_type_real_size: "station_lattice",
      roof_entities: ROOF,
      show_garden: true,
      show_car: true,
    },
    { ...NOON, states: DAY, weather: { ...WEATHER, ...roof(1180, 356.2) } },
    1276,
    718,
  ],
  ["smartphone_dashboard", {}, { ...NOON, states: DAY, weather: WEATHER }, 402, 1560],
  ["smartphone_traces", { view: "traces" }, { ...NOON, states: DAY }, 402, 1560],
  ["smartphone_data", { ...VIEWS, view: "data" }, { ...NOON, states: DAY }, 402, 1030],
  ["smartphone_api", VIEWS, { ...NOON, states: DAY }, 402, 1030, view("api")],
  ["smartphone_help", VIEWS, { ...NOON, states: DAY }, 402, 1030, view("help")],
];

/** Name, configuration, height, and the page of the visual editor. */
const EDITORS = [
  ["editor_menu", { period: "week", home_type: "terraced" }, 570, ""],
  ["editor_general", {}, 1000, "general"],
  ["editor_wall_display", { kiosk: true, home_type: "terraced", show_garden: true }, 1160, "wall"],
  ["editor_holidays", {}, 760, "holidays"],
];

const save = (page, name) => page.screenshot({ path: path.join(OUT, `screenshot_${name}.png`) });

(async () => {
  const word = process.argv[2] || "";
  const failed = [];
  for (const [name, config, options, width, height, before] of CARDS.filter(([n]) => n.includes(word))) {
    const { browser, page, errors } = await launch({ width, height }, { reducedMotion: "reduce" });
    await installMock(page, config, options);
    await page.waitForTimeout(500);
    if (before) await before(page);
    await save(page, name);
    failed.push(...errors.map((e) => `${name}: ${e}`));
    await browser.close();
  }
  for (const [name, config, height, open] of EDITORS.filter(([n]) => n.includes(word))) {
    const { browser, page, errors } = await launch({ width: 480, height }, { reducedMotion: "reduce" });
    await page.clock.setFixedTime(new Date(NOON.now));
    await installEditor(page, config);
    await page.evaluate((id) => {
      document.body.style.cssText = "margin:0;padding:12px 20px;background:#1c1c1e";
      window.ed.hass = { ...window.ed._hass, config: { country: "NL" } };
      if (id) window.ed.shadowRoot.querySelector(`[data-page="${id}"]`).click();
    }, open);
    await page.waitForTimeout(400);
    await save(page, name);
    failed.push(...errors.map((e) => `${name}: ${e}`));
    await browser.close();
  }
  console.log(failed.join("\n") || "screenshots: ready in docs/images/");
  process.exit(failed.length ? 1 : 0);
})();
