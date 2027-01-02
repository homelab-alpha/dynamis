// The real weather outside, from a weather entity of Home Assistant, such as `weather.buienradar`. Every weather
// integration uses the same states, so each of them works. Without the entity, or while it is unavailable, the card
// shows no weather. Mixed into DynamisCard (see card/assemble.js).

/**
 * The states of a weather entity. `sky` is the number of the sky in DYNAMIS_SKY_LOOKS. `rain`, `snow`, and `hail` are
 * from 0 to 1, and `least` is the least wind in km/h that the picture shows.
 */
const DYNAMIS_WEATHER = {
  sunny: { sky: 0 },
  "clear-night": { sky: 0 },
  partlycloudy: { sky: 2 },
  cloudy: { sky: 3 },
  fog: { sky: 3, fog: true },
  rainy: { sky: 4, rain: 0.5 },
  pouring: { sky: 4, rain: 1 },
  snowy: { sky: 4, snow: 1 },
  "snowy-rainy": { sky: 4, snow: 0.5, rain: 0.4 },
  hail: { sky: 4, hail: 1 },
  lightning: { sky: 4, flash: true },
  "lightning-rainy": { sky: 4, rain: 0.8, flash: true },
  windy: { sky: 1, least: 45 },
  "windy-variant": { sky: 3, least: 45 },
  exceptional: { sky: 4, least: 60 },
};
/** The units of the wind, in km/h. */
const DYNAMIS_WIND = { "km/h": 1, "m/s": 3.6, mph: 1.609, kn: 1.852, "ft/s": 1.097 };
/** The light of the sun for each kind of sky, when the weather is known. */
const DYNAMIS_WEATHER_LIGHT = [1, 0.8, 0.6, 0.3, 0.1];
/** A cloud with a width of 2 around 0, 0. */
const DYNAMIS_CLOUD = "M-.62 .5a.38 .38 0 0 1-.06-.755A.495 .495 0 0 1 .3-.214A.42 .42 0 1 1 .6 .5Z";

/**
 * The weather in the picture of the wall display, for a part of it `[x, y, width, height]`. Everything comes from fixed
 * numbers, so nothing jumps when the card draws again.
 */
const DYNAMIS_OUTDOORS = (() => {
  const [random, iso] = [dynamisRandom, dynamisIso];
  const list = (n, get) => Array.from({ length: n }, (_, i) => get(i)).join("");
  const move = (time, part = 0) =>
    `animation-duration:${time.toFixed(1)}s;animation-delay:-${(time * part).toFixed(2)}s`;

  /**
   * Clouds that drift behind the home, between the values on the left and on the right. More wind makes them faster.
   */
  const clouds = (w, real, [x, y, wide]) => {
    const count = [0, 2, 3, 4, 5][w.sky];
    const from = x + (real ? 350 : 510);
    const room = x + wide - 230 - from;
    const time = dynamisClamp(3400 / (w.kmh + 12), 32, 170);
    const [start, end] = w.side > 0 ? [0, room] : [room, 0];
    const cloud = (i) => {
      const size = 40 + 34 * random(i * 7.3 + 1);
      const part = (i + 0.4 * random(i * 5.1 + 3)) / count;
      // Without motion, the clouds stand next to each other.
      const style =
        `transform:translateX(${(room * (part + 0.1)).toFixed(0)}px);--from:${start.toFixed(0)}px;` +
        `--to:${end.toFixed(0)}px;${move(time, part)}`;
      return (
        `<g class="drift" style="${style}"><path transform="translate(${from.toFixed(0)} ` +
        `${(y + 48 + 66 * random(i * 3.9 + 2)).toFixed(0)}) scale(${size.toFixed(0)})" d="${DYNAMIS_CLOUD}"/></g>`
      );
    };
    return `<g class="${w.sky > 3 ? "clouds storm" : "clouds"}">${list(count, cloud)}</g>`;
  };

  /**
   * Rain or hail. It is one shape with all drops, drawn twice above each other. When the first has moved one height,
   * the second stands on its place, so the movement has no end. `shift` gives each layer other places.
   */
  const falling = (w, [x, y, wide, high], most, shift) => {
    const part = w.rain || w.hail;
    if (!part) return "";
    const count = Math.round(most * (0.4 + 0.6 * part));
    const long = w.hail ? 0.1 : 11 + 8 * (shift % 3);
    const lean = w.lean * (w.hail ? 0.4 : 0.55);
    const room = Math.abs(lean) * high;
    const drops = list(count, (i) => {
      const px = x - room + random(i * 13.7 + shift * 3.1) * (wide + 2 * room);
      const py = y + random(i * 29.3 + shift * 5.3) * high;
      return [0, 1]
        .map(
          (k) =>
            `M${(px - k * lean * high).toFixed(1)} ${(py - k * high).toFixed(1)}` +
            `l${(lean * long).toFixed(1)} ${long.toFixed(1)}`,
        )
        .join("");
    });
    const time = ((w.hail ? 0.9 : 1.15) + 0.35 * (shift % 3)) * 1.2;
    return (
      `<path d="${drops}" class="${w.hail ? "stones" : "drops"}" style="--sx:${(lean * high).toFixed(0)}px;` +
      `--sy:${high.toFixed(0)}px;${move(time)}"/>`
    );
  };

  /** Rings on the floor where the drops fall. */
  const rings = () =>
    list(16, (i) => {
      const [px, py] = iso(-330 + 640 * random(i * 3.7 + 1), -220 + 430 * random(i * 8.1 + 2)).map((v) => v.toFixed(0));
      const style = move(1.5 + random(i) * 0.8, random(i * 2.3));
      return `<g transform="translate(${px} ${py})"><ellipse rx="11" ry="5.5" class="ring" style="${style}"/></g>`;
    });

  /** Mist that hangs low around the home. */
  const fog = () => {
    // prettier-ignore
    const bands = [[900, 300, 400, 62, 19], [700, 390, 460, 58, 23], [1010, 380, 330, 60, 27], [420, 420, 380, 52, 31]];
    const stop = (at, clear) => `<stop offset="${at}" stop-color="var(--o-fog)" stop-opacity="${clear}"/>`;
    return (
      `<defs><radialGradient id="w-fog">${stop(0, 1)}${stop(1, 0)}</radialGradient></defs>` +
      bands
        .map(
          ([cx, cy, rx, ry, time], i) =>
            `<g class="fog" style="${move(time, i * 0.3)}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ` +
            `fill="url(#w-fog)"/></g>`,
        )
        .join("")
    );
  };

  /** Lightning behind the home: one soft flash in nine seconds, and never more, because flashes can be harmful. */
  const lightning = ([, top], [x, y, wide, high]) =>
    `<rect x="${x}" y="${y}" width="${wide}" height="${high}" class="flash" style="${move(9)}"/>` +
    `<path transform="translate(722 ${top + 84})" d="M0 0L-26 46H-6L-22 92L18 34H-2L14 0Z" class="strike" ` +
    `style="${move(9)}"/>`;

  /** Lines of strong wind over the floor. */
  const gusts = (w) =>
    [[330, 200], [560, 96], [860, 420], [240, 470]]
      .map(
        ([x, y], i) =>
          `<g transform="translate(${x} ${y}) scale(${w.side} 1)"><path pathLength="100" d="M0 0C60 -14 110 12 170 ` +
          `0S260 -16 300 2" class="gust" style="${move(3.2 + i * 0.7, i * 0.27)}"/></g>`,
      )
      .join(""); // prettier-ignore

  /**
   * `part` is the picture, and `open` the same with the sky that goes on above it. Both have as many drops for their
   * size.
   */
  const drops = (w, part, open, most, shift) => falling(w, open, (most * open[3]) / part[3], shift);

  return {
    /** Behind the home. */
    behind: (w, real, part, open) =>
      clouds(w, real, part) + (w.flash ? lightning(part, open) : "") + drops(w, part, open, 100, 1),
    /** In front of the home. Nothing falls over the battery, so its values stay clear. */
    front: (w, part, open) =>
      (w.rain ? rings() : "") + drops(w, part, open, 70, 2) + (w.fog ? fog() : "") + (w.least ? gusts(w) : ""),
  };
})();

class DynamisCardWeather {
  /** The weather of this moment, or null without an entity, without a known state, or when the option is off. */
  _weather() {
    const { show_weather: show, weather_entity: id } = this._config;
    if (!show || !id) return null;
    this._used.add(id);
    const entity = this._hass && this._hass.states && this._hass.states[id];
    const look = entity && DYNAMIS_WEATHER[entity.state];
    if (!look) return null;
    const a = entity.attributes || {};
    const known = (v) => typeof v === "number" && Number.isFinite(v);
    const degrees = (v) => (known(v) ? `${this._num(v, 1)} ${a.temperature_unit || "°C"}` : "");
    const speed = known(a.wind_speed) ? a.wind_speed : 0;
    const unit = a.wind_speed_unit || "km/h";
    const kmh = Math.max(look.least || 0, speed * (DYNAMIS_WIND[unit] || 1));
    // Wind from the east blows to the left, as on a map.
    const side = known(a.wind_bearing) && a.wind_bearing > 0 && a.wind_bearing < 180 ? -1 : 1;
    const feels = degrees(a.apparent_temperature);
    return {
      ...look,
      name: this._t(`w_${entity.state.replace("-", "_")}`),
      degrees: degrees(a.temperature),
      more: [
        feels ? this._t("feels_like", { t: feels }) : "",
        speed ? this._t("wind", { v: `${this._num(speed)} ${unit}` }) : "",
      ].filter(Boolean),
      kmh,
      side,
      lean: side * dynamisClamp(kmh / 70, 0, 0.9),
    };
  }

  /** The temperature and the weather in words, next to the sky on the Dashboard. */
  _weatherHtml(w) {
    const name = dynamisEsc(w.name);
    const more = w.more.length ? `<span class="sr">, ${dynamisEsc(w.more.join(", "))}</span>` : "";
    const words = w.degrees ? `<b>${dynamisEsc(w.degrees)}</b><span class="soft">${name}</span>` : `<b>${name}</b>`;
    return `<span class="wx">${words}${more}</span>`;
  }

  /** What falls from the clouds of the small picture on the Dashboard, on a square of 44 around 0, 0. */
  _weatherIcon(w) {
    const line = (d, name) => `<path d="${d}" class="${name}"/>`;
    const ball = (x, y) => `<circle cx="${x}" cy="${y}" r="1.7" class="flake"/>`;
    return [
      w.rain && !w.snow ? line("M-7 14l-2 5M1 16l-2 5M9 14l-2 5", "drop") : "",
      w.snow || w.hail ? ball(-9, 17) + ball(-1, 20) + ball(7, 17) : "",
      w.rain && w.snow ? line("M-4 14l-2 5M4 14l-2 5", "drop") : "",
      w.fog ? line("M-14 16H10M-9 20H14", "haze") : "",
      w.flash ? line("M2 8L-4 15H0L-3 21L6 13H1.6L4 8Z", "bolt") : "",
      w.least ? line("M-16 15H4q4 0 3-3M-12 19H10", "haze") : "",
    ].join("");
  }

  /** The weather in the picture of the wall display, or null. Each of the two sizes has its own option. */
  _weatherEffects() {
    const c = this._config;
    const look = c[c.real_size ? "weather_effects_real_size" : "weather_effects"];
    const w = look === "off" ? null : this._weather();
    return w && { ...w, still: look === "still" };
  }

  /** The temperature and the weather in words, below the clock of the wall display. */
  _wallWeather() {
    const w = this._weather();
    if (!w) return "";
    const degrees = w.degrees ? `<b>${dynamisEsc(w.degrees)}</b> ` : "";
    return `<div class="w-out">${degrees}<span>${dynamisEsc(w.name)}</span></div>`;
  }
}
