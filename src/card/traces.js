// The traces: all parts of the battery below each other, each with a tile for every chart. They have one time axis, one
// cursor, and one zoom. The list next to them goes along with the page. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardTraces {
  /** The key of a value above a chart: a block, or a line with its dashes. */
  _legendKey({ c, dash, box }) {
    if (!c) return "";
    if (box) return `<i class="kd" style="--c:var(--${c})"></i>`;
    return (
      `<svg class="lk-i" viewBox="0 0 20 10" aria-hidden="true" style="--c:var(--${c})">` +
      `<path d="M1 5H19"${dash ? ` stroke-dasharray="${dash}"` : ""}/></svg>`
    );
  }

  /** The name of a chart with a few words about it, and the names and values next to them. */
  _tileHead(c) {
    const legend = c.legend.map(
      (x) =>
        `<span class="lg">${this._legendKey(x)}${dynamisEsc(x.name)} <b>${dynamisIcon("warn")}` +
        `<span data-keep></span></b></span>`,
    );
    return (
      `<header><h3>${dynamisEsc(this._chartTitle(c.id))} <small class="ab">${dynamisEsc(c.about)}</small>` +
      `<small class="wh" data-keep></small></h3>` +
      `${this._config.show_legend ? `<div class="lgs">${legend.join("")}</div>` : ""}</header>`
    );
  }

  /**
   * The list of the parts of the battery. The part on the screen has its charts below it: a button to go to a chart,
   * and with the option `show_checkboxes` a box to turn it on or off. `_markChart` puts the list on the page, apart
   * from the charts, or the whole page would change after each scroll.
   */
  _railHtml() {
    const open = this._part();
    const boxes = this._hasBoxes();
    const chart = (id) => {
      const on = this._chartOn(id);
      if (!on && !boxes) return "";
      const name = dynamisEsc(this._chartName(id));
      const show = this._th("show_chart", { c: this._chartTitle(id) });
      const box =
        `<button type="button" class="rc" role="checkbox" aria-checked="${on}" data-show="${id}" data-f="s:${id}" ` +
        `aria-label="${show}">${dynamisIcon("check")}</button>`;
      return (
        `<div class="ri${on ? "" : " no"}"><button type="button" class="rj" data-jump="${id}" data-f="j:${id}"` +
        `${on ? "" : " disabled"}>${name}</button>${boxes ? box : ""}</div>`
      );
    };
    const rows = this._traceParts().map((p) => {
      const here = p === open || (open && p.id === open.id);
      return (
        `<button type="button" class="rp" data-part="${p.id}" data-f="t:${p.id}" aria-expanded="${here}">` +
        `${dynamisEsc(p.name)}</button>${here ? p.charts.map(chart).join("") : ""}`
      );
    });
    return rows.join("");
  }

  /** The buttons that hide a pack, or show it again, in the charts with all packs. */
  _packButtons() {
    const key = (i) => this._legendKey({ c: `p${i}`, dash: DYNAMIS_DASH[i] });
    const buttons = this._packs().map(
      (i) =>
        `<button type="button" class="pk" data-pack="${i}" data-f="pk:${i}" aria-pressed="${!this._hidden.has(i)}" ` +
        `aria-label="${dynamisEsc(this._packTitle(i))}">${key(i)}${i || this._th("main")}</button>`,
    );
    return `<div class="pks" role="group" aria-label="${this._th("t_packs")}">${buttons.join("")}</div>`;
  }

  /**
   * The frame of the traces: every part with its name, and a tile with the values and the chart for each of its charts.
   * `_drawTraces` fills it, so it changes only with the charts, the packs, the inputs, and the language.
   */
  _tracesHtml() {
    const d = this._trace || this._emptyTrace();
    const tile = (id) => {
      const title = dynamisEsc(this._chartTitle(id));
      return (
        `<section class="tc" data-tile="${id}">${this._tileHead(this._chart(id, d, "line"))}<div class="cv" ` +
        `data-chart="${id}" tabindex="0" role="group" aria-label="${title}" aria-describedby="thelp" ` +
        `data-keep></div></section>`
      );
    };
    const buttons = this._config.show_controls;
    const parts = this._traceParts().map((p) => {
      const tiles = p.charts.filter((id) => this._chartOn(id)).map(tile);
      const packs = buttons && p.id === "compare" ? this._packButtons() : "";
      return tiles.length
        ? `<section class="tp" data-tp="${p.id}"><div class="tph"><h2 class="cap">${dynamisEsc(p.name)}</h2>` +
            `${packs}</div>${tiles.join("")}</section>`
        : "";
    });
    const list = `<nav class="rail" aria-label="${this._th("charts")}" data-keep></nav>`;
    const some = this._shown().length > 0;
    const none = some ? "" : `<p class="an">${this._th(this._hasBoxes() ? "tr_off" : "tr_off_editor")}</p>`;
    return (
      `<div class="tr${buttons ? "" : " alone"}">${buttons ? list : ""}` +
      `<div class="traces"><p class="note" id="tnote" role="status">${dynamisIcon("warn")}<span data-keep></span></p>` +
      `<div class="plot" id="plot" role="group" aria-label="${this._th("traces_name")}">${parts.join("")}</div>` +
      `${none}${this._zoomHtml()}${some ? `<p class="hint">${this._th("traces_hint")}</p>` : ""}` +
      `<p class="sr" id="thelp">${this._th("traces_help")}</p><p class="sr" id="say" ` +
      `aria-live="polite"></p></div></div>`
    );
  }

  /** Goes to a part. A part without charts is not on the page, so that one only opens in the list. */
  _openPart(id) {
    if (this._scrollTo(`[data-tp="${id}"]`)) return;
    this._ui.part = id;
    this._putRail();
  }

  /** Scrolls to a part or a chart, and stays there while its values load. See `_keepPlace`. */
  _scrollTo(selector) {
    const el = this._el.main.querySelector(selector);
    if (!el) return false;
    this._aim = { selector, until: Date.now() + DYNAMIS_SETTLE_MS };
    el.scrollIntoView({ block: "start" });
    this._onScroll();
    return true;
  }

  /**
   * Draws without moving the page. A chart gets higher when its values need a second line, and then everything below it
   * goes down. Most browsers keep the page in place themselves, but Safari and the app on a Mac do not. After a choice
   * in the list, the chosen part stays on top until its values are there, or until the user scrolls.
   */
  _keepPlace(draw) {
    const line = this._stuck();
    const goal = () => this._aim && this._el.main.querySelector(this._aim.selector);
    // The bar at the side of a page tells nothing when it scrolls, but then the chosen part is far away.
    if (goal() && Math.abs(goal().getBoundingClientRect().top - line) > window.innerHeight / 2) this._aim = null;
    const own = window.CSS && CSS.supports("overflow-anchor", "auto");
    const seen = own || this._aim ? null : this._tiles().find((el) => el.getBoundingClientRect().bottom > line);
    const top = seen && seen.getBoundingClientRect().top;
    draw();
    const aim = this._aim;
    if (aim) {
      const el = goal();
      const now = Date.now();
      if (this._waiting()) aim.until = now + DYNAMIS_SETTLE_MS;
      if (el && now <= aim.until) el.scrollIntoView({ block: "start" });
      else this._aim = null;
    } else if (seen && line > 0) {
      const el = this._el.main.querySelector(`[data-tile="${seen.dataset.tile}"]`);
      const moved = el ? el.getBoundingClientRect().top - top : 0;
      if (Math.abs(moved) >= 1) this._scroller().scrollTop += moved;
    }
  }

  /** All charts on the page. */
  _tiles() {
    return [...this._el.main.querySelectorAll(".tc")];
  }

  /** True while a chart near the screen has no values yet. */
  _waiting() {
    return !this._failed && (!this._trace || [...this._near].some((id) => !this._trace.loaded.has(id)));
  }

  /** What scrolls: the page, or the part of Home Assistant that the card is in. */
  _scroller() {
    for (let el = this; el; el = el.assignedSlot || el.parentNode || el.host) {
      if (!(el instanceof Element) || el.scrollHeight <= el.clientHeight) continue;
      if (/auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
    }
    return document.scrollingElement;
  }

  /** Puts the list of the parts on the page, with the open part in sight when they stand next to each other. */
  _putRail() {
    const nav = this._el.main.querySelector(".rail");
    if (!nav) return;
    if (!nav.firstElementChild) delete this._html.rail;
    this._el.rail = nav;
    if (!this._put("rail", this._railHtml())) return;
    const row = this._railRow();
    this._el.root.style.setProperty("--rh", `${row ? nav.offsetHeight : 0}px`);
    const b = nav.querySelector('[aria-expanded="true"]');
    if (b && nav.scrollWidth > nav.clientWidth)
      nav.scrollLeft = b.offsetLeft - nav.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2;
  }

  /** Whether the parts stand next to each other above the charts, on a narrow card. */
  _railRow() {
    const nav = this._el.main.querySelector(".rail");
    return !!nav && getComputedStyle(nav).display === "flex";
  }

  /**
   * The place on the screen below everything that stays on top: the header, the buttons, and the row with the parts.
   */
  _stuck() {
    const nav = this._railRow() ? this._el.main.querySelector(".rail") : null;
    const all = [this._el.head, this._el.ctl, nav].filter((el) => el && el.offsetHeight);
    return Math.max(0, ...all.map((el) => el.getBoundingClientRect().bottom));
  }

  /**
   * Turns a chart on or off for as long as the page is open. A chart of a pack counts for the main battery and all
   * packs. The option `traces` does it for good.
   */
  _toggleChart(id) {
    this._ui.charts = { ...this._ui.charts, [id.split("-")[0]]: !this._chartOn(id) };
    this._update();
  }

  /** Hides a pack in all charts, or shows it again. One of them always stays. */
  _togglePack(i) {
    const left = this._packs().filter((p) => !this._hidden.has(p));
    if (this._hidden.has(i)) this._hidden.delete(i);
    else if (left.length > 1) this._hidden.add(i);
    this._update();
  }

  /** Goes to a chart. */
  _jump(id) {
    this._scrollTo(`[data-tile="${id}"]`);
  }

  /** The charts that are on the screen or close to it load their values and draw. True when there is another one. */
  _look() {
    const near = new Set();
    this._el.main.querySelectorAll(".tc").forEach((tile, n) => {
      const r = tile.getBoundingClientRect();
      const seen = r.height ? r.bottom > -DYNAMIS_NEAR_PX && r.top < window.innerHeight + DYNAMIS_NEAR_PX : n < 4;
      if (seen) near.add(tile.dataset.tile);
    });
    const more = [...near].some((id) => !this._near.has(id));
    this._near = near;
    return more;
  }

  /** Opens the part at the top of the screen in the list, and marks the chart there. */
  _markChart() {
    const line = this._stuck() + 70;
    const top = (list) => list.filter((el) => el.getBoundingClientRect().top <= line).pop() || list[0];
    const part = top([...this._el.main.querySelectorAll(".tp")]);
    if (part) this._ui.part = part.dataset.tp;
    this._putRail();
    const now = part && top([...part.querySelectorAll(".tc")]);
    this._topChart = now ? now.dataset.tile : "";
    this._el.main.querySelectorAll("[data-jump]").forEach((b) => {
      const on = b.dataset.jump === this._topChart;
      if (on === b.hasAttribute("aria-current")) return;
      if (on) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
  }

  /** The frame of the period without values, for the time until the first answer. */
  _emptyTrace() {
    const span = this._span();
    return this._traceData(span, this._step(span), this._packs(), {});
  }

  /**
   * Round steps for the vertical axis: the values of the lines and their decimals. The axis never has more decimals
   * than the values of its chart (`dec`).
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

  /** The time under the axis: the hour, with the minutes and AM or PM as the options say, or also with the seconds. */
  _axisTime(t, minutes, seconds) {
    const { axis_am_pm: half, axis_minutes: always } = this._config;
    const long = minutes || always;
    if (seconds) {
      const all = this._seconds(new Date(t));
      return half && this._hour12() !== false ? all : /\d+(\D\d+)+/.exec(all)?.[0] || all;
    }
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
    const text = (p) => (week ? this._weekday(p) : this._dayText("d", { day: "numeric" }, p));
    const need = wide(text(first));
    const each = [1, 2, 3, 5, 7, 10].find((n) => n * DYNAMIS_DAY_MS * px >= need) || 14;
    for (let p = first; this._key(p) <= end; p = this._addDays(p, 1)) {
      const t = this._midnight(p);
      const at = week || d.energy ? (t + this._midnight(this._addDays(p, 1))) / 2 : t;
      if (this._daysBetween(d.span.from, p) % each === 0) marks.push({ t, at, text: text(p) });
    }
    return seen(marks);
  }

  /** A day below the charts, such as Mon 21. */
  _weekday(p) {
    return `${this._dayText("wd", { weekday: "short" }, p)} ${p.d}`;
  }

  /** The hours, or parts of an hour. In a longer period, midnight has the name of its day. */
  _hourMarks(d, v0, v1, px, wide) {
    const marks = [];
    const t0 = d.starts[0];
    const long = d.span.days > 1;
    const day = (t) => this._weekday(this._ymd(new Date(t)));
    const room = long ? wide(day(v0)) : 0;
    const fits = (list, minutes, seconds) =>
      list.find((h) => {
        const need = wide(this._axisTime(t0 + 22 * DYNAMIS_HOUR_MS, minutes, seconds));
        return h * DYNAMIS_HOUR_MS * px >= Math.max(need, room);
      });
    const zoomed = v1 - v0 <= 12 * DYNAMIS_HOUR_MS;
    const second = 1 / 3600;
    const short = this._hasDetail(d) && zoomed && fits([5 * second, 10 * second, 15 * second, 30 * second], true, true);
    const part = short || (zoomed && fits([1 / 60, 1 / 30, 1 / 12, 1 / 6, 1 / 4, 1 / 2], true));
    const hours = part || fits(zoomed ? [1, 2, 3, 4, 6, 12] : [2, 3, 4, 6, 12], false) || 24;
    // Every hour has a line, also without a name.
    const step = Math.min(1, hours) * DYNAMIS_HOUR_MS;
    const every = Math.round(hours / Math.min(1, hours));
    for (let n = Math.ceil((v0 - t0) / step - 1e-9); t0 + n * step <= v1; n += 1) {
      const t = t0 + n * step;
      const p = this._ymd(new Date(t));
      // The end of a day is 24:00, and not the 0:00 of the next day.
      const end = !long && t === d.starts[d.count] && this._hour12() !== true;
      const name =
        long && t === this._midnight(p) ? day(t) : end ? this._axisTime24() : this._axisTime(t, !!part, !!short);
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

  /** Draws the charts of the period in `_trace` that are near the screen. Only a chart that changed is replaced. */
  _drawTraces() {
    const plot = this._el.main.querySelector("#plot");
    if (!plot) return;
    if (this._look()) this._loadTraces();
    const d = this._trace ? this._detailed(this._trace) : this._emptyTrace();
    const prev = this._drawn;
    if (prev && prev.key !== d.key) {
      // Another period starts without zoom and without a chosen moment; other steps keep the zoom.
      if (prev.span.t0 !== d.span.t0 || prev.span.t1 !== d.span.t1) this._zoom = null;
      this._pin = this._at = null;
    } else if (prev && this._at !== null && (prev.detail || d.detail)) {
      // The chosen moment stays when the steps around it get longer or shorter.
      const i = Math.min(d.last, this._stepOf(d.starts, (prev.starts[this._at] + prev.starts[this._at + 1]) / 2));
      this._at = i < 0 ? null : i;
      if (this._pin !== null) this._pin = this._at;
    }
    this._drawn = d;
    this._askDetail(d);
    const cfg = this._config;
    const k = this._k;
    const first = plot.querySelector(".cv");
    const W = Math.max(200, (first && first.clientWidth) || Math.floor(this._room - 32 * k));
    const H = Math.round((this._el.root.dataset.mode === "compact" ? 207 : 252) * k);
    // The values of the axis have their own room, the same in all charts, so one moment is at one place in all of them.
    const ml = Math.ceil(52 * k);
    const pw = W - ml - Math.ceil(10 * k);
    const scale = this._timeScale(d, ml, pw);
    const { v0, v1 } = scale;
    // Bars that would be too thin become a line. After zooming in there can be room for them.
    const mid = this._stepOf(d.starts, (v0 + v1) / 2);
    const length = d.detail ? d.starts[mid + 1] - d.starts[mid] : (d.starts[d.count] - d.starts[0]) / d.count;
    const pitch = (pw * length) / (v1 - v0);
    const style = this._style(d.energy) === "bars" && pitch >= DYNAMIS_BAR_PX ? "bars" : "line";
    plot.dataset.style = style;
    const time = Date.now();
    // A step of a day or longer has no line of now, because the present step is a part of a bar.
    const now = d.span.current && !d.energy ? scale.at(time) : null;
    const seen = cfg.show_now_marker && now !== null && time >= v0 && time <= v1;
    this._geo = { W, ...scale, now, charts: {} };
    const marks = this._timeMarks(d, v0, v1, pw);
    const names = this._timeNames(marks, scale, W, H, k);
    const [top, bottom] = [Math.round(12 * k), H - Math.round(22 * k)];
    // The charts only change with these.
    const base = [d.version, W, H, v0, v1, style, Math.floor(time / DYNAMIS_MINUTE_MS)].join("|");
    this._series = {};
    plot.querySelectorAll(".cv").forEach((el) => {
      const id = el.dataset.chart;
      if (el.style.height !== `${H}px`) el.style.height = `${H}px`;
      el.classList.toggle("wait", !!this._trace && !d.loaded.has(id));
      if (!this._near.has(id)) {
        // An old drawing goes away, so it does not show when the page scrolls to it.
        if (this._html[`c_${id}`] !== base) {
          el.replaceChildren();
          delete this._html[`c_${id}`];
        }
        return;
      }
      const c = this._chart(id, d, style);
      this._series[id] = c;
      const axis = this._axis(c, scale.i0, scale.i1, bottom - top);
      const { ticks } = axis;
      const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
      const y = (v) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
      const all = { ...scale, y, zero: y(dynamisClamp(0, lo, hi)), top, bottom, H, k, now, energy: d.energy };
      this._geo.charts[id] = all;
      if (this._html[`c_${id}`] === base) return;
      this._html[`c_${id}`] = base;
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
            .map((m) => `<path class="grid v" d="M${scale.at(m.t).toFixed(1)} ${top}V${bottom}"/>`)
            .join("")
        : "";
      const { defs, html } = this._marks(c, all, `k-${id}`);
      const dots = this._dots(c).map(() => `<circle class="dot" r="${4.5 * k}"/>`);
      const zero = lo < 0 ? `<path class="zero" d="M${ml} ${all.zero.toFixed(1)}H${right}"/>` : "";
      const line = seen ? `<path class="nowline" d="M${now.toFixed(1)} ${top}V${bottom}"/>` : "";
      dynamisPatch(
        el,
        `<svg class="c${c.bars.length ? " bars" : ""}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ` +
          `aria-hidden="true"><defs>${defs}</defs>${grid}${rules}<rect class="lit" y="${top}" ` +
          `height="${bottom - top}" rx="2"/>${zero}${html}<g class="hi"></g>${this._averageLine(c, all)}${line}` +
          `<path class="cur" d="M0 ${top}V${bottom}"/>${values}${names}` +
          `${this._extremeLabels(c, this._extremes(c.main, ...this._inView(scale)), all)}` +
          `<rect class="sel" x="0" y="${top}" width="0" height="${bottom - top}"/><g class="ds">` +
          `${dots.join("")}</g></svg>`,
      );
    });
    const other = !!this._trace && d.key !== this._traceKey(this._span());
    const wrong = this._failed && (!this._trace || other);
    const wait = !this._trace && !this._failed && !!plot.firstElementChild;
    const none = this._trace && d.last < 0 && d.loaded.size > 0;
    const note = wrong ? "tr_failed" : wait ? "st_loading" : none ? "tr_none" : "";
    const el = this._el.main.querySelector("#tnote");
    const said = note ? this._t(note) : "";
    const words = el.lastElementChild;
    if (words.textContent !== said) words.textContent = said;
    el.dataset.note = note;
    // Without data there is nothing to see in the charts. They keep their place, so the card knows which ones to load.
    plot.classList.toggle("gone", !!none || (wrong && !this._trace));
    // While another period loads, the previous one stays, but dimmed.
    plot.classList.toggle("busy", other);
    this._syncZoom();
    this._showAt();
  }

  /** Bars or a line: the choice of the buttons, or the option. `auto` is bars for steps of a day or longer. */
  _style(energy) {
    const { show_controls: buttons, show_chart_type_button: choice, chart_style: own } = this._config;
    const style = (buttons && choice && this._ui.chart_style) || own;
    return style === "auto" ? (energy ? "bars" : "line") : style;
  }

  /** The names of the time axis, each inside the chart. */
  _timeNames(marks, { at }, W, H, k) {
    return marks
      .filter((m) => m.text)
      .map((m) => {
        const half = (m.text.length * 7 * k) / 2;
        const x = dynamisClamp(at(m.at === undefined ? m.t : m.at), half, W - half);
        return (
          `<text class="ax" x="${x.toFixed(1)}" y="${H - 5 * k}" text-anchor="middle">` + `${dynamisEsc(m.text)}</text>`
        );
      })
      .join("");
  }

  /** The time of a step, with its day when the period is longer than a day; a day, a week, or a month of energy. */
  _stepText(i, d = this._drawn) {
    const [from, to] = [new Date(d.starts[i]), new Date(d.starts[i + 1])];
    const day = (p) => this._dayText("wdm", { weekday: "short", month: "short", day: "numeric" }, p);
    const p = this._ymd(from);
    if (d.res === "day") return day(p);
    if (d.res === "month") return this._dayText("my", { month: "long", year: "numeric" }, p);
    if (d.res === "week") return this._dayText("range", { month: "short", day: "numeric" }, p, this._addDays(p, 6));
    const size = d.starts[i + 1] - d.starts[i];
    const clock = size < DYNAMIS_MINUTE_MS ? (t) => this._seconds(t) : (t) => this._time(t);
    const time = size <= 1000 ? clock(from) : `${clock(from)} – ${clock(to)}`;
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
    return `${day} ${d.starts[i + 1] - d.starts[i] < DYNAMIS_MINUTE_MS ? this._seconds(from) : this._time(from)}`;
  }

  /** The series that get a dot at the chosen moment. */
  _dots(c) {
    return c.bars.length ? [] : [...c.areas, ...c.lines];
  }

  /** The number of a value above a chart, as text with its unit. A full battery is 100, as above the street. */
  _legendValue(c, x, i) {
    const v = i < 0 ? null : x.get(i);
    return (
      `${["soc", "pack_soc", "battery_soc"].includes(c.kind) ? this._charge(v, c.dec) : this._num(v, c.dec)} ` +
      `${c.unit}`
    );
  }

  /** Why a value of a pack stands out at a step, compared with the other packs at the same step. */
  _oddAt(x, i) {
    if (!x.odd || i < 0) return "";
    const { s, packs } = this._drawn;
    const at = (field, p) => s[`${field}_${p}`][i];
    const then = packs.map((p) => ({
      cells: [at("cell_1", p), at("cell_2", p)],
      soc: at("soc", p),
      current: at("current", p),
    }));
    const [field, pack] = x.odd;
    return this._oddReason(field, x.get(i), this._middle(then), packs.indexOf(pack));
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
    const moment = this._el.ctl.querySelector("#moment");
    if (moment) {
      const text = i < 0 ? "" : this._stepText(i);
      moment.textContent = !text || chosen || i !== d.last ? text : this._t("latest", { t: text });
    }
    const px = chosen ? g.x(i) : -1;
    const seen = px >= g.ml - 0.5 && px <= g.ml + g.pw + 0.5;
    main.querySelector("#plot").classList.toggle("at", chosen);
    main.querySelectorAll(".tc").forEach((tile) => {
      const c = this._series[tile.dataset.tile];
      const svg = tile.querySelector("svg.c");
      // A chart far from the screen only loses its old mark.
      if (svg && !c) svg.classList.remove("on");
      if (!c || !svg) return;
      // On a narrow card the buttons scroll away, so there the time takes the place of the words about the chart.
      tile.querySelector(".wh").textContent = chosen && i >= 0 ? this._stepShort(i) : "";
      tile.querySelectorAll(".lg b").forEach((b, j) => {
        const why = this._oddAt(c.legend[j], i);
        b.classList.toggle("odd", !!why);
        b.title = why;
        b.lastElementChild.textContent = this._legendValue(c, c.legend[j], i);
      });
      svg.classList.toggle("on", seen);
      this._showBar(svg, c, g.charts[c.id], seen ? i : -1);
      if (!seen) return;
      svg.querySelector(".cur").setAttribute("transform", `translate(${px.toFixed(1)} 0)`);
      const dots = this._dots(c);
      svg.querySelectorAll(".dot").forEach((dot, j) => {
        const v = dots[j].v[i];
        dot.style.display = v === null ? "none" : "";
        if (v === null) return;
        dot.setAttribute("cx", px.toFixed(1));
        dot.setAttribute("cy", g.charts[c.id].y(v).toFixed(1));
        dot.style.fill = `var(--${v < 0 && dots[j].down ? dots[j].down : dots[j].c})`;
      });
    });
  }

  /** The bars of the chosen step keep their color, on a light column. The other bars are paler. */
  _showBar(svg, c, g, i) {
    const group = svg.querySelector(".hi");
    const html = i < 0 ? "" : this._allBars(c, { ...g, i0: i, i1: i });
    // A group in an SVG has no layout of its own, so this does not move the page.
    group.innerHTML = html;
    if (i < 0 || !c.bars.length) return;
    const col = svg.querySelector(".lit");
    col.setAttribute("x", (g.x0(i) - 2).toFixed(1));
    col.setAttribute("width", (g.x1(i) - g.x0(i) + 4).toFixed(1));
  }

  /** Chooses a moment; `pin` keeps it when the pointer leaves, and `say` reads out the values of a chart. */
  _choose(i, pin, say) {
    this._at = i;
    this._pin = pin ? i : null;
    this._showAt();
    const c = say && this._series[say];
    if (!c) return;
    const values = c.legend
      .filter((x) => !x.still)
      .map((x) => [`${x.name} ${this._legendValue(c, x, i)}`, this._oddAt(x, i)].filter(Boolean).join(", "));
    this._el.main.querySelector("#say").textContent =
      `${this._stepText(i)}: ${this._chartTitle(c.id)}. ${values.join(", ")}`;
  }
}
