// The Dashboard: the power in and out, a tile for each battery, and the tiles with the solar inputs, the energy of
// today, and the efficiency. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardDashboard {
  _dashboardHtml(m) {
    const middle = this._middle(m.packs);
    const tiles = m.packs.map((p, k) => this._packTile(p, k, m.packs.length, middle));
    const stats = [...(m.mppt.length ? [this._inputsTile(m)] : []), this._energyTile(), this._lifeTile(m)];
    // Without solar inputs, the other two tiles have the whole row.
    const wide = (tile) => (m.mppt.length ? tile : tile.replace(" third", " third half"));
    if (this._config.show_stats) tiles.push(...stats.map(wide));
    // With two tiles in a row, the last one of an odd number takes the whole row.
    if (tiles.length % 2) tiles[tiles.length - 1] = tiles[tiles.length - 1].replace('class="tile', 'class="tile lone');
    return `<div class="dash">${this._powerTile(m)}${tiles.join("")}</div>`;
  }

  /**
   * What a value does when it is chosen, as attributes: `chart` opens a chart of the traces, and otherwise `sensor`
   * opens its history in Home Assistant, which is also what happens without the buttons of the views. Null when there
   * is nothing to open.
   */
  _opens(sensor, chart = "") {
    const id = this._id(sensor);
    if (chart && this._hasViews) return `data-go="${chart}" data-e="${dynamisEsc(id)}"`;
    return this._hass.states[id] ? `data-e="${dynamisEsc(id)}"` : null;
  }

  /** A button, or text without a function when there is nothing to open. */
  _press(cls, key, opens, html, more = "") {
    return opens
      ? `<button type="button" class="${cls}" ${opens} data-f="${key}"${more}>${html}</button>`
      : `<div class="${cls}">${html}</div>`;
  }

  /** A name and a value with a thin bar below it: `part` is how much of the bar is filled, from 0 to 1. */
  _meter({ name, value, part, color, key, opens }) {
    const width = (Math.max(0, Math.min(1, part || 0)) * 100).toFixed(1);
    return this._press(
      "metric",
      `m:${key}`,
      opens,
      `<span class="ml">${name}<b>${value}</b></span><span class="meter"><span style="width:${width}%;` +
        `--c:var(--${color})"></span></span>`,
    );
  }

  /** A row of a list: a name, and a value at the end. */
  _line(name, value, sensor, { chart, color } = {}) {
    const dot = color ? `<i class="dot" style="--c:var(--${color})"></i>` : "";
    return this._press("row", `r:${sensor}`, this._opens(sensor, chart), `${dot}${name}<b>${value}</b>`);
  }

  _tileHtml(cls, title, html) {
    return `<section class="tile ${cls}"><h3>${title}</h3>${html}</section>`;
  }

  /** The power in and out, each with its total and its parts. A full bar is the total, and a part of 0 W stays. */
  _powerTile(m) {
    const side = (title, parts) => {
      const total = this._sum(...parts.map((p) => p.w));
      const list = parts.map(({ name, w, color, sensor, chart }) =>
        this._meter({
          name: this._th(name),
          value: `${this._num(w)} W`,
          part: total > 0 ? w / total : 0,
          color,
          key: name,
          opens: this._opens(sensor, chart),
        }),
      );
      return (
        `<div><h3 class="tot">${this._th(title)}<b>${this._num(total)} W</b></h3>` +
        `<div class="parts">${list.join("")}</div></div>`
      );
    };
    const into = side("power_in", [
      // A battery without solar inputs has no part for them.
      ...(m.mppt.length ? [{ name: "solar", w: m.pv, color: "solar", sensor: "pv_output", chart: "solar" }] : []),
      { name: "from_grid", w: m.acIn, color: "grid", sensor: "ac_input" },
      { name: "from_battery", w: m.discharge, color: "green", sensor: "battery_power", chart: "power" },
    ]);
    const out = side("power_out", [
      { name: "to_battery", w: m.charge, color: "green", sensor: "battery_power", chart: "power" },
      { name: "to_home", w: m.home, color: "home", sensor: "ac_output" },
      // Only while the bypass feeds a device.
      ...(this._flows(m.device) ? [{ name: "bypass_device", w: m.device, color: "home", sensor: "bypass_power" }] : []),
      { name: "loss", w: m.loss, color: "label2", sensor: "conversion_loss" },
    ]);
    return `<section class="tile bal">${into}${out}</section>`;
  }

  /** The main battery or a pack: both cells, the charge, the health, the depth of discharge, and three temperatures. */
  _packTile(p, k, count, middle) {
    const sensor = (field) => this._packName(p.i, field);
    const value = (v, unit, dec = 0) => (v === null ? "–" : `${this._num(v, dec)} ${unit}`);
    const metric = (name, v, color, field, chart) =>
      this._meter({
        name: this._th(name),
        // The depth of discharge follows from the charge, so only the charge stands out.
        value: this._flag(this._oddReason(name, v, middle), value(v, "%")),
        part: v / 100,
        color,
        key: `${name}:${p.i}`,
        opens: this._opens(sensor(field), `pack_${chart}-${p.i}`),
      });
    const cells = p.cells.map((v, n) => {
      const name = this._th("cell", { n: n + 1 });
      const why = this._oddReason(`cell_${n + 1}`, v, middle, k);
      const level = Math.max(0, Math.min(100, p.soc || 0));
      // At a low charge the value stands above the green line, otherwise that line would run through it.
      const above = level < 34 ? ` style="bottom:calc(${level}% + 5px)"` : "";
      return this._press(
        "cell",
        `c${n + 1}:${p.i}`,
        this._opens(sensor(`cell_${n + 1}_voltage`), `pack_cells-${p.i}`),
        // Orange is hard to read on the green of a cell, so a value that stands out is below it.
        why
          ? `<span class="can"><span style="height:${level}%"></span></span><b>` +
              `${this._flag(why, value(v, "V", 2))}</b>${name}`
          : `<span class="can"><span style="height:${level}%"></span><b${above}>${value(v, "V", 2)}</b></span>${name}`,
      );
    });
    const temperatures = [
      ["temp_battery", p.temperature, "temperature", "temperature"],
      ["temp_mos", p.mos, "temperature_mos", "mos"],
      ["temp_heating", p.heater, "electric_heating_temperature", "heating"],
    ].map(([name, v, field, chart]) =>
      this._press(
        "temp",
        `${name}:${p.i}`,
        this._opens(sensor(field), `temperature_packs-${p.i}`),
        `<b>${this._flag(this._oddReason(chart, v, middle), value(v, "°C"))}</b>${this._th(name)}`,
      ),
    );
    // The battery always reports a depth of discharge of 0%, so it follows from the charge.
    const dod = p.soc === null ? null : 100 - Math.round(p.soc);
    const guarded = this._txt(sensor("state")) === "Protection";
    const power = this._press(
      "pw",
      `p:${p.i}`,
      this._opens(sensor(guarded ? "state" : "voltage"), guarded ? "" : `pack_power-${p.i}`),
      guarded
        ? this._flag(this._t("why_protection"), dynamisEsc(this._state("Protection")))
        : `${value(p.power === null ? null : Math.abs(p.power), "W")}, ${value(p.voltage, "V", 1)}`,
    );
    // Rows of three tiles; a row with less has wider tiles, so there is no hole.
    const wide = count === 1 ? " whole" : count === 2 || count === 4 || (count === 5 && k > 2) ? " half" : "";
    const name = p.i ? this._th("pack", { n: p.i }) : this._th("main");
    return (
      `<section class="tile pack${wide}"><div class="ph3"><h3>${name}</h3>${power}</div>` +
      `<div class="pb"><div class="cells">${cells.join("")}</div><div>` +
      `${metric("soc", p.soc, "green", "soc", "soc")}${metric("soh", p.soh, "label2", "soh", "soh")}` +
      `${metric("dod", dod, "home", "soc", "dod")}</div></div>` +
      `<div class="temps">${temperatures.join("")}</div></section>`
    );
  }

  /** The solar inputs. A full bar is the highest power of one input today. */
  _inputsTile(m) {
    const today = this._now24;
    const most = Math.max(1, (today && today.best) || 0, ...m.mppt.map((x) => x.power || 0));
    const rows = m.mppt.map((x) => {
      const odd = this._inputProblem(x.event);
      const event = odd || (x.event && x.event !== "No Events" && !this._flows(x.power));
      const state = dynamisEsc(this._state(x.event));
      return this._meter({
        name: `MPPT ${x.n}`,
        value: odd
          ? this._flag(this._t("why_event"), state)
          : event
            ? state
            : x.power === null
              ? "–"
              : `${this._num(x.power)} W`,
        part: x.power / most,
        color: "solar",
        key: `mppt_${x.n}`,
        opens: this._opens(`mppt_${x.n}_power`, "solar"),
      });
    });
    // Without the installed power of the panels, the sensor has no value and the row stays away.
    const performance = this._val("solar_panels_performance");
    if (performance !== null)
      rows.push(this._line(this._th("panel_performance"), `${this._num(performance)} %`, "solar_panels_performance"));
    const angles = this._config.show_panel_angle ? this._anglesHtml() : "";
    return this._tileHtml("third list", this._th("t_mppt"), rows.join("") + angles);
  }

  /** The energy of today, below a chart with the energy into and out of the battery in each hour. */
  _energyTile() {
    const row = (name, sensor, color, chart) =>
      this._line(this._th(name), `${this._num(this._val(sensor), 2)} kWh`, sensor, { chart, color });
    return this._tileHtml(
      "third",
      this._th("energy_today"),
      `${this._config.show_energy_chart ? this._hoursHtml() : ""}<div class="rows">` +
        `${this._hasInputs() ? row("solar", "pv_generation_daily_kwh", "solar", "solar") : ""}` +
        `${row("charged", "battery_charging_daily_kwh", "green", "charge")}` +
        `${row("discharged", "battery_discharging_daily_kwh", "home", "charge")}</div>`,
    );
  }

  /** A column for each hour of today: energy into the battery goes up, and energy out of it goes down. */
  _hoursHtml() {
    const { into, out } = this._now24 || { into: new Array(24).fill(0), out: [] };
    const [up, down] = [into, out].map((list) => Math.max(0, ...list.map((v) => v || 0)));
    // Both directions have one scale. A battery that did almost nothing does not get high bars.
    const all = Math.max(0.2, up + down);
    const zero = up + down > 0 ? (up + (all - up - down) / 2) / all : 0.6;
    const height = (v) => `${(((v || 0) / all) * 100).toFixed(1)}%`;
    const bars = into.map((v, k) => {
      const bar = (cls, kwh) => (kwh > 0.001 ? `<b class="${cls}" style="height:${height(kwh)}"></b>` : "");
      return `<i>${bar("up", v)}${bar("dn", out[k])}</i>`;
    });
    return (
      `<div class="hours" role="img" aria-label="${this._th("hours_name")}" ` +
      `style="--n:${bars.length};--zero:${(zero * 100).toFixed(1)}%">${bars.join("")}</div>`
    );
  }

  /** The efficiency of now and of the whole life, and the life that is left, from the sensors of the integration. */
  _lifeTile(m) {
    const percent = (v) => (v === null ? "–" : `${this._num(v, 1)} %`);
    const { cycles } = m.packs[0];
    const days = this._val("battery_lifespan_remaining_days");
    const count =
      cycles === null || days === null
        ? this._num(cycles)
        : this._th("of", { a: this._num(cycles), b: this._num(cycles + days) });
    const end =
      days === null
        ? "–"
        : dynamisEsc(
            this._date("end", new Date(this._midnight(this._inDays(days)) + 12 * DYNAMIS_HOUR_MS), {
              year: "numeric",
              month: "short",
            }),
          );
    const rows = [
      this._line(this._th("r_inverter_efficiency"), percent(m.efficiency), "inverter_efficiency"),
      this._line(this._th("r_dc_round_trip_efficiency"), percent(m.roundDc), "dc_round_trip_efficiency"),
      this._line(this._th("r_ac_round_trip_efficiency"), percent(m.roundAc), "ac_round_trip_efficiency"),
      this._line(this._th("p_charge_cycle"), count, "master_battery_charge_cycle"),
      this._line(this._th("end_of_life"), end, "battery_lifespan_remaining_days"),
    ];
    return this._tileHtml("third list", this._th("t_life"), `<div class="rows">${rows.join("")}</div>`);
  }

  /** Opens a chart of the traces from a value on the Dashboard, and puts the focus on the charts. */
  _openChart(id) {
    this._ui.view = "traces";
    if (!this._chartOn(id)) this._ui.charts = { ...this._ui.charts, [id.split("-")[0]]: true };
    this._update();
    this._jump(id);
    const chart = this._el.main.querySelector(`[data-chart="${id}"]`);
    if (chart) chart.focus({ preventScroll: true });
  }
}
