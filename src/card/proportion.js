// The picture of the wall display with the option `real_size`: the home is the largest part, and the battery, the solar
// panels, and the grid have their real size next to it. Mixed into DynamisCard (see card/assemble.js).

/** The place and the size of the scene. */
const DYNAMIS_REAL = { x: -342, y: 12, z: 1.3 };
/** The place of a solar panel on the floor, for the inputs 0 to 3, and its height where 23 is a meter. */
const dynamisRealPanelX = (i) => -210 + i * 30;
/** The height of a module of the battery. */
const DYNAMIS_MODULE = 6.2;
/** The grid at the side of the street: x, y, the size of a station, and the height of a mast. */
const DYNAMIS_REAL_GRID = [41, -68, 1, 140];

class DynamisCardProportion {
  /** The light on the floor. */
  _realLights(m) {
    const b = this._bypass(m);
    const sun = this._sunLanes(m, (i) => this._sunLane(i));
    const socket = [[46, -214], [88, -214]]; // prettier-ignore
    const one = (...points) => [{ points }];
    return (
      (sun.length ? this._lightHtml(sun, m.pv, "solar", { pace: "solar" }) : "") +
      (m.net.meter === null
        ? ""
        : this._lightHtml(one([48, -72], [66, -72], [66, DYNAMIS_FRONT]), m.net.home, "grid", { pace: "meter" })) +
      this._lightHtml(one([44, -217], [44, DYNAMIS_FRONT]), m.net.line, this._lineColor(m), { pace: "home" }) +
      this._lightHtml(one([41, -70], [41, -211]), m.net.battery, "grid", { pace: "grid" }) +
      this._lightHtml(one(...(b.micro ? [...socket].reverse() : socket)), b.w, b.color, { pace: "bypass" })
    );
  }

  /** The solar panels, the battery, the bypass, and the grid. A module of the battery is 425 x 195 x 260 mm. */
  _realParts(m) {
    const b = this._bypass(m);
    const count = m.packs.length;
    const modules = m.packs.map((p, i) => {
      const z = (count - 1 - i) * DYNAMIS_MODULE;
      const line = (part, name) =>
        `<path d="${dynamisWay([37, -211.6, z + 2.6], [37 + 8 * part, -211.6, z + 2.6])}" class="${name}"/>`;
      const level = dynamisClamp(p.soc || 0, 0, 100) / 100;
      return (
        `<g>${dynamisBlock(36, -216.4, z, 46, -211.6, z + DYNAMIS_MODULE - 0.5)}${line(1, "track")}` +
        `${level ? line(level, "level") : ""}</g>`
      );
    });
    const top = count * DYNAMIS_MODULE;
    const at = { edge: dynamisIso(93, -217)[0], side: 1, space: DYNAMIS_BYPASS_SPACE / DYNAMIS_REAL.z };
    return (
      `<g>${m.mppt.map((x, i) => this._realPanel(x, i, m.pv)).join("")}</g>` +
      `<g class="tiny">${dynamisShadow(33, -220, 49, -208)}${modules.reverse().join("")}` +
      `<g>${dynamisBlock(36, -216.4, top, 46, -211.6, top + DYNAMIS_MODULE)}</g></g>` +
      `<g>${dynamisBlock(88, -217, 0, 93, -212, 14)}${this._socketHtml(b, [93, -214.5, 9.4], 0.19, true)}` +
      `${this._thingHtml(
        b,
        { ...at, floor: b.micro ? 413 : 408 },
        [93 + DYNAMIS_PLUG * 0.19, -214.5, 9.4],
        b.micro ? 0.55 : 0.36,
      )}</g>` +
      `<g>${dynamisGrid(this._gridLook(), ...DYNAMIS_REAL_GRID, this._gridFlows(m), b.cut)}</g>`
    );
  }

  /** A solar panel of about 1.13 x 1.76 m. A cross says that there is no panel. */
  _realPanel(input, i, watt) {
    const x = dynamisRealPanelX(i);
    const glass = [[x, -160, 25], [x + 27, -160, 25], [x + 27, -128, 3], [x, -128, 3]]; // prettier-ignore
    const legs = dynamisWay([x + 4, -160, 24], [x + 4, -160, 0]) + dynamisWay([x + 24, -160, 24], [x + 24, -160, 0]);
    const cells =
      dynamisWay([x + 13.5, -160, 25], [x + 13.5, -128, 3]) +
      dynamisWay([x, -149, 17.4], [x + 27, -149, 17.4]) +
      dynamisWay([x, -139, 10.6], [x + 27, -139, 10.6]);
    const cross =
      dynamisWay([x + 7, -152, 19.5], [x + 20, -136, 8.5]) + dynamisWay([x + 20, -152, 19.5], [x + 7, -136, 8.5]);
    return (
      `<g class="thin">${dynamisShadow(x, -162, x + 28, -126)}<path d="${legs}" class="leg"/>` +
      `${dynamisShape(glass, this._flows(input.power) ? "glass on" : "glass")}<path d="${cells}" class="lattice"/>` +
      `${
        this._flows(input.power)
          ? this._panelLight(
              i,
              [7, 20].map((a) => [
                [x + a, -128, 3],
                [x + a, -160, 25],
              ]),
              watt,
            )
          : ""
      }` +
      `${this._noPanel(input, i) ? `<path d="${cross}" class="cross"/>` : ""}</g>`
    );
  }

  /** The values next to the parts. The battery is too small for text, so a line goes to its list. */
  _realNames(m, left, right) {
    const at = (x, y) => {
      const [a, b] = dynamisIso(x, y);
      return [DYNAMIS_REAL.x + a * DYNAMIS_REAL.z, DYNAMIS_REAL.y + b * DYNAMIS_REAL.z];
    };
    const x = left + 40;
    const top = 612 - m.packs.length * 27;
    const [bx, by] = at(41, -211).map((v) => v.toFixed(1));
    const inverter = this._inverter(m);
    const rows = m.packs.map((p, i) => {
      const y = top + 16 + i * 27;
      const bar = (wide, name) => `<path d="M${x + 98} ${y - 5}h${wide.toFixed(1)}" class="${name}"/>`;
      const level = dynamisClamp(p.soc || 0, 0, 100);
      return (
        `<g class="say"><text x="${x + 14}" y="${y}">${this._packShort(p)}</text>${bar(102, "track")}` +
        `${level ? bar(1.02 * level, "level") + this._levelLight(m, [x + 98, y - 5], [x + 98 + 1.02 * level, y - 5]) : ""}<text x="${x + 258}" y="${y}" class="watt">` +
        `${p.soc === null ? "–" : `${this._num(p.soc)} %`}</text></g>`
      );
    });
    const [gx, gy] = at(DYNAMIS_REAL_GRID[0], DYNAMIS_REAL_GRID[1]);
    const half = dynamisGridHalf(this._gridLook(), DYNAMIS_REAL_GRID[2], DYNAMIS_REAL_GRID[3]) * DYNAMIS_REAL.z;
    const [px, py] = at(90.5, -212);
    return (
      `${this._solarNames(m, left)}<path d="M${bx} ${Number(by) + 8}V622H${x}V${top - 64}" class="lead"/>` +
      `<circle cx="${bx}" cy="${Number(by) + 8}" r="3" class="spot"/><g class="say"><text x="${x + 14}" y="${top - 48}">` +
      `${this._th("inverter")}</text><text x="${x + 14}" y="${top - 16}" class="big">${this._watt(inverter.w)}</text>` +
      `<text x="${x + 258}" y="${top - 16}" class="end">${inverter.text}</text></g>${rows.join("")}` +
      this._outName(m, right) +
      this._gridName(m, gx - half - 12, gy - 62) +
      this._bypassName(m, px + 2, py + 75)
    );
  }
}
