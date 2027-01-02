// The form of the visual editor (DYNAMIS_PAGES): pages with groups of rows.

/**
 * The pages in the order in which somebody sets up the card. A row has the name of its option `k` and a type `t`:
 * - `bool` is a switch, `seg` a few choices next to each other, `select` a list, and `range` a slider for a percentage;
 * - `entity` is a list with entities of Home Assistant: those of the weather, or the sensors of a power (`pick`);
 * - `entities` is the same, for a list of some of them;
 * - `text` and `num` are fields, `pictures` is a list with pictures, and `set` is a switch for every name of a list.
 *
 * A row with `dep` only shows while that option is on, or while it has one of the values `is`. It stands a little to
 * the right, below the option that it belongs to; with `apart` it is a row of its own. A row with `also` only shows
 * while that option is on too.
 */
const DYNAMIS_PAGES = [
  {
    id: "battery",
    groups: [
      {
        id: "sensors",
        rows: [
          { k: "entity_prefix", t: "text" },
          { k: "packs", t: "seg", o: DYNAMIS_PACKS },
        ],
      },
      {
        id: "panels",
        rows: [
          { k: "panel_direction", t: "select", o: DYNAMIS_DIRECTIONS },
          { k: "panel_azimuth", t: "num", u: "°", dep: "panel_direction", is: ["custom"] },
          { k: "solar_first", t: "seg", o: DYNAMIS_FIRST },
        ],
      },
    ],
  },
  {
    id: "general",
    groups: [
      {
        id: "views",
        rows: [
          { k: "view", t: "seg", o: DYNAMIS_START_VIEWS },
          { k: "show_data", t: "bool" },
          { k: "show_serials", t: "bool", dep: "show_data" },
          { k: "show_api", t: "bool" },
          { k: "show_help", t: "bool" },
        ],
      },
      {
        id: "look",
        rows: [
          { k: "color_scheme", t: "seg", o: ["auto", "light", "dark"] },
          { k: "display_mode_desktop", t: "seg", o: DYNAMIS_DISPLAY },
          { k: "display_mode_touch", t: "seg", o: DYNAMIS_DISPLAY },
        ],
      },
      {
        id: "time",
        rows: [
          { k: "time_format", t: "seg", o: ["auto", "12", "24"] },
          { k: "axis_am_pm", t: "bool", dep: "time_format", is: ["auto", "12"] },
          { k: "axis_minutes", t: "bool" },
        ],
      },
      {
        id: "weather",
        rows: [
          { k: "show_weather", t: "bool" },
          { k: "weather_entity", t: "entity", pick: "weather", dep: "show_weather" },
        ],
      },
      {
        id: "header",
        rows: [
          { k: "show_header", t: "bool" },
          { k: "title", t: "text", dep: "show_header" },
        ],
      },
      {
        id: "buttons",
        rows: [
          { k: "show_controls", t: "bool" },
          { k: "show_view_button", t: "bool", dep: "show_controls" },
          { k: "show_period_button", t: "bool", dep: "show_controls" },
          { k: "show_resolution_button", t: "bool", dep: "show_controls" },
          { k: "show_chart_type_button", t: "bool", dep: "show_controls" },
        ],
      },
    ],
  },
  {
    id: "dashboard",
    groups: [
      {
        id: "street",
        rows: [
          { k: "show_summary", t: "bool" },
          { k: "show_sun", t: "bool", dep: "show_summary" },
          { k: "show_moon", t: "bool", dep: "show_summary" },
          // Also for the line of yesterday on the wall display.
          { k: "show_yesterday", t: "bool" },
        ],
      },
      {
        id: "tiles",
        rows: [
          { k: "show_stats", t: "bool" },
          { k: "show_energy_chart", t: "bool", dep: "show_stats" },
          { k: "show_panel_angle", t: "bool", dep: "show_stats" },
        ],
      },
    ],
  },
  {
    id: "traces",
    groups: [
      {
        id: "start",
        rows: [
          { k: "period", t: "seg", o: DYNAMIS_PERIODS },
          { k: "resolution_today", t: "seg", o: DYNAMIS_RESOLUTIONS },
          { k: "resolution_other_days", t: "seg", o: DYNAMIS_RESOLUTIONS },
          { k: "chart_style", t: "seg", o: DYNAMIS_CHART_STYLES },
          { k: "calendar_value", t: "seg", o: Object.keys(DYNAMIS_CALENDAR) },
        ],
      },
      {
        id: "charts",
        rows: [
          { k: "show_checkboxes", t: "bool", dep: "show_controls", apart: true },
          { k: "show_mppt", t: "bool" },
          { k: "traces", t: "set", o: DYNAMIS_TRACES, parts: DYNAMIS_TRACE_PARTS },
        ],
      },
      {
        id: "style",
        rows: [
          { k: "show_legend", t: "bool" },
          { k: "show_now_marker", t: "bool" },
          { k: "show_hour_grid", t: "bool" },
          { k: "show_extremes", t: "bool" },
          { k: "show_average_line", t: "bool" },
          { k: "average_line_size", t: "seg", o: DYNAMIS_LINE_SIZES, dep: "show_average_line" },
          { k: "bar_opacity", t: "range" },
          { k: "line_opacity", t: "range" },
        ],
      },
    ],
  },
  {
    id: "limits",
    groups: [
      {
        id: "cells",
        rows: [
          { k: "limit_cell_spread", t: "num", u: "V" },
          { k: "limit_charge_spread", t: "num", u: "%" },
          { k: "limit_health_low", t: "num", u: "%" },
        ],
      },
      {
        id: "heat",
        rows: [
          { k: "limit_temperature_low", t: "num", u: "°C" },
          { k: "limit_temperature_high", t: "num", u: "°C" },
          { k: "limit_electronics_high", t: "num", u: "°C" },
        ],
      },
    ],
  },
  {
    id: "wall",
    groups: [
      {
        id: "screen",
        rows: [
          { k: "kiosk", t: "bool" },
          { k: "show_clock", t: "bool" },
          { k: "show_date", t: "bool" },
          { k: "pixel_shift", t: "bool" },
        ],
      },
      {
        id: "picture",
        rows: [
          { k: "real_size", t: "pictures", o: ["false", "true"] },
          {
            k: "weather_effects",
            t: "seg",
            o: DYNAMIS_MOTION,
            dep: "real_size",
            is: ["false"],
            also: "show_weather",
            apart: true,
          },
          {
            k: "weather_effects_real_size",
            t: "seg",
            o: DYNAMIS_MOTION,
            dep: "real_size",
            also: "show_weather",
            apart: true,
          },
        ],
      },
      { id: "home", rows: [{ k: "home_type", t: "pictures", o: Object.keys(DYNAMIS_HOMES) }] },
      {
        id: "grid",
        rows: [
          // Each size has its own grid.
          { k: "grid_type", t: "pictures", o: DYNAMIS_GRIDS_NEAR, dep: "real_size", is: ["false"], apart: true },
          { k: "grid_type_real_size", t: "pictures", o: Object.keys(DYNAMIS_GRIDS), dep: "real_size", apart: true },
        ],
      },
      {
        id: "around",
        rows: [
          { k: "roof_entities", t: "entities", pick: "power" },
          { k: "show_garden", t: "bool" },
          { k: "show_car", t: "bool" },
        ],
      },
      {
        id: "lights",
        rows: [
          { k: "home_routine", t: "bool" },
          // A routine only has light in the dark.
          { k: "light_at_night", t: "bool", dep: "home_routine", is: ["false"], apart: true },
          // Only a building with more homes has neighbors.
          { k: "show_neighbors", t: "bool", dep: "home_type", is: DYNAMIS_SHARED_HOMES, apart: true },
        ],
      },
    ],
  },
  {
    id: "holidays",
    groups: [
      { id: "motion", rows: [{ k: "holidays", t: "seg", o: DYNAMIS_MOTION }] },
      {
        id: "days",
        rows: [
          { k: "holiday_days", t: "set", o: DYNAMIS_HOLIDAYS, dep: "holidays", is: ["animated", "still"], apart: true },
        ],
      },
    ],
  },
];

/** Every row of the form by its option. */
const DYNAMIS_ROWS = Object.fromEntries(
  DYNAMIS_PAGES.flatMap((page) => page.groups.flatMap((group) => group.rows.map((row) => [row.k, row]))),
);

/** The pictures of the two sizes of the wall display: a part of the picture, and what is in it. */
function dynamisSizePicture(real, home) {
  const four = (get) => [0, 1, 2, 3].map(get).join("");
  const level = (x1, x2, y, z) => `<path d="${dynamisWay([x1, y, z], [x1 + (x2 - x1) * 0.75, y, z])}" class="level"/>`;
  const panel = (x, y, w, d, z) =>
    // prettier-ignore
    dynamisShape([[x, y, z], [x + w, y, z], [x + w, y + d, z * 0.16], [x, y + d, z * 0.16]], "glass on");
  const html = real
    ? four((i) => panel(dynamisRealPanelX(i), -160, 27, 32, 25)) +
      `<g class="tiny">${four((i) => {
        const z = i * DYNAMIS_MODULE;
        return dynamisBlock(36, -216.4, z, 46, -211.6, z + 5.7) + level(37, 45, -211.6, z + 2.6);
      })}</g>`
    : four(
        (i) => dynamisBlock(-100, -56, i * 54, 100, 56, i * 54 + 51) + (i < 3 ? level(-86, 86, 56, i * 54 + 20) : ""),
      ) +
      panel(-250, 128, 84, 86, 78) +
      panel(-154, 128, 84, 86, 78);
  return [real ? "500 24 660 420" : "262 36 880 560", `${home}<g class="thin">${html}</g>`];
}

/** The picture of a kind of the grid. The masts behind the home stand behind the station here. */
function dynamisGridPicture(name) {
  const { line } = DYNAMIS_GRIDS[name];
  const masts = line ? [[-57, -77], [6, -140]].map(([x, y]) => DYNAMIS_MASTS[line](x, y, 92)) : []; // prettier-ignore
  return [
    // A station is smaller than a mast, so its picture is closer.
    name === "station" ? "631 368 136 114" : "594 280 210 176",
    `<g class="behind">${masts.join("")}</g>${dynamisGrid(name, 41, -41, 1, 150, false, false)}`,
  ];
}

/** The icons of the pages, in the style of DYNAMIS_ICONS. */
const DYNAMIS_PAGE_ICONS = {
  battery: '<rect x="2.5" y="6.5" width="16" height="11" rx="2.5"/><path d="M21.5 10.5v3M6.5 10v4M10.5 10v4"/>',
  general: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  dashboard: '<path d="M3 20.5h18M4.5 20.5V11h5v9.5M9.5 20.5V5H15v15.5M15 20.5V9h4.5v11.5"/>',
  traces: '<path d="M3.5 4v16.5h17M6.5 15l4-5 3.5 3 5.5-7"/>',
  limits: '<path d="M12 4 21 19.5H3ZM12 10v4.5M12 16.8v.2"/>',
  wall: '<path d="M4 11.5 12 5l8 6.5M6 10v9.5h12V10M10 19.5V14h4v5.5"/>',
  holidays:
    `<rect x="3.5" y="9" width="17" height="4"/><path d="M5 13v7.5h14V13M12 9v11.5M12 9C8 9 6.5 4 9 4s3 5 3 5 .5-5 ` +
    `3-5 1 5-3 5"/>`,
};
