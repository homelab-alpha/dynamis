// Renders the parts of the card: header, summary, main area, and footer. Mixed into DynamisCard (see card/assemble.js).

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
    // A wall display has no header, no buttons, and no footer.
    const wall = view === "wall";
    // The keys and the help do not come from the battery, so they are there without an answer.
    const ready = status === "ok" || (status !== "loading" && ["api", "help"].includes(view));
    const m = status === "ok" ? this._model() : null;
    this._el.root.dataset.view = view;
    if (this._put("head", wall ? "" : this._headHtml(m))) this._showTab();
    this._renderControls(ready);
    if (!ready) {
      this._put("sum", "");
      this._put("main", wall ? this._wallStatus(status) : this._statusHtml(status));
      this._put("foot", "");
      return;
    }
    const traces = view === "traces";
    const dashboard = view === "dashboard";
    // The charge and the state belong to the Dashboard. The other views have the room for themselves.
    // Without the buttons of the views there is no way back from the traces.
    this._hasViews = this._tabsHtml() !== "";
    if (wall || (dashboard && (c.show_summary || c.show_stats))) this._loadToday();
    this._put("sum", c.show_summary && dashboard ? this._streetTile(m) : "");
    if (traces) {
      this._loadDays();
      this._loadTraces();
    }
    const main = {
      wall: () => this._wallHtml(m),
      dashboard: () => this._dashboardHtml(m),
      traces: () => this._tracesHtml(),
      data: () => this._tablesHtml(m),
      api: () => this._apiHtml(),
      help: () => this._helpHtml(),
    }[view]();
    // New charts have to be drawn again, also when they are the same as before.
    if (this._put("main", main)) DYNAMIS_TRACES.forEach((id) => delete this._html[`c_${id}`]);
    if (traces) {
      // The buttons stay below the header, and the list of the charts below the buttons.
      this._el.root.style.setProperty("--hh", `${this._el.head.offsetHeight}px`);
      this._el.root.style.setProperty("--bh", `${this._el.ctl.offsetHeight}px`);
      this._drawTraces();
      this._markChart();
    }
    if (view === "api") this._syncSegs(this._el.main, this._apiChoice());
    // The keys and the help have no moment of the last change either, and a wall display has a clock.
    const at = ["wall", "api", "help"].includes(view) ? null : this._updated();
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

  /** The buttons of the views, with a line before the extra ones. */
  _tabsHtml() {
    const c = this._config;
    if (!c.show_controls || !c.show_view_button) return "";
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
          `<span style="width:${level}%"></span></span><b>${this._charge(m.soc, m.socDec)} %</b>`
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
}
