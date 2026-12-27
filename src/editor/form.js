// The form of the visual editor (DYNAMIS_FORM): sections and rows.

/**
 * Visual editor rows, in the same order as the options in DYNAMIS_DEFAULTS. Row types: text, num, bool, select, seg. `dep`
 * greys a row out while that option is off.
 */
const DYNAMIS_FORM = [
  {
    title: "Sensors",
    open: true,
    rows: [
      { k: "entity_prefix", t: "text" },
      { k: "packs", t: "select", o: DYNAMIS_PACKS },
    ],
  },
  {
    title: "Installation",
    rows: [
      { k: "battery_cycles", t: "num" },
      { k: "solar_power_1", t: "num", u: "W" },
      { k: "solar_power_2", t: "num", u: "W" },
      { k: "solar_power_3", t: "num", u: "W" },
      { k: "solar_power_4", t: "num", u: "W" },
    ],
  },
  {
    title: "Header",
    rows: [
      { k: "show_header", t: "bool" },
      { k: "title", t: "text", dep: "show_header" },
    ],
  },
  {
    title: "View",
    open: true,
    rows: [
      { k: "mode", t: "seg", o: DYNAMIS_MODES },
      { k: "view", t: "seg", o: DYNAMIS_VIEWS },
    ],
  },
  {
    title: "Elements",
    rows: [
      { k: "show_summary", t: "bool" },
      { k: "show_stats", t: "bool" },
      { k: "show_serials", t: "bool" },
    ],
  },
  {
    title: "Traces",
    rows: [
      { k: "period", t: "seg", o: DYNAMIS_PERIODS },
      { k: "resolution", t: "seg", o: DYNAMIS_RESOLUTIONS },
      { k: "chart_style", t: "seg", o: DYNAMIS_CHART_STYLES },
      { k: "calendar_value", t: "seg", o: Object.keys(DYNAMIS_CALENDAR) },
      { k: "show_mppt", t: "bool" },
    ],
  },
  {
    title: "Chart elements",
    rows: [
      { k: "show_hour_grid", t: "bool" },
      { k: "show_now_marker", t: "bool" },
      { k: "show_extremes", t: "bool" },
      { k: "show_average_line", t: "bool" },
      { k: "average_line_size", t: "seg", o: DYNAMIS_LINE_SIZES, dep: "show_average_line" },
      { k: "show_legend", t: "bool" },
    ],
  },
  {
    title: "Controls",
    rows: [
      { k: "show_controls", t: "bool" },
      { k: "show_mode_button", t: "bool", dep: "show_controls" },
      { k: "show_view_button", t: "bool", dep: "show_controls" },
      { k: "show_period_button", t: "bool", dep: "show_controls" },
      { k: "show_resolution_button", t: "bool", dep: "show_controls" },
      { k: "show_chart_type_button", t: "bool", dep: "show_controls" },
    ],
  },
  {
    title: "Opacity",
    rows: [
      { k: "bar_opacity", t: "num", u: "%" },
      { k: "line_opacity", t: "num", u: "%" },
    ],
  },
  {
    title: "Values that stand out",
    rows: [
      { k: "limit_cell_spread", t: "num", u: "V" },
      { k: "limit_charge_spread", t: "num", u: "%" },
      { k: "limit_health_low", t: "num", u: "%" },
      { k: "limit_temperature_low", t: "num", u: "°C" },
      { k: "limit_temperature_high", t: "num", u: "°C" },
      { k: "limit_electronics_high", t: "num", u: "°C" },
    ],
  },
  {
    title: "Formatting",
    rows: [
      { k: "time_format", t: "seg", o: ["auto", "12", "24"] },
      { k: "axis_am_pm", t: "bool" },
      { k: "axis_minutes", t: "bool" },
    ],
  },
  {
    title: "Appearance",
    rows: [
      { k: "color_scheme", t: "seg", o: ["auto", "light", "dark"] },
      { k: "display_mode_desktop", t: "select", o: DYNAMIS_DISPLAY_SMALL },
      { k: "display_mode_touch", t: "select", o: DYNAMIS_DISPLAY_SMALL },
      { k: "kiosk", t: "bool" },
      { k: "display_mode_kiosk", t: "select", o: DYNAMIS_DISPLAY, dep: "kiosk" },
      { k: "pixel_shift", t: "bool" },
      { k: "editor_expand_sections", t: "bool" },
    ],
  },
  {
    title: "Experimental",
    rows: [
      { k: "single_chart", t: "bool" },
      { k: "chart", t: "select", o: DYNAMIS_CHARTS, dep: "single_chart" },
    ],
  },
];
