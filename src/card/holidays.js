// The Dutch holidays on the wall display, see the options `holidays` and `holiday_days`: which one it is now. The
// pictures are in card/decorations.js. Mixed into DynamisCard (see card/assemble.js).

/** Easter Sunday of a year, in days since 1970, for each year of the present calendar. */
function dynamisEaster(year) {
  const [a, b, c] = [year % 19, Math.floor(year / 100), year % 100];
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1) / DYNAMIS_DAY_MS;
}

/**
 * The holidays of a moment that has started: pairs of a name and a picture. `light` is whether the sun is up. The flag
 * follows the rules of the Dutch government: from sunrise to sunset, and on May 4 at half-mast from 18:00 to sunset.
 * When two days fall together, the first one shows.
 */
function dynamisHolidays({ year, month, day, hour }, light) {
  const today = Date.UTC(year, month - 1, day) / DYNAMIS_DAY_MS;
  // January 1, 1970 was a Thursday. A week starts on Sunday, with 0.
  const week = (today + 4) % 7;
  const after = today - dynamisEaster(year);
  const is = (m, d) => month === m && day === d;
  const nth = (n, w, m) => month === m && week === w && Math.ceil(day / 7) === n;
  // King's Day is a day earlier when April 27 is a Sunday.
  const kings = (Date.UTC(year, 3, 27) / DYNAMIS_DAY_MS + 4) % 7 === 0 ? 26 : 27;
  return [
    ["new_year", is(1, 1) && hour < 1, "fireworks"],
    ["new_year", (is(12, 31) && hour >= 18) || (is(1, 1) && hour < 3), "rockets"],
    ["remembrance_day", is(5, 4) && hour >= 18 && light, "half"],
    ["liberation_day", is(5, 5) && light, "flag"],
    ["kings_day", is(4, kings) && light, "orange"],
    ["good_friday", after === -2, "cross"],
    ["easter", after === 0 || after === 1, "eggs"],
    ["ascension_day", after === 39, "bikes"],
    ["pentecost", after === 49 || after === 50, "dove"],
    ["valentines_day", is(2, 14), "hearts"],
    ["carnival", after >= -49 && after <= -47, "carnival"],
    ["epiphany", is(1, 6) && hour >= 17, "kings"],
    ["mothers_day", nth(2, 0, 5), "flowers"],
    ["fathers_day", nth(3, 0, 6), "barbecue"],
    ["veterans_day", month === 6 && week === 6 && day > 23 && light, "carnations"],
    ["princes_day", nth(3, 2, 9) && light, "coach"],
    ["animal_day", is(10, 4), "pets"],
    ["halloween", is(10, 31) && hour >= 12 && !light, "pumpkins"],
    ["saint_martin", is(11, 11) && hour >= 17 && hour < 21, "lanterns"],
    ["sinterklaas", is(12, 5) && hour >= 17, "gifts"],
    ["christmas", (is(12, 24) && hour >= 17) || is(12, 25) || is(12, 26), "snow"],
  ]
    .filter((row) => row[1])
    .map(([name, , picture]) => [name, picture]);
}

/** The next day of every holiday from today, as the start of that day in UTC. Good for a list, not for the hour. */
function dynamisNextHolidays(now) {
  const next = {};
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  // Every holiday comes back within 13 months. The hours are those at which one of them starts.
  for (let n = 0; n < 400 && Object.keys(next).length < DYNAMIS_HOLIDAYS.length; n += 1) {
    const date = new Date(today + n * DYNAMIS_DAY_MS);
    const day = { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
    for (const hour of [12, 18])
      for (const light of [true, false])
        for (const [name] of dynamisHolidays({ ...day, hour }, light)) next[name] = next[name] ?? date.getTime();
  }
  return next;
}

/**
 * The holidays that show with `holiday_days: auto`: all of them in the Netherlands, and elsewhere those of most
 * countries.
 */
function dynamisOwnHolidays(hass) {
  const { country } = (hass && hass.config) || {};
  // Home Assistant does not know the country of an old installation.
  const dutch = country ? country === "NL" : !!hass && /^nl/.test(hass.language || "");
  return dutch ? DYNAMIS_HOLIDAYS : DYNAMIS_HOLIDAYS_ABROAD;
}

class DynamisCardHolidays {
  /** The names of the holidays that the user wants to see. */
  _holidays() {
    const { holidays, holiday_days: days } = this._config;
    if (holidays === "off") return [];
    return Array.isArray(days) ? days : dynamisOwnHolidays(this._hass);
  }

  /** The picture of the holiday of now, or an empty text. */
  _feast({ dark }) {
    const days = this._holidays();
    const found = days.length && dynamisHolidays(this._parts(new Date()), !dark).find(([name]) => days.includes(name));
    return found ? found[1] : "";
  }
}
