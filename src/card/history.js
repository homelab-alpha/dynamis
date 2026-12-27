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

  /** The sensors of the traces: the name of the series and the sensor. The packs are the ones that the card shows. */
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
    return { packs, list };
  }

  _traceKey(span) {
    return [span.res, span.t0, span.t1, this._config.entity_prefix, this._packs()].join("|");
  }

  /**
   * Loads the period that shows, when it is not there yet or when new statistics exist. The previous period stays
   * visible until the answer is there. A day has steps of five minutes; Home Assistant keeps those for about ten days,
   * so an older day has steps of an hour. A long period has steps of a day or a week, with energy in place of power.
   */
  _loadTraces() {
    const span = this._span();
    const { packs, list } = this._traceSensors();
    const key = this._traceKey(span);
    const fine = span.res === "5minute";
    // Home Assistant makes the statistics just after every step.
    const tick = span.current ? Math.floor((Date.now() - 30000) / (fine ? DYNAMIS_STEP_MS : DYNAMIS_HOUR_MS)) : 0;
    const known = this._past.get(key);
    if (known) this._trace = known;
    if (known && known.tick === tick) return;
    const want = `${key}|${tick}`;
    if (this._asked === want) return;
    this._asked = want;
    const energy = span.res === "day" || span.res === "week";
    const totals = energy ? Object.entries(DYNAMIS_CALENDAR).map(([name, [sensor]]) => [name, sensor]) : [];
    const ids = [...list, ...totals].map(([, sensor]) => this._id(sensor));
    // The first week of a year can start in the year before.
    const t0 = span.res === "week" ? this._midnight(this._monday(span.from)) : span.t0;
    const ask = (period) => this._statistics(ids, period, t0, span.t1, energy ? ["mean", "change"] : ["mean"]);
    Promise.all([ask(fine ? "hour" : span.res), fine ? ask("5minute") : null])
      .then(([rows, minutes]) => {
        const first = (r) => (r && r[ids[0]] && r[ids[0]].length ? dynamisMs(r[ids[0]][0].start) : Infinity);
        // The steps of five minutes count only when they cover the day as far back as the hours do.
        const five = first(minutes) < Infinity && first(minutes) < first(rows) + DYNAMIS_HOUR_MS;
        const res = fine ? (five ? "5minute" : "hour") : span.res;
        const data = this._traceData({ span, t0, res, packs, list, totals }, five ? minutes : rows);
        this._past.delete(key);
        this._past.set(key, { ...data, key, tick });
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

  /** Puts the statistics in one list per series, with one place for every step of the period. */
  _traceData({ span, t0, res, packs, list, totals }, result) {
    const step = { "5minute": DYNAMIS_STEP_MS, hour: DYNAMIS_HOUR_MS, day: DYNAMIS_DAY_MS, week: 7 * DYNAMIS_DAY_MS }[
      res
    ];
    const energy = res === "day" || res === "week";
    // A day can have 23 or 25 hours, so a period of days is a little shorter or longer than its steps.
    const count = energy ? Math.ceil((span.t1 - t0) / step - 0.1) : Math.round((span.t1 - t0) / step);
    const s = {};
    const fill = (name, sensor, value) => {
      s[name] = new Array(count).fill(null);
      for (const row of result[this._id(sensor)] || []) {
        const at = (dynamisMs(row.start) - t0) / step;
        const i = energy ? Math.round(at) : Math.floor(at);
        const v = value(row);
        if (i >= 0 && i < count && Number.isFinite(v)) s[name][i] = v;
      }
    };
    for (const [name, sensor] of list) fill(name, sensor, (row) => row.mean);
    // `solar` is the power, so the energy has a name of its own.
    for (const [name, sensor] of totals) {
      const to = name === "solar" ? "solar_kwh" : name;
      fill(to, sensor, (row) => Math.max(0, row.change * DYNAMIS_CALENDAR[name][2]));
    }
    const each = (fn) => Array.from({ length: count }, (_, i) => fn(i));
    // The battery reports charging as a negative power. In the chart, charging goes up.
    s.power = s.battery.map((v) => (v === null ? null : -v));
    if (energy) s.used = s.discharged.map((v) => (v === null ? null : -v));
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
    if (energy) this._splitSolar(s, inputs, count);
    const shown = [s.power, s.solar, s.soc, s.cell_low, ...packs.map((i) => s[`temp_${i}`])];
    let last = -1;
    for (let i = count - 1; i >= 0 && last < 0; i -= 1) if (shown.some((v) => v[i] !== null)) last = i;
    return {
      span,
      t0,
      t1: t0 + count * step,
      step,
      res,
      energy,
      count,
      packs,
      inputs,
      s,
      last,
    };
  }

  /**
   * Divides the energy of the sun over the inputs. The battery has no energy per input, so the average power of an
   * input decides its part. `mppt_top_<n>` and `mppt_base_<n>` are the ends of its part of the bar.
   */
  _splitSolar(s, inputs, count) {
    const below = new Array(count).fill(0);
    const sum = below.map((_, i) => inputs.reduce((a, n) => a + (s[`mppt_${n}`][i] || 0), 0));
    for (const n of inputs) {
      const part = s[`mppt_${n}`].map((v, i) =>
        sum[i] > 0 && s.solar_kwh[i] !== null ? (s.solar_kwh[i] * (v || 0)) / sum[i] : null,
      );
      s[`mppt_kwh_${n}`] = part;
      s[`mppt_base_${n}`] = [...below];
      part.forEach((v, i) => (below[i] += v || 0));
      s[`mppt_top_${n}`] = part.map((v, i) => (v === null ? null : below[i]));
    }
  }
}
