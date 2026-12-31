// The picture of the wall display, in three dimensions: the battery as a tower in the middle, and light that runs over the
// floor between the solar panels, the home, the grid, and the bypass. It is an SVG, drawn without a library. Mixed into
// DynamisCard (see card/assemble.js).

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
/** The line y of the front of the home. */
const DYNAMIS_FRONT = -288;
/** The place of a solar panel on the floor, for the inputs 0 to 3. */
const dynamisPanelX = (i) => -442 + i * 96;
/** The part of the floor that a picture shows without the values next to it: x, y, width, and height. */
const DYNAMIS_SCENE_SMALL = [38, 24, 1130, 600];
/** How far the picture moves to the right with the panels on the roof, on a small and on a wide screen. */
const DYNAMIS_ASIDE = [92, 110];

class DynamisCardScene {
  /** The picture, as the content of an SVG. With `names` it has the values too, between `left` and `left + wide`. */
  _scene(m, names, part) {
    const [left, , wide] = part;
    const c = this._config;
    const busy = (w) => this._flows(w);
    const outside = this._outside();
    const feast = this._feast(outside);
    const home = this._home();
    const { behind, front, lawn } = DYNAMIS_DECORATIONS;
    const feasts = (html) => `<g class="${c.holidays === "still" ? "feast still" : "feast"}">${html}</g>`;
    let grid = "";
    for (let i = -720; i <= 720; i += 60) grid += dynamisWay([i, -720], [i, 720]) + dynamisWay([-720, i], [720, i]);
    const panels = c.roof_panels ? [] : m.mppt.map((x, i) => this._panelHtml(i, busy(x.power), this._noPanel(x, i)));
    return (
      `<defs><radialGradient id="w-fade"><stop offset=".2" stop-color="#fff"/><stop offset="1" stop-color="#fff" ` +
      `stop-opacity="0"/></radialGradient><radialGradient id="w-shade"><stop offset=".45" stop-opacity=".34"/>` +
      `<stop offset="1" stop-opacity="0"/></radialGradient><mask id="w-floor"><ellipse cx="628" cy="440" rx="640" ` +
      `ry="300" fill="url(#w-fade)"/></mask></defs><path d="${grid}" class="floor" mask="url(#w-floor)"/>` +
      `${feasts(behind(feast, part))}<g>${c.show_garden && !home.water && feast !== "snow" ? lawn(outside.season) : ""}</g>` +
      `<g>${this._lightsHtml(m)}</g><g class="${feast === "snow" ? "home snowy" : "home"}">${this._homeHtml(m, outside)}</g>` +
      `${feasts(front(feast, home, part))}<g>${this._towerHtml(m)}</g><g>${panels.join("")}</g>` +
      `<g>${this._mastHtml(busy(m.acIn))}${this._socketHtml()}</g>` +
      (names ? `<g>${this._namesHtml(m, left, left + wide)}</g>` : "")
    );
  }

  /** No panel on this solar input: it says so, and it gave no power since yesterday. Some panels only sleep at night. */
  _noPanel(x, i) {
    const gave = this._now24 && this._now24.gave[i];
    return x.event === "Disconnected" && !this._flows(x.power) && !gave;
  }

  /** The light on the floor, from the source of the power to where it goes. */
  _lightsHtml(m) {
    const x0 = (i) => dynamisPanelX(i) + 42;
    // Panels on the roof have one line, from the home.
    const solar = this._config.roof_panels
      ? [this._lightHtml([[58, DYNAMIS_FRONT], [58, -56]], m.pv, "solar")]
      : [
          ...m.mppt.map((x, i) => this._lightHtml([[x0(i), 128], [x0(i), 0]], x.power, "solar")),
          this._lightHtml([[x0(0), 0], [-100, 0]], m.pv, "solar"),
        ]; // prettier-ignore
    return [
      ...solar,
      this._lightHtml([[30, -56], [30, DYNAMIS_FRONT]], m.acOut, "home"),
      this._lightHtml([[292, -10], [100, -10]], m.acIn, "grid"),
      this._lightHtml([[52, 56], [52, 176]], m.bypass, "home"),
    ].join(""); // prettier-ignore
  }

  /** A line of light. It is thicker with more power, and it runs back with a negative power. Without power it is gray. */
  _lightHtml(points, watt, color) {
    const d = dynamisWay(...points);
    const groove = `<path d="${d}" class="groove"/>`;
    if (!this._flows(watt)) return `<g>${groove}</g>`;
    const px = dynamisClamp(Math.abs(watt) / 220, 2.5, 7);
    const line = (cls, w) => `<path d="${d}" class="${cls}" stroke-width="${w.toFixed(1)}"/>`;
    return (
      `<g style="--c:var(--${color})">${groove}${line("glow", px * 3.4)}${line("beam", px)}` +
      `${line(watt > 0 ? "pulse" : "pulse back", Math.max(2.5, px * 0.8))}</g>`
    );
  }

  /** The battery: a tower with the inverter and the main unit on top of the packs. */
  _towerHtml(m) {
    const count = m.packs.length;
    const each = Math.min(54, 250 / count);
    const text = (x, z, html, cls) =>
      `<text transform="matrix(${DYNAMIS_COS} ${DYNAMIS_SIN} 0 1 ${dynamisSpot(x, 56, z)})" class="${cls}">${html}</text>`;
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

  /** A solar panel that leans to the sun. A cross says that there is no panel. */
  _panelHtml(i, on, none) {
    const x = dynamisPanelX(i);
    const glass = [[x, 128, 78], [x + 84, 128, 78], [x + 84, 214, 14], [x, 214, 14]]; // prettier-ignore
    const across = (a, b) => dynamisWay(a, b);
    const legs = across([x + 8, 128, 74], [x + 8, 128, 0]) + across([x + 76, 128, 74], [x + 76, 128, 0]);
    const cells =
      across([x + 28, 128, 78], [x + 28, 214, 14]) +
      across([x + 56, 128, 78], [x + 56, 214, 14]) +
      across([x, 157, 56.4], [x + 84, 157, 56.4]) +
      across([x, 185, 35.6], [x + 84, 185, 35.6]);
    const cross = across([x + 30, 158, 56], [x + 54, 184, 36]) + across([x + 54, 158, 56], [x + 30, 184, 36]);
    return (
      `<g>${dynamisShadow(x + 6, 134, x + 90, 226)}<path d="${legs}" class="leg"/>` +
      `${dynamisShape(glass, on ? "glass on" : "glass")}<path d="${cells}" class="lattice"/>` +
      `<path d="${across([x, 214, 14], [x + 84, 214, 14])}" class="edge"/>` +
      `${none ? `<path d="${cross}" class="cross"/>` : ""}</g>`
    );
  }

  /** The grid: a mast. */
  _mastHtml(on) {
    const [x, y] = [292, -10];
    const corners = (z, r) => [[x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]]; // prettier-ignore
    const [low, waist] = [corners(0, 17), corners(126, 6)];
    const legs = low.map((p, k) => dynamisWay(p, waist[k], [x, y, 188]) + dynamisWay(p, waist[(k + 1) % 4]));
    const arms = [[128, 46], [156, 34]].map(([z, r]) => dynamisWay([x, y - r, z], [x, y + r, z])); // prettier-ignore
    const [cx, cy] = dynamisIso(x, y).map((v) => v.toFixed(1));
    return (
      `<g><ellipse cx="${cx}" cy="${cy}" rx="34" ry="17" class="${on ? "base on" : "base"}"/>` +
      `<path d="${legs.join("")}${arms.join("")}" class="mast"/></g>`
    );
  }

  /** The bypass: a post with a socket. */
  _socketHtml() {
    const pin = (x) => dynamisWay([x, 190, 28], [x, 190, 18]);
    return `<g>${dynamisShadow(34, 164, 74, 196)}${dynamisBlock(34, 160, 0, 70, 190, 46)}<path d="${pin(46)}${pin(58)}" class="plug"/></g>`;
  }

  /** What the inverter does with the power between the battery and the grid: the power, and a text. */
  _inverter(m) {
    const w = m.acIn === null || m.acOut === null ? null : m.acIn - m.acOut;
    return { w, text: this._th(!this._flows(w) ? "no_flow" : w > 0 ? "ac_dc" : "dc_ac") };
  }

  /** The values next to the parts, between the left and the right side of the picture. */
  _namesHtml(m, left, right) {
    const watt = (w) => (w === null ? "–" : `${this._num(Math.abs(w))} W`);
    const say = (x, y, name, value, more, end) =>
      `<g class="${end ? "say end" : "say"}"><text x="${x}" y="${y}">${name}</text><text x="${x}" y="${y + 35}" ` +
      `class="big">${value}</text>${more ? `<text x="${x}" y="${y + 58}">${more}</text>` : ""}</g>`;
    const inputs = m.mppt.map((x, i) => {
      const y = 122 + i * 25;
      const [a, power, more] = [left + 40, ...this._inputTexts(x, i)];
      return (
        `<g class="say"><path d="M${a} ${y - 5}h8" class="key${this._flows(x.power) ? " on" : ""}"/>` +
        `<text x="${a + 18}" y="${y}">MPPT ${x.n}</text><text x="${a + 138}" y="${y}" class="watt">${power}</text>` +
        `<text x="${a + 224}" y="${y}" class="volt">${more}</text></g>`
      );
    });
    const [tx, ty] = dynamisIso(-100, 56, m.packs.length * Math.min(54, 250 / m.packs.length) + 58);
    const inverter = this._inverter(m);
    const [volt, hertz] = this._gridTexts();
    return (
      `${say(left + 40, 52, this._th("solar"), watt(m.pv), "")}${inputs.join("")}` +
      `<path d="M${tx.toFixed(1)} ${ty.toFixed(1)}V${Math.min(ty - 16, 92).toFixed(1)}H456" class="lead"/>` +
      `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="3" class="spot"/>` +
      say(446, 60, this._th("inverter"), watt(inverter.w), inverter.text, true) +
      say(right - 40, 52, this._th("r_ac_output"), watt(m.acOut), volt, true) +
      say(right - 40, 500, this._th("grid"), watt(m.acIn), [volt, hertz].filter(Boolean).join(", "), true) +
      say((dynamisIso(52, 175)[0] + 44).toFixed(1), 590, this._th("t_bypass"), watt(m.bypass), "", false)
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

  /** The voltage and the frequency of the grid. An unknown value is empty. */
  _gridTexts() {
    const [volt, hertz] = [this._val("grid_voltage"), this._val("grid_frequency")];
    return [volt === null ? "" : `${this._num(volt, 1)} V`, hertz === null ? "" : `${this._num(hertz, 2)} Hz`];
  }
}
