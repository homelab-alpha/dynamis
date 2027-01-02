/**
 * Dynamis
 *
 * Home Assistant custom card (Lovelace) for an Indevolt home battery. It reads the sensors of the integration
 * in this repository and shows them in views: the Dashboard with the present values, and the traces with the past.
 * Tables with every sensor, the API keys, and help are extra views, which are off by default.
 *
 * Rendering: HTML and hand-written SVG inside a Shadow DOM. No runtime dependencies, no web fonts.
 * `.github/scripts/build.py` joins the files of `src/` into `custom_components/dynamis/frontend/dynamis_card.js`.
 * Layout: a ResizeObserver measures the card. The layout follows the width of the card, not of the screen.
 *
 * Configuration (all options are also available in the visual editor, in the same order):
 *   Sensors
 *     entity_prefix            First part of the entity ids, `sensor.indevolt_api_` by default.
 *     packs                    auto (default: the packs that report values) | 0 to 5: battery packs next to the main
 *                              battery.
 *     panel_direction          south (default; north below the equator) | southeast_southwest | east_west | custom: the
 *                              side to which the solar panels look, for the clouds and the best angle.
 *     panel_azimuth            The direction in degrees with `custom`: 0 is north, 90 east, 180 south (default), 270
 *                              west.
 *     solar_first              Where the power of the solar inputs of the battery goes first: home (default: what the
 *                              home does not use goes to the battery) | battery (to the home only through a full
 *                              battery). It is what the battery does; the card only shows it.
 *   Header
 *     show_header, title       The logo and the title (default `Dynamis`).
 *   View
 *     view                     dashboard (default) | traces | data: the view in which the card starts.
 *     show_data                The view with a table of every sensor (false by default).
 *     show_serials             Serial numbers in that view (false by default).
 *     show_api                 The view with the API keys, to look something up (false by default).
 *     show_help                The view that explains the words of the card (false by default).
 *   Elements
 *     show_summary             The charge and the street of today, at the top of the Dashboard. When it is off, the
 *                              header has the charge and the state.
 *     show_sun, show_moon      The sun by day and the moon at night, next to the charge (true by default).
 *     show_yesterday           The street of yesterday behind that of today (true by default).
 *     show_stats               The three tiles at the bottom of the Dashboard: the solar inputs, the energy of today,
 *                              and the efficiency and life.
 *     show_energy_chart        The bars above the energy of today (true by default).
 *     show_panel_angle         The best angle of the solar panels in each season (false by default).
 *   Weather
 *     show_weather             The real weather and the temperature, next to the charge and below the clock of the wall
 *                              display (true by default). Without the entity there is none.
 *     weather_entity           The weather entity of Home Assistant, `weather.buienradar` by default.
 *   Traces (charts with the past, from the statistics of Home Assistant)
 *     traces                   auto (default: all charts but the reactive power) | all, or a list of the charts that
 *                              show, with the names in DYNAMIS_TRACE_PARTS.
 *     show_checkboxes          A checkbox for each chart in the list next to the charts (false by default).
 *     period                   day (default) | week | month | year: the period in which the traces start.
 *     resolution_today         1min (default) | 5min | 15min: the steps in which today starts.
 *     resolution_other_days    1min | 5min (default) | 15min: the steps in which another day starts.
 *     chart_style              auto (default: bars for steps of a day or longer, lines for shorter steps) | bars |
 *                              line. Bars that are too thin become a line.
 *     calendar_value           discharged (default) | charged | solar: the energy of each day in the calendar.
 *     show_mppt                Every solar input (MPPT) that gave power, on top of each other (true by default).
 *   Chart elements
 *     show_hour_grid           Vertical lines at the hours or days (false by default).
 *     show_now_marker          The line of this moment (true by default).
 *     show_extremes            Labels at the highest and the lowest cell voltage and temperature (false by
 *                              default).
 *     show_average_line        The average cell voltage and temperature as a dashed line (false by default).
 *     average_line_size        small | medium (default) | large.
 *     show_legend              The names and values above each chart (true by default).
 *   Controls
 *     show_controls            All buttons of the card (true by default). The options below hide one group.
 *     show_view_button         The Dashboard and Traces buttons, and those of the extra views.
 *     show_period_button       The periods, the arrows, and the calendar.
 *     show_resolution_button   The steps: from 1 minute to a month, whatever fits the period.
 *     show_chart_type_button   Bars or a line (false by default).
 *   Opacity
 *     bar_opacity              % of the bars (default 100); 0 shows only their outline.
 *     line_opacity             % of the area below a line (default 60); 0 shows only the line.
 *   Values that stand out (orange in the data view)
 *     limit_cell_spread        V: a cell this far or more from the median of the cells that also charge, discharge,
 *                              or rest (default 0.03).
 *     limit_charge_spread      %: a pack this far or more from the median charge of all packs (default 5).
 *     limit_health_low         %: a pack with a health below this (default 80).
 *     limit_temperature_low    °C: a pack at or below this temperature (default 5).
 *     limit_temperature_high   °C: a pack at or above this temperature (default 45).
 *     limit_electronics_high   °C: the MOSFETs of a pack at or above this temperature (default 60).
 *   Formatting
 *     time_format              auto (Home Assistant profile) | 12 | 24 hour clock.
 *     axis_am_pm               AM and PM below the charts, with a 12 hour clock (false by default).
 *     axis_minutes             00:00 in place of 00 below the charts and the street (true by default).
 *   Appearance
 *     color_scheme             auto | light | dark.
 *     display_mode_desktop     Display mode on desktop and laptop: auto | compact | regular. Auto is compact below
 *                              720 px card width and regular above.
 *     display_mode_touch       Display mode on tablet and smartphone (touch screens), same values as above.
 *   Wall display
 *     kiosk                    The wall display in place of the views (false by default). It needs a screen of which
 *                              the shortest side is 600 px or more; a smaller screen shows the views. It is dark,
 *                              unless color_scheme is light.
 *     show_clock, show_date    The time and the date on it (true by default).
 *     real_size                Everything in proportion: the home is the largest part, and the battery has its real
 *                              size next to it (false by default: a large battery with its values).
 *     weather_effects          The weather in the picture with a large battery: animated | still | off (default).
 *     weather_effects_real_size  The same with real_size: animated (default) | still | off.
 *     home_type                The home: modern (default) | detached | semi_detached | terraced | canal_house |
 *                              bungalow | villa | farmhouse | tiny_house | houseboat | apartment | apartment_luxury |
 *                              penthouse.
 *     grid_type                The grid: lattice (default) | wintrack | pole | station.
 *     grid_type_real_size      The grid with real_size: station (default) | station_lattice | station_wintrack |
 *                              lattice | wintrack | pole.
 *     roof_entities            A list of sensors with the power of solar panels that are not connected to the battery,
 *                              in W, kW, or MW: one for each inverter (none by default). They show on the roof. A
 *                              sensor can have a name, and a sensor of its voltage: `{ entity, name, voltage }`. The
 *                              names in DYNAMIS_INVERTERS, such as `south`, show in the language of the card.
 *     show_garden, show_car    A garden, and an electric vehicle that fits the home (false by default). They are only a
 *                              picture, and the vehicle has simulated times.
 *     home_routine             Each room of the home has its own light in the evening, like the neighbors (false by
 *                              default). It is a simulation, and takes the place of light_at_night.
 *     light_at_night           Light in the home when it is dark, in place of when power goes to it (false by default).
 *     show_neighbors           A simulation of the lights of the neighbors (false by default).
 *     holidays                 Decorations on holidays: animated (default) | still | off.
 *     holiday_days             auto (default: all Dutch holidays in the Netherlands, and elsewhere Easter, Christmas,
 *                              and New Year), or a list of the names in DYNAMIS_HOLIDAYS.
 *     pixel_shift              Moves its content slightly every five minutes, against burn-in.
 *
 * An option of a version before v0.13.0, such as `mode`, gives an error that names it (DYNAMIS_GONE).
 */

const DYNAMIS_VERSION = "0.13.0-rc.15";
/** The views that the card always has. */
const DYNAMIS_VIEWS = ["dashboard", "traces"];
/** The extra views; each one has an option, such as `show_data`. */
const DYNAMIS_EXTRA_VIEWS = ["data", "api", "help"];
/** The views in which the card can start. API and Help are only there to look something up. */
const DYNAMIS_START_VIEWS = [...DYNAMIS_VIEWS, "data"];
/** The options that v0.13.0 removed. A card that still has one does not work. */
const DYNAMIS_GONE = [
  "mode",
  "show_mode_button",
  "display_mode_kiosk",
  "editor_expand_sections",
  "battery_cycles",
  "solar_power_1",
  "solar_power_2",
  "solar_power_3",
  "solar_power_4",
];
const DYNAMIS_PERIODS = ["day", "week", "month", "year"];
/** The steps in which a day can start; a longer period has its own steps. */
const DYNAMIS_RESOLUTIONS = ["1min", "5min", "15min"];
/** `auto` has bars for steps of a day or longer, and lines for shorter steps. */
const DYNAMIS_CHART_STYLES = ["auto", "bars", "line"];
/**
 * The charts of the traces by their part, in the order of the page. The charts of `pack` are there for the main battery
 * and for each pack, and `compare` has all packs in one chart. A chart of one pack has its number behind its name:
 * `pack_soc-1`.
 */
const DYNAMIS_TRACE_PARTS = {
  battery: [
    "battery_voltage",
    "battery_current",
    "power",
    "apparent_power",
    "reactive_power",
    "power_factor",
    "frequency",
    "battery_solar",
    "battery_soc",
    "charge",
  ],
  mppt: ["mppt_voltage", "mppt_current", "mppt_power", "solar"],
  pack: ["pack_cells", "pack_voltage", "pack_current", "pack_power", "pack_soc", "pack_soh", "pack_dod"],
  compare: [
    "cell_1",
    "cell_2",
    "voltage",
    "current",
    "power_packs",
    "soc",
    "soh",
    "dod",
    "temperature",
    "mos",
    "heating",
  ],
  heat: ["temperature_inverter", "temperature_packs", "temperature_mppt"],
};
const DYNAMIS_TRACES = Object.values(DYNAMIS_TRACE_PARTS).flat();
/**
 * The charts that show with `traces: auto`. The battery has a sensor for the reactive power, but gives it no values.
 */
const DYNAMIS_TRACES_AUTO = DYNAMIS_TRACES.filter((kind) => kind !== "reactive_power");
/** The names of the charts that are not `c_` with the name of the chart. */
const DYNAMIS_TRACE_TITLES = {
  battery_voltage: "c_voltage",
  battery_current: "c_current",
  battery_soc: "c_soc",
  battery_solar: "c_solar",
  pack_cells: "c_cells",
  pack_voltage: "c_voltage",
  pack_current: "c_current",
  pack_power: "c_power",
  pack_soc: "c_soc",
  pack_soh: "c_soh",
  pack_dod: "c_dod",
  power_packs: "c_power",
  mppt_voltage: "c_voltage",
  mppt_current: "c_current",
  mppt_power: "c_power",
  temperature_inverter: "inverter",
};
/** The charts with a line for each pack, and the last part of the names of their sensors. */
const DYNAMIS_TRACE_FIELDS = {
  voltage: "voltage",
  cell_1: "cell_1_voltage",
  cell_2: "cell_2_voltage",
  temperature: "temperature",
  mos: "temperature_mos",
  heating: "electric_heating_temperature",
  soc: "soc",
  soh: "soh",
};
/** The charge in % at which the battery always stops. */
const DYNAMIS_STOP = 5;
/** A chart this many pixels outside the screen already loads and draws. */
const DYNAMIS_NEAR_PX = 750;
/** After a choice in the list, the page stays at that place until this long after the last values. */
const DYNAMIS_SETTLE_MS = 300;
/** What the user does to scroll, or to choose something else. */
const DYNAMIS_USER_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"];
const DYNAMIS_LINE_SIZES = ["small", "medium", "large"];
/** Display modes for desktop, laptop, tablet, and smartphone. A wall display has its own, `wall`. */
const DYNAMIS_DISPLAY = ["auto", "compact", "regular"];
/** Per display mode: the padding in px, the same as `--pad` in the CSS. */
const DYNAMIS_PAD = { compact: 16, regular: 20, wall: 0 };
/** The shortest side in px of a screen that is large enough for the wall display, about 8 inches. */
const DYNAMIS_WALL_PX = 600;
/** The side to which the solar panels look. */
const DYNAMIS_DIRECTIONS = ["south", "southeast_southwest", "east_west", "custom"];
/** Where the power of the solar inputs goes first, see the option `solar_first`. */
const DYNAMIS_FIRST = ["home", "battery"];
/** The holidays of the wall display in the order of the year, and those that show outside the Netherlands. */
const DYNAMIS_HOLIDAYS = [
  "new_year",
  "epiphany",
  "carnival",
  "valentines_day",
  "good_friday",
  "easter",
  "kings_day",
  "remembrance_day",
  "liberation_day",
  "ascension_day",
  "mothers_day",
  "pentecost",
  "fathers_day",
  "veterans_day",
  "princes_day",
  "animal_day",
  "halloween",
  "saint_martin",
  "sinterklaas",
  "christmas",
];
const DYNAMIS_HOLIDAYS_ABROAD = ["new_year", "easter", "christmas"];
/**
 * The names that an inverter of `roof_entities` can have in the language of the card, in the order of the visual
 * editor. Any other name is the one of the user, and shows as it is.
 */
const DYNAMIS_INVERTERS = {
  direction: ["north", "north_east", "east", "south_east", "south", "south_west", "west", "north_west"],
  place: ["house", "flat_roof", "dormer", "extension", "facade", "balcony", "garage", "carport", "shed", "garden"],
};
/** How the visual editor writes a day. */
const DYNAMIS_DATE_LONG = { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" };
const DYNAMIS_MOTION = ["animated", "still", "off"];
const DYNAMIS_PACKS = ["auto", "0", "1", "2", "3", "4", "5"];
/** The first part of a sensor entity id: `sensor.` and lowercase letters, digits, and underscores. */
const DYNAMIS_PREFIX = /^sensor\.[a-z0-9_]+$/;
/** The id of a sensor of another integration. Its units of power count in W. */
const DYNAMIS_SENSOR_ID = /^sensor\.[a-z0-9_]+$/;
const DYNAMIS_WATT = { W: 1, kW: 1000, MW: 1000000 };
/** The same for a voltage, in V. */
const DYNAMIS_VOLT = { mV: 0.001, V: 1, kV: 1000 };
/** The id of a weather entity. */
const DYNAMIS_WEATHER_ID = /^weather\.[a-z0-9_]+$/;
/**
 * How long the card keeps the last value of a sensor that became unavailable. The battery sometimes misses one
 * request; without this the card would blink.
 */
const DYNAMIS_HOLD_MS = 60000;
/** Power below this many watts counts as no flow. */
const DYNAMIS_IDLE_W = 5;
/** The same for the smart meter, which always moves a little around 0 while the battery follows the home. */
const DYNAMIS_METER_W = 25;
/** A pack with less current than this many amperes rests. Its cells have another voltage than those of a busy pack. */
const DYNAMIS_REST_A = 3;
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
/**
 * After zooming in, the traces have shorter steps: in a part of at most this long, steps of that length, both in
 * milliseconds. Below the last number the zoom stops. The battery is read every five seconds.
 */
const DYNAMIS_DETAIL = [
  [300000, 1000],
  [1800000, 5000],
];
const DYNAMIS_DETAIL_LEAST_MS = 30000;
/** The newest states come this often, and a question waits this long until the zoom is at rest. */
const DYNAMIS_DETAIL_MS = 5000;
const DYNAMIS_DETAIL_WAIT_MS = 150;
/** The least room in pixels for one bar. With less, the charts show lines. */
const DYNAMIS_BAR_PX = 2.8;
/** A drag over the charts that is shorter than this many pixels is a click, as in Home Assistant. */
const DYNAMIS_DRAG_PX = 8;
/** The shortest length of the part that shows in the zoom bar: two handles and room to grab it between them. */
const DYNAMIS_ZOOM_PX = 72;
/** Options with a number: lowest and highest value, and whether it must be a whole number. */
const DYNAMIS_NUMBERS = {
  panel_azimuth: { min: 0, max: 359, int: true },
  bar_opacity: { min: 0, max: 100, int: true },
  line_opacity: { min: 0, max: 100, int: true },
  limit_cell_spread: { min: 0.001, max: 1, int: false },
  limit_charge_spread: { min: 1, max: 100, int: false },
  limit_health_low: { min: 0, max: 100, int: false },
  limit_temperature_low: { min: -30, max: 100, int: false },
  limit_temperature_high: { min: -30, max: 100, int: false },
  limit_electronics_high: { min: -30, max: 150, int: false },
};
