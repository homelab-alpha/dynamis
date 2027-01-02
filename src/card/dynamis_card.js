// The class DynamisCard: configuration, life cycle, and the shell.

class DynamisCard extends HTMLElement {
  constructor() {
    super();
    this._hass = null;
    this._config = null;
    this._ui = {};
    this._filter = "";
    this._cache = {};
    this._good = {};
    this._html = {};
    this._used = new Set();
    this._power = this._newPower();
    // The traces: the periods that were read, the one that shows, and the days with data.
    this._past = new Map();
    // The sensors that were asked for, the charts near the screen, the packs that are hidden, and the chart on top.
    this._pending = new Map();
    this._near = new Set();
    this._hidden = new Set();
    this._topChart = "";
    this._aim = null;
    this._version = this._pause = 0;
    this._trace = this._drawn = this._geo = this._series = null;
    this._failed = false;
    this._days = {};
    // The hours of today, and the last question for them.
    this._now24 = null;
    this._askedToday = "";
    // The pace of each flow on the wall display, and how far its light is, see `_moveLight`.
    this._paces = {};
    // Whether Home Assistant still has short steps for a day or a week.
    this._fine = new Map();
    this._probing = "";
    this._cal = null;
    this._zoom = null;
    this._zoomRaf = 0;
    // The short steps after zooming in, the period with them in it, and the last question for them.
    this._detail = this._detailMade = this._detailTimer = null;
    this._detailAsked = "";
    // The chosen step of the traces, and whether it stays; the fingers on the charts.
    this._at = this._pin = null;
    this._touch = new Map();
    this._mouse = null;
    this._drag = this._tap = this._lastTap = this._pinch = this._grip = this._barTap = null;
    this._onOutside = (e) => {
      const w = this._el.ctl.querySelector(".dwrap");
      if (!w || !e.composedPath().includes(w)) this._closeCalendar();
    };
    this._ro = null;
    this._raf = 0;
    this._hold = null;
    this._clock = null;
    this._shift = null;
    this._mql = null;
    this._tokKey = "";
    this._onScheme = () => this._update();
    this._onResize = () => {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => {
        this._raf = 0;
        this._update();
      });
    };
    this._onScroll = () => {
      if (this._scrollRaf || this._el.root.dataset.view !== "traces") return;
      this._scrollRaf = requestAnimationFrame(() => {
        this._scrollRaf = 0;
        if (this._el.root.dataset.view !== "traces") return;
        this._keepPlace(() => this._drawTraces());
        this._markChart();
      });
    };
    this._scrollRaf = 0;
    // Whoever scrolls leaves the part that was chosen in the list.
    this._onUser = () => (this._aim = null);
    this._onWindow = () => this._isWall() && this._onResize();
    this.attachShadow({ mode: "open" });
    this._buildShell();
  }

  /* ------------------------------------------------------------------ Home Assistant card API */

  static getStubConfig() {
    return { type: "custom:dynamis-card" };
  }

  static getConfigElement() {
    return document.createElement("dynamis-card-editor");
  }

  /** Validates and stores the configuration. Throws helpful errors for invalid values. */
  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    const oneOf = (key, values) => {
      const v = config[key];
      if (v !== undefined && !values.includes(String(v))) {
        throw new Error(`${key} must be one of: ${values.join(", ")}`);
      }
    };
    const gone = DYNAMIS_GONE.filter((key) => config[key] !== undefined);
    if (gone.length)
      throw new Error(`These options are gone since v0.13.0: ${gone.join(", ")}. Remove them, or add the card again`);
    oneOf("view", DYNAMIS_START_VIEWS);
    oneOf("period", DYNAMIS_PERIODS);
    oneOf("resolution_today", DYNAMIS_RESOLUTIONS);
    oneOf("resolution_other_days", DYNAMIS_RESOLUTIONS);
    oneOf("chart_style", DYNAMIS_CHART_STYLES);
    oneOf("average_line_size", DYNAMIS_LINE_SIZES);
    oneOf("calendar_value", Object.keys(DYNAMIS_CALENDAR));
    oneOf("packs", DYNAMIS_PACKS);
    oneOf("panel_direction", DYNAMIS_DIRECTIONS);
    oneOf("solar_first", DYNAMIS_FIRST);
    oneOf("home_type", Object.keys(DYNAMIS_HOMES));
    oneOf("grid_type", DYNAMIS_GRIDS_NEAR);
    oneOf("grid_type_real_size", Object.keys(DYNAMIS_GRIDS));
    oneOf("holidays", DYNAMIS_MOTION);
    oneOf("weather_effects", DYNAMIS_MOTION);
    oneOf("weather_effects_real_size", DYNAMIS_MOTION);
    const { traces } = config;
    if (
      ![undefined, "auto", "all"].includes(traces) &&
      !(Array.isArray(traces) && traces.every((t) => DYNAMIS_TRACES.includes(t)))
    )
      throw new Error(`traces must be auto, all, or a list of: ${DYNAMIS_TRACES.join(", ")}`);
    const days = config.holiday_days;
    if (
      ![undefined, "auto"].includes(days) &&
      !(Array.isArray(days) && days.every((d) => DYNAMIS_HOLIDAYS.includes(d)))
    )
      throw new Error(`holiday_days must be auto, or a list of: ${DYNAMIS_HOLIDAYS.join(", ")}`);
    oneOf("time_format", ["auto", "12", "24"]);
    oneOf("color_scheme", ["auto", "light", "dark"]);
    oneOf("display_mode_desktop", DYNAMIS_DISPLAY);
    oneOf("display_mode_touch", DYNAMIS_DISPLAY);
    for (const [key, r] of Object.entries(DYNAMIS_NUMBERS)) {
      const v = config[key];
      if (v === undefined) continue;
      const ok = typeof v === "number" && v >= r.min && v <= r.max && (!r.int || Number.isInteger(v));
      if (!ok) throw new Error(`${key} must be a ${r.int ? "whole " : ""}number from ${r.min} to ${r.max}`);
    }
    const prefix = config.entity_prefix;
    // An empty value is allowed: the editor sends it when a field is cleared, and the default applies.
    if (prefix !== undefined && prefix !== "" && !(typeof prefix === "string" && DYNAMIS_PREFIX.test(prefix))) {
      throw new Error("entity_prefix must be the start of a sensor id such as sensor.indevolt_api_");
    }
    const weather = config.weather_entity;
    if (weather !== undefined && weather !== "" && !(typeof weather === "string" && DYNAMIS_WEATHER_ID.test(weather)))
      throw new Error("weather_entity must be the id of a weather entity such as weather.buienradar");
    const roof = config.roof_entities;
    const sensor = (item) => {
      const { id, voltage } = dynamisEntry(item);
      if (!["undefined", "string"].includes(typeof (item || {}).name)) return false;
      return DYNAMIS_SENSOR_ID.test(id) && (!voltage || DYNAMIS_SENSOR_ID.test(voltage));
    };
    if (roof !== undefined && !(Array.isArray(roof) && roof.every(sensor)))
      throw new Error(
        "roof_entities must be a list of sensors such as sensor.solar_power, each with or without a name and a voltage",
      );
    if (config.title !== undefined && typeof config.title !== "string") throw new Error("title must be text");

    const old = this._config;
    this._config = { ...DYNAMIS_DEFAULTS, ...config };
    // The options that the user chose, without the defaults.
    this._chosen = config;
    if (!this._config.entity_prefix) this._config.entity_prefix = DYNAMIS_DEFAULTS.entity_prefix;
    if (
      !old ||
      ["view", "period", "resolution_today", "resolution_other_days", "chart_style"].some(
        (k) => old[k] !== this._config[k],
      )
    )
      this._ui = {};
    this._trace = null;
    this._dropDetail();
    this._now24 = null;
    this._askedToday = "";
    this._good = {};
    this._html = {};
    this._used = new Set();
    this._power = this._newPower();
    this._update();
  }

  set hass(hass) {
    const prev = this._hass;
    this._hass = hass;
    if (prev && this._config && this._sameInputs(prev, hass)) return;
    this._update();
  }

  /** Change detection: the card only renders when a sensor that it shows, the locale, or the theme changed. */
  _sameInputs(a, b) {
    if (!this._used.size) return false;
    for (const id of this._used) {
      if ((a.states || {})[id] !== (b.states || {})[id]) return false;
    }
    return (
      a.language === b.language &&
      a.locale === b.locale &&
      (a.config && a.config.time_zone) === (b.config && b.config.time_zone) &&
      (a.themes && a.themes.darkMode) === (b.themes && b.themes.darkMode)
    );
  }

  /** Home Assistant sets this in a dialog and while a dashboard is edited. There the header does not stay on top. */
  set preview(on) {
    this._el.root.dataset.preview = String(!!on);
    if (this._isWall()) this._onResize();
  }

  connectedCallback() {
    if (typeof ResizeObserver !== "undefined") {
      // Only the width matters. Reacting to the height would render the card again after each of its own renders.
      this._roWidth = null;
      this._ro = new ResizeObserver((entries) => {
        const w = Math.round(entries[entries.length - 1].contentRect.width);
        if (w === this._roWidth) return;
        this._roWidth = w;
        this._onResize();
      });
      this._ro.observe(this);
      // A wall display also fills the height of the window.
      window.addEventListener("resize", this._onWindow);
    } else {
      window.addEventListener("resize", this._onResize);
    }
    // The page of Home Assistant or a part of it scrolls. Both tell it here.
    document.addEventListener("scroll", this._onScroll, { capture: true, passive: true });
    for (const name of DYNAMIS_USER_EVENTS)
      document.addEventListener(name, this._onUser, { capture: true, passive: true });
    if (window.matchMedia) {
      this._mql = window.matchMedia("(prefers-color-scheme: dark)");
      if (this._mql.addEventListener) this._mql.addEventListener("change", this._onScheme);
    }
    this._scheduleClock();
    this._scheduleShift();
    this._update();
  }

  disconnectedCallback() {
    if (this._ro) this._ro.disconnect();
    this._ro = null;
    window.removeEventListener("resize", this._onResize);
    window.removeEventListener("resize", this._onWindow);
    document.removeEventListener("scroll", this._onScroll, { capture: true });
    for (const name of DYNAMIS_USER_EVENTS) document.removeEventListener(name, this._onUser, { capture: true });
    if (this._scrollRaf) cancelAnimationFrame(this._scrollRaf);
    this._scrollRaf = 0;
    if (this._mql && this._mql.removeEventListener) this._mql.removeEventListener("change", this._onScheme);
    this._mql = null;
    clearTimeout(this._hold);
    clearTimeout(this._clock);
    clearTimeout(this._shift);
    this._hold = this._clock = this._shift = null;
    if (this._raf) cancelAnimationFrame(this._raf);
    if (this._zoomRaf) cancelAnimationFrame(this._zoomRaf);
    this._raf = this._zoomRaf = 0;
    this._dropDetail();
    this._closeCalendar();
  }

  getCardSize() {
    return { dashboard: 9, wall: 12 }[this._view()] || 14;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto", min_columns: 6 };
  }

  /** Renders at every full minute, for the clock in the summary. */
  _scheduleClock() {
    clearTimeout(this._clock);
    this._clock = setTimeout(
      () => {
        this._update();
        this._scheduleClock();
      },
      60000 - (Date.now() % 60000) + 50,
    );
  }

  /**
   * Burn-in protection for a wall display with `pixel_shift`: every five minutes the content moves by up to 4 px in
   * each direction.
   */
  _scheduleShift() {
    clearTimeout(this._shift);
    this._shift = setTimeout(() => {
      const on = this._config && this._config.pixel_shift && this._isWall();
      const px = () => `${on ? Math.round((Math.random() * 2 - 1) * 4) : 0}px`;
      this._el.root.style.setProperty("--sx", px());
      this._el.root.style.setProperty("--sy", px());
      this._scheduleShift();
    }, 300000);
  }

  /** The views that the card has now, in the order of their buttons. */
  _views() {
    return [...DYNAMIS_VIEWS, ...DYNAMIS_EXTRA_VIEWS.filter((v) => this._config && this._config[`show_${v}`])];
  }

  /** The view that shows now: a button overrides the start view. A view that is off or gone becomes the Dashboard. */
  _view() {
    if (this._isWall()) return "wall";
    const views = this._views();
    return [this._ui.view, this._config && this._config.view].find((v) => views.includes(v)) || "dashboard";
  }

  /* ------------------------------------------------------------------ shell and environment */

  _buildShell() {
    const parts = ["head", "att", "sum", "ctl", "main", "foot"];
    this.shadowRoot.innerHTML =
      `<style id="tok"></style><style>${DYNAMIS_CSS}</style><ha-card><div class="dynamis" id="root">` +
      parts.map((p) => `<div class="r ${p}" id="${p}"></div>`).join("") +
      `</div></ha-card>`;
    this._el = { root: this.shadowRoot.getElementById("root"), tok: this.shadowRoot.getElementById("tok") };
    parts.forEach((p) => (this._el[p] = this.shadowRoot.getElementById(p)));
    const root = this._el.root;
    root.addEventListener("click", (e) => this._onClick(e));
    root.addEventListener("keydown", (e) => this._onKey(e));
    root.addEventListener("pointerdown", (e) => this._onDown(e));
    root.addEventListener("pointermove", (e) => this._onMove(e));
    root.addEventListener("pointerup", (e) => this._onUp(e, false));
    root.addEventListener("pointercancel", (e) => this._onUp(e, true));
    this._el.main.addEventListener("pointerleave", (e) => this._onLeave(e));
    root.addEventListener("dblclick", (e) => this._onDouble(e));
    // The zoom bar hides when the focus leaves it.
    ["focusin", "focusout"].forEach((n) => root.addEventListener(n, () => setTimeout(() => this._syncZoom())));
    root.addEventListener("wheel", (e) => this._onWheel(e), { passive: false });
    root.addEventListener("input", (e) => this._onInput(e));
  }

  _coarse() {
    return !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  }

  /** The display mode, from the option for this kind of device; `auto` follows the width `w` of the card. */
  _displayMode(w) {
    if (this._isWall()) return "wall";
    const own = this._config[`display_mode_${this._coarse() ? "touch" : "desktop"}`];
    if (own !== "auto") return own;
    return w && w < 720 ? "compact" : "regular";
  }

  /** Resolves the color scheme, the display mode, and whether two tables fit next to each other. */
  _measure() {
    const cfg = this._config;
    const w = this.getBoundingClientRect().width || this.clientWidth || 0;
    const mode = this._displayMode(w);
    const root = this._el.root;
    root.dataset.mode = mode;
    const rem = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
    const inner = w - 2 * DYNAMIS_PAD[mode];
    // Two tables next to each other need this much room.
    this._wide = mode !== "compact" && (!w || inner >= 860 * rem);
    root.dataset.flow = this._wide ? "wide" : "tall";
    // The room for the charts, and the scale of their text.
    this._room = inner || 600;
    this._k = rem;

    // A wall display is on all night, so it is dark unless the user chooses light.
    const wall = mode === "wall";
    let scheme = wall && cfg.color_scheme !== "light" ? "dark" : cfg.color_scheme;
    if (scheme !== "light" && scheme !== "dark") {
      const dm = this._hass && this._hass.themes && this._hass.themes.darkMode;
      const dark =
        typeof dm === "boolean"
          ? dm
          : !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
      scheme = dark ? "dark" : "light";
    }
    const auto = cfg.color_scheme === "auto" && !wall;
    const key = scheme + "|" + auto;
    if (key !== this._tokKey) {
      this._tokKey = key;
      this._el.tok.textContent = dynamisTokens(scheme, auto);
    }
    root.dataset.scheme = scheme;
  }
}
