// The traces down to the seconds: after zooming in far, the part that shows gets short steps from the states of the
// history. The rest of the period keeps its own steps. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardDetail {
  /** Whether the history of Home Assistant still has every state of a period: up to two weeks, and not too long ago. */
  _hasDetail(d) {
    return !d.energy && d.span.days <= 14 && !this._onlyHours(d.span);
  }

  /** The part that shows, in milliseconds, as `[start, end]`. */
  _window({ span: { t0, t1 } }) {
    const z = this._zoom || { a: 0, b: 1 };
    return [t0 + z.a * (t1 - t0), t0 + z.b * (t1 - t0)];
  }

  /** The size of the short steps for the part that shows, in milliseconds, or 0 when the steps of the period fit. */
  _detailSize(d) {
    if (!this._zoom || !this._hasDetail(d)) return 0;
    const [v0, v1] = this._window(d);
    const level = DYNAMIS_DETAIL.find(([most]) => v1 - v0 <= most + 1);
    if (level) return level[1];
    // Less than six steps of the period would show too little.
    return v1 - v0 < 6 * DYNAMIS_STEPS_MS[d.res] ? DYNAMIS_MINUTE_MS : 0;
  }

  /** The period with the short steps in it, or the period itself while there are none. */
  _detailed(d) {
    const detail = this._detail;
    const past = this._past.get(d.key);
    if (!detail || !past || detail.key !== d.key) return d;
    const made = this._detailMade;
    if (made && made.of === d && made.detail === detail) return made.data;
    const data = {
      ...this._traceData(d.span, d.res, d.packs, past.rows, detail),
      key: d.key,
      loaded: d.loaded,
      detail: detail.size,
    };
    this._detailMade = { of: d, detail, data };
    return data;
  }

  /** The steps of the period with the short steps of `detail` in place of its own. */
  _detailStarts(starts, { from, to, size }) {
    const own = [];
    for (let t = from; t < to; t += size) own.push(t);
    return [...starts.filter((t) => t < from), ...own, to, ...starts.filter((t) => t > to)];
  }

  /**
   * Spreads a list of the period over the steps with `detail`. A short step has the value of its own states. Without
   * them it has the value of the step around it, or with `shared` its part of that step, for energy.
   */
  _spread(list, old, starts, { from, to, size, rows }, name, shared) {
    const own = !shared && rows[name];
    const now = Date.now();
    return starts.slice(0, -1).map((t, n) => {
      if (own && t >= from && t < to) return own[Math.round((t - from) / size)] ?? null;
      const i = this._stepOf(old, (t + starts[n + 1]) / 2);
      if (list[i] === null || t >= now) return null;
      return shared ? (list[i] * (starts[n + 1] - t)) / (old[i + 1] - old[i]) : list[i];
    });
  }

  /**
   * Asks for the states of the part that shows, with the same room on both sides, for the charts near the screen. It
   * waits until the zoom is at rest. While the present moment shows, the newest states follow every few seconds.
   */
  _askDetail(d) {
    clearTimeout(this._detailTimer);
    const size = d.key ? this._detailSize(d) : 0;
    if (!size) {
      this._detail = this._detailMade = null;
      this._detailAsked = "";
      return;
    }
    const { t0, t1 } = d.span;
    const [v0, v1] = this._window(d);
    const names = [
      ...new Set(
        this._shown()
          .filter((id) => this._near.has(id) && d.loaded.has(id))
          .flatMap((id) => this._chartSensors(id, d.packs)),
      ),
    ];
    const old = this._detail;
    const same = old && old.key === d.key && old.size === size && old.from <= v0 && old.to >= v1 ? old : null;
    const fresh = names.filter((name) => !same || same.rows[name] === undefined);
    const now = Date.now();
    const late = !!same && same.until < same.to && now - same.until >= Math.max(DYNAMIS_DETAIL_MS, size);
    if ((!fresh.length && !late) || now < this._pause) return;
    const room = v1 - v0;
    const from = same ? same.from : Math.max(t0, t0 + Math.floor((v0 - room - t0) / size) * size);
    const to = same ? same.to : Math.min(t1, t0 + Math.ceil((v1 + room - t0) / size) * size);
    const asked = [d.key, size, from, to, late ? "late" : "", ...fresh].join("|");
    if (this._detailAsked === asked) return;
    const read = () => this._readDetail({ key: d.key, size, from, to }, same, fresh, late, asked);
    this._detailTimer = setTimeout(read, same ? 0 : DYNAMIS_DETAIL_WAIT_MS);
  }

  _readDetail(part, same, fresh, late, asked) {
    this._detailAsked = asked;
    const { from, to, size } = part;
    const end = Math.min(Date.now(), to);
    const old = late ? Object.keys(same.rows) : [];
    // The last step was not over, so it is read again.
    const since = late ? from + Math.floor((same.until - from) / size) * size : from;
    const read = (names, start) =>
      names.length && end > start ? this._states(names, start, end, size) : Promise.resolve({});
    Promise.all([read(old, since), read(fresh, from)])
      .then(([tail, all]) => {
        if (this._detailAsked !== asked) return;
        this._detailAsked = "";
        const rows = same ? { ...same.rows } : {};
        const put = (name, answer, list) => {
          const states = answer[this._id(name)];
          // Without an answer the steps of the period stay. Null says that it was asked.
          if (!states || !states.length) return rows[name] === undefined ? (rows[name] = null) : undefined;
          for (const row of states) list[Math.round((row.start - from) / size)] = row.mean;
          rows[name] = list;
          return undefined;
        };
        old.forEach((name) => put(name, tail, rows[name] ? [...rows[name]] : []));
        fresh.forEach((name) => put(name, all, []));
        this._detail = { ...part, rows, until: late || !same ? end : same.until };
        this._update();
      })
      .catch(() => {
        if (this._detailAsked !== asked) return;
        this._detailAsked = "";
        this._pause = Date.now() + DYNAMIS_MINUTE_MS / 2;
      });
  }

  /** Lets go of the short steps, for another period or when the card goes away. */
  _dropDetail() {
    clearTimeout(this._detailTimer);
    this._detailTimer = null;
    this._detail = this._detailMade = null;
    this._detailAsked = "";
  }
}
