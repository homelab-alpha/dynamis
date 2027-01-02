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
    // The keys, the help, and the past do not come from the battery, so they are there without an answer.
    const ready =
      status === "ok" ||
      (status !== "loading" && ["api", "help"].includes(view)) ||
      (status === "off" && view === "traces");
    const m = status === "ok" ? this._model() : null;
    this._el.root.dataset.view = view;
    this._put("head", wall ? "" : this._headHtml(m, status));
    this._showTab();
    this._renderControls(ready);
    if (!ready) {
      this._put("att", "");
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
    this._put("att", dashboard ? this._attentionHtml(m) : "");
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
    const put = () => {
      // New charts have to be drawn again, also when they are the same as before.
      if (this._put("main", main))
        for (const key of Object.keys(this._html)) if (key.startsWith("c_")) delete this._html[key];
    };
    if (!traces) put();
    else {
      // The buttons stay below the header, and the list of the parts below the buttons. See also `_markChart`.
      this._el.root.style.setProperty("--hh", `${this._el.head.offsetHeight}px`);
      this._el.root.style.setProperty("--bh", `${this._el.ctl.offsetHeight}px`);
      this._keepPlace(() => {
        put();
        this._drawTraces();
      });
      this._markChart();
    }
    if (wall) this._moveLight();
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
  _headHtml(m, status) {
    const c = this._config;
    const brand = c.show_header
      ? `<div class="brand">${DYNAMIS_MARK}<span>${dynamisEsc(c.title || DYNAMIS_DEFAULTS.title)}</span></div>`
      : "";
    return brand + this._tabsHtml() + this._sayHtml(m, status);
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

  /**
   * Scrolls the button of the present view into sight, for a narrow card with every view. Only after a change of the
   * view or the width, so the row stays where the user scrolls it. Before the card is on the page it has no width.
   */
  _showTab() {
    const button = this._el.head.querySelector("[aria-current]");
    const nav = button && button.parentElement;
    if (!nav || !nav.clientWidth) return;
    const place = `${button.dataset.v} ${nav.clientWidth}`;
    if (this._tab === place) return;
    this._tab = place;
    nav.scrollLeft = button.offsetLeft - nav.offsetLeft - (nav.clientWidth - button.offsetWidth) / 2;
  }

  /** The end of the header: a warning, and on a Dashboard without its summary the state and the charge. */
  _sayHtml(m, status) {
    const event = m ? this._warning() : status === "loading" ? "" : this._t(`hd_${status}`);
    const alone = m && this._view() === "dashboard" && !this._config.show_summary;
    if (!event && !alone) return "";
    const warning = event ? `${dynamisIcon("warn")}${dynamisEsc(event)}` : "";
    if (!alone) return `<div class="hs"><span class="hw" role="status">${warning}</span></div>`;
    const watt = m.state === "standby" || m.power === null ? "" : ` ${this._num(m.power)} W`;
    const level = Math.max(0, Math.min(100, m.soc || 0));
    return (
      `<div class="hs"><span class="hw" role="status">${warning}</span><span class="ht">${this._th(m.state)}` +
      `${watt}</span><span class="lvl" aria-hidden="true"><span style="width:${level}%"></span></span>` +
      `<b>${this._charge(m.soc, m.socDec)} %</b></div>`
    );
  }
}
