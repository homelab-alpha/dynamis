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
    this._put("head", c.show_header ? this._headHtml() : "");
    this._renderControls(status === "ok");
    if (status !== "ok") {
      this._put("sum", "");
      this._put("main", this._statusHtml(status));
      this._put("stats", "");
      this._put("foot", "");
      this._renderApi(false);
      return;
    }
    const m = this._model();
    const advanced = this._mode() === "advanced";
    const data = advanced && this._view() === "data";
    const traces = advanced && this._view() === "traces";
    this._put("sum", c.show_summary ? this._summaryHtml(m) : "");
    if (traces) {
      this._loadDays();
      this._loadTraces();
    }
    const main = traces
      ? this._tracesHtml()
      : data
        ? this._tablesHtml(m)
        : advanced
          ? this._schematicHtml(m)
          : this._standardHtml(m);
    // New charts have to be drawn again, also when they are the same as before.
    if (this._put("main", main)) [0, 1, 2, 3, 4].forEach((n) => delete this._html[`c_${n}`]);
    if (traces) this._drawTraces();
    // The charts and the tables stand alone, without the tiles.
    this._put("stats", c.show_stats && !data && !traces ? this._statsHtml(m, advanced) : "");
    const at = this._updated();
    // The API reference belongs to the data view. A kiosk has no buttons.
    const api = data && c.show_controls && this._el.root.dataset.mode !== "kiosk";
    const last = at ? `<span>${this._th("updated", { t: this._time(at) })}</span>` : "";
    this._put("foot", last + (api ? this._apiButton() : ""));
    this._renderApi(api);
    this._scheduleHold();
  }

  /** Renders again when a held value expires, also when no new state arrives. */
  _scheduleHold() {
    clearTimeout(this._hold);
    this._hold = this._held && this.isConnected ? setTimeout(() => this._update(), DYNAMIS_HOLD_MS / 4) : null;
  }

  _headHtml() {
    return (
      `<div class="ttl"><span class="logo">${DYNAMIS_MARK}</span><div class="tt"><div class="tt-t">` +
      `${dynamisEsc(this._config.title || DYNAMIS_DEFAULTS.title)}</div>` +
      `<div class="tt-s">${this._th("today")} · ${dynamisEsc(this._today())}</div></div></div>`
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
    const warning = this._warning();
    return (
      `<div class="cap">${this._th("now")} ${dynamisEsc(this._time(new Date()))}</div>` +
      `<div class="price"><span class="big">${this._num(m.soc, m.socDec)}</span><span class="unit">%${stored}</span></div>` +
      `<div class="chips"><span class="badge b-${m.state}">${dynamisIcon(icon)}${this._th(m.state)}${watt}</span>` +
      (warning ? `<span class="badge b-warn">${dynamisIcon("warn")}${dynamisEsc(this._state(warning))}</span>` : "") +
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

  _statsHtml(m, advanced) {
    const kwh = (n) => this._num(this._val(n), 2);
    const t = (k) => this._th(k);
    const tiles = [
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
        name: advanced ? "round_trip_dc" : "round_trip",
        value: this._num(m.roundDc, 1),
        unit: "%",
        note: t("battery_only"),
        entity: "battery_discharging_total_kwh",
      },
    ];
    if (advanced) {
      tiles.unshift({
        icon: "battery",
        tone: "green",
        name: "ready",
        value: this._num(m.usable, 2),
        unit: "kWh",
        note: t("above_reserve"),
        entity: "battery_soc_high_precision",
      });
      tiles.push({
        icon: "loop",
        tone: "mute",
        name: "round_trip_ac",
        value: this._num(m.roundAc, 1),
        unit: "%",
        note: t("with_solar"),
        entity: "ac_output_total_kwh",
      });
    }
    return `<div class="sgrid n${tiles.length}">${tiles.map((x) => this._tile(x)).join("")}</div>`;
  }
}
