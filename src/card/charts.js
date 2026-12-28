// The charts of the traces: what each lane shows, as bars, steps, or a line. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardCharts {
  /**
   * One description per chart, for `_drawTraces`:
   * - `lead`: the name, the color, and the value of the lane at a step; `unit` and `dec` belong to that value.
   * - `more`: the other values of the lane: a name, a color, and the value at a step.
   * - `peaks`: the highest and the lowest value of the part that shows, from `_extremes` of `main`.
   * - `bars`: values, a color, and optionally `down` (the color below zero), `base` (the other end), and `full`, the
   *   value of a bar with its full color. A lower bar is paler.
   * - `areas`: a filled line, with a color above and one below zero.
   * - `lines`: values, a color, and `dash`, which makes a line recognizable without its color.
   * - `band`: the area between two lists, with its opacity, and `edge` for a line on both sides.
   * - `main`: the lists that the average and the labels of the highest and the lowest value use.
   * `min` and `span` are the least that the vertical axis shows; `axis` are the decimals of the labels on `main`.
   */
  _charts(d, style) {
    return [
      d.energy ? this._energyChart(d, style) : this._powerChart(d, style),
      this._solarChart(d, style),
      this._chargeChart(d, style),
      this._cellsChart(d, style),
      this._temperatureChart(d),
    ].map((c) => ({ bars: [], areas: [], lines: [], more: [], steps: style === "steps", ...c }));
  }

  /** The highest absolute value: a bar with this value has its full color. */
  _full(...lists) {
    return Math.max(...lists.flat().map((v) => Math.abs(v || 0)), 0.001);
  }

  _powerChart({ s }, style) {
    const part = { v: s.power, c: "green", down: "home", full: this._full(s.power) };
    return {
      id: "power",
      title: "c_power",
      unit: "W",
      dec: 0,
      min: [0, 100],
      [style === "bars" ? "bars" : "areas"]: [part],
      lead: (i) => {
        const v = s.power[i];
        if (v === null || v === undefined || Math.abs(v) < 0.5) return { t: "c_power", c: "label3", v };
        return v > 0 ? { t: "charging", c: "green", v } : { t: "discharging", c: "home", v: -v };
      },
      peaks: ({ hi, lo }) => [
        ["↑", "charging", Math.max(0, hi.v)],
        ["↓", "discharging", Math.max(0, -lo.v)],
      ],
      main: [s.power],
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
      lead: (i) => ({ t: "charged", c: "green", v: s.charged[i] }),
      more: [{ t: "discharged", c: "home", box: true, unit: "kWh", get: (i) => s.discharged[i] }],
      main: [s.charged, s.used],
      average: [[s.charged], [s.used]],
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
      lead: (i) => ({ t: "c_solar", c: "solar", v: total[i] }),
      more: inputs.map((n) => ({
        name: `MPPT ${n}`,
        c: `m${n}`,
        box: bar,
        dash: DYNAMIS_DASH[n - 1],
        get: (i) => own(n)[i],
      })),
      peaks: ({ hi }) => [["↑", "highest", hi.v]],
      main: [total],
    };
  }

  _chargeChart({ s }, style) {
    return {
      id: "charge",
      title: "c_charge",
      unit: "%",
      dec: 1,
      fixed: [0, 100],
      [style === "bars" ? "bars" : "areas"]: [{ v: s.soc, c: "green", down: "green", full: 100 }],
      lines: [{ v: s.reserve, c: "label2", dash: "5 4" }],
      lead: (i) => ({ t: "c_charge", c: "green", v: s.soc[i] }),
      more: [{ t: "reserve", c: "label2", dash: "5 4", dec: 0, unit: "%", get: (i) => s.reserve[i] }],
      peaks: ({ hi, lo }) => [
        ["↑", "highest", hi.v],
        ["↓", "lowest", lo.v],
      ],
      main: [s.soc],
    };
  }

  /** The band goes from the lowest to the highest cell, so its height is the spread. */
  _cellsChart({ s }, style) {
    const o = style === "bars" ? 0.75 * this._opacity("bar_opacity") : 0.75 * this._opacity("line_opacity");
    const spread = (i) => {
      const [hi, lo] = [s.cell_high[i], s.cell_low[i]];
      return hi === null || hi === undefined ? null : (hi - lo) * 1000;
    };
    return {
      id: "cells",
      title: "c_cells",
      unit: "mV",
      dec: 0,
      span: 0.02,
      axis: 3,
      band: { low: s.cell_low, high: s.cell_high, o, edge: style !== "bars" || !o },
      lead: (i) => ({ t: "c_spread", c: "green", v: spread(i) }),
      more: [
        { t: "highest", unit: "V", dec: 3, get: (i) => s.cell_high[i] },
        { t: "lowest", unit: "V", dec: 3, get: (i) => s.cell_low[i] },
      ],
      main: [s.cell_high, s.cell_low],
    };
  }

  /** Always lines: bars of several packs next to each other would be too thin to read. */
  _temperatureChart({ s, packs }) {
    const lines = packs.map((i) => ({ i, v: s[`temp_${i}`], c: `p${i}`, dash: DYNAMIS_DASH[i] }));
    return {
      id: "temperature",
      title: "c_temperature",
      unit: "°C",
      dec: 1,
      span: 4,
      lines,
      lead: (i) => ({ t: "c_temperature", c: "p0", v: lines[0].v[i] }),
      more: lines.slice(1).map(({ i, v, c, dash }) => ({ name: this._packTitle(i), c, dash, get: (x) => v[x] })),
      main: lines.map((l) => l.v),
    };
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

  _meanOf(lists) {
    const all = lists.flat().filter((v) => v !== null);
    return all.length ? all.reduce((a, b) => a + b, 0) / all.length : null;
  }
}
