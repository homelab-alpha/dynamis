// The controls: mode, view, and filter. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardControls {
  /**
   * Builds the controls only when the set of controls or the language changes, and updates them in place otherwise, so
   * the thumb of a segmented control can move and the filter keeps its focus.
   */
  _renderControls(ok) {
    const c = this._config;
    const advanced = this._mode() === "advanced";
    const seg = (key, label, options) =>
      `<div class="seg" role="radiogroup" aria-label="${this._th(label)}" data-g="${key}" ` +
      `style="--n:${options.length}"><span class="th"></span>` +
      options
        .map(
          (o) =>
            `<button type="button" role="radio" aria-checked="false" data-k="${key}" data-v="${o}">` +
            `${this._th(o)}</button>`,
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
    const show = ok && this._el.root.dataset.mode !== "kiosk";
    const row = mode || view || filter ? `${mode}<div class="tools">${filter}${view}</div>` : "";
    const traces = advanced && this._view() === "traces" && c.show_period_button;
    const time = traces
      ? `<div class="when">${this._periodHtml()}${seg("period", "g_period", DYNAMIS_PERIODS)}</div>`
      : "";
    const html = show ? row + time : "";
    if (this._put("ctl", html)) {
      const input = this.shadowRoot.getElementById("flt");
      if (input) input.value = this._filter;
    }
    const cur = { mode: this._mode(), view: this._view(), period: this._period() };
    this._el.ctl.querySelectorAll(".seg").forEach((el) => {
      const btns = [...el.querySelectorAll("button")];
      const idx = btns.findIndex((b) => b.dataset.v === cur[el.dataset.g]);
      btns.forEach((b, i) => b.setAttribute("aria-checked", String(i === idx)));
      dynamisRadioTabs(btns, idx);
      el.style.setProperty("--i", Math.max(0, idx));
    });
    this._syncPeriod();
  }
}
