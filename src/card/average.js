// The average power of the battery, for a calm time that remains. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardAverage {
  _newPower() {
    return { list: [], seen: 0, load: null, calc: null };
  }

  /**
   * Remembers the power of the last minutes as [time, watt]. The first time, the history of Home Assistant fills it.
   */
  _trackPower(watt) {
    const now = Date.now();
    if (now - this._power.seen > DYNAMIS_GAP_MS) {
      this._power = this._newPower();
      this._loadPower(now);
    }
    const p = this._power;
    p.seen = now;
    const last = p.list[p.list.length - 1];
    if (watt !== null && (!last || last[1] !== watt)) p.list.push([now, watt]);
    // One value from before the period stays, because it counts until the next one.
    while (p.list.length > 1 && p.list[1][0] <= now - DYNAMIS_AVERAGE_MS) p.list.shift();
  }

  /** Reads the power of the last minutes from the history. Without a history the card uses only what it sees itself. */
  _loadPower(now) {
    if (!this._hass || typeof this._hass.callWS !== "function") return;
    const id = this._id("battery_power");
    const load = {};
    this._power.load = load;
    this._hass
      .callWS({
        type: "history/history_during_period",
        start_time: new Date(now - DYNAMIS_AVERAGE_MS).toISOString(),
        end_time: new Date(now).toISOString(),
        entity_ids: [id],
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      })
      .then((result) => {
        const p = this._power;
        if (p.load !== load) return;
        const first = p.list.length ? p.list[0][0] : Infinity;
        const old = ((result && result[id]) || [])
          .map((x) => [x.lu * 1000, x.s === "" ? NaN : Number(x.s)])
          .filter(([t, w]) => t < first && Number.isFinite(t) && Number.isFinite(w));
        if (!old.length) return;
        p.list = [...old, ...p.list];
        p.calc = null;
        this._update();
      })
      .catch(() => {});
  }

  /**
   * Average power in the present direction: `watt`, and `ms`, the time that it covers. A change between charging and
   * discharging starts a new average.
   */
  _averagePower(now) {
    const list = this._power.list;
    const way = (w) => (this._flows(w) ? Math.sign(w) : 0);
    let i = list.length - 1;
    if (i < 0) return { watt: 0, ms: 0 };
    const last = list[i][1];
    while (i > 0 && way(list[i - 1][1]) === way(last)) i -= 1;
    const from = Math.max(list[i][0], now - DYNAMIS_AVERAGE_MS);
    let sum = 0;
    for (; i < list.length; i += 1) {
      const end = i + 1 < list.length ? list[i + 1][0] : now;
      sum += list[i][1] * Math.max(0, end - Math.max(from, list[i][0]));
    }
    return now > from ? { watt: Math.abs(sum / (now - from)), ms: now - from } : { watt: Math.abs(last), ms: 0 };
  }

  /**
   * The moment at which `kwh` is charged or used, with the average power. It is calculated again every five minutes,
   * every minute while the average is not complete, and at once when `key` changes.
   */
  _endAt(kwh, key) {
    const now = Date.now();
    const p = this._power;
    const wait = p.calc && p.calc.ms >= DYNAMIS_AVERAGE_MS ? DYNAMIS_AVERAGE_MS : 60000;
    // One second less, because the card renders at every full minute.
    if (!p.calc || p.calc.key !== key || now - p.calc.at >= wait - 1000) {
      const { watt, ms } = this._averagePower(now);
      p.calc = { key, at: now, ms, end: watt >= DYNAMIS_MIN_W ? now + (kwh / watt) * 3.6e9 : null };
    }
    return p.calc.end;
  }
}
