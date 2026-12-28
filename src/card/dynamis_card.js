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
    this._trace = this._drawn = this._geo = this._series = null;
    this._asked = "";
    this._failed = false;
    this._days = {};
    // Whether Home Assistant still has short steps for a day or a week.
    this._fine = new Map();
    this._probing = "";
    this._cal = null;
    this._zoom = null;
    this._zoomRaf = 0;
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
    oneOf("mode", DYNAMIS_MODES);
    oneOf("view", DYNAMIS_START_VIEWS);
    oneOf("period", DYNAMIS_PERIODS);
    oneOf("resolution_today", DYNAMIS_RESOLUTIONS);
    oneOf("resolution_other_days", DYNAMIS_RESOLUTIONS);
    oneOf("chart_style", DYNAMIS_CHART_STYLES);
    oneOf("average_line_size", DYNAMIS_LINE_SIZES);
    oneOf("calendar_value", Object.keys(DYNAMIS_CALENDAR));
    oneOf("packs", DYNAMIS_PACKS);
    oneOf("time_format", ["auto", "12", "24"]);
    oneOf("color_scheme", ["auto", "light", "dark"]);
    oneOf("display_mode_desktop", DYNAMIS_DISPLAY_SMALL);
    oneOf("display_mode_touch", DYNAMIS_DISPLAY_SMALL);
    oneOf("display_mode_kiosk", DYNAMIS_DISPLAY);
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
    if (config.title !== undefined && typeof config.title !== "string") throw new Error("title must be text");

    const old = this._config;
    this._config = { ...DYNAMIS_DEFAULTS, ...config };
    if (!this._config.entity_prefix) this._config.entity_prefix = DYNAMIS_DEFAULTS.entity_prefix;
    if (
      !old ||
      ["mode", "view", "period", "resolution_today", "resolution_other_days", "chart_style"].some(
        (k) => old[k] !== this._config[k],
      )
    )
      this._ui = {};
    this._trace = null;
    this._asked = "";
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
    } else {
      window.addEventListener("resize", this._onResize);
    }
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
    if (this._mql && this._mql.removeEventListener) this._mql.removeEventListener("change", this._onScheme);
    this._mql = null;
    clearTimeout(this._hold);
    clearTimeout(this._clock);
    clearTimeout(this._shift);
    this._hold = this._clock = this._shift = null;
    if (this._raf) cancelAnimationFrame(this._raf);
    if (this._zoomRaf) cancelAnimationFrame(this._zoomRaf);
    this._raf = this._zoomRaf = 0;
    this._closeCalendar();
  }

  getCardSize() {
    return this._mode() === "advanced" ? 14 : 9;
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
   * Burn-in protection for wall displays: every five minutes the content moves by up to 4 px in each direction. It only
   * moves with `pixel_shift` in the large and kiosk display modes; otherwise it returns to its place.
   */
  _scheduleShift() {
    clearTimeout(this._shift);
    this._shift = setTimeout(() => {
      const on = this._config && this._config.pixel_shift && this._big;
      const px = () => `${on ? Math.round((Math.random() * 2 - 1) * 4) : 0}px`;
      this._el.root.style.setProperty("--sx", px());
      this._el.root.style.setProperty("--sy", px());
      this._scheduleShift();
    }, 300000);
  }

  /** The mode and the view that show now: the buttons override the configured start values. */
  _mode() {
    return this._ui.mode || (this._config && this._config.mode) || "standard";
  }

  _view() {
    return this._ui.view || (this._config && this._config.view) || "schematic";
  }

  /* ------------------------------------------------------------------ shell and environment */

  _buildShell() {
    const parts = ["head", "sum", "ctl", "main", "stats", "foot"];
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
    const cfg = this._config;
    const own = cfg[`display_mode_${cfg.kiosk ? "kiosk" : this._coarse() ? "touch" : "desktop"}`];
    if (own !== "auto") return own;
    if (w && w < 720) return "compact";
    if (!cfg.kiosk || w <= 1024) return "regular";
    return w > 1600 ? "kiosk" : "large";
  }

  /**
   * Resolves the color scheme, the display mode, and the layout: whether the parts of a diagram fit next to each other,
   * and on a kiosk whether the summary and the tiles fit in a column next to the diagram.
   */
  _measure() {
    const cfg = this._config;
    const w = this.getBoundingClientRect().width || this.clientWidth || 0;
    const mode = this._displayMode(w);
    const root = this._el.root;
    root.dataset.mode = mode;
    // On a narrow smartphone, the five buttons of the views are as wide as their text.
    root.dataset.narrow = String(w > 0 && w < 390);
    this._big = mode === "large" || mode === "kiosk";
    const rem = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
    const [scale, pad] = DYNAMIS_SCALE[mode];
    const advanced = this._mode() === "advanced";
    const inner = w - 2 * pad;
    // The schematic has five columns and needs more room than the three columns of the standard mode.
    const traces = advanced && this._view() === "traces";
    const need = (advanced ? (this._big ? 780 : 860) : this._big ? 620 : 680) * rem * scale;
    const diagram = !advanced || this._view() === "schematic";
    const side = this._big && diagram && (cfg.show_summary || cfg.show_stats) && ((inner - 32) * 13) / 18 >= need;
    this._wide = mode !== "compact" && (!w || side || inner >= need);
    root.dataset.flow = this._wide ? "wide" : "tall";
    root.dataset.side = String(side);
    // The traces have no tiles, so there the charts get the full width and the summary stands next to the title.
    root.dataset.band = String(this._big && traces);
    // The room for the charts, and the scale of their text.
    this._room = (side ? ((inner - 32) * 13) / 18 : inner) || 600;
    this._k = rem * scale;

    let scheme = cfg.color_scheme;
    if (scheme !== "light" && scheme !== "dark") {
      const dm = this._hass && this._hass.themes && this._hass.themes.darkMode;
      const dark =
        typeof dm === "boolean"
          ? dm
          : !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
      scheme = dark ? "dark" : "light";
    }
    const auto = cfg.color_scheme === "auto";
    const key = scheme + "|" + auto;
    if (key !== this._tokKey) {
      this._tokKey = key;
      this._el.tok.textContent = dynamisTokens(scheme, auto);
    }
    root.dataset.scheme = scheme;
  }
}
