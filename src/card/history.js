// Reads the past from the statistics of Home Assistant, for the traces. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardHistory {
  _statistics(ids, period, start, end, types = ["mean"]) {
    if (!this._hass || typeof this._hass.callWS !== "function") return Promise.reject(new Error("No statistics"));
    return this._hass.callWS({
      type: "recorder/statistics_during_period",
      start_time: new Date(start).toISOString(),
      end_time: new Date(end).toISOString(),
      statistic_ids: ids,
      period,
      types,
    });
  }

  /**
   * The sensors of the traces: the name of the series and the sensor. `totals` count energy and have a factor to kWh.
   * The packs are the ones that the card shows.
   */
  _traceSensors() {
    const packs = this._packs();
    const list = [
      ["battery", "battery_power"],
      ["solar", "pv_output"],
      ["soc", "battery_soc_high_precision"],
      ["soc_total", "battery_soc_total"],
      ["reserve", "backup_reserve_soc"],
      ...[1, 2, 3, 4].map((n) => [`mppt_${n}`, `mppt_${n}_power`]),
    ];
    for (const i of packs) {
      list.push(
        [`cell_${i}_1`, this._packName(i, "cell_1_voltage")],
        [`cell_${i}_2`, this._packName(i, "cell_2_voltage")],
      );
      list.push([`temp_${i}`, this._packName(i, "temperature")]);
    }
    const totals = Object.entries(DYNAMIS_CALENDAR).map(([name, [sensor, , factor]]) => [
      // `solar` is the power, so the energy has a name of its own.
      name === "solar" ? "solar_kwh" : name,
      sensor,
      factor,
    ]);
    return { packs, list, totals };
  }

  /** The steps that fit a period, the first one by default (a year and a quarter start with weeks), as in Kairos. */
  _steps({ period, days, t0 }) {
    if (days === 1) return this._coarseDays.has(t0) ? ["hour"] : ["5min", "15min", "hour"];
    if (period === "week") return ["hour", "day"];
    if (period === "month") return ["day", "week"];
    if (period === "year") return ["week", "month"];
    if (period[0] === "q") return ["day", "week", "month"];
    return days <= 14 ? ["hour", "day"] : days <= 92 ? ["day", "week"] : ["week", "month"];
  }

  _step(span) {
    const steps = this._steps(span);
    const own = [this._ui.res, this._ui.res ? null : this._config.resolution].find((r) => steps.includes(r));
    return own || (span.period[0] === "q" ? "week" : steps[0]);
  }

  /** The start of every step of the period, and the end of the last one, in milliseconds. */
  _starts(span, res) {
    const list = [];
    const size = { "5min": DYNAMIS_HOUR_MS / 12, "15min": DYNAMIS_HOUR_MS / 4, hour: DYNAMIS_HOUR_MS }[res];
    if (size) {
      for (let t = span.t0; t <= span.t1; t += size) list.push(t);
      return list;
    }
    // The first week of a period can start before it.
    let p = res === "week" ? this._monday(span.from) : res === "month" ? { ...span.from, d: 1 } : span.from;
    const end = this._key(span.to);
    while (this._key(p) <= end) {
      list.push(this._midnight(p));
      p = res === "month" ? this._addDays({ ...p, m: p.m + 1 }, 0) : this._addDays(p, res === "week" ? 7 : 1);
    }
    list.push(this._midnight(p));
    return list;
  }

  /** The step that holds a moment. */
  _stepOf(starts, t) {
    let [a, b] = [0, starts.length - 1];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (starts[m] <= t) a = m;
      else b = m;
    }
    return a;
  }

  _traceKey(span) {
    return [this._step(span), span.t0, span.t1, this._config.entity_prefix, this._packs()].join("|");
  }

  /**
   * Loads the period that shows, when it is not there yet or when new statistics exist. The previous period stays
   * visible until the answer is there. A day comes from the statistics of five minutes. Home Assistant keeps those for
   * about ten days, so an older day has steps of an hour.
   */
  _loadTraces() {
    const span = this._span();
    const res = this._step(span);
    const sensors = this._traceSensors();
    const key = this._traceKey(span);
    const fine = span.days === 1;
    // Home Assistant makes the statistics just after every step.
    const tick = span.current ? Math.floor((Date.now() - 30000) / (fine ? DYNAMIS_STEP_MS : DYNAMIS_HOUR_MS)) : 0;
    const known = this._past.get(key);
    if (known) this._trace = known;
    if (known && known.tick === tick) return;
    const want = `${key}|${tick}`;
    if (this._asked === want) return;
    this._asked = want;
    const ids = [...sensors.list, ...sensors.totals].map(([, sensor]) => this._id(sensor));
    const starts = this._starts(span, res);
    const ask = (period) => this._statistics(ids, period, starts[0], starts[starts.length - 1], ["mean", "change"]);
    Promise.all([ask(fine ? "hour" : res), fine ? ask("5minute") : null])
      .then(([rows, minutes]) => {
        const first = (r) => (r && r[ids[0]] && r[ids[0]].length ? dynamisMs(r[ids[0]][0].start) : Infinity);
        // The steps of five minutes count only when they cover the day as far back as the hours do.
        const five = first(minutes) < Infinity && first(minutes) < first(rows) + DYNAMIS_HOUR_MS;
        const coarse = fine && !five && first(rows) < Infinity;
        if (coarse) this._coarseDays.add(span.t0);
        const data = this._traceData(span, coarse ? "hour" : res, sensors, five ? minutes : rows);
        const own = this._traceKey(span);
        const name = coarse ? own : key;
        this._past.delete(name);
        this._past.set(name, { ...data, key: name, tick });
        if (this._past.size > 24) this._past.delete(this._past.keys().next().value);
        if (this._asked === want) this._failed = false;
        this._update();
      })
      .catch(() => {
        if (this._asked !== want) return;
        this._failed = true;
        this._update();
        // The next minute tries again.
        this._asked = "";
      });
  }

  /** Puts the statistics in one list per series, with one place for every step: the average, or the sum of energy. */
  _traceData(span, res, { packs, list, totals }, result) {
    const starts = this._starts(span, res);
    const count = starts.length - 1;
    const energy = ["day", "week", "month"].includes(res);
    const s = {};
    const fill = (name, sensor, field, factor) => {
      const sum = new Array(count).fill(0);
      const n = new Array(count).fill(0);
      for (const row of result[this._id(sensor)] || []) {
        const t = dynamisMs(row.start);
        if (t < starts[0] || t >= starts[count] || !Number.isFinite(row[field])) continue;
        const i = this._stepOf(starts, t);
        sum[i] += row[field] * factor;
        n[i] += 1;
      }
      s[name] = sum.map((v, i) => (!n[i] ? null : field === "mean" ? v / n[i] : Math.max(0, v)));
    };
    for (const [name, sensor] of list) fill(name, sensor, "mean", 1);
    for (const [name, sensor, factor] of totals) fill(name, sensor, "change", factor);
    const each = (fn) => Array.from({ length: count }, (_, i) => fn(i));
    // The battery reports charging as a negative power. In the chart, charging goes up.
    s.power = s.battery.map((v) => (v === null ? null : -v));
    s.used = s.discharged.map((v) => (v === null ? null : -v));
    if (s.soc.every((v) => v === null)) s.soc = s.soc_total;
    const cells = packs.flatMap((i) => [s[`cell_${i}_1`], s[`cell_${i}_2`]]);
    const edge = (pick) => (i) => {
      const known = cells.map((c) => c[i]).filter((v) => v !== null);
      return known.length ? pick(...known) : null;
    };
    s.cell_low = each(edge(Math.min));
    s.cell_high = each(edge(Math.max));
    // The solar inputs that gave power in this period. The average of a whole day is low, also with some sun.
    const inputs = [1, 2, 3, 4].filter((n) => s[`mppt_${n}`].some((v) => v > (energy ? 0.05 : 1)));
    this._splitSolar(s, inputs, energy ? s.solar_kwh : null);
    const shown = [s.power, s.solar, s.soc, s.cell_low, ...packs.map((i) => s[`temp_${i}`])];
    let last = -1;
    for (let i = count - 1; i >= 0 && last < 0; i -= 1) if (shown.some((v) => v[i] !== null)) last = i;
    return { span, starts, res, energy, count, packs, inputs, s, last };
  }

  /**
   * The parts of a bar of the sun, one per input: `mppt_base_<n>` to `mppt_top_<n>`. With `kwh`, the energy of every
   * step, the parts are energy: the battery has no energy per input, so the average power decides the part.
   */
  _splitSolar(s, inputs, kwh) {
    const count = s.solar.length;
    const below = new Array(count).fill(0);
    const sum = below.map((_, i) => inputs.reduce((a, n) => a + (s[`mppt_${n}`][i] || 0), 0));
    for (const n of inputs) {
      const part = s[`mppt_${n}`].map((v, i) => {
        if (!kwh) return v;
        return sum[i] > 0 && kwh[i] !== null ? (kwh[i] * (v || 0)) / sum[i] : null;
      });
      if (kwh) s[`mppt_kwh_${n}`] = part;
      s[`mppt_base_${n}`] = [...below];
      part.forEach((v, i) => (below[i] += v || 0));
      s[`mppt_top_${n}`] = part.map((v, i) => (v === null ? null : below[i]));
    }
  }
}
