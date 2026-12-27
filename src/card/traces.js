// The traces: charts below each other on one time axis, with one cursor. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardTraces {
  /**
   * The charts: name, unit, decimals, the range that the vertical axis shows at least, and the series. A series has a
   * name, a color, and a list of values; `dash` makes it recognizable without its color.
   */
  _charts(d) {
    const s = d.s;
    const get = (name) => (i) => s[name][i];
    // The solar inputs next to the total, with the option `show_mppt`.
    const solar = (this._config.show_mppt ? d.inputs : []).map((n) => ({
      n,
      t: `MPPT ${n}`,
      c: `m${n}`,
      dash: DYNAMIS_DASH[n - 1],
      v: s[`mppt_${n}`],
    }));
    const flow = d.energy
      ? [
          {
            id: "energy",
            unit: "kWh",
            dec: 0,
            show: 2,
            min: [0, 1],
            bars: [
              { v: s.charged, c: "green" },
              { v: s.used, c: "home" },
            ],
            lines: [],
            legend: [
              { t: this._t("charged"), c: "green", box: true, get: get("charged") },
              { t: this._t("discharged"), c: "home", box: true, get: get("discharged") },
            ],
            dots: [],
          },
          {
            id: "solar",
            unit: "kWh",
            dec: 0,
            show: 2,
            min: [0, 1],
            bars: solar.length
              ? solar.map(({ n, c }) => ({ v: s[`mppt_top_${n}`], base: s[`mppt_base_${n}`], c }))
              : [{ v: s.solar_kwh, c: "solar" }],
            lines: [],
            legend: solar.length
              ? [
                  { t: this._t("total"), get: get("solar_kwh") },
                  ...solar.map(({ n, t, c }) => ({ t, c, box: true, get: get(`mppt_kwh_${n}`) })),
                ]
              : [{ t: this._t("solar"), c: "solar", box: true, get: get("solar_kwh") }],
            dots: [],
          },
        ]
      : [
          {
            id: "power",
            unit: "W",
            dec: 0,
            min: [0, 100],
            area: { v: s.power, up: "green", down: "home" },
            lines: [{ v: s.solar, c: "solar" }],
            legend: [
              { t: this._t("charging"), c: "green", box: true, get: (i) => this._part(s.power[i], 1) },
              { t: this._t("discharging"), c: "home", box: true, get: (i) => this._part(s.power[i], -1) },
              { t: this._t("solar"), c: "solar", get: get("solar") },
            ],
            dots: [s.power, s.solar],
          },
          {
            id: "solar",
            unit: "W",
            dec: 0,
            min: [0, 50],
            area: { v: s.solar, up: "solar", down: "solar" },
            lines: solar,
            legend: [
              { t: this._t(solar.length ? "total" : "solar"), c: "solar", box: true, get: get("solar") },
              ...solar.map((x) => ({ ...x, get: (i) => x.v[i] })),
            ],
            dots: [s.solar, ...solar.map((x) => x.v)],
          },
        ];
    return [
      ...flow,
      {
        id: "charge",
        unit: "%",
        dec: 0,
        show: 1,
        fixed: [0, 100],
        area: { v: s.soc, up: "green", down: "green" },
        lines: [{ v: s.reserve, c: "label2", dash: "5 4" }],
        legend: [
          { t: this._t("charge"), c: "green", box: true, get: get("soc") },
          { t: this._t("reserve"), c: "label2", dash: "5 4", get: get("reserve"), dec: 0 },
        ],
        dots: [s.soc],
      },
      {
        id: "cells",
        unit: "V",
        dec: 2,
        show: 3,
        span: 0.02,
        band: [s.cell_low, s.cell_high],
        lines: [
          { v: s.cell_high, c: "green" },
          { v: s.cell_low, c: "green", dash: "5 4" },
        ],
        legend: [
          { t: this._t("highest"), c: "green", get: get("cell_high") },
          { t: this._t("lowest"), c: "green", dash: "5 4", get: get("cell_low") },
          {
            t: this._t("spread"),
            get: (i) => (s.cell_high[i] === null ? null : s.cell_high[i] - s.cell_low[i]),
          },
        ],
        dots: [s.cell_high, s.cell_low],
      },
      {
        id: "temperature",
        unit: "°C",
        dec: 0,
        show: 1,
        span: 4,
        lines: d.packs.map((i) => ({ v: s[`temp_${i}`], c: `p${i}`, dash: DYNAMIS_DASH[i] })),
        legend: d.packs.map((i) => ({
          t: i ? this._t("pack", { n: i }) : this._t("main"),
          c: `p${i}`,
          dash: DYNAMIS_DASH[i],
          get: get(`temp_${i}`),
        })),
        dots: d.packs.map((i) => s[`temp_${i}`]),
      },
    ];
  }

  /** The power in one direction: 0 when the power goes the other way. */
  _part(v, sign) {
    return v === null ? null : Math.max(0, v * sign);
  }

  /** The frame of the traces. It changes only with the packs and the language; `_drawTraces` fills it. */
  _tracesHtml() {
    const d = this._trace || this._emptyTrace();
    const key = (x) =>
      x.c
        ? `<svg class="lk-i" viewBox="0 0 20 10" aria-hidden="true">` +
          (x.box
            ? `<rect width="20" height="10" rx="2" style="fill:var(--${x.c})"/>`
            : `<path d="M1 5H19" style="stroke:var(--${x.c})"${x.dash ? ` stroke-dasharray="${x.dash}"` : ""}/>`) +
          `</svg>`
        : "";
    const charts = this._charts(d).map(
      (c) =>
        `<section class="tc"><header><h3 class="tt">${this._th(`c_${c.id}`)} <span class="tu">${c.unit}</span></h3>` +
        `<div class="lgs">${c.legend
          .map((x) => `<span class="lg">${key(x)}${dynamisEsc(x.t)} <b></b></span>`)
          .join("")}</div></header><div class="cv" data-chart="${c.id}"></div></section>`,
    );
    return (
      `<div class="traces"><div class="tm"><span class="cap" id="when"></span><span class="note" id="tnote" ` +
      `role="status"></span></div><div class="plot" id="plot" tabindex="0" role="group" ` +
      `aria-label="${this._th("traces_name")}" aria-describedby="thelp">${charts.join("")}</div>${this._zoomHtml()}` +
      `<p class="sr" id="thelp">${this._th("traces_help")}</p><p class="sr" id="say" aria-live="polite"></p></div>`
    );
  }

  /** The frame of the period without values, for the time until the first answer. */
  _emptyTrace() {
    const span = this._span();
    const { packs, list } = this._traceSensors();
    const energy = span.res === "day" || span.res === "week";
    const totals = energy ? Object.entries(DYNAMIS_CALENDAR).map(([name, [sensor]]) => [name, sensor]) : [];
    const t0 = span.res === "week" ? this._midnight(this._monday(span.from)) : span.t0;
    return this._traceData({ span, t0, res: span.res, packs, list, totals }, {});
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
    const all = [...chart.lines, ...(chart.bars || []), ...(chart.area ? [chart.area] : [])].map((x) => x.v);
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

  /** The marks of the time axis: hours, days, or months, whatever fits the part that shows. */
  _timeMarks(d, v0, v1, pw) {
    const px = pw / (v1 - v0);
    const marks = [];
    const wide = (text) => (text.length * 7 + 14) * this._k;
    if (v1 - v0 <= 36 * DYNAMIS_HOUR_MS && !d.energy) {
      const need = wide(this._time(new Date(d.t0)));
      const hours =
        [1 / 12, 1 / 6, 1 / 4, 1 / 2, 1, 2, 3, 4, 6, 12].find((h) => h * DYNAMIS_HOUR_MS * px >= need) || 24;
      const step = hours * DYNAMIS_HOUR_MS;
      for (let t = d.t0 + Math.ceil((v0 - d.t0) / step) * step; t <= v1; t += step) {
        marks.push({ t, text: this._time(new Date(t)) });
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

  /** A line through the known values; it stops where there are none. */
  _line(values, x, y, i0, i1) {
    let path = "";
    let open = false;
    for (let i = i0; i <= i1; i += 1) {
      if (values[i] === null) {
        open = false;
        continue;
      }
      const p = `${x(i).toFixed(1)} ${y(values[i]).toFixed(1)}`;
      path += open ? `L${p}` : `M${p}`;
      // A single value between two gaps shows as a dot.
      if (!open && (i === i1 || values[i + 1] === null)) path += "h.01";
      open = true;
    }
    return path;
  }

  /** A closed shape between a line and `base`, a height or another line. */
  _shape(values, base, x, y, i0, i1) {
    let path = "";
    let run = [];
    const low = (i) => (Array.isArray(base) ? y(base[i]) : base).toFixed(1);
    const close = () => {
      if (run.length > 1) {
        path += `M${run.map((i) => `${x(i).toFixed(1)} ${y(values[i]).toFixed(1)}`).join("L")}`;
        path += `L${[...run]
          .reverse()
          .map((i) => `${x(i).toFixed(1)} ${low(i)}`)
          .join("L")}Z`;
      }
      run = [];
    };
    for (let i = i0; i <= i1; i += 1) {
      if (values[i] === null) close();
      else run.push(i);
    }
    close();
    return path;
  }

  /** Draws the charts of the period in `_trace`. Only a chart that changed is replaced. */
  _drawTraces() {
    const plot = this._el.main.querySelector("#plot");
    if (!plot) return;
    const d = this._trace || this._emptyTrace();
    if (this._drawn && (this._drawn.key !== d.key || this._drawn.count !== d.count)) {
      // Another period starts without zoom and without a chosen moment.
      this._zoom = null;
      this._pin = this._at = null;
    }
    this._drawn = d;
    const k = this._k;
    const mode = this._el.root.dataset.mode;
    const [big, small] = { compact: [140, 88], regular: [180, 106], large: [140, 80] }[mode] || [130, 76];
    const { t0, t1 } = d;
    const z = this._zoom || { a: 0, b: 1 };
    const [v0, v1] = [t0 + z.a * (t1 - t0), t0 + z.b * (t1 - t0)];
    const i0 = Math.max(0, Math.floor((v0 - t0) / d.step) - 1);
    const i1 = Math.min(d.count - 1, Math.ceil((v1 - t0) / d.step));
    const charts = this._charts(d);
    // The first chart is the largest. On a kiosk all charts together fit on a screen of 1080 pixels high.
    const sizes = charts.map((c, n) => (n ? small : big));
    const axes = charts.map((c, n) => this._axis(c, i0, i1, sizes[n]));
    const label = (a, t) => this._num(t, a.dec);
    // All charts have the same left edge, so one moment is at the same place in every chart.
    const longest = Math.max(...axes.flatMap((a) => a.ticks.map((t) => label(a, t).length)));
    const ml = Math.ceil((longest * 7 + 10) * k);
    // Half a label, so the last time stays under its line.
    const mr = Math.ceil(22 * k);
    const W = Math.max(200, Math.floor(this._room));
    const pw = W - ml - mr;
    const at = (t) => ml + ((t - v0) / (v1 - v0)) * pw;
    const x = (i) => at(t0 + (i + 0.5) * d.step);
    const marks = this._timeMarks(d, v0, v1, pw);
    this._geo = { W, ml, pw, x, y: [], v0, v1 };
    charts.forEach((c, n) => {
      const h = sizes[n];
      const mt = Math.ceil(7 * k);
      const last = n === charts.length - 1;
      const H = h + mt + Math.ceil((last ? 24 : 7) * k);
      const { ticks } = axes[n];
      const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
      const y = (v) => mt + ((hi - v) / (hi - lo)) * h;
      this._geo.y.push(y);
      const color = (name, prop = "stroke") => `style="${prop}:var(--${name})"`;
      const grid = ticks
        .map(
          (t) =>
            `<path class="${t === 0 && lo < 0 ? "zero" : "gl"}" d="M${ml} ${y(t).toFixed(1)}H${W - mr}"/>` +
            `<text x="${ml - 6 * k}" y="${y(t).toFixed(1)}" dy=".34em" text-anchor="end">${label(axes[n], t)}</text>`,
        )
        .join("");
      // The line of a day that starts before the part that shows is outside the chart.
      const rules = marks
        .filter((m) => m.t >= v0 && m.t <= v1)
        .map((m) => `<path class="gl v" d="M${at(m.t).toFixed(1)} ${mt}V${mt + h}"/>`)
        .join("");
      const names = last
        ? marks
            .map((m) => ({ ...m, x: at(m.at === undefined ? m.t : m.at), w: (m.text.length * 7 * k) / 2 }))
            .map(
              (m) =>
                `<text x="${dynamisClamp(m.x, m.w, W - m.w).toFixed(1)}" y="${H - 5 * k}" ` +
                `text-anchor="middle">${dynamisEsc(m.text)}</text>`,
            )
            .join("")
        : "";
      let marksHtml = "";
      let defs = `<clipPath id="k${n}"><rect x="${ml}" y="0" width="${pw}" height="${H}"/></clipPath>`;
      if (c.area) {
        const zero = y(dynamisClamp(0, lo, hi));
        const shape = this._shape(c.area.v, zero, x, y, i0, i1);
        const line = this._line(c.area.v, x, y, i0, i1);
        // One shape, cut at zero: the part above has the first color, the part below the second.
        [
          ["up", c.area.up, 0, zero],
          ["down", c.area.down, zero, H - zero],
        ].forEach(([side, tone, top, size]) => {
          if (side === "down" && lo >= 0) return;
          defs += `<clipPath id="k${n}${side}"><rect x="${ml}" y="${top}" width="${pw}" height="${size}"/></clipPath>`;
          marksHtml +=
            `<g clip-path="url(#k${n}${side})"><path class="ar" d="${shape}" ${color(tone, "fill")}/>` +
            `<path class="li" d="${line}" ${color(tone)}/></g>`;
        });
      }
      if (c.bars) {
        const w = Math.max(1, (x(1) - x(0)) * 0.76);
        const bar = (v, i, base) => {
          if (v === null || !v || i < i0 || i > i1) return "";
          return `M${(x(i) - w / 2).toFixed(1)} ${y(base ? base[i] : 0).toFixed(1)}h${w.toFixed(1)}V${y(v).toFixed(1)}h${(-w).toFixed(1)}Z`;
        };
        const paths = c.bars.map(
          (b) => `<path d="${b.v.map((v, i) => bar(v, i, b.base)).join("")}" ${color(b.c, "fill")}/>`,
        );
        marksHtml += `<g clip-path="url(#k${n})">${paths.join("")}</g>`;
      }
      if (c.band) {
        const shape = this._shape(c.band[1], c.band[0], x, y, i0, i1);
        marksHtml += `<g clip-path="url(#k${n})"><path class="ar" d="${shape}" ${color("green", "fill")}/></g>`;
      }
      marksHtml += `<g clip-path="url(#k${n})">${c.lines
        .map(
          (l) =>
            `<path class="li" d="${this._line(l.v, x, y, i0, i1)}" ${color(l.c)}` +
            `${l.dash ? ` stroke-dasharray="${l.dash}"` : ""}/>`,
        )
        .join("")}</g>`;
      const colors = c.area ? [null, ...c.lines.map((l) => l.c)] : c.lines.map((l) => l.c);
      const dots = c.dots.map((_, i) => `<circle class="dot" r="${4 * k}" data-i="${i}" data-c="${colors[i] || ""}"/>`);
      const svg =
        `<svg class="c" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs>${defs}</defs>` +
        `${rules}${grid}${names}${marksHtml}<rect class="sel" x="0" y="${mt}" width="0" height="${h}"/><g class="cur"><path class="ru" d="M0 ${mt}V${mt + h}"/></g>` +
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

  /** The time of a step, with its day when the period is longer than a day; a day or a week in a long period. */
  _stepText(i) {
    const d = this._drawn;
    const from = new Date(d.t0 + i * d.step);
    const day = (p) => this._dayText("wdm", { weekday: "short", month: "short", day: "numeric" }, p);
    // Noon, because the clock can change in the period.
    const noon = this._ymd(new Date(from.getTime() + DYNAMIS_DAY_MS / 2));
    if (d.res === "day") return day(noon);
    if (d.res === "week") {
      return this._dayText("range", { month: "short", day: "numeric" }, noon, this._addDays(noon, 6));
    }
    const time = `${this._time(from)} – ${this._time(new Date(from.getTime() + d.step))}`;
    return d.span.days === 1 ? time : `${day(this._ymd(from))}, ${time}`;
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
    const px = chosen ? g.x(i) : -1;
    const on = px >= g.ml - 0.5 && px <= g.ml + g.pw + 0.5;
    main.querySelectorAll(".tc").forEach((el, n) => {
      const c = this._series[n];
      const dec = c.show === undefined ? c.dec : c.show;
      el.querySelectorAll(".lg b").forEach((b, j) => {
        const x = c.legend[j];
        b.textContent = i < 0 ? "–" : this._num(x.get(i), x.dec === undefined ? dec : x.dec);
      });
      const svg = el.querySelector("svg.c");
      svg.classList.toggle("on", on);
      if (!on) return;
      svg.querySelector(".cur").setAttribute("transform", `translate(${px.toFixed(1)} 0)`);
      svg.querySelectorAll(".dot").forEach((dot) => {
        const v = c.dots[dot.dataset.i][i];
        dot.style.display = v === null ? "none" : "";
        if (v === null) return;
        dot.setAttribute("cx", px.toFixed(1));
        dot.setAttribute("cy", g.y[n](v).toFixed(1));
        const tone = dot.dataset.c || (v < 0 ? c.area.down : c.area.up);
        dot.style.fill = `var(--${tone})`;
      });
    });
  }

  /** Chooses a moment; `pin` keeps it when the pointer leaves, and `say` reads it out. */
  _choose(i, pin, say) {
    this._at = i;
    this._pin = pin ? i : null;
    this._showAt();
    if (!say) return;
    const parts = this._series.map((c) => {
      const dec = c.show === undefined ? c.dec : c.show;
      const texts = c.legend.map((x) => `${x.t} ${this._num(x.get(i), x.dec === undefined ? dec : x.dec)} ${c.unit}`);
      return texts.join(", ");
    });
    this._el.main.querySelector("#say").textContent = `${this._stepText(i)}: ${parts.join(". ")}`;
  }
}
