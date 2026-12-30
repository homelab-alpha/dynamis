/**
 * Dynamis
 *
 * Home Assistant custom card (Lovelace) for an Indevolt home battery. It reads the sensors of the integration
 * in this repository and shows them in two modes: Standard for daily use and Advanced with a schematic, tables, traces, the
 * API keys, and help.
 *
 * Rendering: HTML and hand-written SVG inside a Shadow DOM. No runtime dependencies, no web fonts.
 * `.github/scripts/build.py` joins the files of `src/` into `custom_components/dynamis/frontend/dynamis_card.js`.
 * Layout: a ResizeObserver measures the card. The layout follows the width of the card, not of the screen.
 *
 * Configuration (all options are also available in the visual editor, in the same order):
 *   Sensors
 *     entity_prefix            First part of the entity ids, `sensor.indevolt_api_` by default.
 *     packs                    auto (default: the packs that report values) | 0 to 5: battery packs next to the main
 *                              unit.
 *   Installation
 *     battery_cycles           Charge cycles in the life of the battery (default 8000), one cycle a day.
 *     solar_power_1 to _4      Installed solar power of each MPPT in W (default 0), for the panel performance.
 *   Header
 *     show_header, title       The logo, the title (default `Dynamis`), and the date.
 *   View
 *     mode                     standard (default) | advanced: the mode in which the card starts.
 *     view                     schematic (default) | data | traces: the view of the advanced mode in which the card starts.
 *   Elements
 *     show_summary             Charge, state, and the time that remains.
 *     show_stats               The tiles with the totals of today and the efficiency. Only in Standard and the schematic.
 *     show_serials             Serial numbers in the data view (false by default).
 *   Traces (charts with the past, from the statistics of Home Assistant)
 *     period                   day (default) | week | month | year: the period in which the traces start.
 *     resolution_today         1min (default) | 5min | 15min: the steps in which today starts.
 *     resolution_other_days    1min | 5min (default) | 15min: the steps in which another day starts.
 *     chart_style              bars (default) | line. Bars that are too thin become a line.
 *     calendar_value           discharged (default) | charged | solar: the energy of each day in the calendar.
 *     show_mppt                Every solar input (MPPT) that gave power, next to the total (false by default).
 *   Chart elements
 *     show_hour_grid           Vertical lines at the hours or days (false by default).
 *     show_now_marker          The line of this moment, with its label (true by default).
 *     show_extremes            Labels at the highest and the lowest cell voltage and temperature (false by
 *                              default).
 *     show_average_line        The average cell voltage and temperature as a dashed line (false by default).
 *     average_line_size        small | medium (default) | large.
 *     show_legend              The names and values above each chart (true by default).
 *   Controls
 *     show_controls            All buttons of the card (true by default). The options below hide one group.
 *     show_mode_button         The Standard and Advanced buttons.
 *     show_view_button         The Schematic, Data, Traces, API, and Help buttons.
 *     show_period_button       The arrows and the calendar.
 *     show_resolution_button   The steps: from 1 minute to a month, whatever fits the period.
 *     show_chart_type_button   Bars or a line (false by default).
 *   Opacity
 *     bar_opacity              % of the bars (default 100); 0 shows only their outline.
 *     line_opacity             % of the area below a line (default 60); 0 shows only the line.
 *   Values that stand out (orange in the data view)
 *     limit_cell_spread        V: a cell this far or more from the median of all cells (default 0.03).
 *     limit_charge_spread      %: a pack this far or more from the median charge of all packs (default 5).
 *     limit_health_low         %: a pack with a health below this (default 80).
 *     limit_temperature_low    °C: a pack at or below this temperature (default 5).
 *     limit_temperature_high   °C: a pack at or above this temperature (default 45).
 *     limit_electronics_high   °C: the MOSFETs of a pack at or above this temperature (default 60).
 *   Formatting
 *     time_format              auto (Home Assistant profile) | 12 | 24 hour clock.
 *     axis_am_pm               AM and PM below the charts, with a 12 hour clock (false by default).
 *     axis_minutes             00:00 in place of 00 below the charts (false by default).
 *   Appearance
 *     color_scheme             auto | light | dark.
 *     display_mode_desktop     Display mode on desktop and laptop: auto | compact | regular. Auto is compact below
 *                              720 px card width and regular above.
 *     display_mode_touch       Display mode on tablet and smartphone (touch screens), same values as above.
 *     kiosk                    This card is on a kiosk or wall display (false by default). It then uses
 *                              display_mode_kiosk instead of the two options above, whatever the pointer.
 *     display_mode_kiosk       Display mode on a kiosk: auto | compact | regular | large | kiosk. Auto picks by the
 *                              card width: compact below 720 px, regular to 1024, large to 1600, kiosk above.
 *     pixel_shift              Moves the card slightly in the large and kiosk modes, against burn-in.
 *     editor_expand_sections   Every section of the visual editor starts open (true by default).
 */

const DYNAMIS_VERSION = "0.10.0-rc.1";
const DYNAMIS_MODES = ["standard", "advanced"];
/** The views of the advanced mode in which the card can start. */
const DYNAMIS_START_VIEWS = ["schematic", "data", "traces"];
/** The buttons of the views. API and Help are there to look something up, so the card does not start in them. */
const DYNAMIS_VIEWS = [...DYNAMIS_START_VIEWS, "api", "help"];
const DYNAMIS_PERIODS = ["day", "week", "month", "year"];
/** The steps in which a day can start; a longer period has its own steps. */
const DYNAMIS_RESOLUTIONS = ["1min", "5min", "15min"];
const DYNAMIS_CHART_STYLES = ["bars", "line"];
const DYNAMIS_LINE_SIZES = ["small", "medium", "large"];
const DYNAMIS_DISPLAY = ["auto", "compact", "regular", "large", "kiosk"];
/** Modes for desktop, laptop, tablet, and smartphone; large and kiosk are only for a kiosk. */
const DYNAMIS_DISPLAY_SMALL = ["auto", "compact", "regular"];
/** Per display mode: the scale of the text and the padding in px, the same as `--s` and `--pad` in the CSS. */
const DYNAMIS_SCALE = { compact: [1, 16], regular: [1, 20], large: [1.25, 28], kiosk: [1.5, 32] };
const DYNAMIS_PACKS = ["auto", "0", "1", "2", "3", "4", "5"];
/** The first part of a sensor entity id: `sensor.` and lowercase letters, digits, and underscores. */
const DYNAMIS_PREFIX = /^sensor\.[a-z0-9_]+$/;
/**
 * How long the card keeps the last value of a sensor that became unavailable. The battery sometimes misses one
 * request; without this the card would blink.
 */
const DYNAMIS_HOLD_MS = 60000;
/** The battery reports this number of minutes when it does not know the time that remains. */
const DYNAMIS_NO_TIME = 9999;
/** Power below this many watts counts as no flow. */
const DYNAMIS_IDLE_W = 5;
/** Below this many watts the time that remains has no meaning. */
const DYNAMIS_MIN_W = 10;
/** The time that remains uses the average power of this period, and changes once in this period. */
const DYNAMIS_AVERAGE_MS = 300000;
/** Without a render for this long, the page was asleep and the card reads the power from the history again. */
const DYNAMIS_GAP_MS = 120000;
/** After this many minutes the end time changes too much with the sun and the use of power to show it. */
const DYNAMIS_LONG_MIN = 1440;
/** The two kinds of statistics that the traces use: a value for every five minutes and for every hour. */
const DYNAMIS_MINUTE_MS = 60000;
const DYNAMIS_STEP_MS = 300000;
const DYNAMIS_HOUR_MS = 3600000;
const DYNAMIS_DAY_MS = 86400000;
/** The steps of the traces that show power. Longer steps show energy. */
const DYNAMIS_STEPS_MS = { "1min": 60000, "5min": 300000, "15min": 900000, hour: DYNAMIS_HOUR_MS };
/** The least room in pixels for one bar. With less, the charts show lines. */
const DYNAMIS_BAR_PX = 2.8;
/** A drag over the charts that is shorter than this many pixels is a click, as in Home Assistant. */
const DYNAMIS_DRAG_PX = 8;
/** The shortest length of the part that shows in the zoom bar: two handles and room to grab it between them. */
const DYNAMIS_ZOOM_PX = 72;
/** Options with a number: lowest and highest value, and whether it must be a whole number. */
const DYNAMIS_NUMBERS = {
  battery_cycles: { min: 1, max: 100000, int: true },
  solar_power_1: { min: 0, max: 10000, int: false },
  solar_power_2: { min: 0, max: 10000, int: false },
  solar_power_3: { min: 0, max: 10000, int: false },
  solar_power_4: { min: 0, max: 10000, int: false },
  bar_opacity: { min: 0, max: 100, int: true },
  line_opacity: { min: 0, max: 100, int: true },
  limit_cell_spread: { min: 0.001, max: 1, int: false },
  limit_charge_spread: { min: 1, max: 100, int: false },
  limit_health_low: { min: 0, max: 100, int: false },
  limit_temperature_low: { min: -30, max: 100, int: false },
  limit_temperature_high: { min: -30, max: 100, int: false },
  limit_electronics_high: { min: -30, max: 150, int: false },
};
