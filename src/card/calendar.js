// The calendar of the traces, the same as in Kairos: periods next to days, months, and years with a value. Mixed into
// DynamisCard (see card/assemble.js).

class DynamisCardCalendar {
  /**
   * Reads the energy of every day that Home Assistant has statistics of. It asks once a day, because the answer covers
   * the whole life of the sensor. The day starts five minutes late, so the last hour of the day before is in it.
   */
  _loadDays() {
    const [sensor, daily, factor] = DYNAMIS_CALENDAR[this._config.calendar_value];
    const ids = [this._id(sensor), this._id("battery_power")];
    const today = this._key(this._ymd(new Date(Date.now() - DYNAMIS_STEP_MS)));
    if (this._days.id === ids[0] && this._days.today === today) return;
    this._days = { id: ids[0], today, daily, first: null, set: null };
    const mine = this._days;
    this._statistics(ids, "day", Date.UTC(2020, 0, 1), Date.now(), ["change", "mean"])
      .then((result) => {
        if (mine !== this._days) return;
        const day = (r) => this._key(this._ymd(new Date(dynamisMs(r.start))));
        mine.set = new Map();
        for (const r of result[ids[1]] || []) mine.set.set(day(r), null);
        for (const r of result[ids[0]] || []) {
          mine.set.set(day(r), Number.isFinite(r.change) ? Math.max(0, r.change * factor) : null);
        }
        mine.first = [...mine.set.keys()].sort()[0] || today;
        this._syncPeriod();
      })
      .catch(() => {});
  }

  /** Whether a day, month, or year has data; `start` is the first part of the date. Without an answer yet: until today. */
  _hasData(start) {
    const today = this._key(this._ymd(new Date()));
    if (today.startsWith(start)) return true;
    const { set } = this._days;
    return set ? [...set.keys()].some((k) => k.startsWith(start)) : start <= today.slice(0, start.length);
  }

  /** The energy of a day, month, or year in kWh, or null. Today comes from the sensor, because it still changes. */
  _dayEnergy(start) {
    const { set, daily } = this._days;
    if (!set) return null;
    const today = this._key(this._ymd(new Date()));
    const now = this._val(daily);
    let sum = null;
    for (const [k, v] of set) if (k !== today && k.startsWith(start) && v !== null) sum += v;
    return today.startsWith(start) && now !== null ? (sum || 0) + now : sum;
  }

  _openCalendar() {
    const { from, to } = this._span();
    const today = this._ymd(new Date());
    // A long period opens on the present month when it holds it, and on its last month otherwise.
    const at = this._key(to) > this._key(today) ? today : to;
    this._cal = { ...(this._period() === "day" ? from : at), level: "days", start: null };
    document.addEventListener("pointerdown", this._onOutside, true);
    this._syncPeriod();
    const b =
      this._el.ctl.querySelector('.pop [aria-pressed="true"]') ||
      this._el.ctl.querySelector(".pop button:not(:disabled)");
    if (b) b.focus({ preventScroll: true });
  }

  _closeCalendar(focus) {
    if (!this._cal) return;
    this._cal = null;
    document.removeEventListener("pointerdown", this._onOutside, true);
    this._syncPeriod();
    const b = focus && this._el.ctl.querySelector(".cbtn");
    if (b) b.focus({ preventScroll: true });
  }

  /** The arrows of the calendar: a month, a year, or twelve years. */
  _turnCalendar(dir) {
    const c = this._cal;
    const n = c.y * 12 + c.m + dir * { days: 1, months: 12, years: 144 }[c.level];
    this._cal = { ...c, y: Math.floor(n / 12), m: n % 12 };
    this._renderCalendar();
  }

  /**
   * A tap on a year or a month goes one level down. Two taps on days choose a period: the first day and the last day.
   * The same day twice is one day.
   */
  _pickCalendar(value) {
    const c = this._cal;
    if (c.level !== "days") {
      this._cal =
        c.level === "years" ? { ...c, y: Number(value), level: "months" } : { ...c, m: Number(value), level: "days" };
      this._renderCalendar();
      const b = this._el.ctl.querySelector(".pop .pg button:not(:disabled)");
      if (b) b.focus({ preventScroll: true });
      return;
    }
    const day = this._key({ y: c.y, m: c.m, d: Number(value) });
    if (!c.start) {
      this._cal = { ...c, start: day };
      this._renderCalendar();
      return;
    }
    const [from, to] = [c.start, day].sort();
    this._closeCalendar(true);
    this._ui.period = from === to ? "day" : "custom";
    Object.assign(this._ui, { from, to, date: undefined, res: undefined });
    this._goTo(this._fromKey(from));
  }

  _renderCalendar() {
    const wrap = this._el.ctl.querySelector(".cal");
    if (!wrap) return;
    const html = this._cal ? this._calendarHtml() : "";
    if (this._html.cal === html && wrap.innerHTML !== "") return;
    this._html.cal = html;
    const active = this.shadowRoot.activeElement;
    const key = active && wrap.contains(active) ? active.dataset.c : null;
    dynamisPatch(wrap, html);
    if (!key || !this._cal) return;
    // A button that is gone gives the focus to the title, so the keys keep working.
    const again = wrap.querySelector(`[data-c="${CSS.escape(key)}"]:not(:disabled)`) || wrap.querySelector("button.pt");
    if (again) again.focus({ preventScroll: true });
  }

  /** The periods next to the calendar; a quarter only when it has data. */
  _periodsHtml() {
    const now = this._span();
    const period = this._period();
    const row = (id) => {
      const on = period === id && now.current;
      return (
        `<button type="button" class="rb" data-period="${id}" data-c="r${id}" aria-pressed="${on}">` +
        `<span>${this._th(id === "day" ? "today" : `this_${id}`)}</span>${on ? dynamisIcon("check") : ""}</button>`
      );
    };
    const quarters = [1, 2, 3, 4].filter((q) => this._quarterYear(q));
    const tab = (q) => {
      const name = `${this._t(`quarter_${q}`)} ${this._quarterYear(q)}`;
      return (
        `<button type="button" class="qb" data-period="q${q}" data-c="rq${q}" aria-pressed="${period === `q${q}`}" ` +
        `aria-label="Q${q}, ${dynamisEsc(name)}" title="${dynamisEsc(name)}">Q${q}</button>`
      );
    };
    return (
      `<div class="prng" role="group" aria-label="${this._th("g_period")}">` +
      `<div class="rg">${DYNAMIS_PERIODS.map(row).join("")}</div>` +
      `<div class="rg rq" role="group" aria-label="${this._th("quarter")}"><div class="sh">${this._th("quarter")}</div>` +
      `<div class="qs" style="--n:${quarters.length}">${quarters.map(tab).join("")}</div></div></div>`
    );
  }

  _calendarHtml() {
    const { y, m, level, start } = this._cal;
    const span = this._span();
    const today = this._key(this._ymd(new Date()));
    const [from, to] = [this._key(span.from), this._key(span.to)];
    const single = span.days === 1;
    const cells = [];
    let title;
    let lead = "";
    if (level === "days") {
      title = this._dayText("my", { month: "long", year: "numeric" }, { y, m, d: 1 });
      const monday = { y: 2024, m: 0, d: 1 };
      for (let i = 0; i < 7; i += 1) {
        lead += `<span class="wd">${dynamisEsc(this._dayText("wd", { weekday: "short" }, this._addDays(monday, i)))}</span>`;
      }
      lead += `<span></span>`.repeat((new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7);
      const count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      for (let d = 1; d <= count; d += 1) {
        const key = this._key({ y, m, d });
        const long = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
        const inside = !start && key >= from && key <= to;
        cells.push({
          v: d,
          key,
          text: d,
          name: this._dayText("full", long, { y, m, d }),
          on: start ? key === start : inside && single,
          part: inside && !single,
        });
      }
    } else if (level === "months") {
      title = String(y);
      for (let i = 0; i < 12; i += 1) {
        const p = { y, m: i, d: 1 };
        const key = this._key(p).slice(0, 7);
        const name = this._dayText("my", { month: "long", year: "numeric" }, p);
        cells.push({ v: i, key, text: this._dayText("ms", { month: "short" }, p), name, on: from.startsWith(key) });
      }
    } else {
      const base = y - (y % 12);
      title = `${base} – ${base + 11}`;
      for (let i = base; i < base + 12; i += 1) {
        cells.push({ v: i, key: String(i), text: String(i), name: String(i), on: from.startsWith(String(i)) });
      }
    }
    for (const c of cells) c.kwh = this._hasData(c.key) ? this._dayEnergy(c.key) : null;
    const most = Math.max(0.001, ...cells.map((c) => c.kwh || 0));
    const what = this._t(`cal_${this._config.calendar_value}`);
    const grid = cells
      .map((c) => {
        const value = c.kwh === null ? "" : `, ${what} ${this._num(c.kwh, 1)} kWh`;
        const now = today.startsWith(c.key) ? ' aria-current="date"' : "";
        // The bar is stronger with more energy: one color from light to full.
        const bar = c.kwh === null ? "" : `<i class="hb" style="--v:${Math.round(20 + (80 * c.kwh) / most)}%"></i>`;
        return (
          `<button type="button" data-pick="${c.v}" data-c="p${c.v}" aria-pressed="${c.on}"${now}` +
          `${c.part ? ' class="inr"' : ""} aria-label="${dynamisEsc(c.name + value)}"` +
          `${this._hasData(c.key) ? "" : " disabled"}><span>${dynamisEsc(c.text)}</span>` +
          `${c.kwh === null ? "" : `<span class="dv">${this._num(c.kwh, 1)}</span>`}${bar}</button>`
        );
      })
      .join("");
    const turn = (dir, icon) => {
      const name = this._th(`${dir < 0 ? "prev" : "next"}_${{ days: "month", months: "year", years: "years" }[level]}`);
      return `<button type="button" data-turn="${dir}" data-c="t${dir}" aria-label="${name}">${dynamisIcon(icon)}</button>`;
    };
    const up = { days: "cal_months", months: "cal_years" }[level];
    const head = up
      ? `<button type="button" class="pt" data-up="${up.slice(4)}" data-c="up" ` +
        `aria-label="${dynamisEsc(title)}, ${this._th(up)}">${dynamisEsc(title)}${dynamisIcon("down")}</button>`
      : `<b class="pt">${title}</b>`;
    const tone = { discharged: "home", charged: "green", solar: "solar" }[this._config.calendar_value];
    return (
      `<div class="pop t-${tone}" role="dialog" aria-label="${this._th("choose_date")}"><div class="pbody">` +
      `${this._periodsHtml()}<div class="pcal"><div class="ph">${turn(-1, "left")}${head}${turn(1, "right")}</div>` +
      `<div class="pg ${level}">${lead}${grid}</div>` +
      `<div class="pf" role="status">${start ? this._th("cal_end") : `${dynamisEsc(what)}, kWh`}</div></div></div></div>`
    );
  }
}
