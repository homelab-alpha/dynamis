// The calendar of the traces: days, months, and years. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardCalendar {
  /**
   * Reads for which days Home Assistant has statistics, so the calendar offers only those. It asks once a day, because
   * the answer covers the whole life of the sensor.
   */
  _loadDays() {
    const id = this._id("battery_power");
    const today = this._key(this._ymd(new Date()));
    if (this._days.id === id && this._days.today === today) return;
    this._days = { id, today, first: null, set: null };
    const mine = this._days;
    this._statistics([id], "day", Date.UTC(2020, 0, 1), Date.now())
      .then((result) => {
        if (mine !== this._days) return;
        const keys = (result[id] || []).map((r) => this._key(this._ymd(new Date(dynamisMs(r.start)))));
        mine.set = new Set([...keys, today]);
        mine.first = [...mine.set].sort()[0];
        this._syncPeriod();
      })
      .catch(() => {});
  }

  _openCalendar() {
    const { y, m } = this._span().from;
    this._cal = { y, m, level: this._period() === "month" ? "months" : "days" };
    document.addEventListener("pointerdown", this._onOutside, true);
    this._syncPeriod();
    const b =
      this._el.ctl.querySelector('.pop button[aria-pressed="true"]') ||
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

  /** A tap on a year or a month goes one level down; a tap on a day, or on a month in the month period, chooses it. */
  _pickCalendar(value) {
    const c = this._cal;
    if (c.level === "years") this._cal = { ...c, y: Number(value), level: "months" };
    else if (c.level === "months" && this._period() !== "month") this._cal = { ...c, m: Number(value), level: "days" };
    else {
      const p = c.level === "months" ? { y: c.y, m: Number(value), d: 1 } : { y: c.y, m: c.m, d: Number(value) };
      this._closeCalendar(true);
      this._goTo(p);
      return;
    }
    this._renderCalendar();
    const b = this._el.ctl.querySelector(".pop .pg button:not(:disabled)");
    if (b) b.focus({ preventScroll: true });
  }

  _renderCalendar() {
    const wrap = this._el.ctl.querySelector(".cal");
    if (!wrap) return;
    const html = this._cal ? this._calendarHtml() : "";
    if (this._html.cal === html && wrap.innerHTML !== "") return;
    this._html.cal = html;
    const active = this.shadowRoot.activeElement;
    const key = active && wrap.contains(active) ? active.dataset.c : null;
    wrap.innerHTML = html;
    if (!key || !this._cal) return;
    // A button that is gone gives the focus to the title, so the keys keep working.
    const again = wrap.querySelector(`[data-c="${CSS.escape(key)}"]:not(:disabled)`) || wrap.querySelector("button.pt");
    if (again) again.focus({ preventScroll: true });
  }

  _calendarHtml() {
    const { y, m, level } = this._cal;
    const span = this._span();
    const today = this._key(this._ymd(new Date()));
    const [from, to] = [this._key(span.from), this._key(span.to)];
    const set = this._days.set;
    // A day, month, or year can be chosen when a day in it has data. Until that is known, everything until today can.
    const has = (start) => (set ? [...set].some((k) => k.startsWith(start)) : start <= today.slice(0, start.length));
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
        const on = key >= from && key <= to;
        cells.push({
          v: d,
          text: d,
          name: this._dayText("full", long, { y, m, d }),
          ok: has(key),
          on,
          now: key === today,
        });
      }
    } else if (level === "months") {
      title = String(y);
      for (let i = 0; i < 12; i += 1) {
        const p = { y, m: i, d: 1 };
        const start = this._key(p).slice(0, 7);
        cells.push({
          v: i,
          text: this._dayText("ms", { month: "short" }, p),
          name: this._dayText("my", { month: "long", year: "numeric" }, p),
          ok: has(start),
          on: from.startsWith(start),
          now: today.startsWith(start),
        });
      }
    } else {
      const base = y - (y % 12);
      title = `${base} – ${base + 11}`;
      for (let i = base; i < base + 12; i += 1) {
        const v = String(i);
        cells.push({ v, text: v, name: v, ok: has(v), on: from.startsWith(v), now: today.startsWith(v) });
      }
    }
    const grid = cells
      .map(
        (c) =>
          `<button type="button" data-pick="${c.v}" data-c="p${c.v}" aria-pressed="${c.on}"` +
          `${c.now ? ' aria-current="date"' : ""} aria-label="${dynamisEsc(c.name)}"${c.ok ? "" : " disabled"}>` +
          `${dynamisEsc(c.text)}</button>`,
      )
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
    return (
      `<div class="pop" role="dialog" aria-label="${this._th("choose_date")}">` +
      `<div class="ph">${turn(-1, "left")}${head}${turn(1, "right")}</div>` +
      `<div class="pg ${level}">${lead}${grid}</div></div>`
    );
  }
}
