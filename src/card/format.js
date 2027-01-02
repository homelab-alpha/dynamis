// Locale, time zone, and the formatting of texts, numbers, times, and states. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardFormat {
  _loc() {
    const h = this._hass;
    return (
      (h && ((h.locale && h.locale.language) || h.language)) ||
      (typeof navigator !== "undefined" && navigator.language) ||
      "en"
    );
  }

  _lang() {
    return String(this._loc()).toLowerCase().split("-")[0];
  }

  /** Translation, with English as the fallback, or undefined when the key does not exist. */
  _raw(key) {
    const d = DYNAMIS_I18N[this._lang()] || DYNAMIS_I18N.en;
    return d[key] !== undefined ? d[key] : DYNAMIS_I18N.en[key];
  }

  _t(key, vars) {
    let s = this._raw(key);
    if (s === undefined) s = key;
    if (vars) Object.keys(vars).forEach((k) => (s = s.split("{" + k + "}").join(vars[k])));
    return s;
  }

  /** Like `_t`, but escaped for HTML content and attributes; use it for every translation placed in markup. */
  _th(key, vars) {
    return dynamisEsc(this._t(key, vars));
  }

  _cached(key, make) {
    if (!this._cache[key]) this._cache[key] = make();
    return this._cache[key];
  }

  /** Locale for numbers: the number format of the Home Assistant profile, else the language. */
  _numLoc() {
    const f = this._hass && this._hass.locale && this._hass.locale.number_format;
    return { comma_decimal: "en-US", decimal_comma: "de", space_comma: "fr", none: "en-US" }[f] || this._loc();
  }

  /** A number with a fixed number of decimals, or an en dash when there is no value. */
  _num(v, dec = 0) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "–";
    const loc = this._numLoc();
    const none = this._hass && this._hass.locale && this._hass.locale.number_format === "none";
    const nf = this._cached(`nf|${loc}|${dec}|${none}`, () => {
      const o = { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: !none };
      try {
        return new Intl.NumberFormat(loc, o);
      } catch (err) {
        return new Intl.NumberFormat("en", o);
      }
    });
    // Rounding first avoids "-0".
    const r = Number(v.toFixed(dec));
    return nf.format(r === 0 ? 0 : r);
  }

  /** A power factor: the battery reports 1 for 1.00, so a value up to 1 is a ratio and a higher one a percentage. */
  _factor(v) {
    if (v === null) return "–";
    return Math.abs(v) <= 1 ? this._num(v, 2) : `${this._num(v)} %`;
  }

  _hour12() {
    // The `time_format` option (auto | 12 | 24) wins; `auto` follows the Home Assistant profile.
    const own = String(this._config && this._config.time_format);
    if (own === "12" || own === "24") return own === "12";
    const tf = this._hass && this._hass.locale && this._hass.locale.time_format;
    return tf === "12" ? true : tf === "24" ? false : undefined;
  }

  _date(name, date, extra) {
    const loc = this._loc();
    const tz = (this._hass && this._hass.config && this._hass.config.time_zone) || undefined;
    const h12 = this._hour12();
    return this._cached(`dt|${name}|${loc}|${tz}|${h12}`, () => {
      const o = { timeZone: tz, ...extra };
      if (extra.hour && h12 === true) o.hour12 = true;
      else if (extra.hour && h12 === false) o.hourCycle = "h23";
      try {
        return new Intl.DateTimeFormat(loc, o);
      } catch (err) {
        return new Intl.DateTimeFormat("en-GB", { ...o, timeZone: undefined });
      }
    }).format(date);
  }

  _time(date) {
    return this._date("time", date, { hour: "2-digit", minute: "2-digit" });
  }

  /** The time with its seconds. */
  _seconds(date) {
    return this._date("seconds", date, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  /** The time of a moment; with the weekday when it is not today. */
  _moment(date) {
    const day = (d) => this._date("key", d, { year: "numeric", month: "2-digit", day: "2-digit" });
    const time = this._time(date);
    return day(date) === day(new Date()) ? time : `${this._date("wd", date, { weekday: "short" })} ${time}`;
  }

  _day(date) {
    return this._date("day", date, { year: "numeric", month: "short", day: "numeric" });
  }

  _dur(minutes) {
    const m = Math.round(minutes);
    return m >= 60 ? this._t("dur_hm", { h: Math.floor(m / 60), m: m % 60 }) : this._t("dur_m", { m });
  }

  /** The day that is `days` days after today. */
  _inDays(days) {
    return this._addDays(this._ymd(new Date()), Math.round(days));
  }

  /** A number of days from today in years, months, and days of the calendar. A part that is zero stays away. */
  _durDays(days) {
    const from = this._ymd(new Date());
    const to = this._inDays(days);
    // The same day of the month, `n` months later, or the last day of a shorter month.
    const later = (n) => {
      const last = this._addDays({ y: from.y, m: from.m + n + 1, d: 1 }, -1);
      return { ...last, d: Math.min(from.d, last.d) };
    };
    let n = (to.y - from.y) * 12 + to.m - from.m;
    if (this._daysBetween(later(n), to) < 0) n -= 1;
    const parts = [
      ["dur_y", Math.floor(n / 12)],
      ["dur_mo", n % 12],
      ["dur_d", this._daysBetween(later(n), to)],
    ].filter(([, v]) => v > 0);
    return (parts.length ? parts : [["dur_d", 0]]).map(([key, v]) => this._t(key, { n: v })).join(" ");
  }

  /** The text of a state, translated when the dictionary has it: "No Events" is the key `s_no_events`. */
  _state(text) {
    if (text === null || text === undefined) return "–";
    const key = "s_" + text.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const own = this._raw(key);
    return own === undefined ? text : own;
  }
}
