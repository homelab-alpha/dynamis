// The sun or the moon next to the charge, with the real height of the sun, the phase of the moon, and the clouds that
// the weather or the solar power tells; and the best angle of the panels. Mixed into DynamisCard (see
// card/assemble.js).

/** The least light for each kind of sky, as a part of the light with a clear sky: from sunny to heavy clouds. */
const DYNAMIS_SKIES = [0.7, 0.45, 0.28, 0.12, 0];
/** Per kind of sky: the place and the size of the sun, and the clouds with their place, their size, and their color. */
const DYNAMIS_SKY_LOOKS = [
  [[0, 0, 21], []],
  [[-3, -3.5, 17], [[9, 11, 11, "thin"]]],
  [[-6, -6.5, 15], [[4, 8, 16, "thin"]]],
  [[-8, -9, 12], [[1, 5, 20, "gray"]]],
  [null, [[6, -6, 15, "far"], [-1, 6, 20, "dark"]]],
]; // prettier-ignore
/** The dark spots on the moon: the place, the size, and how dark, for a moon with radius 1. */
const DYNAMIS_SPOTS = [
  [-0.34, -0.42, 0.3, 0.26, 0.3],
  [0.2, -0.36, 0.22, 0.2, 0.34],
  [0.42, -0.1, 0.24, 0.2, 0.32],
  [-0.5, 0.02, 0.26, 0.36, 0.22],
  [-0.2, 0.36, 0.24, 0.18, 0.22],
  [0.64, 0.22, 0.12, 0.2, 0.2],
  [0.1, 0.66, 0.1, 0.08, 0.2],
];

/** Two colors in one, `f` from 0 to 1. */
function dynamisMixColor(a, b, f) {
  const part = (c, i) => parseInt(c.slice(i, i + 2), 16);
  const both = (i) => Math.round(part(a, i) * (1 - f) + part(b, i) * f);
  return `#${[1, 3, 5].map((i) => both(i).toString(16).padStart(2, "0")).join("")}`;
}

/** The lit part of the moon as a path around 0, 0. */
function dynamisMoonShape(r, { phase, grows }) {
  const k = Math.cos(2 * Math.PI * phase);
  const inner = grows === k > 0 ? 0 : 1;
  return `M0 ${-r}A${r} ${r} 0 0 ${grows ? 1 : 0} 0 ${r}A${(Math.abs(k) * r).toFixed(2)} ${r} 0 0 ${inner} 0 ${-r}Z`;
}

class DynamisCardSky {
  /** The location of Home Assistant, or null. It stays in the browser. */
  _spot() {
    const { latitude: lat, longitude: lon } = (this._hass && this._hass.config) || {};
    return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
  }

  /** The direction of the panels in degrees, with 180 for the south. A pair of directions has two sides. */
  _sides(spot) {
    const c = this._config;
    // Below the equator, panels look to the north unless the user chose a direction.
    if (!this._chosen.panel_direction && spot.lat < 0) return [0];
    return (
      { south: [180], southeast_southwest: [135, 225], east_west: [90, 270] }[c.panel_direction] || [c.panel_azimuth]
    );
  }

  /**
   * The light of the sun, from 0 to 1: the performance of the panels as a part of what they can give with a clear sky.
   * It is the average of ten minutes, so the clouds do not jump. In doubt the sky is clear: with a full battery, which
   * can lower the solar power, with a sun that is too low to tell, and without the installed power of the panels.
   */
  _sunLight(m, sun, spot) {
    const now = this._val("solar_panels_performance");
    const last = this._now24 && this._now24.performance(Date.now());
    const part = last === null || last === undefined ? now : last;
    const most = dynamisClearPower(sun, this._sides(spot));
    if (part === null || m.soc === null || m.soc >= 99.9 || most < 0.04) return 1;
    return dynamisClamp(part / 100 / most, 0, 1);
  }

  /** The sun or the moon, and the real weather when it is known. */
  _skyHtml(m) {
    const w = this._weather();
    const icon = this._skyPicture(m, w);
    if (!w) return icon;
    return `<span class="skybox" title="${dynamisEsc(w.more.join(", "))}">${icon}${this._weatherHtml(w)}</span>`;
  }

  /** The sun by day, or the moon at night while it is up. Without a location there is nothing to show. */
  _skyPicture(m, w) {
    const spot = this._spot();
    const c = this._config;
    if (!spot || (!c.show_sun && !c.show_moon)) return "";
    const now = Date.now();
    const sun = dynamisSunAt(now, spot);
    // From 0 at the rise or the set to 1 when the sun or the moon is well up.
    const up = (alt, level) => {
      const k = dynamisClamp((alt - level) / 4, 0, 1);
      return k * k * (3 - 2 * k);
    };
    const falls = w ? this._weatherIcon(w) : "";
    if (sun.alt > DYNAMIS_SUN_LEVEL) {
      if (!c.show_sun) return "";
      const clear = up(sun.alt, DYNAMIS_SUN_LEVEL);
      // The real weather goes before the clouds that follow from the solar power.
      if (w) return this._skyIcon(w.name, this._sunLook(w.sky, DYNAMIS_WEATHER_LIGHT[w.sky], sun.alt) + falls, clear);
      const light = this._sunLight(m, sun, spot);
      const sky = DYNAMIS_SKIES.findIndex((least) => light >= least);
      return this._skyIcon(this._t(`sky_${sky}`), this._sunLook(sky, light, sun.alt), clear);
    }
    if (!c.show_moon) return "";
    const moon = dynamisMoonAt(now, spot);
    const there = moon.alt > DYNAMIS_MOON_LEVEL;
    // After the sunset the moon comes in the twilight, and it is gone at the sunrise.
    const dark = dynamisClamp((DYNAMIS_SUN_LEVEL - sun.alt) / 5, 0, 1);
    const clear = dark * up(moon.alt, DYNAMIS_MOON_LEVEL);
    const phase = dynamisMoonPhase(now);
    const look = there ? this._moonLook(phase, dynamisMoonTilt(moon, sun, phase.grows)) : "";
    const name = there ? this._t(`moon_${phase.n}`) : "";
    if (!w) return there ? this._skyIcon(name, look, clear) : "";
    // The clouds stand in front of the moon, or alone when the moon is not there. Many clouds cover it.
    const alone = !there || w.sky > 2;
    const clouds = w.sky ? this._cloudsLook(alone ? Math.max(w.sky, 2) : w.sky) : "";
    if (alone && !clouds) return "";
    const names = [w.name, name].filter(Boolean).join(", ");
    return this._skyIcon(names, (alone ? "" : look) + clouds + falls, alone ? 1 : clear);
  }

  _skyIcon(name, look, clear) {
    const text = dynamisEsc(name);
    return (
      `<span class="sky"><svg width="44" height="44" viewBox="-22 -22 44 44" role="img" aria-label="${text}">` +
      `<title>${text}</title><g opacity="${(0.25 + 0.75 * clear).toFixed(2)}">${look}</g></svg></span>`
    );
  }

  /** The clouds of a kind of sky. */
  _cloudsLook(sky) {
    return DYNAMIS_SKY_LOOKS[sky][1]
      .map(
        ([x, y, size, tone]) =>
          `<path class="cloud ${tone}" transform="translate(${x} ${y}) scale(${size})" d="${DYNAMIS_CLOUD}"/>`,
      )
      .join("");
  }

  /**
   * The sun without a glow. It is orange near the horizon, bright with much solar power, and pale with little of it.
   */
  _sunLook(sky, light, alt) {
    const [place] = DYNAMIS_SKY_LOOKS[sky];
    const mix = dynamisMixColor;
    const color = mix(mix("#ff9348", "#ffd02a", dynamisClamp(alt / 9, 0, 1)), "#ece4d2", 0.75 * (1 - light) ** 2);
    const stop = (offset, c) => `<stop offset="${offset}" stop-color="${c}"/>`;
    const sun = place
      ? `<defs><radialGradient id="k-sun">${stop(0, mix(color, "#fffbe2", 0.35 + 0.45 * light))}` +
        `${stop(0.55, mix(color, "#fffbe2", 0.2 + 0.3 * light))}${stop(1, color)}</radialGradient></defs>` +
        `<circle cx="${place[0]}" cy="${place[1]}" r="${place[2]}" fill="url(#k-sun)"/>`
      : "";
    return sun + this._cloudsLook(sky);
  }

  /** The moon with its real phase. `tilt` turns its lit side to the sun, as in the real sky. */
  _moonLook(phase, tilt) {
    const r = 21;
    const n = (v) => (v * r).toFixed(1);
    const spots = DYNAMIS_SPOTS.map(
      ([x, y, a, b, dark]) =>
        `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}" fill="#7f88a0" fill-opacity="${dark}"/>`,
    ).join("");
    return (
      `<defs><radialGradient id="k-ball"><stop stop-color="#fffef8"/><stop offset=".7" stop-color="#eceef5"/>` +
      `<stop offset="1" stop-color="#c3c9d8"/></radialGradient>` +
      `<filter id="k-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.5"/></filter>` +
      `<clipPath id="k-round"><circle r="${r}"/></clipPath>` +
      `<mask id="k-lit" maskUnits="userSpaceOnUse" x="-32" y="-32" width="64" height="64">` +
      `<path d="${dynamisMoonShape(r * 1.06, phase)}" fill="#fff" filter="url(#k-soft)" ` +
      `transform="rotate(${tilt.toFixed(1)})"/></mask></defs><g clip-path="url(#k-round)"><circle r="${r}" ` +
      `class="moon"/><g mask="url(#k-lit)"><circle r="${r}" fill="url(#k-ball)"/>${spots}</g></g>`
    );
  }

  /** The best angle of the panels in each season and for the whole year, with the present season marked. */
  _anglesHtml() {
    const spot = this._spot();
    if (!spot) return "";
    const c = this._config;
    const [to] = this._sides(spot);
    const { y, m } = this._ymd(new Date());
    const { seasons, all } = this._cached(`angles|${to}|${spot.lat}|${spot.lon}|${y}`, () =>
      dynamisAngles(to, spot, y),
    );
    const pair = ["southeast_southwest", "east_west"].includes(c.panel_direction);
    const wind = this._t(`wind_${Math.round(to / 45) % 8}`);
    const custom = this._chosen.panel_direction && c.panel_direction === "custom";
    const side = pair
      ? this._t(`to_${c.panel_direction}`)
      : this._t(custom ? "to_degrees" : "to_wind", { n: to, w: wind });
    const icon = (angle) => {
      const [a, b] = [30 * Math.cos(angle * DYNAMIS_RAD), 30 * Math.sin(angle * DYNAMIS_RAD)];
      const top = `${(7 + a).toFixed(1)} ${(33 - b).toFixed(1)}`;
      return (
        `<svg viewBox="0 0 44 36" aria-hidden="true"><path class="gr" d="M3 33H41M${top}V33"/>` +
        `<path class="pa" d="M7 33L${top}"/></svg>`
      );
    };
    const now = dynamisSeason(m, spot.lat);
    const item = (angle, name, here) =>
      `<li${here ? ' aria-current="true"' : ""}>${icon(angle)}<b>${angle}°</b>${name}</li>`;
    const list = seasons.map((angle, i) => item(angle, this._th(DYNAMIS_SEASONS[i][0]), i === now));
    const flat = all === 0 && seasons.every((x) => x === 0);
    return (
      `<h4>${this._th("best_angle")} <small>${dynamisEsc(side)}</small></h4>` +
      (flat
        ? `<p class="flat">${icon(0)}<b>0°</b><span>${this._th("flat_best")}</span></p>`
        : `<ul class="angles">${list.join("")}${item(all, this._th("all_year"), false)}</ul>`)
    );
  }
}
