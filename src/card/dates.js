// Dates in the time zone of Home Assistant. A day is { y, m, d } with m from 0. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardDates {
  /** The numbers of a moment in the time zone of Home Assistant. */
  _parts(date) {
    const tz = (this._hass && this._hass.config && this._hass.config.time_zone) || undefined;
    const make = (timeZone) =>
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        second: "numeric",
      });
    const f = this._cached(`parts|${tz}`, () => {
      try {
        return make(tz);
      } catch (err) {
        return make(undefined);
      }
    });
    const o = {};
    for (const p of f.formatToParts(date)) if (p.type !== "literal") o[p.type] = Number(p.value);
    return o;
  }

  _ymd(date) {
    const o = this._parts(date);
    return { y: o.year, m: o.month - 1, d: o.day };
  }

  _key(p) {
    return `${p.y}-${String(p.m + 1).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
  }

  _fromKey(key) {
    const [y, m, d] = key.split("-").map(Number);
    return { y, m: m - 1, d };
  }

  _addDays(p, n) {
    const t = new Date(Date.UTC(p.y, p.m, p.d + n));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() };
  }

  /** The start of a day in milliseconds. It looks twice, because the clock can change on that day. */
  _midnight(p) {
    const want = Date.UTC(p.y, p.m, p.d);
    let ms = want;
    for (let i = 0; i < 2; i += 1) {
      const o = this._parts(new Date(ms));
      ms += want - Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second);
    }
    return ms;
  }

  /** Formats a day; noon in UTC is the same day everywhere. `to` makes it a range. */
  _dayText(name, options, p, to) {
    const loc = this._loc();
    const f = this._cached(`day|${name}|${loc}`, () => {
      try {
        return new Intl.DateTimeFormat(loc, { timeZone: "UTC", ...options });
      } catch (err) {
        return new Intl.DateTimeFormat("en", { timeZone: "UTC", ...options });
      }
    });
    const noon = (x) => new Date(Date.UTC(x.y, x.m, x.d, 12));
    return to ? f.formatRange(noon(p), noon(to)) : f.format(noon(p));
  }
}
