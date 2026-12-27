// The period of the traces: day, week, or month, and the steps through time. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardPeriod {
  _period() {
    return this._ui.period || (this._config && this._config.period) || "day";
  }

  /** First and last day of the period that holds the day `p`. A week starts on Monday, as in Kairos. */
  _periodOf(p) {
    const period = this._period();
    if (period === "month") {
      const next = this._addDays({ y: p.y, m: p.m + 1, d: 1 }, 0);
      return { from: { y: p.y, m: p.m, d: 1 }, to: this._addDays(next, -1) };
    }
    if (period === "week") {
      const from = this._addDays(p, -((new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay() + 6) % 7));
      return { from, to: this._addDays(from, 6) };
    }
    return { from: p, to: p };
  }

  /**
   * The period that shows now: its days, and its start and end in milliseconds. Without a chosen date it follows the
   * clock, so a wall display goes to the next day by itself.
   */
  _span() {
    const today = this._ymd(new Date());
    const { from, to } = this._periodOf(this._ui.date ? this._fromKey(this._ui.date) : today);
    return {
      from,
      to,
      t0: this._midnight(from),
      t1: this._midnight(this._addDays(to, 1)),
      current: this._key(to) >= this._key(today),
    };
  }

  /** Shows the period that holds a day; the present period is stored as "no date". */
  _goTo(p) {
    const today = this._key(this._ymd(new Date()));
    const { from, to } = this._periodOf(p);
    this._ui.date = this._key(from) <= today && today <= this._key(to) ? undefined : this._key(p);
    this._pin = this._at = null;
    this._update();
  }

  _stepPeriod(dir) {
    const { from, to } = this._span();
    this._goTo(this._addDays(dir < 0 ? from : to, dir));
  }

  /** The name of the period: Today, Yesterday, a date, a week, or a month. */
  _spanText({ from, to }) {
    const period = this._period();
    if (period === "month") return this._dayText("my", { month: "long", year: "numeric" }, from);
    if (period === "week") return this._dayText("range", { month: "short", day: "numeric" }, from, to);
    const today = this._ymd(new Date());
    if (this._key(from) === this._key(today)) return this._t("today");
    if (this._key(from) === this._key(this._addDays(today, -1))) return this._t("yesterday");
    return this._dayText("wdm", { weekday: "short", month: "short", day: "numeric" }, from);
  }

  _periodHtml() {
    const nav = (dir, icon) => `<button type="button" class="nav" data-act="${dir}">${dynamisIcon(icon)}</button>`;
    return (
      `<div class="dwrap"><div class="dstep" role="group" aria-label="${this._th("g_date")}">${nav("back", "left")}` +
      `<button type="button" class="dlabel" data-act="now"></button>${nav("forward", "right")}</div>` +
      `<button type="button" class="cbtn" data-act="calendar" aria-haspopup="dialog" ` +
      `aria-label="${this._th("choose_date")}" title="${this._th("choose_date")}">${dynamisIcon("calendar")}</button>` +
      `<div class="cal"></div></div>`
    );
  }

  /** Updates the date in place, so the buttons keep their focus. */
  _syncPeriod() {
    const w = this._el.ctl.querySelector(".dwrap");
    if (!w) {
      this._closeCalendar();
      return;
    }
    const span = this._span();
    const period = this._period();
    const [back, forward] = w.querySelectorAll(".nav");
    back.disabled = !!this._days.first && this._key(span.from) <= this._days.first;
    forward.disabled = span.current;
    [back, forward].forEach((b, i) => {
      const name = this._t(`${i ? "next" : "prev"}_${period}`);
      b.setAttribute("aria-label", name);
      b.title = name;
    });
    const label = w.querySelector(".dlabel");
    label.textContent = this._spanText(span);
    label.setAttribute("aria-label", `${label.textContent}, ${this._t("go_now")}`);
    label.title = this._t("go_now");
    w.querySelector(".cbtn").setAttribute("aria-expanded", String(!!this._cal));
    this._renderCalendar();
  }
}
