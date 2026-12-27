// Reads the past from the statistics of Home Assistant, for the traces. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardHistory {
  _statistics(ids, period, start, end) {
    if (!this._hass || typeof this._hass.callWS !== "function") return Promise.reject(new Error("No statistics"));
    return this._hass.callWS({
      type: "recorder/statistics_during_period",
      start_time: new Date(start).toISOString(),
      end_time: new Date(end).toISOString(),
      statistic_ids: ids,
      period,
      types: ["mean"],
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

  /**
   * Loads the period that shows, when it is not there yet or when new statistics exist. The previous period stays
   * visible until the answer is there. A day has steps of five minutes; Home Assistant keeps those for about ten days,
   * so an older day has steps of an hour, as a week and a month do.
   */
  _loadTraces() {
    const span = this._span();
    const { packs, list } = this._traceSensors();
    const key = [this._period(), span.t0, this._config.entity_prefix, packs].join("|");
    const fine = this._period() === "day";
    // Home Assistant makes the statistics just after every step.
    const tick = span.current ? Math.floor((Date.now() - 30000) / (fine ? DYNAMIS_STEP_MS : DYNAMIS_HOUR_MS)) : 0;
    const known = this._past.get(key);
    if (known && known.tick === tick) {
      this._trace = known;
      return;
    }
    if (known) this._trace = known;
    const want = `${key}|${tick}`;
    if (this._asked === want) return;
    this._asked = want;
    const ids = list.map(([, sensor]) => this._id(sensor));
    const ask = (period) => this._statistics(ids, period, span.t0, span.t1);
    Promise.all([ask("hour"), fine ? ask("5minute") : null])
      .then(([hours, minutes]) => {
        const first = (r) => (r && r[ids[0]] && r[ids[0]].length ? dynamisMs(r[ids[0]][0].start) : Infinity);
        // The steps of five minutes count only when they cover the day as far back as the hours do.
        const five = first(minutes) < Infinity && first(minutes) < first(hours) + DYNAMIS_HOUR_MS;
        const step = five ? DYNAMIS_STEP_MS : DYNAMIS_HOUR_MS;
        const data = this._traceData(span, step, packs, list, five ? minutes : hours);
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
  _traceData(span, step, packs, list, result) {
    const count = Math.round((span.t1 - span.t0) / step);
    const s = {};
    for (const [name, sensor] of list) {
      s[name] = new Array(count).fill(null);
      for (const row of result[this._id(sensor)] || []) {
        const i = Math.floor((dynamisMs(row.start) - span.t0) / step);
        if (i >= 0 && i < count && Number.isFinite(row.mean)) s[name][i] = row.mean;
      }
    }
    const each = (fn) => Array.from({ length: count }, (_, i) => fn(i));
    // The battery reports charging as a negative power. In the chart, charging goes up.
    s.power = s.battery.map((v) => (v === null ? null : -v));
    if (s.soc.every((v) => v === null)) s.soc = s.soc_total;
    const cells = packs.flatMap((i) => [s[`cell_${i}_1`], s[`cell_${i}_2`]]);
    const edge = (pick) => (i) => {
      const known = cells.map((c) => c[i]).filter((v) => v !== null);
      return known.length ? pick(...known) : null;
    };
    s.cell_low = each(edge(Math.min));
    s.cell_high = each(edge(Math.max));
    const shown = [s.power, s.solar, s.soc, s.cell_low, ...packs.map((i) => s[`temp_${i}`])];
    let last = -1;
    for (let i = count - 1; i >= 0 && last < 0; i -= 1) if (shown.some((v) => v[i] !== null)) last = i;
    return { span, step, count, packs, s, last };
  }
}
