// The charts of the traces: what each chart shows, as bars or as a line. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardCharts {
  /**
   * One description per chart, for `_drawTraces`:
   * - `values`: the large values above the chart: a name (`t`), a color, and the value at a step. `state` gives the name
   *   and the color at a step.
   * - `small`: the small values, with a key: a name (`t` or `name`), a color, and a dash. `short` is the name on a
   *   smartphone, and `box` makes the key a block while the chart has bars. `still` is a value that is the same at every
   *   moment. `inline` puts them next to the large value, and `after` is their unit.
   * - `bars`: values, a color, and optionally `down` (the color below zero), `base` (the other end), and `full`, the
   *   value of a bar with its full color. A lower bar is paler.
   * - `areas`: a filled line, with a color above and one below zero.
   * - `lines`: values, a color, and `dash`, which makes a line recognizable without its color.
   * - `band`: the area between two lists, with its opacity.
   * - `main`: the lists for the average line and the labels of the highest and the lowest value. Only the cells and the
   *   temperature have them.
   * `min` and `span` are the least that the vertical axis shows; `dec` are the decimals of a value.
   */
  _charts(d, style) {
    return [
      d.energy ? this._energyChart(d, style) : this._powerChart(d, style),
      this._solarChart(d, style),
      this._chargeChart(d, style),
      this._cellsChart(d),
      this._temperatureChart(d),
    ].map((c) => ({ values: [], small: [], bars: [], areas: [], lines: [], main: [], ...c }));
  }

  /** The highest absolute value: a bar with this value has its full color. */
  _full(...lists) {
    return Math.max(...lists.flat().map((v) => Math.abs(v || 0)), 0.001);
  }

  _powerChart({ s }, style) {
    const state = (i) => {
      const v = s.power[i];
      if (v === null || v === undefined || Math.abs(v) < 0.5) return { t: "c_power", c: "label2" };
      return v > 0 ? { t: "charging", c: "green" } : { t: "discharging", c: "home" };
    };
    const amount = (i) => (typeof s.power[i] === "number" ? Math.abs(s.power[i]) : null);
    return {
      id: "power",
      title: "c_power",
      unit: "W",
      dec: 0,
      min: [0, 100],
      [style === "bars" ? "bars" : "areas"]: [{ v: s.power, c: "green", down: "home", full: this._full(s.power) }],
      values: [{ state, get: amount }],
    };
  }

  /** The energy per day, week, or month, because the average power of a whole day says little. */
  _energyChart({ s }, style) {
    const full = this._full(s.charged, s.used);
    return {
      id: "power",
      title: "c_energy",
      unit: "kWh",
      dec: 2,
      min: [0, 1],
      [style === "bars" ? "bars" : "areas"]: [
        { v: s.charged, c: "green", down: "green", full },
        { v: s.used, c: "home", down: "home", full },
      ],
      values: [
        { t: "charged", c: "green", get: (i) => s.charged[i] },
        { t: "discharged", c: "home", get: (i) => s.discharged[i] },
      ],
    };
  }

  /** The total of the sun, and with the option `show_mppt` every input that gave power. */
  _solarChart(d, style) {
    const { s, energy } = d;
    const total = energy ? s.solar_kwh : s.solar;
    const inputs = this._config.show_mppt ? d.inputs : [];
    const own = (n) => s[`${energy ? "mppt_kwh" : "mppt"}_${n}`];
    const bar = style === "bars";
    const stack = inputs.map((n, i) => ({
      v: s[`mppt_top_${n}`],
      base: s[`mppt_base_${n}`],
      c: `m${n}`,
      flat: i < inputs.length - 1,
    }));
    const all = { v: total, c: "solar", down: "solar", full: this._full(total) };
    return {
      id: "solar",
      title: "c_solar",
      unit: energy ? "kWh" : "W",
      dec: energy ? 2 : 0,
      min: energy ? [0, 1] : [0, 50],
      ...(bar ? { bars: stack.length ? stack : [all] } : { areas: [all] }),
      lines: bar ? [] : inputs.map((n) => ({ v: own(n), c: `m${n}`, dash: DYNAMIS_DASH[n - 1] })),
      values: [{ t: "c_solar", c: "solar", get: (i) => total[i] }],
      small: inputs.map((n) => ({
        name: `MPPT ${n}`,
        c: `m${n}`,
        box: true,
        dash: DYNAMIS_DASH[n - 1],
        get: (i) => own(n)[i],
      })),
    };
  }

  _chargeChart({ s, energy }, style) {
    return {
      id: "charge",
      title: "c_charge",
      inline: true,
      unit: "%",
      dec: 1,
      fixed: [0, 100],
      [style === "bars" ? "bars" : "areas"]: [{ v: s.soc, c: "green", down: "green", full: 100 }],
      lines: [{ v: s.reserve, c: "label2", dash: "5 4", quiet: true }],
      values: [{ t: energy ? "c_charge_average" : "c_charge", c: "green", get: (i) => s.soc[i] }],
      small: [{ t: "reserve", c: "label2", dash: "5 4", dec: 0, unit: "%", get: (i) => s.reserve[i] }],
    };
  }

  /** The band goes from the lowest to the highest cell, so its height is the spread. */
  _cellsChart({ s }) {
    const main = [s.cell_high, s.cell_low];
    return {
      id: "cells",
      title: "c_cells",
      inline: true,
      unit: "V",
      dec: 2,
      span: 0.02,
      band: { low: s.cell_low, high: s.cell_high, o: 0.47 * this._opacity("line_opacity") },
      values: [{ t: "c_cells", c: "green", get: (i) => s.cell_low[i], to: (i) => s.cell_high[i] }],
      small: this._averageValue(main, "V"),
      main,
    };
  }

  /** Always lines: bars of several packs next to each other would be too thin to read. */
  _temperatureChart({ s, packs }) {
    const lines = packs.map((i) => ({ i, v: s[`temp_${i}`], c: `p${i}`, dash: DYNAMIS_DASH[i] }));
    const main = lines.map((l) => l.v);
    return {
      id: "temperature",
      title: "c_temperature",
      after: "°C",
      unit: "°C",
      dec: 1,
      span: 4,
      lines,
      values: [{ t: "c_temperature", c: "label2" }],
      small: [
        ...lines.map(({ i, v, c, dash }) => ({
          name: this._packTitle(i),
          short: i ? `P${i}` : undefined,
          c,
          dash,
          get: (x) => v[x],
        })),
        ...this._averageValue(main),
      ],
      main,
    };
  }

  /** The value of the average line, with the dashes of that line as its key. */
  _averageValue(lists, unit) {
    if (!this._config.show_average_line) return [];
    const mean = () => this._meanOf(lists, ...this._inView(this._geo));
    return [{ t: "average", short: this._t("average_short"), c: "label", dash: "5 4", unit, still: true, get: mean }];
  }

  _packTitle(i) {
    return i ? this._t("pack", { n: i }) : this._t("main");
  }

  /** The highest and the lowest value of some lists: `{ v, i, n }` with the step and the list, or null. */
  _extremes(lists, from = 0, to = Infinity) {
    let hi = null;
    let lo = null;
    lists.forEach((list, n) =>
      list.forEach((v, i) => {
        if (v === null || i < from || i > to) return;
        if (!hi || v > hi.v) hi = { v, i, n };
        if (!lo || v < lo.v) lo = { v, i, n };
      }),
    );
    return { hi, lo };
  }

  /** The average of some lists from step `from` to step `to`. */
  _meanOf(lists, from, to) {
    const all = lists.flatMap((v) => v.slice(from, to + 1)).filter((v) => v !== null);
    return all.length ? all.reduce((a, b) => a + b, 0) / all.length : null;
  }
}
