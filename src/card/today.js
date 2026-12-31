// The energy of today in hours, and the highest power of a solar input, from the statistics of Home Assistant. Mixed into
// DynamisCard (see card/assemble.js).

class DynamisCardToday {
  /**
   * Reads the statistics of five minutes since midnight, once for every five minutes. The last answer stays until the
   * next one is there. Without statistics the Dashboard has no bars.
   */
  _loadToday() {
    const now = this._ymd(new Date());
    const start = this._midnight(now);
    const end = this._midnight(this._addDays(now, 1));
    // Home Assistant makes the statistics just after every step.
    const key = [start, Math.floor((Date.now() - 10000) / DYNAMIS_STEP_MS), this._config.entity_prefix].join("|");
    if (this._now24 && this._now24.start !== start) this._now24 = null;
    if (this._askedToday === key) return;
    this._askedToday = key;
    const inputs = [1, 2, 3, 4].map((n) => this._id(`mppt_${n}_power`));
    const [into, out] = ["battery_charging_total_kwh", "battery_discharging_total_kwh"].map((n) => this._id(n));
    this._statistics([into, out, ...inputs], "5minute", start, end, ["change", "max"])
      .then((rows) => {
        if (this._askedToday !== key) return;
        // A day can have 23 or 25 hours.
        const count = Math.round((end - start) / DYNAMIS_HOUR_MS);
        const hours = (id) => {
          const list = new Array(count).fill(0);
          for (const row of (rows && rows[id]) || []) {
            const k = Math.floor((dynamisMs(row.start) - start) / DYNAMIS_HOUR_MS);
            if (k >= 0 && k < count && Number.isFinite(row.change)) list[k] += Math.max(0, row.change);
          }
          return list;
        };
        const best = inputs.flatMap((id) => ((rows && rows[id]) || []).map((row) => row.max || 0));
        this._now24 = { start, into: hours(into), out: hours(out), best: best.reduce((a, b) => Math.max(a, b), 0) };
        this._update();
      })
      // The next step of five minutes tries again.
      .catch(() => {});
  }
}
