// The controls: mode, view, and filter. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardControls {
  /** A segmented control. An option is a value, or a value with its text and, for an icon, its name. */
  _seg(key, label, options) {
    return (
      `<div class="seg" role="radiogroup" aria-label="${this._th(label)}" data-g="${key}" ` +
      `style="--n:${options.length}"><span class="th"></span>` +
      options
        .map((o) => (Array.isArray(o) ? o : [o, this._th(o)]))
        .map(
          ([v, text, name]) =>
            `<button type="button" role="radio" aria-checked="false" data-k="${key}" data-v="${v}"` +
            `${name ? ` aria-label="${name}" title="${name}"` : ""}>${text}</button>`,
        )
        .join("") +
      `</div>`
    );
  }

  /** Shows the present choice in the segmented controls of a part. */
  _syncSegs(part, cur) {
    part.querySelectorAll(".seg,.cps").forEach((el) => {
      const btns = [...el.querySelectorAll("button")];
      const idx = btns.findIndex((b) => b.dataset.v === cur[el.dataset.g]);
      btns.forEach((b, i) => b.setAttribute("aria-checked", String(i === idx)));
      dynamisRadioTabs(btns, idx);
      el.style.setProperty("--i", Math.max(0, idx));
    });
  }

  /**
   * Builds the controls only when the set of controls or the language changes, and updates them in place otherwise, so
   * the thumb of a segmented control can move and the filter keeps its focus.
   */
  _renderControls(ok) {
    const c = this._config;
    const advanced = this._mode() === "advanced";
    const seg = (key, label, options) => this._seg(key, label, options);
    const mode = c.show_mode_button ? seg("mode", "g_mode", DYNAMIS_MODES) : "";
    const view = advanced && c.show_view_button ? seg("view", "g_view", DYNAMIS_VIEWS) : "";
    const hint = this._view() === "help" ? "filter_word" : "filter";
    const filter =
      advanced && ["data", "api", "help"].includes(this._view())
        ? `<label class="flt">${dynamisIcon("search")}<input type="search" id="flt" autocomplete="off" ` +
          `aria-label="${this._th(hint)}" placeholder="${this._th(hint)}"></label>`
        : "";
    // A kiosk shows one view without controls, as in Kairos.
    const show = ok && c.show_controls && this._el.root.dataset.mode !== "kiosk";
    const row = mode || view || filter ? `${mode}<div class="tools">${filter}${view}</div>` : "";
    const traces = show && advanced && this._view() === "traces";
    const html = show ? row + (traces ? this._traceControls(seg) : "") : "";
    if (this._put("ctl", html)) {
      const input = this.shadowRoot.getElementById("flt");
      if (input) input.value = this._filter;
    }
    const cur = { mode: this._mode(), view: this._view() };
    if (traces) {
      cur.res = this._step(this._span());
      cur.chart_style = this._ui.chart_style || c.chart_style;
    }
    this._syncSegs(this._el.ctl, cur);
    this._syncPeriod();
  }

  /** The controls of the traces: the date, the steps, and the chart type. */
  _traceControls(seg) {
    const c = this._config;
    const date = c.show_period_button ? this._periodHtml() : "";
    const steps = this._steps(this._span());
    const res =
      c.show_resolution_button && steps.length > 1
        ? seg("res", "g_res", steps.map((r) => [r, this._th(`res_${r}`)])) // prettier-ignore
        : "";
    const type = c.show_chart_type_button
      ? seg("chart_style", "g_style", [
          ["bars", dynamisIcon("bars"), this._th("n_bars")],
          ["line", dynamisIcon("lines"), this._th("n_line")],
        ])
      : "";
    return date || res || type ? `<div class="when">${date}<div class="tools">${res}${type}</div></div>` : "";
  }
}
