// The controls below the header: the filter, and the buttons of the traces. Mixed into DynamisCard (see card/assemble.js).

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
            `<button type="button" role="radio" aria-checked="false" data-k="${key}" data-v="${v}" ` +
            `data-f="${key}:${v}"` +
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
      // A quarter or an own period is none of the four periods.
      el.classList.toggle("none", idx < 0);
      el.style.setProperty("--i", Math.max(0, idx));
    });
  }

  /**
   * Builds the controls only when the set of controls or the language changes, and updates them in place otherwise, so
   * the thumb of a segmented control can move and the filter keeps its focus.
   */
  _renderControls(ok) {
    const c = this._config;
    const view = this._view();
    const seg = (key, label, options) => this._seg(key, label, options);
    const words = {
      help: "filter_word",
      api: { modbus: "filter_register", mqtt: "filter_point" }[this._apiChoice().api_tab],
    };
    const hint = words[view] || "filter";
    const filter = DYNAMIS_EXTRA_VIEWS.includes(view)
      ? `<label class="flt">${dynamisIcon("search")}<input type="search" id="flt" autocomplete="off" ` +
        `aria-label="${this._th(hint)}" placeholder="${this._th(hint)}"></label>`
      : "";
    const traces = ok && view === "traces";
    const extra = view === "api" ? this._apiControls(filter) : filter;
    const html = traces ? this._traceControls(seg) : ok && c.show_controls ? extra : "";
    if (this._put("ctl", html)) {
      const input = this.shadowRoot.getElementById("flt");
      if (input) input.value = this._filter;
    }
    if (view === "api") this._syncSegs(this._el.ctl, this._apiChoice());
    if (traces) {
      this._syncSegs(this._el.ctl, {
        res: this._step(this._span()),
        chart_style: this._style(!DYNAMIS_STEPS_MS[this._step(this._span())]),
        period: this._period(),
      });
    }
    this._syncPeriod();
  }

  /** The controls of the traces: the period, the step, and the chart type, the moment, and below them the packs. */
  _traceControls(seg) {
    const c = this._config;
    const buttons = c.show_controls;
    const steps = this._steps(this._span());
    const heading = `<h2 class="cap" id="when"></h2>`;
    const parts = [
      buttons && c.show_period_button
        ? seg("period", "g_period", DYNAMIS_PERIODS.map((p) => [p, this._th(`per_${p}`)])) + this._periodHtml()
        : buttons ? heading : "",
      buttons && c.show_resolution_button && steps.length > 1
        ? seg("res", "g_res", steps.map((r) => [r, this._th(`res_${r}`)]))
        : "",
      buttons && c.show_chart_type_button
        ? seg("chart_style", "g_style", [
            ["line", dynamisIcon("lines"), this._th("n_line")],
            ["bars", dynamisIcon("bars"), this._th("n_bars")],
          ])
        : "",
    ]; // prettier-ignore
    const packs = this._packs();
    const part = this._part();
    const key = (i) => this._legendKey({ c: `p${i}`, dash: DYNAMIS_DASH[i] });
    const chips = packs.map(
      (i) =>
        `<button type="button" class="pk" data-pack="${i}" data-f="pk:${i}" aria-pressed="${!this._hidden.has(i)}" ` +
        `aria-label="${dynamisEsc(this._packTitle(i))}">${key(i)}${i || this._th("main")}</button>`,
    );
    // Only the charts with all packs can hide a pack.
    const group =
      buttons && part && part.id === "compare"
        ? `<div class="pks" role="group" aria-label="${this._th("t_packs")}">${chips.join("")}</div>`
        : "";
    return `<div class="when">${parts.join("")}${buttons ? "" : heading}<span class="moment" id="moment" data-keep></span>${group}</div>`;
  }
}
