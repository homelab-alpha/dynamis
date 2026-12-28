// The traces: lanes below each other, each with its values next to its chart, with one cursor. Every chart has its own zoom. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardTraces {
  /** The width of a chart: a lane without its padding and, next to the chart, its values. */
  _chartRoom() {
    const side = this._el.root.dataset.mode === "compact" ? 0 : 176;
    return Math.max(160, Math.floor(this._room - (28 + side) * this._k));
  }

  /** The style of the charts: `auto` takes bars as long as a bar is at least 3 pixels wide, and steps otherwise. */
  _chartStyle(count) {
    const style = this._ui.chart_style || this._config.chart_style;
    if (style !== "auto") return style;
    return this._chartRoom() / Math.max(1, count) >= 3 ? "bars" : "steps";
  }

  _legendName(x) {
    return x.name || this._t(x.t);
  }

  /** The key of a name: a block for a bar or an area, and a line with its dashes. */
  _legendKey(x) {
    if (!x.c) return "";
    const mark = x.box
      ? `<rect width="20" height="10" rx="2" style="fill:var(--${x.c})"/>`
      : `<path d="M1 5H19" style="stroke:var(--${x.c})"${x.dash ? ` stroke-dasharray="${x.dash}"` : ""}/>`;
    return `<svg class="lk-i" viewBox="0 0 20 10" aria-hidden="true">${mark}</svg>`;
  }

  /**
   * The frame of the traces: one lane per chart, with its values next to it. `_drawTraces` fills it, so it changes only
   * with the charts, the packs, and the language.
   */
  _tracesHtml() {
    const d = this._trace || this._emptyTrace();
    const lanes = this._charts(d, this._chartStyle(d.count)).map((c) => {
      const title = this._th(c.title);
      const more = c.more
        .map((x) => `<span class="lg">${this._legendKey(x)}${dynamisEsc(this._legendName(x))} <b></b></span>`)
        .join("");
      const peaks = c.peaks ? `<span class="pk"></span>` : "";
      return (
        `<section class="tc" data-lane="${c.id}"><div class="lh"><h3 class="la-n"><i class="la-d"></i>` +
        `<span class="la-t">${title}</span><span class="la-w"></span></h3>` +
        `<p class="la-v"><b></b> <span>${c.unit}</span></p>` +
        `${this._config.show_legend && (peaks || more) ? `<div class="la-x">${peaks}${more}</div>` : ""}</div>` +
        `<div class="lc"><div class="cv" data-chart="${c.id}" tabindex="0" role="group" aria-label="${title}" ` +
        `aria-describedby="thelp" data-keep></div>${this._zoomHtml(c.id, title)}</div></section>`
      );
    });
    return (
      `<div class="traces"><div class="tm"><span class="cap" id="when"></span><span class="note" id="tnote" ` +
      `role="status"></span></div><div class="plot" id="plot" role="group" ` +
      `aria-label="${this._th("traces_name")}">${lanes.join("")}</div>` +
      `<p class="sr" id="thelp">${this._th("traces_help")}</p><p class="sr" id="say" aria-live="polite"></p></div>`
    );
  }

  /** The frame of the period without values, for the time until the first answer. */
  _emptyTrace() {
    const span = this._span();
    return this._traceData(span, this._step(span), this._traceSensors(), {});
  }

  /** Round steps for the vertical axis: the values of the lines and their decimals. */
  _ticks(lo, hi, most) {
    const rough = (hi - lo) / Math.max(1, most - 1);
    const mag = 10 ** Math.floor(Math.log10(rough));
    const norm = rough / mag;
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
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
    return this._ticks(lo, hi, most);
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

  /** The marks of the time axis: hours, days, or months, whatever fits the part that shows. */
  _timeMarks(d, v0, v1, pw) {
    const px = pw / (v1 - v0);
    const marks = [];
    const wide = (text) => (text.length * 7 + 14) * this._k;
    if (v1 - v0 <= 36 * DYNAMIS_HOUR_MS && !d.energy) {
      const t0 = d.starts[0];
      const fits = (list, minutes) =>
        list.find((h) => h * DYNAMIS_HOUR_MS * px >= wide(this._axisTime(t0 + 22 * DYNAMIS_HOUR_MS, minutes)));
      const zoomed = v1 - v0 <= 12 * DYNAMIS_HOUR_MS;
      const part = zoomed && fits([1 / 4, 1 / 2], true);
      const hours = part || fits(zoomed ? [1, 2, 3, 4, 6, 12] : [2, 3, 4, 6, 12], false) || 24;
      // Every hour has a line, also without a label.
      const step = Math.min(1, hours) * DYNAMIS_HOUR_MS;
      const every = Math.round(hours / Math.min(1, hours));
      for (let n = Math.ceil((v0 - t0) / step - 1e-9); t0 + n * step <= v1; n += 1) {
        const t = t0 + n * step;
        marks.push({ t, text: n % every ? "" : this._axisTime(t, !!part) });
      }
      return marks;
    }
    const first = this._ymd(new Date(v0));
    const end = this._key(this._ymd(new Date(v1)));
    if (v1 - v0 > 62 * DYNAMIS_DAY_MS) {
      const each = [1, 2, 3].find((n) => n * 30 * DYNAMIS_DAY_MS * px >= wide("Mmm")) || 6;
      for (let p = { ...first, d: 1 }; this._key(p) <= end; p = this._addDays({ ...p, m: p.m + 1 }, 0)) {
        const t = this._midnight(p);
        const at = t + 15 * DYNAMIS_DAY_MS;
        const text = p.m % each ? "" : this._dayText("ms", { month: "short" }, p);
        if (t <= v1) marks.push({ t, at, text });
      }
      return marks.filter((x) => x.at >= v0 && x.at <= v1);
    }
    const week = v1 - v0 <= 10 * DYNAMIS_DAY_MS;
    const text = (p) =>
      this._dayText(week ? "wdd" : "d", week ? { weekday: "short", day: "numeric" } : { day: "numeric" }, p);
    const need = wide(text(first));
    const days = [1, 2, 3, 5, 7, 10].find((n) => n * DYNAMIS_DAY_MS * px >= need) || 14;
    for (let p = first; this._key(p) <= end; p = this._addDays(p, 1)) {
      const t = this._midnight(p);
      // The name of a day stands in the middle of that day when every day has one.
      const at = days === 1 ? (t + this._midnight(this._addDays(p, 1))) / 2 : t;
      if (this._daysBetween(d.span.from, p) % days === 0) marks.push({ t, at, text: text(p) });
    }
    return marks.filter((x) => x.at >= v0 && x.at <= v1);
  }

  /** The scales of the time axis for the part of the period that a chart shows. */
  _timeScale(d, id, ml, pw) {
    const { starts, count } = d;
    const [t0, t1] = [starts[0], starts[count]];
    const z = this._zoomOf(id);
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
      if (prev.span.t0 !== d.span.t0 || prev.span.t1 !== d.span.t1) this._zooms = {};
      this._pin = this._at = null;
    }
    this._drawn = d;
    const cfg = this._config;
    const k = this._k;
    const mode = this._el.root.dataset.mode;
    const charts = this._charts(d, this._chartStyle(d.count));
    // The first chart is the largest. On a kiosk all of them fit on a screen of 1080 pixels high.
    const [big, small] = { compact: [96, 56], regular: [112, 68], large: [104, 64] }[mode] || [78, 62];
    const W = this._chartRoom();
    const time = Date.now();
    const sizes = charts.map((c, n) => (n ? small : big) * k);
    const axes = charts.map((c, n) => {
      const { i0, i1 } = this._timeScale(d, c.id, 0, W);
      return this._axis(c, i0, i1, sizes[n]);
    });
    // The values of the axis have their own room, the same in all charts, so without zoom one moment is at one place.
    const longest = Math.max(...axes.flatMap((a) => a.ticks.map((t) => this._num(t, a.dec).length)));
    const pw = W - Math.ceil((longest * 7 + 6) * k);
    this._geo = { W, ml: 0, pw, charts: [] };
    charts.forEach((c, n) => {
      const h = sizes[n];
      const scale = this._timeScale(d, c.id, 0, pw);
      const { at, x, v0, v1 } = scale;
      const axis = axes[n];
      const marks = this._timeMarks(d, v0, v1, pw);
      const now = cfg.show_now_marker && d.span.current && time >= v0 && time <= v1 ? at(time) : null;
      // Room for the highest label of the vertical axis, which stands on its line.
      const top = Math.ceil(16 * k);
      const bottom = top + h;
      // Every chart has its own times. On a kiosk, that would not fit, so there only the last or a zoomed one has them.
      const timed = mode !== "kiosk" || n === charts.length - 1 || !!this._zooms[c.id];
      const H = Math.ceil(bottom + (timed ? 22 : 2) * k);
      const { ticks } = axis;
      const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
      const y = (v) => bottom - ((v - lo) / (hi - lo)) * h;
      const zero = y(dynamisClamp(0, lo, hi));
      const all = { ...scale, y, zero, top, bottom, H, k };
      const ends = this._extremes(c.main, ...this._inView(scale));
      this._geo.charts.push({ ...all, ends });
      const grid = ticks.map((t) => `<path class="grid" d="M0 ${y(t).toFixed(1)}H${W}"/>`).join("");
      const values = ticks
        .map(
          (t) =>
            `<text class="ax" x="${W}" y="${(y(t) - 4 * k).toFixed(1)}" text-anchor="end">` +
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
            `<text class="ax" x="${dynamisClamp(m.x, m.w, W - m.w).toFixed(1)}" y="${(bottom + 17 * k).toFixed(1)}" ` +
            `text-anchor="middle">${dynamisEsc(m.text)}</text>`,
        )
        .join("");
      const { defs, html } = this._marks(c, all, `k${n}`);
      const dots = this._dots(c).map((_, i) => `<circle class="dot" r="${4.5 * k}" data-i="${i}"/>`);
      const svg =
        `<svg class="c" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs>${defs}</defs>` +
        `${grid}${rules}${html}${this._averageLine(c, all)}` +
        `${lo < 0 ? `<path class="zero" d="M0 ${zero.toFixed(1)}H${W}"/>` : ""}` +
        `${now === null ? "" : `<path class="nowline" d="M${now.toFixed(1)} ${top}V${bottom.toFixed(1)}"/>`}` +
        `<rect class="cur" y="${top}" height="${h.toFixed(1)}"/>${values}${names}${this._extremeLabels(c, ends, all)}` +
        `<rect class="sel" x="0" y="${top}" width="0" height="${h.toFixed(1)}"/><g class="ds">${dots.join("")}</g></svg>`;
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

  /** The start of a step in a few letters, for the name of a lane. */
  _stepShort(i) {
    const d = this._drawn;
    const from = new Date(d.starts[i]);
    const p = this._ymd(from);
    if (d.res === "month") return this._dayText("ms", { month: "short" }, p);
    if (d.energy) return this._dayText("md", { month: "short", day: "numeric" }, p);
    return d.span.days === 1 ? this._time(from) : `${this._dayText("wd", { weekday: "short" }, p)} ${this._time(from)}`;
  }

  /** The series that get a dot at the chosen moment: only lines, because a bar or a step has its own width. */
  _dots(c) {
    const smooth = !c.steps && !c.bars.length && !(c.band && !c.band.edge);
    return smooth ? [...c.areas, ...c.lines] : [];
  }

  /** The number of a value in a lane, as text. */
  _laneValue(c, x, i) {
    return this._num(i < 0 ? null : x.get(i), x.dec === undefined ? c.dec : x.dec);
  }

  /** Shows the values of the chosen moment in the lanes, or the latest values when no moment is chosen. */
  _showAt() {
    const d = this._drawn;
    const g = this._geo;
    if (!d || !g || !this._series) return;
    const main = this._el.main;
    const chosen = this._at !== null;
    const i = chosen ? this._at : d.last;
    const when = main.querySelector("#when");
    const name = this._spanText(d.span);
    when.textContent = i < 0 ? name : `${name} · ${chosen ? "" : `${this._t("latest")} `}${this._stepText(i)}`;
    main.querySelectorAll(".tc").forEach((el, n) => {
      const c = this._series[n];
      const scale = g.charts[n];
      const lead = c.lead(i);
      el.querySelector(".la-t").textContent = this._t(lead.t);
      el.querySelector(".la-d").style.background = `var(--${lead.c})`;
      // The time stands in every lane, because the top of the card can be out of view.
      el.querySelector(".la-w").textContent = chosen ? this._stepShort(i) : "";
      el.querySelector(".la-v b").textContent = this._num(i < 0 ? null : lead.v, c.dec);
      el.querySelectorAll(".lg b").forEach((b, j) => {
        b.textContent = this._laneValue(c, c.more[j], i);
      });
      const peaks = el.querySelector(".pk");
      if (peaks) dynamisPatch(peaks, scale.ends.hi ? this._peaksHtml(c, scale.ends) : "");
      // The moment can be outside the part that a zoomed chart shows.
      const svg = el.querySelector("svg.c");
      const px = chosen ? scale.x(i) : -1;
      const on = px >= -0.5 && px <= g.pw + 0.5;
      svg.classList.toggle("on", on);
      if (!on) return;
      const least = 3 * this._k;
      const w = Math.max(least, scale.x1(i) - scale.x0(i));
      const cur = svg.querySelector(".cur");
      cur.setAttribute("x", dynamisClamp(px - w / 2, 0, g.pw - w).toFixed(1));
      cur.setAttribute("width", w.toFixed(1));
      const dots = this._dots(c);
      svg.querySelectorAll(".dot").forEach((dot, j) => {
        const v = dots[j].v[i];
        dot.style.display = v === null ? "none" : "";
        if (v === null) return;
        dot.setAttribute("cx", px.toFixed(1));
        dot.setAttribute("cy", scale.y(v).toFixed(1));
        dot.style.fill = `var(--${v < 0 && dots[j].down ? dots[j].down : dots[j].c})`;
      });
    });
  }

  /** The highest and the lowest value of the part that shows, with arrows that have a name for a screen reader. */
  _peaksHtml(c, ends) {
    return c
      .peaks(ends)
      .map(
        ([arrow, key, v]) =>
          `<span><i aria-hidden="true">${arrow}</i><span class="sr">${this._th(key)}</span> ${this._num(v, c.dec)}</span>`,
      )
      .join("");
  }

  /** Chooses a moment; `pin` keeps it when the pointer leaves, and `say` reads it out. */
  _choose(i, pin, say) {
    this._at = i;
    this._pin = pin ? i : null;
    this._showAt();
    if (!say) return;
    const parts = this._series.map((c) => {
      const lead = c.lead(i);
      return [
        `${this._t(lead.t)} ${this._num(lead.v, c.dec)} ${c.unit}`,
        ...c.more.map((x) => `${this._legendName(x)} ${this._laneValue(c, x, i)} ${x.unit || c.unit}`),
      ].join(", ");
    });
    this._el.main.querySelector("#say").textContent = `${this._stepText(i)}: ${parts.join(". ")}`;
  }
}
