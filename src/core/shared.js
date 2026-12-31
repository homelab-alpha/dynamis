// Defaults, sensors, limits, and color tokens.

const DYNAMIS_DEFAULTS = {
  // Sensors
  entity_prefix: "sensor.indevolt_api_",
  packs: "auto",
  // Solar panels
  panel_direction: "south",
  panel_azimuth: 180,
  // Header
  show_header: true,
  title: "Dynamis",
  // View
  view: "dashboard",
  show_data: false,
  show_serials: false,
  show_api: false,
  show_help: false,
  // Elements
  show_summary: true,
  show_sun: true,
  show_moon: true,
  show_yesterday: true,
  show_stats: true,
  show_energy_chart: true,
  show_panel_angle: false,
  // Traces
  period: "day",
  resolution_today: "1min",
  resolution_other_days: "5min",
  chart_style: "bars",
  calendar_value: "discharged",
  show_mppt: false,
  // Chart elements
  show_hour_grid: false,
  show_now_marker: true,
  show_extremes: false,
  show_average_line: false,
  average_line_size: "medium",
  show_legend: true,
  // Controls
  show_controls: true,
  show_view_button: true,
  show_period_button: true,
  show_resolution_button: true,
  show_chart_type_button: false,
  // Opacity
  bar_opacity: 100,
  line_opacity: 60,
  // Values that stand out: orange in the data view. They are a hint, not limits of the manufacturer.
  limit_cell_spread: 0.03,
  limit_charge_spread: 5,
  limit_health_low: 80,
  limit_temperature_low: 5,
  limit_temperature_high: 45,
  limit_electronics_high: 60,
  // Formatting
  time_format: "auto",
  axis_am_pm: false,
  axis_minutes: false,
  // Appearance
  color_scheme: "auto",
  display_mode_desktop: "auto",
  display_mode_touch: "auto",
  // Wall display
  kiosk: false,
  show_clock: true,
  show_date: true,
  pixel_shift: false,
};

/** Text for a low charge: the highest charge in % and the translation. The first match counts. */
const DYNAMIS_CHARGE_STATUS = [
  [5, "e_offline"],
  [7, "e_shutdown"],
  [10, "e_critical"],
  [15, "e_low"],
];

/** The energy in the calendar: the sensor of the total, the sensor of today, and the factor from the total to kWh. */
const DYNAMIS_CALENDAR = {
  discharged: ["battery_discharging_total_kwh", "battery_discharging_daily_kwh", 1],
  charged: ["battery_charging_total_kwh", "battery_charging_daily_kwh", 1],
  // The battery reports this total in Wh, unlike the other totals.
  solar: ["pv_generation_total_kwh", "pv_generation_daily_kwh", 0.001],
};

/** Dashes of the lines of the packs in the traces, next to the colors `p0` to `p5`; index 0 is the main unit. */
const DYNAMIS_DASH = ["", "7 3", "2 3", "10 3 2 3", "4 4", "1 4"];

/** API keys per battery pack; index 0 is the main unit. The order of a list is the order of the packs. */
const DYNAMIS_PACK_KEYS = {
  state: [9079, 9095, 9111, 9127, 9143, 9278],
  soc: [9000, 9016, 9035, 9054, 9149, 9202],
  soh: [9002, 9018, 9037, 9056, 9151, 9204],
  voltage: [9004, 9020, 9039, 9058, 9153, 9206],
  current: [9013, 19173, 19174, 19175, 19176, 19177],
  cell_1_voltage: [9009, 9021, 9040, 9059, 9154, 9219],
  cell_2_voltage: [9011, 9023, 9042, 9061, 9156, 9222],
  temperature: [9012, 9030, 9049, 9068, 9163, 9216],
  temperature_mos: [11042, 9085, 9101, 9117, 9133, 9270],
  charge_cycle: [9003, 9019, 9038, 9057, 9152, 9205],
  electric_heating_state: [9080, 9096, 9112, 9128, 9144, 9279],
  electric_heating_power: [9082, 9098, 9114, 9130, 9146, 9281],
  electric_heating_temperature: [9081, 9097, 9113, 9129, 9145, 9280],
  bms_firmware_version: [1109, 1137, 1139, 1141, 1143, 1099],
  dc_dc_firmware_version: [1120, 1136, 1138, 1140, 1142, 1098],
  serial_number: [9008, 9032, 9051, 9070, 9165, 9218],
};

/** API keys per solar input (MPPT 1 to 4). */
const DYNAMIS_MPPT_KEYS = {
  voltage: [1600, 1601, 1602, 1603],
  current: [1632, 1633, 1634, 1635],
  power: [1664, 1665, 1666, 1667],
  temperature: [7636, 7637, 7640, 7641],
  event: [8138, 8102, 8132, 8133],
};

/** API keys of the operating mode of MPPT 1 to 4, and the keys of older firmware. Only sensors, not in the tables. */
const DYNAMIS_MODE_KEYS = [26910, 26911, 26912, 26913];
const DYNAMIS_OLD_MODE_KEYS = [7119, 7124, 7126, 7127];

/** API key of the total solar power. The data view shows it above the solar inputs. */
const DYNAMIS_SOLAR_KEY = 1501;

/**
 * Rows of the other tables: [sensor, API key, unit, decimals, factor]. Without a unit the value is text. The unit `pf`
 * is a power factor, see `_factor`; the unit `min` is shown in hours and minutes. With a factor the value is multiplied
 * by it. The label is the translation `r_<sensor>`. A row with the key null is calculated by the card, see
 * `_calculated`.
 */
const DYNAMIS_TABLES = {
  battery: [
    ["battery_operating_state", 6001],
    ["battery_power", 6000, "W", 0],
    ["battery_soc_total", 6002, "%", 0],
    ["battery_soc_high_precision", 9405, "%", 2],
    ["battery_capacity", 142, "kWh", 2],
    ["master_battery_dod", 9001, "%", 0],
  ],
  energy: [
    ["battery_charging_daily_kwh", 6004, "kWh", 2],
    ["battery_discharging_daily_kwh", 6005, "kWh", 2],
    ["pv_generation_daily_kwh", 1502, "kWh", 2],
    ["battery_charging_total_kwh", 6006, "kWh", 2],
    ["battery_discharging_total_kwh", 6007, "kWh", 2],
    // The battery reports this total in Wh, unlike the other totals.
    ["pv_generation_total_kwh", 1505, "kWh", 2, 0.001],
    ["ac_input_total_kwh", 2107, "kWh", 2],
    ["ac_output_total_kwh", 2104, "kWh", 2],
  ],
  grid: [
    ["grid_voltage", 2600, "V", 1],
    ["grid_frequency", 2612, "Hz", 2],
    ["ac_input", 2101, "W", 0],
    ["ac_output", 2108, "W", 0],
    ["inverter_power", 2275, "W", 0],
    ["inverter_apparant_power", 2098, "VA", 0],
    ["inverter_reactive_power", 2097, "var", 0],
    ["inverter_power_factor", 2099, "pf"],
    ["inverter_frequency", 2095, "Hz", 2],
    ["transformer_temperature", 11005, "°C", 0],
    ["inverter_event", 8100],
    ["p1_meter_connection_status", 7120],
    ["p1_meter_power", 11016, "W", 0],
  ],
  bypass: [
    ["bypass_status", 680],
    ["bypass_operating_mode", 11039],
    ["bypass_power", 667, "W", 0],
    ["bypass_output_daily_wh", 9285, "Wh", 0],
    ["bypass_output_total_wh", 9284, "Wh", 0],
    ["master_battery_bypass_input_daily_wh", 11035, "Wh", 0],
    ["master_battery_bypass_input_total_wh", 11034, "Wh", 0],
    ["off_grid_bypass_output_daily_wh", 11037, "Wh", 0],
    ["off_grid_bypass_output_total_kwh", 2105, "kWh", 2],
  ],
  limits: [
    ["backup_reserve_soc", 6105, "%", 0],
    ["maximum_ac_output_limit", 11011, "W", 0],
    ["grid_feed_in_power_limit", 11010, "W", 0],
    ["inverter_input_power_limit", 11009, "W", 0],
    ["grid_charging_status", 2618],
    ["light_status_indicator", 7171],
    ["battery_calibration_interval", 8646, "d", 0],
    ["battery_calibration_start_time", 8647],
    ["battery_calibration_ac_charging_power_limit", 2802, "W", 0],
  ],
  system: [
    ["operating_mode", 7101],
    ["system_event", 11006],
    ["cluster_role", 606],
    ["cluster_type", 669],
    ["master_battery_ems_firmware_version", 1118],
    ["master_battery_pcs_firmware_version", 1119],
    ["device_serial_number", 0],
  ],
  calculated: [
    ["battery_usable_energy_status", null],
    ["battery_time_remaining_historical_data", null, "min"],
    ["battery_completion_time", null],
    ["inverter_efficiency", null, "%", 1],
    ["conversion_loss", null, "W", 0],
    ["dc_round_trip_efficiency", null, "%", 1],
    ["ac_round_trip_efficiency", null, "%", 1],
    ["solar_panels_performance", null, "%", 1],
    ["battery_lifespan_remaining_days", null, "ymd"],
    ["battery_estimated_end_date", null],
  ],
};

/** Semantic color tokens (light and dark), with a color per energy source. */
const DYNAMIS_TOK = {
  light: {
    label: "#111113",
    label2: "#56565b",
    label3: "#6e6e73",
    sep: "#d3d3d9",
    fill: "#e3e3e9",
    fill2: "rgba(120,120,128,0.2)",
    group: "#f2f2f7",
    surface: "#ffffff",
    thumb: "#ffffff",
    accent: "#0062cc",
    onaccent: "#ffffff",
    green: "#1b7a34",
    charge: "#bfe6c9",
    orange: "#b34700",
    red: "#c4161c",
    solar: "#946200",
    grid: "#7a4fd0",
    home: "#0072a1",
    p0: "#257de0",
    p1: "#c93c7c",
    p2: "#a87000",
    p3: "#009077",
    p4: "#6a4ce2",
    p5: "#008a17",
    m1: "#0f4a96",
    m2: "#009c80",
    m3: "#8a6cf0",
    m4: "#7a4a12",
    several: "#7b5100",
    wrong: "#6e0726",
    absent: "#5d10a6",
    extra: "#045e92",
  },
  dark: {
    label: "#ffffff",
    label2: "#b4b4b9",
    label3: "#8e8e93",
    sep: "#434347",
    fill: "#3a3a3d",
    fill2: "rgba(120,120,128,0.36)",
    group: "#2a2a2c",
    surface: "#1c1c1e",
    thumb: "#636366",
    accent: "#4da3ff",
    onaccent: "#000000",
    green: "#30d158",
    charge: "#1f6b38",
    orange: "#ff9f0a",
    red: "#ff6961",
    solar: "#ffd60a",
    grid: "#b79cff",
    home: "#64d2ff",
    p0: "#338ced",
    p1: "#e24d8b",
    p2: "#d28e05",
    p3: "#00a888",
    p4: "#9887ef",
    p5: "#0aac23",
    m1: "#6aabf1",
    m2: "#00b894",
    m3: "#7a5cf0",
    m4: "#a8713a",
    several: "#ffb340",
    wrong: "#ff6a78",
    absent: "#b487ff",
    extra: "#7bd0f9",
  },
};
/** The colors of the street: its blocks (`b`), those of yesterday (`y`), the light, the clouds, and the ground. */
const DYNAMIS_TOK_STREET = {
  light: {
    pool: "#ffffff",
    "pool-edge": "#eceef3",
    floor: "#d3d6de",
    "b-top": "#ffffff",
    "b-front": "#d9dce4",
    "b-side": "#bcc0cb",
    "b-edge": "#ffffff",
    "y-top": "#d5d8e0",
    "y-front": "#b9bdc8",
    "y-side": "#a3a8b5",
    "y-edge": "#eceef3",
    "y-window": "#9399a8",
    window: "#b06a00",
    "window-next": "#6fae86",
    lamp: "#1b8f46",
    "lamp-now": "#111214",
    halo: "#f5f6f9",
    "c-line": "#f3f4f8",
    "c-thin": "#b9c4d6",
    "c-gray": "#9ba7bb",
    "c-far": "#8a94a7",
    "c-dark": "#66718a",
    moon: "#494f5e",
  },
  dark: {
    pool: "#33353b",
    "pool-edge": "#222327",
    floor: "#404249",
    "b-top": "#6a6d76",
    "b-front": "#43464e",
    "b-side": "#2a2c31",
    "b-edge": "#a0a3ad",
    "y-top": "#50535b",
    "y-front": "#34363d",
    "y-side": "#25272b",
    "y-edge": "#858891",
    "y-window": "#1b1c20",
    window: "#ffd98a",
    "window-next": "#3b7a53",
    lamp: "#30d158",
    "lamp-now": "#ffffff",
    halo: "#202226",
    "c-line": "#26282d",
    "c-thin": "#eef1f7",
    "c-gray": "#c3cad7",
    "c-far": "#6d7686",
    "c-dark": "#98a2b4",
    moon: "#494f5e",
  },
};
const DYNAMIS_HA_VARS = {
  label: "--primary-text-color",
  label2: "--secondary-text-color",
  surface: "--card-background-color",
};

/** The colors of the wall display: its blocks, the ground, the windows, the solar panels, and the mast. */
const DYNAMIS_TOK_WALL = {
  light: {
    "w-pool": "#ffffff",
    "w-rim": "#eceef3",
    "w-floor": "#c9ccd5",
    "w-top": "#ffffff",
    "w-front": "#dfe1e7",
    "w-side": "#c3c6cf",
    "w-edge": "#ffffff",
    "w-groove": "#cfd1d9",
    "w-track": "#b9bcc6",
    "w-vent": "#d5d7de",
    "w-pane": "#aeb3bf",
    "w-lit": "#ffd873",
    "w-glass": "#3d5f94",
    "w-sun": "#2f6cc4",
    "w-frame": "#f5f6f9",
    "w-leg": "#9a9eaa",
    "w-mast": "#7c808c",
  },
  dark: {
    "w-pool": "#2b2d32",
    "w-rim": "#17181b",
    "w-floor": "#3b3d43",
    "w-top": "#4a4c52",
    "w-front": "#2c2e33",
    "w-side": "#1e2024",
    "w-edge": "#7d8088",
    "w-groove": "#3c3e44",
    "w-track": "#4c4f56",
    "w-vent": "#5c5f66",
    "w-pane": "#15161a",
    "w-lit": "#ffd98a",
    "w-glass": "#1b2c49",
    "w-sun": "#2459a8",
    "w-frame": "#8d929c",
    "w-leg": "#6a6d75",
    "w-mast": "#a6a9b1",
  },
};

/** Token stylesheet; Home Assistant theme variables override text and surface colors in `auto` mode. */
function dynamisTokens(scheme, auto) {
  const t = {
    ...(DYNAMIS_TOK[scheme] || DYNAMIS_TOK.light),
    ...DYNAMIS_TOK_STREET[scheme],
    ...DYNAMIS_TOK_WALL[scheme],
  };
  const val = (k) => (auto && DYNAMIS_HA_VARS[k] ? `var(${DYNAMIS_HA_VARS[k]},${t[k]})` : t[k]);
  return `.dynamis,.ed{${Object.keys(t)
    .map((k) => `--${k}:${val(k)}`)
    .join(";")};color-scheme:${scheme}}`;
}
