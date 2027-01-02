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

  /** The names of the sensors of a chart. */
  _chartSensors(id, packs) {
    const [kind, n] = id.split("-");
    const pack = (field) => packs.map((i) => this._packName(i, field));
    const one = (...fields) => fields.map((field) => this._packName(Number(n), field));
    const total = (name) => DYNAMIS_CALENDAR[name][0];
    // The power tells which inputs have a panel.
    const inputs = (...fields) => ["power", ...fields].flatMap((f) => [1, 2, 3, 4].map((k) => `mppt_${k}_${f}`));
    // A cell is compared with the cells of the packs that do the same, see `_oddAt`.
    const cells = () => [...pack("cell_1_voltage"), ...pack("cell_2_voltage"), ...pack("current")];
    return {
      battery_voltage: () => pack("voltage"),
      battery_current: () => pack("current"),
      power: () => ["battery_power"],
      battery_soc: () => ["backup_reserve_soc", "battery_soc_high_precision", "battery_soc_total"],
      battery_solar: () => ["pv_output", total("solar")],
      charge: () => [total("charged"), total("discharged")],
      apparent_power: () => ["inverter_apparant_power"],
      frequency: () => ["inverter_frequency"],
      power_factor: () => ["inverter_power_factor"],
      reactive_power: () => ["inverter_reactive_power"],
      pack_cells: cells,
      pack_voltage: () => one("voltage"),
      pack_current: () => one("current"),
      pack_power: () => one("voltage", "current", "electric_heating_power"),
      pack_soc: () => ["backup_reserve_soc", ...pack("soc")],
      pack_soh: () => one("soh"),
      pack_dod: () => ["backup_reserve_soc", ...one("soc")],
      voltage: () => pack("voltage"),
      cell_1: cells,
      cell_2: cells,
      current: () => pack("current"),
      power_packs: () => [...pack("voltage"), ...pack("current")],
      soc: () => ["backup_reserve_soc", ...pack("soc")],
      soh: () => pack("soh"),
      dod: () => ["backup_reserve_soc", ...pack("soc")],
      temperature: () => pack("temperature"),
      mos: () => pack("temperature_mos"),
      heating: () => pack("electric_heating_temperature"),
      solar: () => ["pv_output", total("solar"), ...inputs()],
      mppt_voltage: () => inputs("voltage"),
      mppt_current: () => inputs("current"),
      mppt_power: () => inputs(),
      temperature_packs: () => one("temperature", "temperature_mos", "electric_heating_temperature"),
      temperature_mppt: () => inputs("temperature"),
      temperature_inverter: () => ["transformer_temperature"],
    }[kind]();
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
   * Loads the period that shows, but only the sensors of the charts that are on the screen, or just outside it. A chart
   * further down loads when it comes near. The previous period stays visible until the answer is there. Steps of 5 and 15
   * minutes come from the statistics of five minutes, steps of a minute from the history, and longer steps from the
   * statistics of that step.
   */
  _loadTraces() {
    const span = this._span();
    if (span.days <= 14) this._probe(span);
    const res = this._step(span);
    const key = this._traceKey(span);
    // Home Assistant makes the statistics just after every step.
    const every = { "1min": DYNAMIS_MINUTE_MS, "5min": DYNAMIS_STEP_MS, "15min": DYNAMIS_STEP_MS }[res];
    const tick = span.current ? Math.floor((Date.now() - (every ? 10000 : 30000)) / (every || DYNAMIS_HOUR_MS)) : 0;
    const known = this._past.get(key);
    if (known) this._trace = known.data;
    const packs = this._packs();
    // The charts further away keep what they have, until they come near the screen again.
    const charts = new Set(this._shown().filter((id) => this._near.has(id)));
    // A chart is ready at once when another chart already loaded all its sensors.
    if (known)
      for (const id of charts)
        if (this._chartSensors(id, packs).every((name) => known.seen[name] !== undefined)) known.charts.add(id);
    const sensors = [...new Set([...charts].flatMap((id) => this._chartSensors(id, packs)))];
    const round = `${key}|${tick}`;
    const asked = this._pending.get(round) || new Set();
    const want = sensors.filter((name) => !asked.has(name) && !(known && known.seen[name] === tick));
    if (!want.length || Date.now() < this._pause) return;
    want.forEach((name) => asked.add(name));
    this._pending.set(round, asked);
    const done = () => want.forEach((name) => asked.delete(name));
    const starts = this._starts(span, res);
    const end = starts[starts.length - 1];
    const read = (names) => {
      if (res === "1min") return this._minutes(names, starts, known);
      return this._statistics(
        names.map((n) => this._id(n)),
        every ? "5minute" : res,
        starts[0],
        end,
        every || res === "hour" ? ["mean", "change"] : ["mean", "change", "min", "max"],
      );
    };
    // A sensor that was read before only needs its last minutes.
    const old = want.filter((name) => known && known.seen[name] !== undefined);
    const fresh = want.filter((name) => !old.includes(name));
    Promise.all([old, fresh].filter((names) => names.length).map(read))
      .then((answers) => {
        done();
        const now = this._past.get(key) || { rows: {}, seen: {}, until: {}, charts: new Set() };
        const [rows, seen, until] = [{ ...now.rows }, { ...now.seen }, { ...now.until }];
        for (const name of want) {
          const id = this._id(name);
          const answer = answers.find((a) => a && a[id]);
          rows[name] = answer ? answer[id] : [];
          seen[name] = tick;
          until[name] = answers[0] && answers[0].until;
        }
        const all = new Set([...now.charts, ...charts]);
        const data = { ...this._traceData(span, res, packs, rows), key, loaded: all };
        this._past.delete(key);
        this._past.set(key, { rows, seen, until, charts: all, data });
        if (this._past.size > 12) this._past.delete(this._past.keys().next().value);
        this._failed = false;
        this._update();
      })
      .catch(() => {
        this._failed = true;
        // It tries again after a while, so a broken history does not get a question with every new state.
        this._pause = Date.now() + DYNAMIS_MINUTE_MS / 2;
        done();
        this._update();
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
   * state. A state counts until the next one. For sensors in `known`, only the minutes since that answer are read.
   */
  _minutes(names, starts, known) {
    const end = Math.min(Date.now(), starts[starts.length - 1]);
    const before = known ? names.map((n) => known.until[n]).filter(Boolean) : [];
    const from =
      before.length === names.length
        ? Math.max(starts[0], (Math.floor(Math.min(...before) / DYNAMIS_MINUTE_MS) - 1) * DYNAMIS_MINUTE_MS)
        : starts[0];
    return this._states(names, from, end, DYNAMIS_MINUTE_MS).then((result) => {
      const rows = { until: end };
      for (const name of names) {
        const id = this._id(name);
        const old = from > starts[0] ? known.rows[name].filter((r) => r.start < from) : [];
        rows[id] = old.concat(result[id]);
      }
      return rows;
    });
  }

  /** The average of every step of `size` milliseconds from the states of some sensors, by entity ID. */
  _states(names, from, end, size) {
    if (!this._hass || typeof this._hass.callWS !== "function") return Promise.reject(new Error("No history"));
    const ids = names.map((n) => this._id(n));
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
      .then((result) =>
        Object.fromEntries(ids.map((id) => [id, dynamisAverages((result && result[id]) || [], from, end, size)])),
      );
  }

  /**
   * Puts the statistics in one list per series, with one place for every step: the average, or the sum of energy.
   * `detail` has the short steps for the part that shows, see `_askDetail`.
   */
  _traceData(span, res, packs, rows, detail) {
    const own = this._starts(span, res);
    const starts = detail ? this._detailStarts(own, detail) : own;
    const count = starts.length - 1;
    const energy = !DYNAMIS_STEPS_MS[res];
    const s = {};
    /** One list from a sensor. `pick` takes the value of a row, and `join` puts the rows of a step together. */
    const list = (sensor, pick, join, shared) => {
      const out = new Array(own.length - 1).fill(null);
      const n = new Array(own.length - 1).fill(0);
      for (const row of rows[sensor] || []) {
        const t = dynamisMs(row.start);
        const v = pick(row);
        if (t < own[0] || t >= own[own.length - 1] || !Number.isFinite(v)) continue;
        const i = this._stepOf(own, t);
        n[i] += 1;
        out[i] = out[i] === null ? v : join(out[i], v, n[i]);
      }
      return detail ? this._spread(out, own, starts, detail, sensor, shared) : out;
    };
    const mean = (sensor) =>
      list(
        sensor,
        (r) => r.mean,
        (a, v, n) => a + (v - a) / n,
      );
    // The battery reports charging as a negative power and current. In the charts, charging goes up.
    const turn = (v) => (v === null ? null : v === 0 ? 0 : -v);
    /** The highest value of every step while charging, above zero, and while discharging, below it. */
    const peaks = (sensor) => {
      const peak = (field, pick) => list(sensor, (r) => r[field], pick).map(turn);
      return [
        peak("min", Math.min).map((v) => (v === null ? null : Math.max(0, v))),
        peak("max", Math.max).map((v) => (v === null ? null : Math.min(0, v))),
      ];
    };
    /** One list from the same step of some lists. Without one of them, the step has no value. */
    const join = (lists, fn) =>
      starts.slice(1).map((_, i) => (lists.some((l) => l[i] === null) ? null : fn(lists.map((l) => l[i]))));
    const sum = (v) => v.reduce((a, b) => a + b, 0);
    s.power = mean("battery_power").map(turn);
    [s.peak_in, s.peak_out] = peaks("battery_power");
    s.solar = mean("pv_output");
    s.reserve = mean("backup_reserve_soc");
    // Without the precise sensor, the charge has whole numbers.
    const precise = mean("battery_soc_high_precision");
    s.battery_soc = precise.some((v) => v !== null) ? precise : mean("battery_soc_total");
    for (const n of [1, 2, 3, 4]) s[`mppt_${n}`] = mean(`mppt_${n}_power`);
    for (const [name, [sensor, , factor]] of Object.entries(DYNAMIS_CALENDAR)) {
      const change = list(
        sensor,
        (r) => Math.max(0, r.change) * factor,
        (a, v) => a + v,
        true,
      );
      // `solar` is the power, so the energy has a name of its own.
      s[name === "solar" ? "solar_kwh" : name] = change;
      if (name !== "solar" && !energy) s[`${name}_day`] = this._sinceMidnight(starts, change, mean(sensor), res);
    }
    s.used = s.discharged.map((v) => (v === null ? null : -v));
    for (const [name, field] of Object.entries(DYNAMIS_TRACE_FIELDS))
      for (const i of packs) s[`${name}_${i}`] = mean(this._packName(i, field));
    for (const i of packs) s[`current_${i}`] = mean(this._packName(i, "current"));
    for (const i of packs) {
      const times = (amps) => join([s[`voltage_${i}`], amps], ([v, a]) => v * a);
      s[`amps_${i}`] = s[`current_${i}`].map(turn);
      [s[`amps_in_${i}`], s[`amps_out_${i}`]] = peaks(this._packName(i, "current"));
      // The battery reports no power for a pack.
      for (const way of ["", "in_", "out_"]) s[`watt_${way}${i}`] = times(s[`amps_${way}${i}`]);
      s[`heat_${i}`] = mean(this._packName(i, "electric_heating_power"));
    }
    // The whole battery: the voltage of all packs together, and their average current.
    const all = (name) => packs.map((i) => s[`${name}_${i}`]);
    s.battery_voltage = join(all("voltage"), sum);
    for (const way of ["", "_in", "_out"]) s[`battery_amps${way}`] = join(all(`amps${way}`), (v) => sum(v) / v.length);
    for (const n of [1, 2, 3, 4])
      for (const field of ["voltage", "current", "temperature"]) s[`mppt_${field}_${n}`] = mean(`mppt_${n}_${field}`);
    s.inverter = mean("transformer_temperature");
    s.apparent_power = mean("inverter_apparant_power");
    s.reactive_power = mean("inverter_reactive_power");
    s.frequency = mean("inverter_frequency");
    // The battery reports 1 for 100%, see `_factor`.
    const factor = mean("inverter_power_factor");
    const ratio = factor.every((v) => Math.abs(v) <= 1);
    s.power_factor = factor.map((v) => (v === null || !ratio ? v : v * 100));
    // The battery always reports a depth of discharge of 0%, so it follows from the charge.
    for (const i of packs) s[`dod_${i}`] = s[`soc_${i}`].map((v) => (v === null ? null : 100 - v));
    // The solar inputs that gave power in this period. The average of a whole day is low, also with some sun.
    const inputs = [1, 2, 3, 4].filter((n) => s[`mppt_${n}`].some((v) => v > (energy ? 0.05 : 1)));
    this._splitSolar(s, inputs, energy ? s.solar_kwh : null);
    let last = -1;
    // Where the parts of the sun start is not a value.
    const known = Object.keys(s)
      .filter((name) => !name.startsWith("mppt_base"))
      .map((name) => s[name]);
    for (let i = count - 1; i >= 0 && last < 0; i -= 1) if (known.some((v) => v[i] !== null)) last = i;
    this._version += 1;
    return { span, starts, res, energy, count, packs, inputs, s, last, version: this._version, loaded: new Set() };
  }

  /**
   * The energy since the midnight before each step, from the energy of the steps. Steps of a minute have no energy, so
   * they use the reading of the meter (`total`).
   */
  _sinceMidnight(starts, change, total, res) {
    let [sum, first, midnight] = [0, null, -Infinity];
    return change.map((v, i) => {
      if (starts[i] >= midnight) {
        midnight = this._midnight(this._addDays(this._ymd(new Date(starts[i])), 1));
        [sum, first] = [0, null];
      }
      if (res === "1min") {
        if (total[i] === null) return null;
        if (first === null) first = total[i];
        return Math.max(0, total[i] - first);
      }
      if (v === null) return null;
      sum += v;
      return sum;
    });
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
        if (kwh[i] === null) return null;
        // Without sun every input has 0 kWh. With energy but without power, the part of an input is not known.
        return sum[i] > 0 ? (kwh[i] * (v || 0)) / sum[i] : kwh[i] < 0.005 ? 0 : null;
      });
      if (kwh) s[`mppt_kwh_${n}`] = part;
      s[`mppt_base_${n}`] = [...below];
      part.forEach((v, i) => (below[i] += v || 0));
      s[`mppt_top_${n}`] = part.map((v, i) => (v === null ? null : below[i]));
    }
  }
}
