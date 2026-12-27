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
      { k: "show_mode_button", t: "bool" },
      { k: "show_view_button", t: "bool" },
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
      { k: "show_period_button", t: "bool" },
      { k: "zoom_desktop", t: "bool" },
      { k: "zoom_touch", t: "bool" },
      { k: "zoom_buttons_desktop", t: "bool", dep: "zoom_desktop" },
      { k: "zoom_buttons_touch", t: "bool", dep: "zoom_touch" },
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
  { title: "Formatting", rows: [{ k: "time_format", t: "seg", o: ["auto", "12", "24"] }] },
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
];
