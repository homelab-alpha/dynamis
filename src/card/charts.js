// The charts of the traces: what each chart shows, in bars or as a line. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardCharts {
  /**
   * One description per chart, for `_drawTraces`:
   * - `bars`: values, a color, and optionally `down` (the color below zero), `base` (the other end), and `soft`.
   * - `areas`: a filled line, with a color above and one below zero.
   * - `lines`: values, a color, and `dash`, which makes a line recognizable without its color.
   * - `band`: the area between two lists.
   * - `legend`: a name, a color, and the value at a step.
   * - `main`: the lists that the average and the labels of the highest and the lowest value use.
   * `min` and `span` are the least that the vertical axis shows; `dec` are the decimals of a value.
   */
  _charts(d, style) {
    const bar = style === "bars";
    return [
      d.energy ? this._energyChart(d, bar) : this._powerChart(d, bar),
      this._solarChart(d, bar),
      this._chargeChart(d, bar),
      this._cellsChart(d, bar),
      this._temperatureChart(d),
    ];
  }

  _powerChart({ s }, bar) {
    const part = (sign) => (i) => (s.power[i] === null ? null : Math.max(0, s.power[i] * sign));
    return {
      id: "power",
      title: "c_power",
      unit: "W",
      dec: 0,
      min: [0, 100],
      bars: bar ? [{ v: s.power, c: "green", down: "home" }] : [],
      areas: bar ? [] : [{ v: s.power, c: "green", down: "home" }],
      lines: [{ v: s.solar, c: "solar" }],
      legend: [
        { t: "charging", c: "green", box: true, get: part(1) },
        { t: "discharging", c: "home", box: true, get: part(-1) },
        { t: "solar", c: "solar", get: (i) => s.solar[i] },
      ],
      main: [s.power],
    };
  }

  /** The energy per day, week, or month, because the average power of a whole day says little. */
  _energyChart({ s }, bar) {
    const parts = [
      { v: s.charged, c: "green", down: "green" },
      { v: s.used, c: "home", down: "home" },
    ];
    return {
      id: "power",
      title: "c_energy",
      unit: "kWh",
      dec: 2,
      min: [0, 1],
      bars: bar ? parts : [],
      areas: bar ? [] : parts,
      lines: [],
      legend: [
        { t: "charged", c: "green", box: true, get: (i) => s.charged[i] },
        { t: "discharged", c: "home", box: true, get: (i) => s.discharged[i] },
      ],
      main: [s.charged],
    };
  }

  /** The total of the sun, and with the option `show_mppt` every input that gave power. */
  _solarChart(d, bar) {
    const { s, energy } = d;
    const total = energy ? s.solar_kwh : s.solar;
    const inputs = this._config.show_mppt ? d.inputs : [];
    const own = (n) => s[`${energy ? "mppt_kwh" : "mppt"}_${n}`];
    const stack = bar && inputs.length > 0;
    return {
      id: "solar",
      title: "c_solar",
      unit: energy ? "kWh" : "W",
      dec: energy ? 2 : 0,
      min: energy ? [0, 1] : [0, 50],
      bars: stack
        ? inputs.map((n, i) => ({
            v: s[`mppt_top_${n}`],
            base: s[`mppt_base_${n}`],
            c: `m${n}`,
            flat: i < inputs.length - 1,
          }))
        : bar
          ? [{ v: total, c: "solar" }]
          : [],
      areas: bar ? [] : [{ v: total, c: "solar", down: "solar" }],
      lines: bar ? [] : inputs.map((n) => ({ v: own(n), c: `m${n}`, dash: DYNAMIS_DASH[n - 1] })),
      legend: [
        { t: inputs.length ? "total" : "solar", c: stack ? "" : "solar", box: true, get: (i) => total[i] },
        ...inputs.map((n) => ({
          name: `MPPT ${n}`,
          c: `m${n}`,
          box: bar,
          dash: DYNAMIS_DASH[n - 1],
          get: (i) => own(n)[i],
        })),
      ],
      main: [total],
    };
  }

  _chargeChart({ s }, bar) {
    return {
      id: "charge",
      title: "c_charge",
      unit: "%",
      dec: 1,
      fixed: [0, 100],
      bars: bar ? [{ v: s.soc, c: "green" }] : [],
      areas: bar ? [] : [{ v: s.soc, c: "green", down: "green" }],
      lines: [{ v: s.reserve, c: "label2", dash: "5 4" }],
      legend: [
        { t: "charge", c: "green", box: true, get: (i) => s.soc[i] },
        { t: "reserve", c: "label2", dash: "5 4", dec: 0, get: (i) => s.reserve[i] },
      ],
      main: [s.soc],
    };
  }

  /** A bar goes to the highest cell; its strong part is the spread, from the lowest to the highest cell. */
  _cellsChart({ s }, bar) {
    return {
      id: "cells",
      title: "c_cells",
      unit: "V",
      dec: 3,
      span: 0.02,
      bars: bar
        ? [
            { v: s.cell_low, c: "green", base: "axis", soft: true, flat: true },
            { v: s.cell_high, c: "green", base: s.cell_low },
          ]
        : [],
      areas: [],
      band: bar ? null : [s.cell_low, s.cell_high],
      lines: bar
        ? []
        : [
            { v: s.cell_high, c: "green" },
            { v: s.cell_low, c: "green", dash: "5 4" },
          ],
      legend: [
        { t: "highest", c: "green", box: bar, get: (i) => s.cell_high[i] },
        { t: "lowest", c: "green", box: bar, soft: bar, dash: "5 4", get: (i) => s.cell_low[i] },
        { t: "spread", get: (i) => (s.cell_high[i] === null ? null : s.cell_high[i] - s.cell_low[i]) },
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
      bars: [],
      areas: [],
      lines,
      legend: lines.map(({ i, v, c, dash }) => ({ name: this._packTitle(i), c, dash, get: (x) => v[x] })),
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
