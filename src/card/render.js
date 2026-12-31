// Renders the parts of the card: header, summary, main area, tiles, and footer. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardRender {
  /** Changes the HTML of a part only when it is different, and keeps the keyboard focus. True when it changed. */
  _put(part, html) {
    if (this._html[part] === html) return false;
    this._html[part] = html;
    const el = this._el[part];
    const active = this.shadowRoot.activeElement;
    const key = active && el.contains(active) ? active.dataset.f : null;
    dynamisPatch(el, html);
    // The parts can move, for example when a pack appears. The focus then goes along with its part.
    if (key && (!active.isConnected || active.dataset.f !== key)) {
      const again = el.querySelector(`[data-f="${CSS.escape(key)}"]`);
      if (again) again.focus({ preventScroll: true });
    }
    return true;
  }

  _update() {
    if (!this._config || !this._el) return;
    this._measure();
    this._held = false;
    const c = this._config;
    const status = this._status();
    const view = this._view();
    // The keys and the help do not come from the battery, so they are there without an answer.
    const ready = status === "ok" || (status !== "loading" && ["api", "help"].includes(view));
    const m = status === "ok" ? this._model() : null;
    if (this._put("head", this._headHtml(m))) this._showTab();
    this._renderControls(ready);
    if (!ready) {
      this._put("sum", "");
      this._put("main", this._statusHtml(status));
      this._put("stats", "");
      this._put("foot", "");
      return;
    }
    const traces = view === "traces";
    const dashboard = view === "dashboard";
    // The charge and the state belong to the Dashboard. The other views have the room for themselves.
    this._put("sum", c.show_summary && dashboard ? this._summaryHtml(m) : "");
    if (traces) {
      this._loadDays();
      this._loadTraces();
    }
    const main = {
      dashboard: () => this._flowHtml(m),
      traces: () => this._tracesHtml(),
      data: () => this._tablesHtml(m),
      api: () => this._apiHtml(),
      help: () => this._helpHtml(),
    }[view]();
    // New charts have to be drawn again, also when they are the same as before.
    if (this._put("main", main)) [0, 1, 2, 3, 4].forEach((n) => delete this._html[`c_${n}`]);
    if (traces) this._drawTraces();
    if (view === "api") this._syncSegs(this._el.main, this._apiChoice());
    // The charts, the tables, and the texts stand alone, without the tiles.
    this._put("stats", c.show_stats && dashboard ? this._statsHtml(m) : "");
    // The keys and the help have no moment of the last change either.
    const at = ["api", "help"].includes(view) ? null : this._updated();
    this._put("foot", at ? `<span>${this._th("updated", { t: this._time(at) })}</span>` : "");
    this._scheduleHold();
  }

  /** Renders again when a held value expires, also when no new state arrives. */
  _scheduleHold() {
    clearTimeout(this._hold);
    this._hold = this._held && this.isConnected ? setTimeout(() => this._update(), DYNAMIS_HOLD_MS / 4) : null;
  }

  /** The logo and the title, the views, and what the user has to know. `m` is null without values of the battery. */
  _headHtml(m) {
    const c = this._config;
    const brand = c.show_header
      ? `<div class="brand">${DYNAMIS_MARK}<span>${dynamisEsc(c.title || DYNAMIS_DEFAULTS.title)}</span></div>`
      : "";
    return brand + this._tabsHtml() + (m ? this._sayHtml(m) : "");
  }

  /** The buttons of the views, with a line before the extra ones. The largest wall display has no buttons. */
  _tabsHtml() {
    const c = this._config;
    if (!c.show_controls || !c.show_view_button || this._el.root.dataset.mode === "kiosk") return "";
    const views = this._views();
    const now = this._view();
    const button = (v) =>
      `<button type="button" data-k="view" data-v="${v}" data-f="v:${v}"${v === now ? ' aria-current="page"' : ""}>` +
      `${this._th(v)}</button>`;
    const line = views.length > DYNAMIS_VIEWS.length ? '<i aria-hidden="true"></i>' : "";
    return (
      `<nav class="tabs" aria-label="${this._th("g_view")}">${DYNAMIS_VIEWS.map(button).join("")}${line}` +
      `${views.slice(DYNAMIS_VIEWS.length).map(button).join("")}</nav>`
    );
  }

  /** Scrolls the button of the present view into sight, for a narrow card with every view. */
  _showTab() {
    const button = this._el.head.querySelector("[aria-current]");
    if (!button || this._tab === button.dataset.v) return;
    this._tab = button.dataset.v;
    const nav = button.parentElement;
    nav.scrollLeft = button.offsetLeft - nav.offsetLeft - (nav.clientWidth - button.offsetWidth) / 2;
  }

  /** The end of the header: a warning, and on a Dashboard without its summary the state and the charge. */
  _sayHtml(m) {
    const event = this._warning();
    const alone = this._view() === "dashboard" && !this._config.show_summary;
    if (!event && !alone) return "";
    const warning = event ? `${dynamisIcon("warn")}${dynamisEsc(this._state(event))}` : "";
    const watt = m.state === "standby" || m.power === null ? "" : ` ${this._num(m.power)} W`;
    const level = Math.max(0, Math.min(100, m.soc || 0));
    return (
      `<div class="hs"><span class="hw" role="status">${warning}</span>` +
      (alone
        ? `<span class="ht">${this._th(m.state)}${watt}</span><span class="lvl" aria-hidden="true">` +
          `<span style="width:${level}%"></span></span><b>${this._num(m.soc, m.socDec)} %</b>`
        : "") +
      `</div>`
    );
  }

  _statusHtml(status) {
    if (status === "loading")
      return `<div class="status" role="status"><div class="st">${this._th("st_loading")}</div></div>`;
    const id = this._id("battery_operating_state");
    return (
      `<div class="status" role="status">${dynamisIcon("warn")}<div class="st">${this._th("st_" + status)}</div>` +
      `<div class="sd">${this._th(`st_${status}_d`, { id })}</div></div>`
    );
  }

  _summaryHtml(m) {
    const stored =
      m.stored !== null ? ` · ${this._th("stored", { a: this._num(m.stored, 2), b: this._num(m.capacity, 2) })}` : "";
    const icon = { charging: "arrowUp", discharging: "arrowDown", standby: "flat" }[m.state];
    const watt = m.state === "standby" || m.power === null ? "" : ` ${this._num(m.power)} W`;
    let left = "";
    if (m.minutes > DYNAMIS_LONG_MIN) {
      left = `<span class="unit">${this._th(m.state === "charging" ? "full_later" : "reserve_later")}</span>`;
    } else if (m.minutes) {
      const t = this._moment(new Date(m.end));
      left = `<span class="unit">${this._th(m.state === "charging" ? "full_at" : "reserve_at", {
        t,
        d: this._dur(m.minutes),
      })}</span>`;
    }
    return (
      `<div class="cap">${this._th("now")} ${dynamisEsc(this._time(new Date()))}</div>` +
      `<div class="price"><span class="big">${this._num(m.soc, m.socDec)}</span><span class="unit">%${stored}</span></div>` +
      `<div class="chips"><span class="badge b-${m.state}">${dynamisIcon(icon)}${this._th(m.state)}${watt}</span>` +
      `${left}</div>`
    );
  }

  /** A tile with an icon, a name, a value, and a note. It opens the history of its sensor. */
  _tile({ icon, tone, name, value, unit, note, entity }) {
    return (
      `<button type="button" class="stat t-${tone}" data-e="${dynamisEsc(this._id(entity))}" data-f="t:${entity}">` +
      `<span class="sl"><span class="sic">${dynamisIcon(icon)}</span>${this._th(name)}</span>` +
      `<span><span class="sv">${value}<span class="su">${unit}</span></span>` +
      `<span class="sx">${note}</span></span></button>`
    );
  }

  _statsHtml(m) {
    const kwh = (n) => this._num(this._val(n), 2);
    const t = (k) => this._th(k);
    const tiles = [
      {
        icon: "battery",
        tone: "green",
        name: "ready",
        value: this._num(m.usable, 2),
        unit: "kWh",
        note: t("above_reserve"),
        entity: "battery_soc_high_precision",
      },
      {
        icon: "sun",
        tone: "solar",
        name: "solar_today",
        value: kwh("pv_generation_daily_kwh"),
        unit: "kWh",
        note: t("since_midnight"),
        entity: "pv_generation_daily_kwh",
      },
      {
        icon: "arrowUp",
        tone: "green",
        name: "charged_today",
        value: kwh("battery_charging_daily_kwh"),
        unit: "kWh",
        note: t("into_battery"),
        entity: "battery_charging_daily_kwh",
      },
      {
        icon: "arrowDown",
        tone: "home",
        name: "discharged_today",
        value: kwh("battery_discharging_daily_kwh"),
        unit: "kWh",
        note: t("out_of_battery"),
        entity: "battery_discharging_daily_kwh",
      },
      {
        icon: "loop",
        tone: "mute",
        name: "round_trip_dc",
        value: this._num(m.roundDc, 1),
        unit: "%",
        note: t("battery_only"),
        entity: this._sensorOr("dc_round_trip_efficiency", "battery_discharging_total_kwh"),
      },
      {
        icon: "loop",
        tone: "mute",
        name: "round_trip_ac",
        value: this._num(m.roundAc, 1),
        unit: "%",
        note: t("with_solar"),
        entity: this._sensorOr("ac_round_trip_efficiency", "ac_output_total_kwh"),
      },
    ];
    return `<div class="sgrid n${tiles.length}">${tiles.map((x) => this._tile(x)).join("")}</div>`;
  }
}
