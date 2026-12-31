// The form of the visual editor (DYNAMIS_FORM): sections and rows.

/**
 * Visual editor rows, in the same order as the options in DYNAMIS_DEFAULTS. Row types: text, num, bool, select, seg, set (a
 * list of names). `dep` greys a row out while that option is off, or while it is not one of the values `is`.
 */
const DYNAMIS_FORM = [
  {
    title: "Sensors",
    rows: [
      { k: "entity_prefix", t: "text" },
      { k: "packs", t: "select", o: DYNAMIS_PACKS },
    ],
  },
  {
    title: "Solar panels",
    rows: [
      { k: "panel_direction", t: "select", o: DYNAMIS_DIRECTIONS },
      { k: "panel_azimuth", t: "num", u: "°", dep: "panel_direction", is: ["custom"] },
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
    rows: [
      { k: "view", t: "seg", o: DYNAMIS_START_VIEWS },
      { k: "show_data", t: "bool" },
      { k: "show_serials", t: "bool", dep: "show_data" },
      { k: "show_api", t: "bool" },
      { k: "show_help", t: "bool" },
    ],
  },
  {
    title: "Elements",
    rows: [
      { k: "show_summary", t: "bool" },
      { k: "show_sun", t: "bool", dep: "show_summary" },
      { k: "show_moon", t: "bool", dep: "show_summary" },
      { k: "show_yesterday", t: "bool", dep: "show_summary" },
      { k: "show_stats", t: "bool" },
      { k: "show_energy_chart", t: "bool", dep: "show_stats" },
      { k: "show_panel_angle", t: "bool", dep: "show_stats" },
    ],
  },
  {
    title: "Traces",
    rows: [
      { k: "traces", t: "set", o: DYNAMIS_TRACES },
      { k: "period", t: "seg", o: DYNAMIS_PERIODS },
      { k: "resolution_today", t: "seg", o: DYNAMIS_RESOLUTIONS },
      { k: "resolution_other_days", t: "seg", o: DYNAMIS_RESOLUTIONS },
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
      { k: "display_mode_desktop", t: "select", o: DYNAMIS_DISPLAY },
      { k: "display_mode_touch", t: "select", o: DYNAMIS_DISPLAY },
    ],
  },
  {
    title: "Wall display",
    rows: [
      { k: "kiosk", t: "bool" },
      { k: "show_clock", t: "bool", dep: "kiosk" },
      { k: "show_date", t: "bool", dep: "kiosk" },
      { k: "home_type", t: "select", o: Object.keys(DYNAMIS_HOMES), dep: "kiosk" },
      { k: "roof_panels", t: "bool", dep: "kiosk" },
      { k: "show_garden", t: "bool", dep: "kiosk" },
      { k: "show_car", t: "bool", dep: "kiosk" },
      { k: "light_at_night", t: "bool", dep: "kiosk" },
      // Only a building with more homes has neighbors.
      { k: "show_neighbors", t: "bool", dep: "home_type", is: DYNAMIS_SHARED_HOMES },
      { k: "holidays", t: "seg", o: DYNAMIS_MOTION, dep: "kiosk" },
      { k: "holiday_days", t: "set", o: DYNAMIS_HOLIDAYS, dep: "holidays", is: ["animated", "still"] },
      { k: "pixel_shift", t: "bool", dep: "kiosk" },
    ],
  },
];
