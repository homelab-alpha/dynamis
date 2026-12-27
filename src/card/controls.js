// The controls: mode, view, and filter. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardControls {
  /**
   * Builds the controls only when the set of controls or the language changes, and updates them in place otherwise, so
   * the thumb of a segmented control can move and the filter keeps its focus.
   */
  _renderControls(ok) {
    const c = this._config;
    const advanced = this._mode() === "advanced";
    // An option is a value, or a value with its text and, for an icon, its name.
    const seg = (key, label, options) =>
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
      `</div>`;
    const mode = c.show_mode_button ? seg("mode", "g_mode", DYNAMIS_MODES) : "";
    const view = advanced && c.show_view_button ? seg("view", "g_view", DYNAMIS_VIEWS) : "";
    const filter =
      advanced && this._view() === "data"
        ? `<label class="flt">${dynamisIcon("search")}<input type="search" id="flt" autocomplete="off" ` +
          `aria-label="${this._th("filter")}" placeholder="${this._th("filter")}"></label>`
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
      const span = this._span();
      cur.res = this._step(span);
      cur.chart_style = this._chartStyle(this._starts(span, cur.res).length - 1);
      cur.chart = this._chart();
    }
    this._el.ctl.querySelectorAll(".seg").forEach((el) => {
      const btns = [...el.querySelectorAll("button")];
      const idx = btns.findIndex((b) => b.dataset.v === cur[el.dataset.g]);
      btns.forEach((b, i) => b.setAttribute("aria-checked", String(i === idx)));
      dynamisRadioTabs(btns, idx);
      el.style.setProperty("--i", Math.max(0, idx));
    });
    this._syncPeriod();
  }

  /** The controls of the traces: the date, the steps, and the chart type; with one large chart also which chart. */
  _traceControls(seg) {
    const c = this._config;
    const date = c.show_period_button ? this._periodHtml() : "";
    const steps = this._steps(this._span());
    const res =
      c.show_resolution_button && steps.length > 1
        ? seg("res", "g_res", steps.map((r) => [r, this._th(`res_${r}`)])) // prettier-ignore
        : "";
    // The temperature is always a line.
    const fixed = c.single_chart && this._chart() === "temperature";
    const type =
      c.show_chart_type_button && !fixed
        ? seg("chart_style", "g_style", [
            ["bars", dynamisIcon("bars"), this._th("n_bars")],
            ["line", dynamisIcon("lines"), this._th("n_line")],
          ])
        : "";
    const which = c.single_chart ? seg("chart", "g_chart", DYNAMIS_CHARTS.map((x) => [x, this._th(`b_${x}`)])) : ""; // prettier-ignore
    return (
      (date || res || type ? `<div class="when">${date}<div class="tools">${res}${type}</div></div>` : "") +
      (which ? `<div class="when which">${which}</div>` : "")
    );
  }
}
