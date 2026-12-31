// The charts of the traces: which ones show, and what each of them draws, as bars or as lines. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardCharts {
  /** Whether a chart shows: the choice in the list of charts goes before the option `traces`. */
  _chartOn(id) {
    const { traces } = this._config;
    return (this._ui.charts || {})[id] ?? (!Array.isArray(traces) || traces.includes(id));
  }

  /** The names of the charts that show. */
  _shown() {
    return DYNAMIS_TRACES.filter((id) => this._chartOn(id));
  }

  /** The full name of a chart, and its short name in the list of charts. */
  _chartTitle(id) {
    return this._t(`c_${id}`);
  }

  _chartName(id) {
    return this._t({ temperature: "temp_main", mos: "temp_mos", heating: "temp_heating" }[id] || `c_${id}`);
  }

  /**
   * One description per chart, for `_drawTraces`:
   * - `about`: a few words next to the name of the chart.
   * - `legend`: the names and values above the chart: a name, a color, a dash, and the value at a step. `box` makes the
   *   key a block, and `still` is a value that is the same at every moment.
   * - `bars` and `areas`: values and a color, and optionally `down` (the color below zero) and `base` (the other end).
   * - `lines`: values, a color, and `dash`, which makes a line recognizable without its color.
   * - `rules`: dotted lines for a limit, without a dot.
   * - `main`: the lists for the average line and the labels of the highest and the lowest value. Only the cells and the
   *   temperatures have them.
   * `fixed` is the range of the vertical axis, `min` the least range, and `span` the least height; `dec` are the decimals.
   */
  _chart(id, d, style) {
    const make = {
      power: () => this._powerChart(d, style),
      solar: () => this._solarChart(d, style),
      charge: () => this._chargeChart(d, style),
      voltage: () => this._packChart(d, "voltage", { unit: "V", dec: 2, span: 0.02 }),
      cell_1: () => this._packChart(d, "cell_1", { unit: "V", dec: 2, span: 0.02, group: true }),
      cell_2: () => this._packChart(d, "cell_2", { unit: "V", dec: 2, span: 0.02, group: true }),
      temperature: () => this._packChart(d, "temperature", { unit: "°C", dec: 1, span: 4, group: true }),
      mos: () => this._packChart(d, "mos", { unit: "°C", dec: 1, span: 4, group: true }),
      heating: () => this._packChart(d, "heating", { unit: "°C", dec: 1, span: 4, group: true }),
      soc: () => this._levelChart(d, "soc"),
      soh: () => this._packChart(d, "soh", { unit: "%", dec: 0, min: [90, 100] }),
      dod: () => this._levelChart(d, "dod"),
    }[id];
    return { id, about: "", bars: [], areas: [], lines: [], rules: [], main: [], legend: [], ...make() };
  }

  /** The power of the battery. A step of a day or longer has its highest power into and out of the battery. */
  _powerChart({ s, energy }, style) {
    const kind = style === "bars" ? "bars" : "areas";
    const marks = energy
      ? [{ v: s.peak_in, c: "green" }, { v: s.peak_out, c: "home", down: "home" }]
      : [{ v: s.power, c: "green", down: "home" }]; // prettier-ignore
    const [into, out] = energy ? [s.peak_in, s.peak_out] : [s.power, s.power];
    const side = (list, sign) => (i) => (typeof list[i] === "number" ? Math.max(0, sign * list[i]) : null);
    return {
      about: this._t(energy ? "about_peak" : "about_power"),
      unit: "W",
      dec: 0,
      min: [0, 100],
      [kind]: marks,
      legend: [
        { name: this._t("charging"), c: "green", box: true, get: side(into, 1) },
        { name: this._t("discharging"), c: "home", box: true, get: side(out, -1) },
      ],
    };
  }

  /** The sun: every input that gave power on top of each other, or with `show_mppt` off only the total. */
  _solarChart(d, style) {
    const { s, energy } = d;
    const total = energy ? s.solar_kwh : s.solar;
    const inputs = this._config.show_mppt ? d.inputs : [];
    const own = (n) => s[`${energy ? "mppt_kwh" : "mppt"}_${n}`];
    const stack = inputs.map((n) => ({ v: s[`mppt_top_${n}`], base: s[`mppt_base_${n}`], c: `m${n}` }));
    return {
      about: this._t(inputs.length ? "about_inputs" : "about_solar"),
      unit: energy ? "kWh" : "W",
      dec: energy ? 2 : 0,
      min: energy ? [0, 1] : [0, 50],
      [style === "bars" ? "bars" : "areas"]: stack.length ? stack : [{ v: total, c: "solar" }],
      legend: [
        inputs.length
          ? { name: this._t("total"), get: (i) => total[i] }
          : { name: this._t("c_solar"), c: "solar", box: true, get: (i) => total[i] },
        ...inputs.map((n) => ({ name: `MPPT ${n}`, c: `m${n}`, box: true, get: (i) => own(n)[i] })),
      ],
    };
  }

  /** The energy into and out of the battery: since midnight, or of every step of a day or longer. */
  _chargeChart({ s, energy }, style) {
    const names = [["charged", "green"], ["discharged", "home"]]; // prettier-ignore
    if (!energy)
      return {
        about: this._t("about_midnight"),
        unit: "kWh",
        dec: 2,
        min: [0, 1],
        lines: names.map(([name, c], n) => ({ v: s[`${name}_day`], c, dash: n ? "7 3" : "" })),
        legend: names.map(([name, c], n) => ({
          name: this._t(name),
          c,
          dash: n ? "7 3" : "",
          get: (i) => s[`${name}_day`][i],
        })),
      };
    return {
      about: this._t("about_step"),
      unit: "kWh",
      dec: 2,
      min: [0, 1],
      [style === "bars" ? "bars" : "areas"]: [{ v: s.charged, c: "green" }, { v: s.used, c: "home", down: "home" }],
      legend: names.map(([name, c]) => ({ name: this._t(name), c, box: true, get: (i) => s[name][i] })),
    }; // prettier-ignore
  }

  /** A line for every pack that is on. Bars of several packs next to each other would be too thin to read. */
  _packChart({ s, packs }, field, { group, ...rest }) {
    const lines = packs
      .filter((i) => !this._hidden.has(i))
      .map((i) => ({ v: s[`${field}_${i}`], c: `p${i}`, dash: DYNAMIS_DASH[i], name: this._packTitle(i), pack: i }));
    const main = group ? lines.map((l) => l.v) : [];
    return {
      about: this._t(`about_${field}`),
      ...rest,
      lines,
      legend: [...lines.map((l) => ({ ...l, get: (i) => l.v[i] })), ...this._averageValue(main)],
      main,
    };
  }

  /** The SoC or the DoD, with a dotted line at the reserve, and one at the charge at which the battery always stops. */
  _levelChart(d, field) {
    const turn = (v) => (field === "dod" && v !== null ? 100 - v : v);
    const reserve = this._val("backup_reserve_soc");
    const chart = this._packChart(d, field, { unit: "%", dec: 1, fixed: [0, 100] });
    const about = this._t(`about_${field}`);
    const limits = this._t("about_limits", { r: this._num(turn(reserve)), s: this._num(turn(DYNAMIS_STOP)) });
    return {
      ...chart,
      about: reserve === null ? about : `${about}, ${limits}`,
      rules: [
        { v: d.s.reserve.map(turn), c: "label2" },
        { v: d.s.reserve.map(() => turn(DYNAMIS_STOP)), c: "orange", all: true },
      ],
    };
  }

  /** The value of the average line, with the dashes of that line as its key. */
  _averageValue(lists) {
    if (!this._config.show_average_line || !lists.length) return [];
    const mean = () => this._meanOf(lists, ...this._inView(this._geo));
    return [{ name: this._t("average"), c: "label", dash: "5 4", still: true, get: mean }];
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
