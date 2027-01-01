// Today and yesterday from the statistics of Home Assistant: the charge of each hour for the street, the energy of each
// hour, the highest power of a solar input, the performance of the panels, and the lines of the wall display. Mixed into
// DynamisCard (see card/assemble.js).

class DynamisCardToday {
  /**
   * Reads the statistics of five minutes since the midnight of yesterday, once for every five minutes. The last answer
   * stays until the next one is there. Without statistics, the Dashboard has no houses of the past and no bars.
   */
  _loadToday() {
    const now = this._ymd(new Date());
    const [before, start, end] = [-1, 0, 1].map((n) => this._midnight(this._addDays(now, n)));
    // Home Assistant makes the statistics just after every step.
    const wall = this._isWall();
    const packs = wall ? this._packs() : [];
    const step = Math.floor((Date.now() - 10000) / DYNAMIS_STEP_MS);
    const key = [start, step, this._config.entity_prefix, wall, packs].join("|");
    if (this._now24 && this._now24.start !== start) this._now24 = null;
    if (this._askedToday === key) return;
    this._askedToday = key;
    const names = {
      into: "battery_charging_total_kwh",
      out: "battery_discharging_total_kwh",
      soc: "battery_soc_high_precision",
      whole: "battery_soc_total",
      sun: "solar_panels_performance",
      // The lines of the wall display.
      ...(wall && {
        power: "battery_power",
        pv: "pv_output",
        acIn: "ac_input",
        acOut: "ac_output",
        heat: "transformer_temperature",
      }),
      ...Object.fromEntries(
        packs.flatMap((i) => [[`volt_${i}`, this._packName(i, "voltage")], [`amps_${i}`, this._packName(i, "current")]]),
      ), // prettier-ignore
    };
    const inputs = [1, 2, 3, 4].map((n) => this._id(`mppt_${n}_power`));
    const ids = [...Object.values(names).map((n) => this._id(n)), ...inputs];
    this._statistics(ids, "5minute", before, end, ["change", "max", "mean"])
      .then((rows) => {
        if (this._askedToday !== key) return;
        this._now24 = this._todayData(rows || {}, names, inputs, { before, start, end });
        this._update();
      })
      // The next step of five minutes tries again.
      .catch(() => {});
  }

  _todayData(rows, names, inputs, { before, start, end }) {
    const of = (name) =>
      ((names[name] && rows[this._id(names[name])]) || [])
        .map((row) => ({ ...row, t: dynamisMs(row.start) }))
        .sort((a, b) => a.t - b.t);
    // A day can have 23 or 25 hours.
    const count = Math.round((end - start) / DYNAMIS_HOUR_MS);
    const energy = (name) => {
      const list = new Array(count).fill(0);
      for (const { t, change } of of(name)) {
        const k = Math.floor((t - start) / DYNAMIS_HOUR_MS);
        if (k >= 0 && k < count && Number.isFinite(change)) list[k] += Math.max(0, change);
      }
      return list;
    };
    const known = (list) => list.filter((row) => Number.isFinite(row.mean));
    const precise = known(of("soc"));
    const charge = precise.length ? precise : known(of("whole"));
    /** The average charge of each hour on the clock, or null without data. */
    const hours = (from, to) => {
      const [sum, n] = [new Array(24).fill(0), new Array(24).fill(0)];
      const clock = new Map();
      for (const { t, mean } of charge) {
        if (t < from || t >= to) continue;
        // A quarter, because some time zones differ half an hour.
        const k = Math.floor(t / (3 * DYNAMIS_STEP_MS));
        if (!clock.has(k)) clock.set(k, this._parts(new Date(t)).hour);
        sum[clock.get(k)] += mean;
        n[clock.get(k)] += 1;
      }
      return sum.map((v, k) => (n[k] ? v / n[k] : null));
    };
    const sun = known(of("sun"));
    const best = inputs.flatMap((id) =>
      (rows[id] || []).filter((row) => dynamisMs(row.start) >= start).map((row) => row.max || 0),
    );
    /** The averages of a day as points: the part of the day that is over, from 0 to 1, and the value. */
    const line = (list, from = start, to = end) =>
      list
        .filter((row) => row.t >= from && row.t < to)
        .map(({ t, mean }) => [(t + DYNAMIS_STEP_MS / 2 - from) / (to - from), mean]);
    const [power, ...others] = ["power", "pv", "acIn", "acOut"].map((name) => known(of(name)));
    const maps = others.map((list) => new Map(list.map((row) => [row.t, row.mean])));
    // The conversion loss is what goes in and does not come out. Its own sensor is off by default.
    const loss = power
      .filter(({ t }) => maps.every((map) => map.has(t)))
      .map(({ t, mean }) => {
        const [pv, acIn, acOut] = maps.map((map) => map.get(t));
        return { t, mean: Math.max(0, pv + acIn + mean - acOut) };
      });
    /** The sum of the values of all packs at each step, where all of them have a value. */
    const packs = Object.keys(names).filter((name) => name.startsWith("volt_")).length;
    const sum = (field) => {
      const lists = Object.keys(names)
        .filter((name) => name.startsWith(`${field}_`))
        .map((name) => new Map(known(of(name)).map((row) => [row.t, row.mean])));
      if (!lists.length) return [];
      return [...lists[0].keys()]
        .filter((t) => lists.every((map) => map.has(t)))
        .map((t) => ({ t, mean: lists.reduce((a, map) => a + map.get(t), 0) }));
    };
    return {
      start,
      lines: {
        soc: line(charge),
        old: line(charge, before, start),
        power: line(power).map(([t, v]) => [t, Math.abs(v)]),
        volt: line(sum("volt")),
        amps: line(sum("amps")).map(([t, v]) => [t, Math.abs(v) / packs]),
        loss: line(loss),
        heat: line(known(of("heat"))),
      },
      /** Whether a solar input gave power since yesterday. */
      gave: inputs.map((id) => (rows[id] || []).some((row) => row.max >= DYNAMIS_IDLE_W)),
      into: energy("into"),
      out: energy("out"),
      soc: hours(start, end),
      socYesterday: hours(before, start),
      best: best.reduce((a, b) => Math.max(a, b), 0),
      /** The charge of yesterday at the same time on the clock, or null. */
      sameTime: (now) => {
        const t = before + (now - start);
        const row = charge.find((x) => x.t <= t && t < x.t + DYNAMIS_STEP_MS && x.t < start);
        return row ? row.mean : null;
      },
      /** The performance of the panels in the last ten minutes, or null when the last statistics are older. */
      performance: (now) => {
        const last = sun.filter((x) => x.t >= now - 4 * DYNAMIS_STEP_MS).slice(-2);
        return last.length ? last.reduce((a, x) => a + x.mean, 0) / last.length : null;
      },
    };
  }
}
