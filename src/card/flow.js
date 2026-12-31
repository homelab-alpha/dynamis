// The diagram of the Dashboard: the energy flow between the solar panels, the battery, the grid, and the home. Mixed into
// DynamisCard (see card/assemble.js).

class DynamisCardFlow {
  /**
   * A line between two parts. `dir` is "r", "l", "d", "u", or "" (no power). In the wide layout the line fills the
   * width of its cell; in the tall layout it is a short vertical arrow with its text next to it.
   */
  _link(tone, dir, name, label = "") {
    const text = label ? `<span class="ll" aria-hidden="true">${dynamisEsc(label)}</span>` : "";
    return (
      `<span class="lk t-${tone}" data-d="${dir}" role="img" aria-label="${dynamisEsc(name)}">${text}` +
      `<span class="ln"></span></span>`
    );
  }

  /** True when this power is a flow and not only noise. */
  _flows(w) {
    return w !== null && Math.abs(w) >= DYNAMIS_IDLE_W;
  }

  _bar(soc, name) {
    const p = soc === null ? 0 : Math.max(0, Math.min(100, soc));
    return (
      `<span class="bar" role="img" aria-label="${dynamisEsc(name)} ${this._num(soc)} %">` +
      `<span style="width:${p}%"></span></span>`
    );
  }

  _flowHtml(m) {
    const w = (v) => this._num(v);
    const wide = this._wide;
    const active = m.mppt.filter((x) => this._flows(x.power)).length;
    const solar = this._tile({
      icon: "sun",
      tone: "solar",
      name: "solar",
      value: w(m.pv),
      unit: "W",
      note: this._th("inputs_active", { a: active, b: m.mppt.length }),
      entity: "pv_output",
    });
    const grid = this._tile({
      icon: "grid",
      tone: "grid",
      name: "from_grid",
      value: w(m.acIn),
      unit: "W",
      note: this._th(this._flows(m.acIn) ? "grid_on" : "grid_off"),
      entity: "ac_input",
    });
    const limit = this._val("maximum_ac_output_limit");
    const home = this._tile({
      icon: "home",
      tone: "home",
      name: "to_home",
      value: w(m.acOut),
      unit: "W",
      note: limit === null ? "" : this._th("limit_w", { w: w(limit) }),
      entity: "ac_output",
    });
    const line = (k, v) => `<span class="kv"><span>${this._th(k)}</span><b>${v}</b></span>`;
    const battery =
      `<button type="button" class="stat bat t-green" data-e="${dynamisEsc(this._id("battery_power"))}" data-f="n:bat">` +
      `<span class="sl"><span class="sic">${dynamisIcon("battery")}</span>${this._th("battery")}</span>` +
      `<span class="sv">${w(m.power)}<span class="su">${this._th("w_" + m.state)}</span></span>` +
      `${this._bar(m.soc, this._t("battery"))}` +
      `<span class="kvs">${line("ready", `${this._num(m.usable, 2)} kWh`)}${line("reserve", `${w(m.reserve)} %`)}` +
      `${line("loss", m.loss === null ? "–" : `${w(m.loss)} W`)}` +
      `</span></button>`;
    const say = (key, v) => (this._flows(v) ? this._t(key, { w: w(v) }) : this._t("flow_idle"));
    const on = (v, dir) => (this._flows(v) ? dir : "");
    const ls = this._link("solar", on(m.pv, wide ? "r" : "d"), say("flow_solar", m.pv));
    const lg = this._link("grid", on(m.acIn, wide ? "l" : "d"), say("flow_from_grid", m.acIn));
    const lh = this._link("home", on(m.acOut, wide ? "r" : "d"), say("flow_to_grid", m.acOut));
    if (wide) {
      return (
        `<div class="std"><div class="side"><div class="nl">${solar}${ls}</div></div>${battery}` +
        `<div class="side two"><div class="nl">${lg}${grid}</div><div class="nl">${lh}${home}</div></div></div>`
      );
    }
    return (
      `<div class="col"><div class="pair">${solar}${grid}</div><div class="pair">${ls}${lg}</div>${battery}` +
      `${lh}${home}</div>`
    );
  }
}
