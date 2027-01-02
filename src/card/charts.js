// The charts of the traces: which ones show, and what each of them draws, as bars or as lines. Mixed into DynamisCard
// (see card/assemble.js).

class DynamisCardCharts {
  /** Whether a chart shows: the choice in the list of charts goes before the option `traces`. */
  _chartOn(id) {
    const { traces } = this._config;
    const [kind] = id.split("-");
    const list = Array.isArray(traces) ? traces : traces === "all" ? DYNAMIS_TRACES : DYNAMIS_TRACES_AUTO;
    return (this._ui.charts || {})[kind] ?? list.includes(kind);
  }

  /** Whether the list of the charts has checkboxes. */
  _hasBoxes() {
    return this._config.show_controls && this._config.show_checkboxes;
  }

  /** The parts of the traces with their charts. Without checkboxes, a part without charts is not in the list. */
  _traceParts() {
    const packs = this._packs();
    // A battery without solar inputs has no charts of the sun.
    const sun = this._hasInputs();
    const { battery, pack, compare, mppt, heat } = DYNAMIS_TRACE_PARTS;
    const parts = [
      {
        id: "battery",
        name: this._t("part_battery"),
        charts: battery.filter((kind) => sun || kind !== "battery_solar"),
      },
      ...(sun ? [{ id: "mppt", name: "MPPT", charts: mppt }] : []),
      ...packs.map((i) => ({ id: `pack-${i}`, name: this._packTitle(i), charts: pack.map((kind) => `${kind}-${i}`) })),
      ...(packs.length > 1 ? [{ id: "compare", name: this._t("part_compare"), charts: compare }] : []),
      {
        id: "heat",
        name: this._t("c_temperatures"),
        charts: heat
          .filter((kind) => sun || kind !== "temperature_mppt")
          .flatMap((kind) => (kind === "temperature_packs" ? packs.map((i) => `${kind}-${i}`) : [kind])),
      },
    ];
    return this._hasBoxes() ? parts : parts.filter((p) => p.charts.some((id) => this._chartOn(id)));
  }

  /** The part that is on the screen, see `_markChart`. Before that it is the first one. */
  _part() {
    const parts = this._traceParts();
    return parts.find((p) => p.id === this._ui.part) || parts[0] || null;
  }

  /** The names of the charts that show: those of all parts, below each other. */
  _shown() {
    return this._traceParts().flatMap((p) => p.charts.filter((id) => this._chartOn(id)));
  }

  /** The full name of a chart, and its short name in the list of charts. */
  _chartTitle(id) {
    const [kind, n] = id.split("-");
    if (kind === "temperature_packs") return this._packTitle(Number(n));
    return kind === "temperature_mppt" ? "MPPT" : this._t(DYNAMIS_TRACE_TITLES[kind] || `c_${kind}`);
  }

  _chartName(id) {
    const short = { temperature: "temp_battery", mos: "temp_mos", heating: "temp_heating", solar: "total" }[id];
    return short ? this._t(short) : this._chartTitle(id);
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
   * `fixed` is the range of the vertical axis, `min` the least range, and `span` the least height; `dec` are the
   * decimals.
   */
  _chart(id, d, style) {
    const [kind, n] = id.split("-");
    const i = Number(n);
    const volt = { unit: "V", dec: 2 };
    const heat = { unit: "°C", dec: 1, span: 4, group: true };
    const make = {
      battery_voltage: () => this._oneLine(d.s.battery_voltage, { ...volt, span: 0.06, about: "all_voltage" }),
      battery_current: () => this._flowChart(d, style, "battery_amps", { unit: "A", dec: 1, about: "all_current" }),
      power: () => this._flowChart(d, style, "power", { unit: "W", dec: 0, about: "power" }),
      battery_soc: () => this._levelChart(d, "soc", "all"),
      battery_solar: () => this._solarChart(d, style, true),
      charge: () => this._chargeChart(d, style),
      apparent_power: () => this._inverterChart(d.s.apparent_power, { unit: "VA", dec: 0, min: [0, 100] }),
      frequency: () => this._inverterChart(d.s.frequency, { unit: "Hz", dec: 2, span: 0.1 }),
      power_factor: () => this._inverterChart(d.s.power_factor, { unit: "%", dec: 0, min: [0, 100] }),
      reactive_power: () => this._inverterChart(d.s.reactive_power, { unit: "var", dec: 0, min: [0, 100] }),
      pack_cells: () => this._cellsChart(d, i),
      pack_voltage: () => this._oneLine(d.s[`voltage_${i}`], { ...volt, span: 0.02, about: "temperature", i }),
      pack_current: () => this._flowChart(d, style, "amps", { unit: "A", dec: 1, about: "temperature", i }),
      pack_power: () =>
        this._heatedChart(this._flowChart(d, style, "watt", { unit: "W", dec: 0, about: "heated", i }), d, i),
      pack_soc: () => this._levelChart(d, "soc", i),
      pack_soh: () =>
        this._oneLine(d.s[`soh_${i}`], { unit: "%", dec: 0, min: [90, 100], about: "soh", i, odd: "soh" }),
      pack_dod: () => this._levelChart(d, "dod", i),
      voltage: () => this._packChart(d, "voltage", { ...volt, span: 0.02 }),
      cell_1: () => this._packChart(d, "cell_1", { ...volt, span: 0.02, group: true }),
      cell_2: () => this._packChart(d, "cell_2", { ...volt, span: 0.02, group: true }),
      current: () => this._packChart(d, "amps", { unit: "A", dec: 1, span: 10 }),
      power_packs: () => this._packChart(d, "watt", { unit: "W", dec: 0, span: 100 }),
      temperature: () => this._packChart(d, "temperature", heat),
      mos: () => this._packChart(d, "mos", heat),
      heating: () => this._packChart(d, "heating", heat),
      soc: () => this._levelChart(d, "soc"),
      soh: () => this._packChart(d, "soh", { unit: "%", dec: 0, min: [90, 100] }),
      dod: () => this._levelChart(d, "dod"),
      solar: () => this._solarChart(d, style),
      mppt_voltage: () => this._inputChart(d, "mppt_voltage", { unit: "V", dec: 1, min: [0, 10] }),
      mppt_current: () => this._inputChart(d, "mppt_current", { unit: "A", dec: 2, min: [0, 1] }),
      mppt_power: () => this._inputChart(d, "mppt", { unit: "W", dec: 0, min: [0, 50] }),
      temperature_packs: () => this._heatChart(d, i, heat),
      temperature_mppt: () => this._inputChart(d, "mppt_temperature", heat),
      temperature_inverter: () =>
        this._linesChart([{ v: d.s.inverter, c: "p0", name: this._t("r_transformer_temperature") }], {
          ...heat,
          about: "inverter",
        }),
    }[kind];
    return { id, kind, about: "", bars: [], areas: [], lines: [], rules: [], main: [], legend: [], ...make() };
  }

  /**
   * What goes into and out of the battery or a pack, from the lists `name`. A step of a day or longer has its highest
   * values.
   */
  _flowChart({ s, energy }, style, name, { unit, dec, about, i }) {
    const list = (way) => s[[name, way, i].filter((x) => x !== "" && x !== undefined).join("_")];
    const [into, out] = energy
      ? name === "power" ? [s.peak_in, s.peak_out] : [list("in"), list("out")]
      : [list(""), list("")]; // prettier-ignore
    const marks = energy
      ? [{ v: into, c: "green" }, { v: out, c: "home", down: "home" }]
      : [{ v: into, c: "green", down: "home" }]; // prettier-ignore
    const side = (v, sign) => (k) => (typeof v[k] === "number" ? Math.max(0, sign * v[k]) : null);
    return {
      about: this._t(energy ? "about_peak" : `about_${about}`),
      unit,
      dec,
      min: [0, unit === "A" ? 10 : 100],
      [style === "bars" ? "bars" : "areas"]: marks,
      legend: [
        { name: this._t("charging"), c: "green", box: true, get: side(into, 1) },
        { name: this._t("discharging"), c: "home", box: true, get: side(out, -1) },
      ],
    };
  }

  /** The power of a pack, with the power of its heating as a line. */
  _heatedChart(chart, { s }, i) {
    const line = { v: s[`heat_${i}`], c: "p1", dash: "4 3", name: this._t("temp_heating") };
    return { ...chart, lines: [line], legend: [...chart.legend, { ...line, get: (k) => line.v[k] }] };
  }

  /** A chart of lines with names. With `group` it has the average and the highest and the lowest value. */
  _linesChart(lines, { group, about, ...rest }) {
    const main = group ? lines.map((l) => l.v) : [];
    return {
      about: this._t(`about_${about}`),
      ...rest,
      lines,
      legend: [...lines.map((l) => ({ ...l, get: (k) => l.v[k] })), ...this._averageValue(main)],
      main,
    };
  }

  /** One value of the battery, or of pack `i`. `odd` is the value that can stand out. */
  _oneLine(v, { i, odd, c = "label", ...rest }) {
    const name = i === undefined ? this._t("total") : this._packTitle(i);
    return this._linesChart([{ v, c, name, odd: odd && [odd, i] }], rest);
  }

  /** One value of the inverter. */
  _inverterChart(v, options) {
    return this._linesChart([{ v, c: "label", name: this._t("inverter") }], { ...options, about: "of_inverter" });
  }

  /** Both cells of a pack. */
  _cellsChart({ s }, i) {
    const lines = [1, 2].map((n) => ({
      v: s[`cell_${n}_${i}`],
      c: `p${n - 1}`,
      dash: DYNAMIS_DASH[n - 1],
      name: this._t("cell", { n }),
      odd: [`cell_${n}`, i],
    }));
    return this._linesChart(lines, { unit: "V", dec: 2, span: 0.02, group: true, about: "cells" });
  }

  /** The three temperatures of a pack. */
  _heatChart({ s }, i, options) {
    const lines = ["temperature", "mos", "heating"].map((field, n) => ({
      v: s[`${field}_${i}`],
      c: `p${n}`,
      dash: DYNAMIS_DASH[n],
      name: this._chartName(field),
      odd: [field, i],
    }));
    return this._linesChart(lines, { ...options, about: "temperatures" });
  }

  /** A line for every solar input that gave power. Without sun it is a line for every input that reports. */
  _inputChart({ s, inputs }, field, options) {
    const all = [1, 2, 3, 4].filter((n) => s[`mppt_${n}`].some((v) => v !== null));
    const lines = (inputs.length ? inputs : all).map((n) => ({
      v: s[`${field}_${n}`],
      c: `m${n}`,
      dash: DYNAMIS_DASH[n - 1],
      name: `MPPT ${n}`,
    }));
    return this._linesChart(lines, { ...options, about: "each_input" });
  }

  /**
   * The sun: every input that gave power on top of each other. With `whole` or with `show_mppt` off, only the total.
   */
  _solarChart(d, style, whole = false) {
    const { s, energy } = d;
    const total = energy ? s.solar_kwh : s.solar;
    const inputs = this._config.show_mppt && !whole ? d.inputs : [];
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
          : { name: this._t(whole ? "total" : "c_solar"), c: "solar", box: true, get: (i) => total[i] },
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
  _packChart({ s, packs }, field, options) {
    const lines = packs
      .filter((i) => !this._hidden.has(i))
      .map((i) => ({
        v: s[`${field}_${i}`],
        c: `p${i}`,
        dash: DYNAMIS_DASH[i],
        name: this._packTitle(i),
        odd: [field, i],
      }));
    return this._linesChart(lines, { about: field, ...options });
  }

  /**
   * The SoC or the DoD of all packs, or of pack `i`, with a dotted line at the reserve, and one at the charge at which
   * the battery always stops. With `all` for `i` it is the precise SoC of the whole battery.
   */
  _levelChart(d, field, i) {
    const turn = (v) => (field === "dod" && v !== null ? 100 - v : v);
    const reserve = this._val("backup_reserve_soc");
    const options = { unit: "%", dec: 1, fixed: [0, 100], about: field };
    const chart =
      i === "all"
        ? this._oneLine(d.s.battery_soc, { ...options, dec: 2, c: "green" })
        : i === undefined
          ? this._packChart(d, field, options)
          : this._oneLine(d.s[`${field}_${i}`], { ...options, i, odd: field, c: field === "dod" ? "home" : "green" });
    const about = this._t(`about_${field}`);
    const limits = this._t("about_limits", { r: this._num(turn(reserve)), s: this._num(turn(DYNAMIS_STOP)) });
    return {
      ...chart,
      about: reserve === null ? about : `${about}, ${limits}`,
      rules: [
        { v: d.s.reserve.map(turn), c: "label2" },
        { v: d.s.reserve.map(() => turn(DYNAMIS_STOP)), c: "label2", all: true },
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
