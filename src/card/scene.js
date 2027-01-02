// The picture of the wall display, in three dimensions: the battery as a tower in the middle, and light that runs over
// the floor between the solar panels, the home, the grid, and the bypass. It is an SVG, drawn without a library. Mixed
// into DynamisCard (see card/assemble.js).

const [DYNAMIS_COS, DYNAMIS_SIN] = [Math.cos(Math.PI / 6), 0.5];
/** From a place on the floor (x to the front right, y to the front left) and a height, to a place in the picture. */
const dynamisIso = (x, y, z = 0) => [628 + (x - y) * DYNAMIS_COS, 442 + (x + y) * DYNAMIS_SIN - z];
const dynamisSpot = (x, y, z) =>
  dynamisIso(x, y, z)
    .map((v) => v.toFixed(1))
    .join(" ");
/** A line through places, and a filled shape. */
const dynamisWay = (...points) => `M${points.map((p) => dynamisSpot(...p)).join("L")}`;
const dynamisShape = (points, cls) => `<path d="${dynamisWay(...points)}Z" class="${cls}"/>`;
/** A block between two corners, with the three sides that show. */
const dynamisBlock = (x1, y1, z1, x2, y2, z2) =>
  dynamisShape([[x1, y2, z1], [x2, y2, z1], [x2, y2, z2], [x1, y2, z2]], "b2") +
  dynamisShape([[x2, y2, z1], [x2, y1, z1], [x2, y1, z2], [x2, y2, z2]], "b3") +
  dynamisShape([[x1, y1, z2], [x2, y1, z2], [x2, y2, z2], [x1, y2, z2]], "b1") +
  `<path d="${dynamisWay([x1, y2, z2], [x2, y2, z2], [x2, y1, z2])}" class="edge"/>`; // prettier-ignore
/** A soft shadow on the floor. It is a gradient, because a blur is slow on the tablet of a wall display. */
function dynamisShadow(x1, y1, x2, y2) {
  const place = dynamisSpot((x1 + x2) / 2, (y1 + y2) / 2);
  const flat = `matrix(${DYNAMIS_COS} ${DYNAMIS_SIN} ${-DYNAMIS_COS} ${DYNAMIS_SIN} ${place})`;
  return `<ellipse transform="${flat}" rx="${(x2 - x1) * 0.72}" ry="${(y2 - y1) * 0.72}" fill="url(#w-shade)"/>`;
}
/**
 * A line of light through two or more places, with round turns. `far` is its length. A line that joins another one does
 * so at its first turn: `branch` is the part up to the end of that turn.
 */
function dynamisLane(points, round) {
  const all = points.map((p) => dynamisIso(...p));
  const far = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const text = (p) => p.map((v) => v.toFixed(1)).join(" ");
  const toward = (p, q, by) => p.map((v, k) => v + ((q[k] - v) * by) / far(p, q));
  let [at, d, long, branch] = [all[0], `M${text(all[0])}`, 0, ""];
  for (let i = 1; i < all.length - 1; i += 1) {
    const [b, c] = [all[i], all[i + 1]];
    const turn = Math.min(round, far(at, b) * 0.8, far(b, c) * 0.8);
    const [from, to] = [toward(b, at, turn), toward(b, c, turn)];
    d += `L${text(from)}Q${text(b)} ${text(to)}`;
    // The length of the turn is between the straight line and the two sides of the corner.
    long += far(at, from) + (2 * far(from, to) + 2 * turn) / 3;
    at = to;
    branch = branch || d;
  }
  const end = all[all.length - 1];
  return { d: `${d}L${text(end)}`, branch, far: long + far(at, end) };
}
/**
 * A solar panel that leans to the sun, with its high side at the back. x and y are its place, then come its width, its
 * depth, and its two heights. A cross says that there is no panel.
 */
function dynamisPanel(x, y, wide, deep, high, low, on, none = false) {
  const at = (a, b) => [x + wide * a, y + deep * b, high + (low - high) * b];
  const leg = (a) => dynamisWay(at(a, 0), [x + wide * a, y, 0]);
  const lattice = [1 / 3, 2 / 3].map((k) => dynamisWay(at(k, 0), at(k, 1)) + dynamisWay(at(0, k), at(1, k))).join("");
  const cross = dynamisWay(at(0.36, 0.35), at(0.64, 0.65)) + dynamisWay(at(0.64, 0.35), at(0.36, 0.65));
  const room = wide / 14;
  return (
    `<g>${dynamisShadow(x + room, y + room, x + wide + room, y + deep + 2 * room)}` +
    `<path d="${leg(0.1)}${leg(0.9)}" class="leg"/>` +
    `${dynamisShape([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], on ? "glass on" : "glass")}` +
    `<path d="${lattice}" class="lattice"/><path d="${dynamisWay(at(0, 1), at(1, 1))}" class="edge"/>` +
    `${none ? `<path d="${cross}" class="cross"/>` : ""}</g>`
  );
}
/** The dashes of a light: its name, and how far its front is from its back. The white front comes last, on top. */
const DYNAMIS_COMET = [["pulse tail long", 44], ["pulse tail", 20], ["pulse", 0]]; // prettier-ignore
/**
 * The pace of the light. One round of its animation takes 2.4 seconds at a rate of 1, which is 67 px in a second. All
 * lights take a step at the same moment, 30 times in a second: then the tablet of a wall display draws the picture half
 * as often.
 */
const DYNAMIS_PACE = { slow: 0.55, fast: 1.8, watt: 2400, round: 2400, step: 100 / 3 };
/** The number of steps in a round: with more power there are fewer, so the light runs faster. */
function dynamisSteps(watt) {
  const { slow, fast, watt: full, round, step } = DYNAMIS_PACE;
  const part = Math.sqrt(Math.min(1, Math.abs(watt) / full));
  return Math.round(round / step / (slow + (fast - slow) * part));
}
/** The line y of the front of the home. */
const DYNAMIS_FRONT = -288;
/** The place of a solar panel on the floor, for the inputs 0 to 3. */
const dynamisPanelX = (i) => -370 + i * 96;
/**
 * The line y of the high side of the solar panels. They stand in the open part of the floor, in front of the battery.
 */
const DYNAMIS_PANEL_Y = 272;
/** The part of the floor that a picture shows without the values next to it: x, y, width, and height. */
const DYNAMIS_SCENE_SMALL = [38, 24, 1130, 600];
/** The place of the grid on the floor. */
const DYNAMIS_GRID_AT = [314, 12];
/** The point to which the picture gets smaller when the list of the solar power needs room, see `_pictureScale`. */
const DYNAMIS_SHRINK = [700, 640];
/** The first row of the panels on the roof, in the list of the solar power. */
const DYNAMIS_ROOF_Y = 230;
/** The most letters of a name in that list. */
const DYNAMIS_ROOF_NAME = 15;
/** With more inverters than this, the roof has one row. */
const DYNAMIS_ROOFS = 4;
/** How far the picture moves to the right without panels on the ground, on a small and on a wide screen. */
const DYNAMIS_ASIDE = [92, 110];
/** The most room that the picture and the values next to it take in a wide picture. */
const DYNAMIS_NAMES = 1760;
/** On a small screen, the weather goes on behind the charge and the clock, up to this far above the picture. */
const DYNAMIS_ABOVE = 360;

class DynamisCardScene {
  /** The picture, as the content of an SVG. With `names` it has the values too, between `left` and `left + wide`. */
  _scene(m, names, part) {
    const [left, up, wide, high] = part;
    // Without the names, the picture stands below the charge and the clock, and its sky goes on behind them.
    const above = names ? 0 : DYNAMIS_ABOVE;
    const open = [left, up - above, wide, high + above];
    const more = (count) => Math.round((count * open[3]) / high);
    const c = this._config;
    const outside = this._outside();
    const feast = this._feast(outside);
    const home = this._home();
    const { behind, front, air, lawn } = DYNAMIS_DECORATIONS;
    const feasts = (html) => `<g class="${c.holidays === "still" ? "feast still" : "feast"}">${html}</g>`;
    let grid = "";
    for (let i = -720; i <= 720; i += 60) grid += dynamisWay([i, -720], [i, 720]) + dynamisWay([-720, i], [720, i]);
    const real = c.real_size;
    const { x, y, z } = DYNAMIS_REAL;
    // On a very wide screen the values stay near the parts.
    const inset = Math.max(0, (wide - DYNAMIS_NAMES) / 2);
    const size = real ? 1 : this._pictureScale(m, left + inset, names);
    const [dx, dy] = DYNAMIS_SHRINK.map((v) => (v * (1 - size)).toFixed(1));
    const small = size < 1 ? ` transform="translate(${dx} ${dy}) scale(${size.toFixed(4)})"` : "";
    const place = `<g${real ? ` transform="translate(${x} ${y}) scale(${z})"` : small}>`;
    const { line } = DYNAMIS_GRIDS[this._gridLook()];
    // The children walk a bit further back when the small battery stands on their way.
    const walk = real && ["kings", "lanterns"].includes(feast);
    // On Christmas it always snows. On other days the real weather shows.
    const weather = feast === "snow" ? null : this._weatherEffects();
    const white = feast === "snow" || !!(weather && weather.snow);
    const sky = (html) => `<g class="${weather && weather.still ? "sky-real still" : "sky-real"}">${html}</g>`;
    const flakes = (shift) => {
      if (!weather || !weather.snow) return "";
      return DYNAMIS_DECORATIONS.snow(...open, more(34 * weather.snow), shift);
    };
    const field = '<ellipse cx="628" cy="440" rx="640" ry="300" fill="url(#w-fade)" class="field"/>';
    const clouds = weather ? DYNAMIS_OUTDOORS.behind(weather, real, part, open) : "";
    const around = walk ? `<g transform="translate(-48 -27)">${front(feast, home)}</g>` : front(feast, home);
    return (
      `<defs><radialGradient id="w-fade"><stop offset=".2" stop-color="#fff"/><stop offset="1" stop-color="#fff" ` +
      `stop-opacity="0"/></radialGradient><radialGradient id="w-shade"><stop offset=".45" stop-opacity=".34"/>` +
      `<stop offset="1" stop-opacity="0"/></radialGradient><mask id="w-floor"><ellipse cx="628" cy="440" rx="640" ` +
      `ry="300" fill="url(#w-fade)"/></mask></defs><path d="${grid}" class="floor" mask="url(#w-floor)"/>` +
      `${sky(weather ? `${clouds}${weather.snow ? field : ""}${flakes(5)}` : "")}` +
      `${feasts(behind(feast, open, more(34)))}${place}<g>${real && line ? dynamisHighVoltage(line, !names) : ""}</g>` +
      `<g>${c.show_garden && !home.water && !white ? lawn(outside.season) : ""}</g>` +
      `<g class="lights${real ? " slim" : ""}">${real ? this._realLights(m) : this._lightsHtml(m)}</g>` +
      `<g class="${white ? "home snowy" : "home"}">${this._homeHtml(m, outside)}</g>` +
      `${feasts(around)}</g>${feasts(air(feast, open, more(34)))}` +
      `${sky(weather ? flakes(71) + DYNAMIS_OUTDOORS.front(weather, part, open) : "")}` +
      `${place}${real ? this._realParts(m) : this._partsHtml(m)}</g>` +
      (names ? `<g>${this[real ? "_realNames" : "_namesHtml"](m, left + inset, left + wide - inset)}</g>` : "")
    );
  }

  /** The kind of the grid for the picture that shows: each of the two sizes has its own. */
  _gridLook() {
    return this._config[this._config.real_size ? "grid_type_real_size" : "grid_type"];
  }

  /** The battery, the solar panels, the grid, and the bypass around it. */
  _partsHtml(m) {
    const b = this._bypass(m);
    const panels = m.mppt.map((x, i) => this._panelHtml(i, this._flows(x.power), this._noPanel(x, i)));
    const near = { edge: dynamisIso(66, 150)[0], side: -1, space: DYNAMIS_BYPASS_SPACE, floor: 560 };
    const panel = { place: [53, 207, 62, 64, 57, 10], from: [84, 244], up: [84, 180] };
    const plug = [84, 150 + DYNAMIS_PLUG, 24];
    const color = this._gridFlows(m) && this._gridColor(m);
    // The bypass stands free from the battery and the solar panels, also with something next to it.
    return (
      `<g>${this._towerHtml(m)}</g><g class="lights">${this._towerLights(m)}</g><g>${panels.join("")}</g>` +
      `<g>${dynamisGrid(this._gridLook(), ...DYNAMIS_GRID_AT, 1.35, 190, color, b.cut)}</g>` +
      `<g>${dynamisShadow(66, 124, 106, 156)}${dynamisBlock(66, 120, 0, 102, 150, 46)}` +
      `${this._socketHtml(b, [84, 150, 24], 1, false)}` +
      `${b.micro ? this._microPanel(b, { ...panel, plug }) : this._lampHtml(b, near, plug, 1)}</g>`
    );
  }

  /**
   * No panel on this solar input: it says so, and it gave no power since yesterday. Some panels only sleep at night.
   */
  _noPanel(x, i) {
    const gave = this._now24 && this._now24.gave[i];
    return x.event === "Disconnected" && !this._flows(x.power) && !gave;
  }

  /** The light on the floor, from the source of the power to where it goes. */
  _lightsHtml(m) {
    const one = (...points) => [{ points }];
    const b = this._bypass(m);
    const [gx, gy] = DYNAMIS_GRID_AT;
    const socket = b.micro ? [[84, 121], [84, 56]] : [[84, 56], [84, 121]]; // prettier-ignore
    const sun = this._sunLanes(m, (i) => this._sunLane(i));
    return (
      (sun.length ? this._lightHtml(sun, m.pv, "solar", { pace: "solar" }) : "") +
      // This line goes around the grid, so that a high mast does not stand in front of it.
      this._lightHtml(one([gx, gy], [gx, -198], [56, -198], [56, DYNAMIS_FRONT]), m.net.home, this._gridColor(m), {
        pace: "meter",
        flows: this._gridFlows(m),
      }) +
      this._lightHtml(one([20, -56], [20, DYNAMIS_FRONT]), m.net.line, this._lineColor(m), { pace: "home" }) +
      this._lightHtml(one(...socket), b.w, b.color, { pace: "bypass" })
    );
  }

  /**
   * The light on the side of the battery, between the inverter and the packs. It runs down while they charge, and up
   * while they discharge.
   */
  _towerLights(m) {
    const count = m.packs.length;
    const each = Math.min(54, 250 / count);
    const inverter = count * each + 28;
    const packs = m.packs.map((_, i) => [100, 4, (i + 0.5) * each - 1]);
    const dots = [...packs, [100, 4, inverter]].map((p) => {
      const [x, y] = dynamisIso(...p);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" class="port"/>`;
    });
    return (
      this._lightHtml([{ points: [[100, 4, inverter], packs[0]] }], ...this._packFlow(m), {
        pace: "battery",
        size: 0.8,
      }) + `<g>${dots.join("")}</g>`
    );
  }

  /**
   * The color of a line says where its power comes from. Between the battery and the home it is that of the sun while
   * the solar inputs give more than the battery itself, and otherwise that of the battery. With `solar_first: battery`,
   * the battery stores the power of its solar inputs below 100 %, so then only a full battery lets it through. While
   * the battery charges over the home, the line has the color of the sun or the grid.
   */
  _lineColor(m) {
    const { line, sun } = m.net;
    if (line < 0) return sun ? "solar" : "grid";
    const passes = this._config.solar_first === "home" || (m.soc !== null && m.soc >= 100);
    return passes && this._flows(m.pv) && m.pv > (m.discharge || 0) ? "solar" : "home";
  }

  /**
   * The color of the grid. Power of the sun that goes back to it is green. Without sun, what goes back is the power of
   * the battery, and has its color.
   */
  _gridColor(m) {
    if (m.net.home >= 0) return "grid";
    const sun = this._flows(m.pv) || this._flows(this._roofPower());
    return m.state === "discharging" && !sun ? "home" : "green";
  }

  /** The power between the inverter and the packs, with its color. It is negative while the packs discharge. */
  _packFlow(m) {
    const way = { charging: 1, discharging: -1 }[m.state] || 0;
    return [(m.power || 0) * way, way < 0 ? "home" : "green"];
  }

  /** The way of a solar input to the battery. */
  _sunLane(i) {
    if (this._config.real_size) {
      const x = dynamisRealPanelX(i) + 14;
      return [[x, -160], [x, -214], [36, -214]]; // prettier-ignore
    }
    // All inputs come together in front of the row, and go into the battery as one. A line starts below its panel.
    const x = dynamisPanelX(i) + 42;
    const end = dynamisPanelX(3) + 42;
    return [[x, DYNAMIS_PANEL_Y + 50], [x, 140], ...(x < end ? [[end, 140]] : []), [end, 56]]; // prettier-ignore
  }

  /** The lines of the solar inputs. Only inputs with power have light, or all of them when their power is not known. */
  _sunLanes(m, points) {
    const known = m.mppt.some((x) => this._flows(x.power));
    return m.mppt.map((x, i) => ({ on: !known || this._flows(x.power), points: points(i) }));
  }

  /**
   * A line of light with a lane for each source, which all go to the same end. It has one thickness everywhere, which
   * grows with the power, and the lights of all lanes move as one where they come together (see `_moveLight`). With a
   * negative power the light runs back. Without power the line is gray. `pace` is the name of the flow: lights with the
   * same name keep the same pace. `size` makes the line thinner, and `turn` is the radius of a corner. `flows`
   * tells whether there is light, when the usual limit does not fit.
   */
  _lightHtml(lanes, watt, color, options) {
    const { pace, size = 1, turn = this._config.real_size ? 10 : 24, flows = this._flows(watt) } = options;
    const list = lanes.map(({ on = true, points }) => ({
      on,
      ...dynamisLane(watt < 0 ? [...points].reverse() : points, turn),
    }));
    const groove = `<path d="${list.map((l) => l.d).join("")}" class="groove"/>`;
    const lit = flows ? list.filter((l) => l.on) : [];
    if (!lit.length) return `<g>${groove}</g>`;
    const px = dynamisClamp(Math.abs(watt) / 220, 2.5, 7) * size * (this._config.real_size ? 0.6 : 1);
    const line = (cls, w) =>
      `<path d="${lit.map((l) => l.d).join("")}" class="${cls}" stroke-width="${w.toFixed(1)}"/>`;
    return (
      `<g style="--c:var(--${color})">${groove}${line("glow wide", px * 3.6)}${line("glow", px * 2.1)}` +
      `${line("beam", px)}${this._runHtml(lit, px * 0.7, { pace, watt })}</g>`
    );
  }

  /**
   * The lights that run over lanes. The first lane is the longest. The others stop where they meet it, so no light is
   * there twice.
   */
  _runHtml(lanes, px, { pace, watt }) {
    const run = ([cls, ahead]) =>
      lanes
        .map(
          ({ d, branch, far }, k) =>
            `<path d="${(k && branch) || d}" class="${cls}" style="--o:${(ahead - far).toFixed(1)}px" ` +
            `stroke-width="${px.toFixed(1)}"/>`,
        )
        .join("");
    const steps = dynamisSteps(watt);
    return `<g data-pace="${pace}" data-steps="${steps}" style="--n:${steps}">${DYNAMIS_COMET.map(run).join("")}</g>`;
  }

  /**
   * More power makes the light run faster. All lights of a flow start at the same moment, because a light that is new
   * would otherwise run out of step. With another pace, the light goes on from where it is.
   */
  _moveLight() {
    const now = document.timeline ? Number(document.timeline.currentTime) : 0;
    const { round, step } = DYNAMIS_PACE;
    for (const el of this._el.main.querySelectorAll(".scene [data-pace]")) {
      const { pace, steps } = el.dataset;
      const rate = round / step / Number(steps);
      const old = this._paces[pace] || { rate, at: 0, done: 0 };
      if (old.rate !== rate) this._paces[pace] = { rate, at: now, done: old.done + (now - old.at) * old.rate };
      else this._paces[pace] = old;
      const { at, done } = this._paces[pace];
      const start = Math.round((at - done / rate) / step) * step;
      for (const light of el.children)
        for (const motion of light.getAnimations ? light.getAnimations() : []) {
          if (Math.abs(motion.playbackRate - rate) > 1e-6) motion.playbackRate = rate;
          if (motion.startTime === null || Math.abs(motion.startTime - start) > 1) motion.startTime = start;
        }
    }
  }

  /** The battery: a tower with the inverter and the main unit on top of the packs. */
  _towerHtml(m) {
    const count = m.packs.length;
    const each = Math.min(54, 250 / count);
    const text = (x, z, html, cls) =>
      `<text transform="matrix(${DYNAMIS_COS} ${DYNAMIS_SIN} 0 1 ${dynamisSpot(x, 56, z)})" class="${cls}">` +
      `${html}</text>`;
    // The lowest pack comes first, because the blocks above it cover its top.
    const layers = m.packs.map((p, i) => {
      const low = (count - 1 - i) * each;
      const middle = low + (each - 3) / 2 - 1;
      const line = (part, cls) =>
        `<path d="${dynamisWay([-86, 56, low + 9], [-86 + part * 172, 56, low + 9])}" class="${cls}"/>`;
      const level = dynamisClamp(p.soc || 0, 0, 100) / 100;
      return (
        `<g>${dynamisBlock(-100, -56, low, 100, 56, low + each - 3)}${line(1, "track")}` +
        `${level ? line(level, "level") : ""}${text(-86, middle, this._packShort(p), "on")}` +
        `${text(86, middle, p.soc === null ? "–" : `${this._num(p.soc)} %`, "on end")}</g>`
      );
    });
    const top = count * each;
    const color = { charging: "green", discharging: "home", standby: "label2" }[m.state];
    const vent = [[-34, -18], [34, -18], [34, 18], [-34, 18]].map(([x, y]) => [x, y, top + 58]); // prettier-ignore
    return (
      `${dynamisShadow(-112, -66, 116, 74)}${layers.reverse().join("")}<g>` +
      `${dynamisBlock(-100, -56, top, 100, 56, top + 58)}${text(-86, top + 21, this._th("inverter"), "on")}` +
      `<path d="${dynamisWay([-100, 56, top + 1], [100, 56, top + 1], [100, -56, top + 1])}" class="led" ` +
      `style="--c:var(--${color})"/>${dynamisShape(vent, "vent")}</g>`
    );
  }

  _packShort(p) {
    return p.i ? this._th("pack", { n: p.i }) : this._th("main");
  }

  /** The solar panel of an input. */
  _panelHtml(i, on, none) {
    return dynamisPanel(dynamisPanelX(i), DYNAMIS_PANEL_Y, 84, 86, 78, 14, on, none);
  }

  /** What the inverter does with the power between the battery and the grid: the power, and a text. */
  _inverter(m) {
    const w = m.acIn === null || m.acOut === null ? null : m.acIn - m.acOut;
    return { w, text: this._th(!this._flows(w) ? "no_flow" : w > 0 ? "ac_dc" : "dc_ac") };
  }

  _watt(w) {
    return w === null ? "–" : `${this._num(Math.abs(w))} W`;
  }

  /** A value next to a part: its name, the value, and a second line. */
  _say(x, y, name, value, more, look = "", last = "") {
    return (
      `<g class="say${look}"><text x="${x}" y="${y}">${name}</text><text x="${x}" y="${y + 35}" class="big">` +
      `${value}</text>${more ? `<text x="${x}" y="${y + 58}">${more}</text>` : ""}` +
      `${last ? `<text x="${x}" y="${y + (more ? 81 : 58)}">${last}</text>` : ""}</g>`
    );
  }

  /** The solar power with its inputs. */
  _solarNames(m, left) {
    const { rows, inputs: near, roof: far, volt: last } = this._solarColumns();
    const row = (y, on, name, power, more, end = near) => {
      const a = left + 40;
      return (
        `<g class="say"><path d="M${a} ${y - 5}h8" class="key${on ? " on" : ""}"/>` +
        `<text x="${a + 18}" y="${y}">${name}</text><text x="${a + end}" y="${y}" class="watt">${power}</text>` +
        `${more ? `<text x="${a + last}" y="${y}" class="volt">${more}</text>` : ""}</g>`
      );
    };
    const inputs = m.mppt.map((x, i) =>
      row(122 + i * 25, this._flows(x.power), `MPPT ${x.n}`, ...this._inputTexts(x, i)),
    );
    // The panels on the roof are not connected to the battery, so there is some room above them.
    const top = m.mppt.length ? DYNAMIS_ROOF_Y : 122;
    const roof = rows.map(({ name, w, volt }, i) =>
      row(top + i * 25, this._flows(w), name, this._roofText(w), this._roofVolt(volt), far),
    );
    if (!inputs.length && !roof.length) return "";
    const all = this._watt(this._solarPower(m));
    return this._say(left + 40, 52, this._th("solar"), all, "") + inputs.join("") + roof.join("");
  }

  /** The power of all solar panels: those of the battery, and those on the roof. */
  _solarPower(m) {
    return this._sum(...(m.mppt.length ? [m.pv] : []), this._roofPower());
  }

  /** The rows of the panels on the roof, one for each inverter. A name is the one of the user, or a number. */
  _roofRows() {
    const list = this._roofPowers();
    const roof = this._t("roof_short");
    const row = (text, more) => ({ text, name: dynamisEsc(text), ...more });
    if (list.length > DYNAMIS_ROOFS) return [row(roof, { w: this._roofPower(), volt: null, wide: false })];
    return list.map(({ name, ...more }, i) => {
      const short = name.length > DYNAMIS_ROOF_NAME ? `${name.slice(0, DYNAMIS_ROOF_NAME - 1)}…` : name;
      return row(short || (list.length > 1 ? `${roof} ${i + 1}` : roof), more);
    });
  }

  /** The width of a text in px, in the font of the card. A device without that font can have a wider one. */
  _textWidth(text, size, weight = 400) {
    this._pen = this._pen || document.createElement("canvas").getContext("2d");
    if (!this._pen) return text.length * size * 0.58;
    this._pen.font = `${weight} ${size}px ${getComputedStyle(this._el.root).fontFamily}`;
    return this._pen.measureText(text).width;
  }

  /**
   * Where the values of the solar power end, for the inputs and for the roof. They stand below each other. A name that
   * is a bit longer moves all of them, and with a long one the values of the roof stand below the voltages. When the
   * roof has voltages too, a long name moves both columns of the whole list. A value that is gone for a while moves
   * nothing.
   */
  _solarColumns() {
    const rows = this._roofRows();
    // A name, its mark in front of it, and a power of four digits with some room between them.
    const wide = Math.max(0, ...rows.map(({ text }) => this._textWidth(text, 15)));
    const need = rows.length ? 30 + wide + this._textWidth("8,888 W", 16, 600) : 0;
    const fits = need <= 158;
    if (fits || rows.some(({ wide }) => wide)) {
      const end = Math.max(138, need);
      return { rows, inputs: end, roof: end, volt: Math.max(224, end + 14 + this._textWidth("888.8 V", 15)) };
    }
    return { rows, inputs: 138, roof: Math.max(224, need), volt: 224 };
  }

  /**
   * How much smaller the picture is, so that the first panel on the ground stays inside the picture. With `names` it
   * stays free from the rows of the roof too. The left edge of this panel goes down to the left from its highest
   * corner.
   */
  _pictureScale(m, left, names) {
    if (!m.mppt.length) return 1;
    const [x, y] = DYNAMIS_SHRINK;
    const [corner] = dynamisIso(dynamisPanelX(0), DYNAMIS_PANEL_Y + 86, 14);
    const inside = (x - left - 14) / (x - corner);
    const { rows, roof, volt } = this._solarColumns();
    if (!names || !rows.length) return dynamisClamp(inside, 0.7, 1);
    const last = rows.some(({ wide }) => wide) ? volt : roof;
    const [px, py] = dynamisIso(dynamisPanelX(0), DYNAMIS_PANEL_Y, 78);
    const [end, low] = [left + 50 + last, DYNAMIS_ROOF_Y + (rows.length - 1) * 25 + 8];
    // The list stands on the left of the edge of the first panel, or above its highest corner.
    const beside = (x - end + 0.7 * (y - low)) / (x - px + 0.7 * (y - py));
    const above = (y - low - 18) / (y - py);
    return dynamisClamp(Math.min(inside, Math.max(beside, above)), 0.7, 1);
  }

  _outName(m, right) {
    const [volt] = this._gridTexts(m);
    return this._say(right - 40, 52, this._th("r_ac_output"), this._watt(m.acOut), volt, " end", this._homeUse(m));
  }

  /** The power of the panels on the roof. A large installation shows kW, so that the value fits. */
  _roofText(w = this._roofPower()) {
    return w !== null && w >= 10000 ? `${this._num(w / 1000, 1)} kW` : this._watt(w);
  }

  /** The voltage of an inverter on the roof. From 1,000 V it has no decimals, so that it fits. */
  _roofVolt(volt) {
    return volt === null ? "" : `${this._num(volt, volt < 1000 ? 1 : 0)} V`;
  }

  _gridName(m, x, y) {
    const more = this._gridTexts(m).filter(Boolean).join(", ");
    const [name, watt] = this._gridPower(m);
    return this._say(x.toFixed(1), y, this._th(name), this._watt(watt), more, " end");
  }

  /**
   * The name and the power of the grid: the smart meter with its direction, or without one the power to the battery.
   */
  _gridPower(m) {
    const { meter } = m.net;
    if (meter === null) return ["grid", m.acIn];
    return [Math.abs(meter) < DYNAMIS_METER_W ? "grid" : meter > 0 ? "from_grid" : "to_grid", meter];
  }

  /** Whether power comes from the grid or goes back to it. */
  _gridFlows(m) {
    return Math.abs(m.net.home) >= DYNAMIS_METER_W;
  }

  /** What the home uses, when the smart meter tells it. */
  _homeUse(m) {
    return m.net.use === null ? "" : this._th("home_use", { w: this._num(m.net.use) });
  }

  /** The bypass is dim while it is off, and orange with too much power. */
  _bypassName(m, x, y) {
    const b = this._bypass(m);
    const look = b.odd ? " odd" : b.off ? " idle" : "";
    return this._say(x.toFixed(1), y, this._th("t_bypass"), this._watt(b.w), b.odd || b.text, look);
  }

  /** The values next to the parts, between the left and the right side of the picture. */
  _namesHtml(m, left, right) {
    const size = this._pictureScale(m, left, true);
    const at = (place) => place.map((v, i) => DYNAMIS_SHRINK[i] + (v - DYNAMIS_SHRINK[i]) * size);
    const [tx, ty] = at(dynamisIso(-100, 56, m.packs.length * Math.min(54, 250 / m.packs.length) + 58));
    // A smaller picture goes down a bit, but its lowest text stays above the strip, and free from the line to the
    // bypass.
    const [near, low] = at([dynamisIso(102, 170)[0] + 16, 585]);
    const by = Math.min(low, 593);
    const bx = near + (low - by) * 1.8;
    const inverter = this._inverter(m);
    return (
      `${this._solarNames(m, left)}` +
      `<path d="M${tx.toFixed(1)} ${ty.toFixed(1)}V${Math.min(ty - 16, 92).toFixed(1)}H456" class="lead"/>` +
      `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="3" class="spot"/>` +
      this._say(446, 60, this._th("inverter"), this._watt(inverter.w), inverter.text, " end") +
      this._outName(m, right) +
      this._gridName(m, right - 40, 500) +
      this._bypassName(m, bx, by)
    );
  }

  /** The power of a solar input, and its voltage or what is going on with it. */
  _inputTexts(x, i) {
    if (this._noPanel(x, i)) return ["–", ""];
    const event = x.event && !["No Events", "Disconnected"].includes(x.event) && !this._flows(x.power);
    return [
      event ? "" : x.power === null ? "–" : `${this._num(x.power)} W`,
      event ? dynamisEsc(this._state(x.event)) : x.voltage === null ? "" : `${this._num(x.voltage, 1)} V`,
    ];
  }

  /** The voltage and the frequency of the grid. An unknown value is empty. During a power cut it says so. */
  _gridTexts(m) {
    if (this._bypass(m).cut) return [this._th("no_flow"), ""];
    const [volt, hertz] = [this._val("grid_voltage"), this._val("grid_frequency")];
    return [volt === null ? "" : `${this._num(volt, 1)} V`, hertz === null ? "" : `${this._num(hertz, 2)} Hz`];
  }
}
