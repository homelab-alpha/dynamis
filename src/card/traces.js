// The traces: charts below each other with one cursor. Every chart has its own zoom. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardTraces {
  /** The style of the charts: `auto` takes bars as long as a bar is at least 3 pixels wide, as in Kairos. */
  _chartStyle(count) {
    const style = this._ui.chart_style || this._config.chart_style;
    if (style !== "auto") return style;
    return (this._room - 48 * this._k) / Math.max(1, count) >= 3 ? "bars" : "line";
  }

  _legendName(x) {
    return x.name || this._t(x.t);
  }

  /** The key of a name in the legend: a block for a bar or an area, and a line with its dashes. */
  _legendKey(x) {
    if (!x.c) return "";
    const mark = x.box
      ? `<rect width="20" height="10" rx="2" style="fill:var(--${x.c})"${x.soft ? ` fill-opacity=".45"` : ""}/>`
      : `<path d="M1 5H19" style="stroke:var(--${x.c})"${x.dash ? ` stroke-dasharray="${x.dash}"` : ""}/>`;
    return `<svg class="lk-i" viewBox="0 0 20 10" aria-hidden="true">${mark}</svg>`;
  }

  /** The frame of the traces. `_drawTraces` fills it, so it changes only with the charts, the packs, and the language. */
  _tracesHtml() {
    const d = this._trace || this._emptyTrace();
    const charts = this._charts(d, this._chartStyle(d.count)).map((c) => {
      const names = c.legend
        .map((x) => `<span class="lg">${this._legendKey(x)}${dynamisEsc(this._legendName(x))} <b></b></span>`)
        .join("");
      return (
        `<section class="tc"><header><h3 class="tt">${this._th(c.title)} <span class="tu">${c.unit}</span></h3>` +
        `${this._config.show_legend ? `<div class="lgs">${names}</div>` : ""}</header>` +
        `<div class="cv" data-chart="${c.id}" tabindex="0" role="group" aria-label="${this._th(c.title)}" ` +
        `aria-describedby="thelp" data-keep></div>${this._zoomHtml(c.id, this._th(c.title))}</section>`
      );
    });
    return (
      `<div class="traces"><div class="tm"><span class="cap" id="when"></span><span class="note" id="tnote" ` +
      `role="status"></span></div><div class="plot" id="plot" role="group" ` +
      `aria-label="${this._th("traces_name")}">${charts.join("")}` +
      `<div class="callout" id="callout" aria-hidden="true" data-keep></div></div>` +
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
    // Below each other, the first chart is the largest. On a kiosk all of them fit on a screen of 1080 pixels high.
    const [big, small] = { compact: [140, 88], regular: [180, 106], large: [140, 80] }[mode] || [112, 76];
    const sizes = charts.map((c, n) => (n ? small : big));
    const axes = charts.map((c, n) => {
      const { i0, i1 } = this._timeScale(d, c.id, 0, 1);
      return this._axis(c, i0, i1, sizes[n]);
    });
    const label = (a, t) => this._num(t, a.dec);
    // All charts have the same left edge, so without zoom one moment is at the same place in every chart.
    const longest = Math.max(...axes.flatMap((a) => a.ticks.map((t) => label(a, t).length)));
    const ml = Math.ceil((longest * 7 + 10) * k);
    // Half a label, so the last time stays under its line.
    const mr = Math.ceil(22 * k);
    const W = Math.max(200, Math.floor(this._room));
    const pw = W - ml - mr;
    const time = Date.now();
    this._geo = { W, ml, pw, charts: [] };
    charts.forEach((c, n) => {
      const h = sizes[n];
      const scale = this._timeScale(d, c.id, ml, pw);
      const { at, x, v0, v1 } = scale;
      const marks = this._timeMarks(d, v0, v1, pw);
      const now = cfg.show_now_marker && d.span.current && time >= v0 && time <= v1 ? at(time) : null;
      const top = Math.ceil((n === 0 && cfg.show_now_marker ? 30 : 8) * k);
      const bottom = top + h;
      // Every chart has its own times. On a kiosk, that would not fit, so there only the last or a zoomed one has them.
      const timed = mode !== "kiosk" || n === charts.length - 1 || !!this._zooms[c.id];
      const H = bottom + Math.ceil((timed ? 26 : 7) * k);
      const { ticks } = axes[n];
      const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
      const y = (v) => bottom - ((v - lo) / (hi - lo)) * h;
      this._geo.charts.push({ x, y, top, v0, v1 });
      const zero = y(dynamisClamp(0, lo, hi));
      const all = { ...scale, y, zero, top, bottom, H, k, now };
      const grid = ticks
        .map(
          (t) =>
            `<path class="grid" d="M${ml} ${y(t).toFixed(1)}H${ml + pw}"/>` +
            `<text class="ax" x="${ml - 6 * k}" y="${y(t).toFixed(1)}" dy=".34em" text-anchor="end">` +
            `${label(axes[n], t)}</text>`,
        )
        .join("");
      // The line of a day that starts before the part that shows is outside the chart.
      const rules = cfg.show_hour_grid
        ? marks
            .filter((m) => m.t >= v0 && m.t <= v1)
            .map((m) => `<path class="grid v" d="M${at(m.t).toFixed(1)} ${top}V${bottom}"/>`)
            .join("")
        : "";
      const names = timed
        ? marks
            .map((m) => ({ ...m, x: at(m.at === undefined ? m.t : m.at), w: (m.text.length * 7 * k) / 2 }))
            .map(
              (m) =>
                `<path class="axis" d="M${m.x.toFixed(1)} ${bottom}v${(m.text ? 4 : 3) * k}"/>` +
                (m.text
                  ? `<text class="ax" x="${dynamisClamp(m.x, m.w, W - m.w).toFixed(1)}" y="${bottom + 18 * k}" ` +
                    `text-anchor="middle">${dynamisEsc(m.text)}</text>`
                  : ""),
            )
            .join("")
        : "";
      const { defs, html } = this._marks(c, all, `k${n}`);
      const dots = this._dots(c).map((_, i) => `<circle class="dot" r="${4.5 * k}" data-i="${i}"/>`);
      const svg =
        `<svg class="c" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs>${defs}</defs>` +
        `${grid}${rules}${html}${this._averageLine(c, all)}` +
        `${lo < 0 ? `<path class="zero" d="M${ml} ${zero.toFixed(1)}H${ml + pw}"/>` : ""}` +
        `<path class="axis" d="M${ml} ${bottom}H${ml + pw}"/>${names}${this._nowMark(all, n === 0)}` +
        `${this._extremeLabels(c, all)}<rect class="sel" x="0" y="${top}" width="0" height="${h}"/>` +
        `<g class="cur"><path class="ru" d="M0 ${top}V${bottom}"/></g><g class="ds">${dots.join("")}</g></svg>`;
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

  /** The series that get a dot at the chosen moment. */
  _dots(c) {
    return [...c.areas, ...c.bars, ...c.lines];
  }

  /** The value of a name in the legend at a step, as text. */
  _legendValue(c, x, i) {
    return this._num(i < 0 ? null : x.get(i), x.dec === undefined ? c.dec : x.dec);
  }

  /** Shows the values of the chosen moment in the legends, or the latest values when no moment is chosen. */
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
    // The moment can be outside the part that a zoomed chart shows.
    const places = g.charts.map((c) => {
      const px = chosen ? c.x(i) : -1;
      return px >= g.ml - 0.5 && px <= g.ml + g.pw + 0.5 ? px : null;
    });
    main.querySelectorAll(".tc").forEach((el, n) => {
      const c = this._series[n];
      el.querySelectorAll(".lg b").forEach((b, j) => {
        b.textContent = this._legendValue(c, c.legend[j], i);
      });
      const svg = el.querySelector("svg.c");
      const px = places[n];
      svg.classList.toggle("on", px !== null);
      if (px === null) return;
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
    const n = Math.min(this._over ? this._over.n : 0, places.length - 1);
    this._showCallout(places[n] === null ? -1 : i, n, places[n]);
  }

  /** The values of the chart under the pointer, next to it; above a finger, because that hides what is below it. */
  _showCallout(i, n, px) {
    const el = this._el.main.querySelector("#callout");
    el.classList.toggle("on", i >= 0);
    if (i < 0) return;
    const c = this._series[n];
    const rows = c.legend.map((x) => [x, this._legendValue(c, x, i)]);
    const value =
      rows.length === 1
        ? `<div class="cl-p">${rows[0][1]} <span>${c.unit}</span></div>`
        : rows
            .map(
              ([x, v]) =>
                `<div class="cl-l">${this._legendKey(x)}${dynamisEsc(this._legendName(x))}<b>${v} ${c.unit}</b></div>`,
            )
            .join("");
    dynamisPatch(el, `<div class="cl-t">${dynamisEsc(this._stepText(i))}</div>${value}`);
    const plot = el.parentElement;
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    const section = plot.querySelectorAll(".tc .cv")[n];
    const top = section.offsetTop + this._geo.charts[n].top;
    const touch = this._over && this._over.touch;
    const y = this._over && this._over.y !== undefined ? this._over.y : top + h / 2;
    const above = touch && y - h - 28 >= 0;
    // Next to the line, on the other side when there is no room.
    const side = px + 14 + w <= this._geo.W ? px + 14 : px - 14 - w;
    const left = above ? dynamisClamp(px - w / 2, 0, this._geo.W - w) : Math.max(0, side);
    const down = above ? y - h - 28 : dynamisClamp(y - h / 2, 0, Math.max(0, plot.clientHeight - h));
    el.style.transform = `translate(${left.toFixed(1)}px,${down.toFixed(1)}px)`;
  }

  /** Chooses a moment; `pin` keeps it when the pointer leaves, and `say` reads it out. */
  _choose(i, pin, say) {
    this._at = i;
    this._pin = pin ? i : null;
    this._showAt();
    if (!say) return;
    const parts = this._series.map((c) =>
      c.legend.map((x) => `${this._legendName(x)} ${this._legendValue(c, x, i)} ${c.unit}`).join(", "),
    );
    this._el.main.querySelector("#say").textContent = `${this._stepText(i)}: ${parts.join(". ")}`;
  }
}
