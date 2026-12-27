/**
 * Dynamis
 *
 * Home Assistant custom card (Lovelace) for an Indevolt home battery. It reads the sensors of this repository
 * (`config/`) and shows them in two modes: Standard for daily use and Advanced with a schematic and tables.
 *
 * Rendering: HTML and hand-written SVG inside a Shadow DOM. No runtime dependencies, no web fonts.
 * `.github/scripts/build.py` joins the files of `src/` into `dist/dynamis_card.js`.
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
 *     view                     schematic (default) | data: the view of the advanced mode in which the card starts.
 *     show_mode_button         The Standard and Advanced buttons (true by default).
 *     show_view_button         The Schematic and Data buttons (true by default).
 *   Elements
 *     show_summary             Charge, state, and the time that remains.
 *     show_stats               The tiles with the totals of today and the efficiency.
 *     show_serials             Serial numbers in the data view (false by default).
 *   Formatting
 *     time_format              auto (Home Assistant profile) | 12 | 24 hour clock.
 *   Appearance
 *     color_scheme             auto | light | dark.
 *     display_mode             auto (default) | compact | regular. Auto is compact below 720 px card width.
 *     editor_expand_sections   Every section of the visual editor starts open (true by default).
 */

const DYNAMIS_VERSION = "0.4.0-rc.1";
const DYNAMIS_MODES = ["standard", "advanced"];
const DYNAMIS_VIEWS = ["schematic", "data"];
const DYNAMIS_DISPLAY = ["auto", "compact", "regular"];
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
/** Options with a number: lowest and highest value, and whether it must be a whole number. */
const DYNAMIS_NUMBERS = {
  battery_cycles: { min: 1, max: 100000, int: true },
  solar_power_1: { min: 0, max: 10000, int: false },
  solar_power_2: { min: 0, max: 10000, int: false },
  solar_power_3: { min: 0, max: 10000, int: false },
  solar_power_4: { min: 0, max: 10000, int: false },
};
