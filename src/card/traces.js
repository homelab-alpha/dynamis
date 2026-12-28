// The traces: a tile for every chart, below each other on one time axis, with one cursor and one zoom. Mixed into
// DynamisCard (see card/assemble.js).

class DynamisCardTraces {
  /** The key of a small value: a line with its dashes. With `box` it is a block while the chart has bars. */
  _legendKey(x) {
    const dash = x.dash ? ` stroke-dasharray="${x.dash}"` : "";
    return (
      `<svg class="lk-i${x.box ? " bx" : ""}" viewBox="0 0 20 10" aria-hidden="true" style="--c:var(--${x.c})">` +
      `<path d="M1 5H19"${dash}/>${x.box ? `<rect x="5" width="10" height="10" rx="3"/>` : ""}</svg>`
    );
  }

  /** The name of a value in words, for a screen reader. */
  _legendName(x, i) {
    return x.name || this._t(x.state ? x.state(i).t : x.t);
  }

  /** The values above a chart: the large ones with their name in color, the small ones with a key, and the time. */
  _tileHead(c, mode) {
    const time = `<span class="wh"></span>`;
    if (!this._config.show_legend) return `<header><h3 class="vn">${this._th(c.title)}</h3>${time}</header>`;
    // The name of the only value is the heading. Names that change, or two of them, get a heading that is only read.
    const compact = mode === "compact";
    // A wall display has little height, so there all values stand on one line.
    const inline = c.inline || this._big;
    const own = c.values.length === 1 && !c.values[0].state;
    const large = c.values
      .map((x) => {
        const tag = own ? "h3" : "p";
        const name = `<${tag} class="vn"${x.c ? ` style="color:var(--${x.c})"` : ""}>${x.t ? this._th(x.t) : ""}</${tag}>`;
        return `<div class="va">${name}${x.get ? `<p class="vv"><b></b> <span>${c.unit}</span></p>` : ""}</div>`;
      })
      .join("");
    const small = c.small
      .map((x) => {
        const full = x.name || this._t(x.t);
        const name =
          compact && x.short !== undefined
            ? `<span class="sr">${dynamisEsc(full)}</span><span aria-hidden="true">${x.short}</span>`
            : `<span class="nm">${dynamisEsc(full)}</span>`;
        return `<span class="lg">${this._legendKey(x)}${name}<b></b>${x.unit ? ` <span>${x.unit}</span>` : ""}</span>`;
      })
      .join("");
    const list = small ? `<div class="lgs">${small}${c.after ? `<span class="lg">${c.after}</span>` : ""}</div>` : "";
    return (
      `${own ? "" : `<h3 class="sr">${this._th(c.title)}</h3>`}<header>${large}${inline ? list : ""}${time}` +
      `</header>${inline ? "" : list}`
    );
  }

  /**
   * The frame of the traces: a tile with the values and the chart, one for each chart. `_drawTraces` fills it, so it
   * changes only with the packs, the inputs, and the language.
   */
  _tracesHtml() {
    const d = this._trace || this._emptyTrace();
    const { mode } = this._el.root.dataset;
    const charts = this._charts(d, "line").map(
      (c) =>
        `<section class="tc">${this._tileHead(c, mode)}<div class="cv" data-chart="${c.id}" data-keep></div></section>`,
    );
    return (
      `<div class="traces"><div class="tm"><span class="cap" id="when"></span><span class="note" id="tnote" ` +
      `role="status"></span></div>` +
      `<div class="plot" id="plot" tabindex="0" role="group" aria-label="${this._th("traces_name")}" ` +
      `aria-describedby="thelp">${charts.join("")}</div>${this._zoomHtml()}` +
      `<p class="sr" id="thelp">${this._th("traces_help")}</p><p class="sr" id="say" aria-live="polite"></p></div>`
    );
  }

  /** The frame of the period without values, for the time until the first answer. */
  _emptyTrace() {
    const span = this._span();
    return this._traceData(span, this._step(span), this._traceSensors(), {});
  }

  /**
   * Round steps for the vertical axis: the values of the lines and their decimals. The axis never has more decimals than
   * the values of its chart (`dec`).
   */
  _ticks(lo, hi, most, dec) {
    const rough = (hi - lo) / Math.max(1, most - 1);
    const mag = 10 ** Math.floor(Math.log10(rough));
    const fits = (n) => n * mag >= rough * (1 - 1e-9) && Number.isInteger(Number((n * mag * 10 ** dec).toFixed(6)));
    const step = ([1, 2, 2.5, 5, 10].find(fits) || 10 ** -dec / mag) * mag;
    const ticks = [];
    for (let i = Math.floor(lo / step + 1e-9); i <= Math.ceil(hi / step - 1e-9); i += 1) {
      ticks.push(Number((i * step).toFixed(6)));
    }
    const text = String(Number(step.toFixed(6)));
    return { ticks, dec: text.includes(".") ? text.split(".")[1].length : 0 };
  }

  /** The vertical axis of a chart, from the values that are in view. */
  _axis(chart, i0, i1, height) {
    const most = dynamisClamp(Math.floor(height / (34 * this._k)), 2, 5) + 1;
    if (chart.fixed) return { ticks: height > 110 * this._k ? [0, 25, 50, 75, 100] : [0, 50, 100], dec: 0 };
    const all = [...chart.lines, ...chart.bars, ...chart.areas].map((x) => x.v);
    if (chart.band) all.push(chart.band.low, chart.band.high);
    const seen = all.flatMap((v) => v.slice(i0, i1 + 1)).filter((v) => v !== null);
    let [lo, hi] = seen.length ? [Math.min(...seen), Math.max(...seen)] : chart.min || [0, chart.span];
    if (chart.min) {
      lo = Math.min(lo, chart.min[0]);
      hi = Math.max(hi, chart.min[1]);
    }
    const short = (chart.span || 0) - (hi - lo);
    if (short > 0) {
      lo -= short / 2;
      hi += short / 2;
    }
    return this._ticks(lo, hi, most, chart.dec);
  }

  /** The time under the axis: the hour, with the minutes and AM or PM as the options say. */
  _axisTime(t, minutes) {
    const { axis_am_pm: half, axis_minutes: always } = this._config;
    const long = minutes || always;
    const text = long ? this._time(new Date(t)) : this._date("hour", new Date(t), { hour: "2-digit" });
    // "2 PM" without AM or PM; a language can write a word such as "uur" or "Uhr" next to the hour.
    if (half && this._hour12() !== false) return text;
    return (long ? /\d+\D\d+/ : /\d+/).exec(text)?.[0] || text;
  }

  /**
   * The marks of the time axis for the part that shows: `t`, where a line of the grid can stand, `at`, the place of the
   * name when that differs, and the name.
   */
  _timeMarks(d, v0, v1, pw) {
    const px = pw / (v1 - v0);
    const days = (v1 - v0) / DYNAMIS_DAY_MS;
    const wide = (text) => (text.length * 7 + 14) * this._k;
    const seen = (list) => list.filter((m) => m.at >= v0 && m.at <= v1);
    if (days <= 1.5 && !d.energy) return this._hourMarks(d, v0, v1, px, wide);
    if (d.res === "month") return seen(this._stepMarks(d, px, wide, [{ month: "long" }, { month: "short" }]));
    if (d.res === "week" && days <= 62) return seen(this._stepMarks(d, px, wide));
    const first = this._ymd(new Date(v0));
    // The end of the period is the start of the next day, which has no name.
    const end = this._key(this._ymd(new Date(v1 - 1)));
    const marks = [];
    if (days > 125) {
      const each = [1, 2, 3].find((n) => n * 30 * DYNAMIS_DAY_MS * px >= wide("Mmm")) || 6;
      for (let p = { ...first, d: 1 }; this._key(p) <= end; p = this._addDays({ ...p, m: p.m + 1 }, 0)) {
        const t = this._midnight(p);
        const text = p.m % each ? "" : this._dayText("ms", { month: "short" }, p);
        marks.push({ t, at: t + 15 * DYNAMIS_DAY_MS, text });
      }
      return seen(marks);
    }
    if (days > 62) {
      // The date of a Monday. A name stands below its day, or in the middle of its week.
      const from = this._monday(d.span.from);
      const text = (p) => this._dayText("md", { month: "short", day: "numeric" }, p);
      const each = [1, 2, 4].find((n) => n * 7 * DYNAMIS_DAY_MS * px >= wide(text(from))) || 8;
      const half = (d.res === "week" ? 3.5 : d.energy ? 0.5 : 0) * DYNAMIS_DAY_MS;
      for (let p = from, n = 0; this._key(p) <= end; p = this._addDays(p, 7), n += 1) {
        const t = this._midnight(p);
        marks.push({ t, at: t + half, text: n % each ? "" : text(p) });
      }
      return seen(marks);
    }
    const week = days <= 10;
    const text = (p) =>
      this._dayText(week ? "wdd" : "d", week ? { weekday: "short", day: "numeric" } : { day: "numeric" }, p);
    const need = wide(text(first));
    const each = [1, 2, 3, 5, 7, 10].find((n) => n * DYNAMIS_DAY_MS * px >= need) || 14;
    for (let p = first; this._key(p) <= end; p = this._addDays(p, 1)) {
      const t = this._midnight(p);
      const at = week || d.energy ? (t + this._midnight(this._addDays(p, 1))) / 2 : t;
      if (this._daysBetween(d.span.from, p) % each === 0) marks.push({ t, at, text: text(p) });
    }
    return seen(marks);
  }

  /** The hours, or parts of an hour. In a longer period, midnight has the name of its day. */
  _hourMarks(d, v0, v1, px, wide) {
    const marks = [];
    const t0 = d.starts[0];
    const long = d.span.days > 1;
    const day = (t) => this._dayText("wdd", { weekday: "short", day: "numeric" }, this._ymd(new Date(t)));
    const room = long ? wide(day(v0)) : 0;
    const fits = (list, minutes) =>
      list.find((h) => {
        const need = wide(this._axisTime(t0 + 22 * DYNAMIS_HOUR_MS, minutes));
        return h * DYNAMIS_HOUR_MS * px >= Math.max(need, room);
      });
    const zoomed = v1 - v0 <= 12 * DYNAMIS_HOUR_MS;
    const part = zoomed && fits([1 / 60, 1 / 30, 1 / 12, 1 / 6, 1 / 4, 1 / 2], true);
    const hours = part || fits(zoomed ? [1, 2, 3, 4, 6, 12] : [2, 3, 4, 6, 12], false) || 24;
    // Every hour has a line, also without a name.
    const step = Math.min(1, hours) * DYNAMIS_HOUR_MS;
    const every = Math.round(hours / Math.min(1, hours));
    for (let n = Math.ceil((v0 - t0) / step - 1e-9); t0 + n * step <= v1; n += 1) {
      const t = t0 + n * step;
      const p = this._ymd(new Date(t));
      const name = long && t === this._midnight(p) ? day(t) : this._axisTime(t, !!part);
      marks.push({ t, text: n % every ? "" : name });
    }
    return marks;
  }

  /** A name in the middle of every step: a month, in the longest form that fits, or the days of a week. */
  _stepMarks(d, px, wide, forms) {
    const room = ((d.starts[d.count] - d.starts[0]) / d.count) * px;
    const name = (i, form) => {
      const p = this._ymd(new Date(d.starts[i]));
      if (form) return this._dayText(`m${form.month}`, form, p);
      return `${p.d} – ${this._addDays(p, 6).d}`;
    };
    const names = (form) => d.starts.slice(0, -1).map((_, i) => name(i, form));
    const longest = (list) => Math.max(...list.map(wide));
    const list = forms ? forms.map(names).find((l) => longest(l) <= room) || names(forms[forms.length - 1]) : names();
    const each = Math.max(1, Math.ceil(longest(list) / room));
    return list.map((text, i) => ({
      t: d.starts[i],
      at: (d.starts[i] + d.starts[i + 1]) / 2,
      text: i % each ? "" : text,
    }));
  }

  /** The scales of the time axis for the part that shows. */
  _timeScale(d, ml, pw) {
    const { starts, count } = d;
    const [t0, t1] = [starts[0], starts[count]];
    const z = this._zoom || { a: 0, b: 1 };
    const [v0, v1] = [t0 + z.a * (t1 - t0), t0 + z.b * (t1 - t0)];
    const at = (t) => ml + ((t - v0) / (v1 - v0)) * pw;
    return {
      starts,
      v0,
      v1,
      at,
      ml,
      pw,
      x0: (i) => at(starts[i]),
      x1: (i) => at(starts[i + 1]),
      x: (i) => at((starts[i] + starts[i + 1]) / 2),
      // One step more on both sides, so a line goes on to the edge.
      i0: Math.max(0, this._stepOf(starts, v0) - 1),
      i1: Math.min(count - 1, this._stepOf(starts, v1) + 1),
    };
  }

  /** Draws the charts of the period in `_trace`. Only a chart that changed is replaced. */
  _drawTraces() {
    const plot = this._el.main.querySelector("#plot");
    if (!plot) return;
    const d = this._trace || this._emptyTrace();
    const prev = this._drawn;
    if (prev && prev.key !== d.key) {
      // Another period starts without zoom and without a chosen moment; other steps keep the zoom.
      if (prev.span.t0 !== d.span.t0 || prev.span.t1 !== d.span.t1) this._zoom = null;
      this._pin = this._at = null;
    }
    this._drawn = d;
    const cfg = this._config;
    const k = this._k;
    const mode = this._el.root.dataset.mode;
    const W = Math.max(200, plot.querySelector(".cv").clientWidth || Math.floor(this._room - 28 * k));
    // All charts have the same height. It grows with the width, because a wide and low chart hides the changes.
    // A wall display does not scroll, so there the heights are fixed. The mode kiosk fits on 1080 pixels.
    const wide = W / k;
    const size =
      k *
      (cfg.kiosk || mode === "kiosk"
        ? { compact: 72, regular: 90, large: 62, kiosk: 49 }[mode]
        : dynamisClamp(wide * 0.13, 112, 236));
    let charts = this._charts(d, "line");
    const range = this._timeScale(d, 0, W);
    const axes = charts.map((c, n) => this._axis(c, range.i0, range.i1, size));
    // The values of the axis have their own room, the same in all charts, so one moment is at one place in all of them.
    const longest = Math.max(...axes.flatMap((a) => a.ticks.map((t) => this._num(t, a.dec).length)));
    const ml = Math.ceil((longest * 6.6 + 8) * k);
    const pw = W - ml - Math.ceil(9 * k);
    const scale = this._timeScale(d, ml, pw);
    const { at, v0, v1 } = scale;
    // Bars that would be too thin become a line. After zooming in there can be room for them.
    const pitch = (pw * (d.starts[d.count] - d.starts[0])) / d.count / (v1 - v0);
    const bars = (this._ui.chart_style || cfg.chart_style) === "bars" && pitch >= DYNAMIS_BAR_PX;
    if (bars) charts = this._charts(d, "bars");
    plot.dataset.style = bars ? "bars" : "line";
    const marks = this._timeMarks(d, v0, v1, pw);
    // In steps of a day or longer, the line of now stands in the middle of the step of now, as in Kairos.
    const time = Date.now();
    const step = d.span.current ? this._stepOf(d.starts, time) : 0;
    const moment = d.energy ? (d.starts[step] + d.starts[step + 1]) / 2 : time;
    const now = d.span.current && moment >= v0 && moment <= v1 ? at(moment) : null;
    const marked = cfg.show_now_marker && d.span.current;
    this._geo = { W, ...scale, now: d.span.current ? at(moment) : null, seen: marked && now !== null, charts: [] };
    const thick = pitch < 1.2 ? 1.5 : pitch < DYNAMIS_BAR_PX ? 1.75 : 2.25;
    charts.forEach((c, n) => {
      const h = size;
      const axis = axes[n];
      // A kiosk has little room, so there only the first chart has the label of now, and only the last one has the times.
      const named = marked && (mode !== "kiosk" || n === 0);
      const timed = mode !== "kiosk" || n === charts.length - 1;
      const top = Math.ceil((named ? 28 : 10) * k);
      const bottom = top + h;
      const H = Math.ceil(bottom + (timed ? 22 : 6) * k);
      const { ticks } = axis;
      const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
      const y = (v) => bottom - ((v - lo) / (hi - lo)) * h;
      const zero = y(dynamisClamp(0, lo, hi));
      const all = { ...scale, y, zero, top, bottom, H, k, now: this._geo.now, energy: d.energy };
      const ends = this._extremes(c.main, ...this._inView(scale));
      this._geo.charts.push({ ...all, id: `k${n}` });
      const right = ml + pw;
      const grid = ticks.map((t) => `<path class="grid" d="M${ml} ${y(t).toFixed(1)}H${right}"/>`).join("");
      const values = ticks
        .map(
          (t) =>
            `<text class="ax" x="${ml - 8 * k}" y="${(y(t) + 4 * k).toFixed(1)}" text-anchor="end">` +
            `${this._num(t, axis.dec)}</text>`,
        )
        .join("");
      // The line of a day that starts before the part that shows is outside the chart.
      const rules = cfg.show_hour_grid
        ? marks
            .filter((m) => m.t >= v0 && m.t <= v1)
            .map((m) => `<path class="grid v" d="M${at(m.t).toFixed(1)} ${top}V${bottom.toFixed(1)}"/>`)
            .join("")
        : "";
      const names = marks
        .filter((m) => m.text && timed)
        .map((m) => ({ ...m, x: at(m.at === undefined ? m.t : m.at), w: (m.text.length * 7 * k) / 2 }))
        .map(
          (m) =>
            `<text class="ax" x="${Math.min(m.x, W - m.w).toFixed(1)}" y="${(bottom + 17 * k).toFixed(1)}" ` +
            `text-anchor="middle">${dynamisEsc(m.text)}</text>`,
        )
        .join("");
      const { defs, html } = this._marks(c, all, `k${n}`);
      const dots = this._dots(c).map(() => `<circle class="dot" r="${5 * k}"/>`);
      const svg =
        `<svg class="c${c.bars.length ? " bars" : ""}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ` +
        `aria-hidden="true" style="--lw:${thick}px"><defs>${defs}</defs>${grid}${rules}` +
        `<rect class="lit" y="${top - 8 * k}" height="${(h + 8 * k).toFixed(1)}" rx="2"/>${html}<g class="hi"></g>` +
        `${this._averageLine(c, all)}` +
        `${lo < 0 ? `<path class="zero" d="M${ml} ${zero.toFixed(1)}H${right}"/>` : ""}` +
        `${now === null || !marked ? "" : this._nowMark(now, top, bottom, named, ml, right)}` +
        `<path class="cur" d="M0 ${top - 8 * k}V${bottom.toFixed(1)}"/>${values}${names}` +
        `${this._extremeLabels(c, ends, all)}<rect class="sel" x="0" y="${top}" width="0" height="${h.toFixed(1)}"/>` +
        `<g class="ds">${dots.join("")}</g></svg>`;
      if (this._html[`c_${n}`] === svg) return;
      this._html[`c_${n}`] = svg;
      dynamisPatch(plot.querySelector(`[data-chart="${c.id}"]`), svg);
    });
    this._series = charts;
    const other = !!this._trace && d.key !== this._traceKey(this._span());
    const wrong = this._failed && (!this._trace || other);
    const wait = !this._trace && !this._failed;
    const none = this._trace && d.last < 0;
    const note = wrong ? "tr_failed" : wait ? "st_loading" : none ? "tr_none" : "";
    const el = this._el.main.querySelector("#tnote");
    const said = note ? this._t(note) : "";
    if (el.textContent !== said) el.textContent = said;
    // While another period loads, the previous one stays, but dimmed.
    plot.classList.toggle("busy", other);
    this._syncZoom();
    this._showAt();
  }

  /** The present moment, as in Kairos: a thin line with a label on top. */
  _nowMark(x, top, bottom, named, left, right) {
    const k = this._k;
    const line = `<path class="nowline" d="M${x.toFixed(1)} ${(top - 8 * k).toFixed(1)}V${bottom.toFixed(1)}"/>`;
    if (!named) return line;
    const text = this._t("now");
    const w = (text.length * 6.8 + 18) * k;
    const at = dynamisClamp(x - w / 2, left, right - w);
    return (
      `${line}<rect class="nowpill" x="${at.toFixed(1)}" y="${top - 26 * k}" width="${w.toFixed(1)}" ` +
      `height="${18 * k}" rx="${9 * k}"/><text class="nowtxt" x="${(at + w / 2).toFixed(1)}" y="${top - 13 * k}" ` +
      `text-anchor="middle">${dynamisEsc(text)}</text>`
    );
  }

  /** The time of a step, with its day when the period is longer than a day; a day, a week, or a month of energy. */
  _stepText(i, d = this._drawn) {
    const [from, to] = [new Date(d.starts[i]), new Date(d.starts[i + 1])];
    const day = (p) => this._dayText("wdm", { weekday: "short", month: "short", day: "numeric" }, p);
    const p = this._ymd(from);
    if (d.res === "day") return day(p);
    if (d.res === "month") return this._dayText("my", { month: "long", year: "numeric" }, p);
    if (d.res === "week") return this._dayText("range", { month: "short", day: "numeric" }, p, this._addDays(p, 6));
    const time = `${this._time(from)} – ${this._time(to)}`;
    return d.span.days === 1 ? time : `${day(p)}, ${time}`;
  }

  /** The time of a step in the corner of a tile: as short as the period allows. */
  _stepShort(i) {
    const d = this._drawn;
    const from = new Date(d.starts[i]);
    const p = this._ymd(from);
    if (d.res === "month") return this._dayText("mlong", { month: "long" }, p);
    if (d.energy || d.span.days === 1) return this._stepText(i);
    const day =
      d.span.days <= 14
        ? this._dayText("wd", { weekday: "short" }, p)
        : `${this._dayText("md", { month: "short", day: "numeric" }, p)},`;
    return `${day} ${this._time(from)}`;
  }

  /** The series that get a dot at the chosen moment, or at the latest one. */
  _dots(c) {
    if (c.bars.length) return [];
    const band = c.band ? [{ v: c.band.high, c: "green" }] : [];
    return [...c.areas, ...band, ...c.lines.filter((l) => !l.quiet)];
  }

  /** The number of a value above a chart, as text. */
  _legendValue(c, x, i) {
    const dec = x.dec === undefined ? c.dec : x.dec;
    const text = this._num(i < 0 ? null : x.get(i), dec);
    return x.to ? `${text} – ${this._num(i < 0 ? null : x.to(i), dec)}` : text;
  }

  /** The latest step with values. After zooming in, it is the last one that shows, so the values fit the chart. */
  _lastStep() {
    const { last } = this._drawn;
    const g = this._geo;
    if (!this._zoom || last < 0 || g.starts[last] < g.v1) return last;
    return Math.min(last, this._inView(g)[1]);
  }

  /** Shows the values of the chosen moment above the charts, or the latest values when no moment is chosen. */
  _showAt() {
    const d = this._drawn;
    const g = this._geo;
    if (!d || !g || !this._series) return;
    const main = this._el.main;
    const chosen = this._at !== null;
    const i = chosen ? this._at : this._lastStep();
    const { from, days } = d.span;
    const long = { weekday: "long", year: "numeric", month: "long", day: "numeric" };
    main.querySelector("#when").textContent = days === 1 ? this._dayText("full", long, from) : this._spanText(d.span);
    // The label of now tells the time of the latest values. Without it, the corner of the tile does.
    const live = d.span.current && !d.energy && i === d.last;
    const when = i < 0 ? "" : chosen || !live ? this._stepShort(i) : g.seen ? "" : this._t("now");
    // The step of this moment is not over: its dot stands at now, at the end of the line.
    const edge = i < d.last ? g.ml + g.pw : Infinity;
    const ends = !chosen && i >= 0 ? Math.min(g.x1(i), g.now === null ? Infinity : g.now, edge) : 0;
    const px = i < 0 ? -1 : chosen ? g.x(i) : ends;
    const seen = px >= g.ml - 0.5 && px <= g.ml + g.pw + 0.5;
    main.querySelectorAll(".tc").forEach((el, n) => {
      const c = this._series[n];
      el.querySelector(".wh").textContent = when;
      el.querySelectorAll(".va").forEach((va, j) => {
        const x = c.values[j];
        if (x.get) va.querySelector("b").textContent = this._legendValue(c, x, i);
        if (!x.state) return;
        const state = x.state(i);
        const name = va.querySelector(".vn");
        name.textContent = this._t(state.t);
        name.style.color = `var(--${state.c})`;
      });
      el.querySelectorAll(".lg b").forEach((b, j) => {
        b.textContent = this._legendValue(c, c.small[j], i);
      });
      const svg = el.querySelector("svg.c");
      svg.classList.toggle("on", chosen && seen);
      svg.classList.toggle("end", seen);
      this._showBar(svg, c, g.charts[n], chosen && seen ? i : -1);
      if (!seen) return;
      svg.querySelector(".cur").setAttribute("transform", `translate(${px.toFixed(1)} 0)`);
      const dots = this._dots(c);
      svg.querySelectorAll(".dot").forEach((dot, j) => {
        const v = dots[j].v[i];
        dot.style.display = v === null ? "none" : "";
        if (v === null) return;
        dot.setAttribute("cx", px.toFixed(1));
        dot.setAttribute("cy", g.charts[n].y(v).toFixed(1));
        dot.style.fill = `var(--${v < 0 && dots[j].down ? dots[j].down : dots[j].c})`;
      });
    });
  }

  /** The bars of the chosen step keep their color, on a light column. The other bars are paler. */
  _showBar(svg, c, g, i) {
    const group = svg.querySelector(".hi");
    const html = i < 0 ? "" : c.bars.map((b) => this._bars(b, { ...g, i0: i, i1: i })).join("");
    // A group in an SVG has no layout of its own, so this does not move the page.
    group.innerHTML = html;
    if (i < 0 || !c.bars.length) return;
    const col = svg.querySelector(".lit");
    col.setAttribute("x", (g.x0(i) - 2).toFixed(1));
    col.setAttribute("width", (g.x1(i) - g.x0(i) + 4).toFixed(1));
  }

  /** Chooses a moment; `pin` keeps it when the pointer leaves, and `say` reads it out. */
  _choose(i, pin, say) {
    this._at = i;
    this._pin = pin ? i : null;
    this._showAt();
    if (!say) return;
    const parts = this._series.map((c) =>
      [...c.values, ...c.small]
        .filter((x) => x.get && !x.still)
        .map((x) => `${this._legendName(x, i)} ${this._legendValue(c, x, i)} ${x.unit || c.unit}`)
        .join(", "),
    );
    this._el.main.querySelector("#say").textContent = `${this._stepText(i)}: ${parts.join(". ")}`;
  }
}
