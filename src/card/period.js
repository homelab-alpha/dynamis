// The period of the traces: a day, a week, a month, a year, a quarter, or an own period, as in Kairos. Mixed into
// DynamisCard (see card/assemble.js).

class DynamisCardPeriod {
  _period() {
    return this._ui.period || (this._config && this._config.period) || "day";
  }

  /** First and last day of the period that holds the day `p`. A week starts on Monday, as in Kairos. */
  _periodOf(p) {
    const period = this._period();
    const months = (m, n) => ({ from: { y: p.y, m, d: 1 }, to: this._addDays({ y: p.y, m: m + n, d: 1 }, -1) });
    if (period === "custom") return { from: this._fromKey(this._ui.from), to: this._fromKey(this._ui.to) };
    if (period === "month") return months(p.m, 1);
    if (period === "year") return months(0, 12);
    if (period[0] === "q") return months(3 * (Number(period[1]) - 1), 3);
    if (period === "week") {
      const from = this._monday(p);
      return { from, to: this._addDays(from, 6) };
    }
    return { from: p, to: p };
  }

  _monday(p) {
    return this._addDays(p, -((new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay() + 6) % 7));
  }

  _daysBetween(a, b) {
    return Math.round((Date.UTC(b.y, b.m, b.d) - Date.UTC(a.y, a.m, a.d)) / DYNAMIS_DAY_MS);
  }

  /**
   * The period that shows now: its days, and its start and end in milliseconds. Without a chosen date it follows the
   * clock, so a wall display goes to the next day by itself. `res` is the step: 5minute (Home Assistant keeps it for
   * about ten days), hour, day, or week.
   */
  _span() {
    const today = this._ymd(new Date());
    const { from, to } = this._periodOf(this._ui.date ? this._fromKey(this._ui.date) : today);
    const days = this._daysBetween(from, to) + 1;
    return {
      period: this._period(),
      from,
      to,
      days,
      t0: this._midnight(from),
      t1: this._midnight(this._addDays(to, 1)),
      current: this._key(from) <= this._key(today) && this._key(to) >= this._key(today),
      last: this._key(to) >= this._key(today),
      res: days === 1 ? "5minute" : days <= 62 ? "hour" : days <= 184 ? "day" : "week",
    };
  }

  /** Shows the period that holds a day; the present period is stored as "no date", so it follows the clock. */
  _goTo(p) {
    const today = this._key(this._ymd(new Date()));
    const { from, to } = this._periodOf(p);
    this._ui.date = this._key(from) <= today && today <= this._key(to) ? undefined : this._key(p);
    this._pin = this._at = null;
    this._update();
  }

  /** The arrows go one period back or forward; a quarter goes one year, as in Kairos. */
  _stepPeriod(dir) {
    const { from, to, days } = this._span();
    const period = this._period();
    if (period === "custom") {
      this._ui.from = this._key(this._addDays(from, dir * days));
      this._ui.to = this._key(this._addDays(to, dir * days));
      this._goTo(this._addDays(from, dir * days));
    } else if (period[0] === "q") this._goTo({ ...from, y: from.y + dir });
    else this._goTo(this._addDays(dir < 0 ? from : to, dir));
  }

  /** Chooses a period in the calendar. */
  _choosePeriod(period) {
    this._ui.period = period;
    this._ui.date = undefined;
    const today = this._ymd(new Date());
    this._goTo(period[0] === "q" ? { y: this._quarterYear(Number(period[1])), m: 3 * (period[1] - 1), d: 1 } : today);
  }

  /** The year of a quarter: this year when it has data, otherwise last year; null without data. */
  _quarterYear(q) {
    const { y } = this._ymd(new Date());
    const has = (year) => [1, 2, 3].some((i) => this._hasData(`${year}-${String(3 * (q - 1) + i).padStart(2, "0")}`));
    return [y, y - 1].find(has) || null;
  }

  /** The dates of the period, or Today and Yesterday. */
  _spanText({ period, from, to, days }) {
    if (days > 1) {
      if (period === "month") return this._dayText("my", { month: "long", year: "numeric" }, from);
      if (period === "year") return String(from.y);
      if (period[0] === "q") return `${this._t(`quarter_${period[1]}`)} ${from.y}`;
      return this._dayText("range", { month: "short", day: "numeric" }, from, to);
    }
    const today = this._ymd(new Date());
    if (this._key(from) === this._key(today)) return this._t("today");
    if (this._key(from) === this._key(this._addDays(today, -1))) return this._t("yesterday");
    return this._dayText("wdm", { weekday: "short", month: "short", day: "numeric" }, from);
  }

  _periodHtml() {
    const nav = (dir, icon) => `<button type="button" class="nav" data-act="${dir}">${dynamisIcon(icon)}</button>`;
    return (
      `<div class="dwrap"><div class="dstep" role="group" aria-label="${this._th("g_date")}">${nav("back", "left")}` +
      `<button type="button" class="dlabel" data-act="now">${this._th("today")}</button>${nav("forward", "right")}</div>` +
      `<button type="button" class="cbtn" data-act="calendar" aria-haspopup="dialog" ` +
      `aria-label="${this._th("choose_date")}" title="${this._th("choose_date")}">${dynamisIcon("calendar")}</button>` +
      `<div class="cal"></div></div>`
    );
  }

  /** Updates the arrows in place, so the buttons keep their focus. */
  _syncPeriod() {
    const w = this._el.ctl.querySelector(".dwrap");
    if (!w) {
      this._closeCalendar();
      return;
    }
    const span = this._span();
    const [back, forward] = w.querySelectorAll(".nav");
    back.disabled = !!this._days.first && this._key(span.from) <= this._days.first;
    forward.disabled = span.last;
    const unit = this._period() === "day" ? "day" : "period";
    [back, forward].forEach((b, i) => {
      const name = this._t(`${i ? "next" : "prev"}_${unit}`);
      b.setAttribute("aria-label", name);
      b.title = name;
    });
    w.querySelector(".cbtn").setAttribute("aria-expanded", String(!!this._cal));
    this._renderCalendar();
  }
}
