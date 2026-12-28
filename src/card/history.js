// Reads the past from the statistics and the history of Home Assistant, for the traces. Mixed into DynamisCard (see card/assemble.js).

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

  /** The key of a period in `_fine`. */
  _spanKey({ t0, t1 }) {
    return `${t0}|${t1}`;
  }

  /**
   * Whether Home Assistant has only hours for a day or a week. It keeps short steps for the days in the option
   * `purge_keep_days` of its recorder, ten by default. Until `_probe` knows it, the age decides.
   */
  _onlyHours(span) {
    const fine = this._fine.get(this._spanKey(span));
    return fine === undefined ? Date.now() - span.t0 > 10 * DYNAMIS_DAY_MS : !fine;
  }

  /** The steps that fit a period. A period of the calendar has the steps of the period that is as long. */
  _steps(span) {
    const { days } = span;
    if (days === 1) return this._onlyHours(span) ? ["hour"] : ["1min", "5min", "15min"];
    if (days <= 14) return this._onlyHours(span) ? ["hour", "day"] : ["15min", "hour", "day"];
    if (days <= 31) return ["hour", "day", "week"];
    return days <= 366 ? ["day", "week", "month"] : ["week", "month"];
  }

  /** The chosen step, or the one with which the period opens. Today has its own option. */
  _step(span) {
    const { days, current } = span;
    const day = this._config[current ? "resolution_today" : "resolution_other_days"];
    const steps = this._steps(span);
    const first = days === 1 ? day : days <= 14 ? "hour" : days <= 31 ? "day" : "week";
    return [this._ui.res, first].find((r) => steps.includes(r)) || steps[0];
  }

  /** The start of every step of the period, and the end of the last one, in milliseconds. */
  _starts(span, res) {
    const list = [];
    const size = DYNAMIS_STEPS_MS[res];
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
   * Loads the period that shows, when it is not there yet or when new values exist. The previous period stays visible
   * until the answer is there. Steps of 5 and 15 minutes come from the statistics of five minutes, steps of a minute from
   * the history, and longer steps from the statistics of that step.
   */
  _loadTraces() {
    const span = this._span();
    if (span.days <= 14) this._probe(span);
    const res = this._step(span);
    const sensors = this._traceSensors();
    const key = this._traceKey(span);
    // Home Assistant makes the statistics just after every step.
    const every = { "1min": DYNAMIS_MINUTE_MS, "5min": DYNAMIS_STEP_MS, "15min": DYNAMIS_STEP_MS }[res];
    const tick = span.current ? Math.floor((Date.now() - (every ? 10000 : 30000)) / (every || DYNAMIS_HOUR_MS)) : 0;
    const known = this._past.get(key);
    if (known) this._trace = known;
    if (known && known.tick === tick) return;
    const want = `${key}|${tick}`;
    if (this._asked === want) return;
    this._asked = want;
    const starts = this._starts(span, res);
    const end = starts[starts.length - 1];
    const ids = (list) => list.map(([, sensor]) => this._id(sensor));
    let answer;
    if (res === "1min") answer = this._minutes(ids(sensors.list), starts, known);
    else if (every) answer = this._statistics(ids(sensors.list), "5minute", starts[0], end);
    else answer = this._statistics(ids([...sensors.list, ...sensors.totals]), res, starts[0], end, ["mean", "change"]);
    answer
      .then((rows) => {
        this._past.delete(key);
        this._past.set(key, {
          ...this._traceData(span, res, sensors, rows),
          key,
          tick,
          ...(rows.until ? { rows, until: rows.until } : {}),
        });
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

  /** Finds out once whether the short steps of a day or a week are still there, from one sensor. */
  _probe(span) {
    const key = this._spanKey(span);
    if (this._fine.has(key) || this._probing === key) return;
    this._probing = key;
    const ask = (period) => this._statistics([this._id("battery_power")], period, span.t0, span.t1);
    Promise.all([ask("hour"), ask("5minute")])
      .then(([hours, minutes]) => {
        const first = (result) => {
          const rows = Object.values(result || {})[0];
          return rows && rows.length ? dynamisMs(rows[0].start) : Infinity;
        };
        // They count only when they go as far back in this period as the hours do.
        const [h, m] = [first(hours), first(minutes)];
        if (h === Infinity && m === Infinity) return;
        this._fine.set(key, m < h + DYNAMIS_HOUR_MS);
        this._update();
      })
      .catch(() => {
        if (this._probing === key) this._probing = "";
      });
  }

  /**
   * The average of every minute, as rows of statistics. Home Assistant has no statistics of a minute, so this reads every
   * state. A state counts until the next one. With `known`, only the minutes since the previous answer are read.
   */
  _minutes(ids, starts, known) {
    const end = Math.min(Date.now(), starts[starts.length - 1]);
    const from = known
      ? Math.max(starts[0], (Math.floor(known.until / DYNAMIS_MINUTE_MS) - 1) * DYNAMIS_MINUTE_MS)
      : starts[0];
    if (!this._hass || typeof this._hass.callWS !== "function") return Promise.reject(new Error("No history"));
    return this._hass
      .callWS({
        type: "history/history_during_period",
        start_time: new Date(from).toISOString(),
        end_time: new Date(end).toISOString(),
        entity_ids: ids,
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      })
      .then((result) => {
        const rows = { until: end };
        for (const id of ids) {
          const states = (result && result[id]) || [];
          const old = known && known.rows[id] ? known.rows[id].filter((r) => r.start < from) : [];
          rows[id] = old.concat(dynamisMinutes(states, from, end));
        }
        return rows;
      });
  }

  /** Puts the statistics in one list per series, with one place for every step: the average, or the sum of energy. */
  _traceData(span, res, { packs, list, totals }, result) {
    const starts = this._starts(span, res);
    const count = starts.length - 1;
    const energy = !DYNAMIS_STEPS_MS[res];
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
