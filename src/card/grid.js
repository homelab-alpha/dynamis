// The grid on the wall display, see the options `grid_type` and `grid_type_real_size`. In the Netherlands all cables in
// a street are below the ground, so there is a small transformer station. The large masts belong to the high voltage.
// Other countries have wooden poles.

/**
 * The kinds of the grid. `line` is the high voltage that runs behind the home, only when everything is in proportion.
 */
const DYNAMIS_GRIDS = {
  lattice: { near: "lattice" },
  wintrack: { near: "wintrack" },
  pole: { near: "pole" },
  station: { near: "station" },
  station_lattice: { near: "station", line: "lattice" },
  station_wintrack: { near: "station", line: "wintrack" },
};
/** The kinds for a picture with a large battery: without the high voltage. */
const DYNAMIS_GRIDS_NEAR = Object.keys(DYNAMIS_GRIDS).filter((name) => !DYNAMIS_GRIDS[name].line);

/** The masts at x, y with a height h. */
const DYNAMIS_MASTS = {
  /** A mast of steel bars with two arms. */
  lattice: (x, y, h) => {
    // prettier-ignore
    const corners = ([z, r]) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => [x + a * h, y + b * h, z * h]);
    // prettier-ignore
    const steps = [[0, 0.085], [0.2, 0.06], [0.38, 0.04], [0.52, 0.026], [0.66, 0.022], [0.84, 0.018]].map(corners);
    let [bars, fine] = ["", ""];
    steps.slice(1).forEach((high, i) => {
      for (let k = 0; k < 4; k += 1) {
        const n = (k + 1) % 4;
        bars += dynamisWay(steps[i][k], high[k]);
        // Only the two sides that show have a cross in each part.
        if (k === 1 || k === 2) fine += dynamisWay(steps[i][k], high[n]) + dynamisWay(steps[i][n], high[k]);
      }
    });
    for (const p of steps[steps.length - 1]) bars += dynamisWay(p, [x, y, h]);
    for (const [z, half] of [[0.63, 0.2], [0.63, -0.2], [0.81, 0.13], [0.81, -0.13]]) {
      const tip = [x, y + half * h, z * h];
      bars += dynamisWay([x, y, z * h], tip, [x, y, (z + 0.055) * h]);
      fine += dynamisWay(tip, [x, y + half * h, (z - 0.03) * h]);
    } // prettier-ignore
    return `<path d="${bars}" class="mast"/><path d="${fine}" class="mast fine"/>`;
  },
  /** The Wintrack: two smooth poles next to each other, with the wires between them. */
  wintrack: (x, y, h) => {
    const text = (...v) => v.map((n) => n.toFixed(1)).join(" ");
    const pole = (side) => {
      const py = y + side * 0.12 * h;
      const [[bx, by], [tx, ty]] = [dynamisIso(x, py), dynamisIso(x, py, h)];
      const [low, top] = [0.021 * h, 0.007 * h];
      const right = `L${text(tx + top, ty)}L${text(bx + low, by)}Z`;
      const holders = [0.64, 0.79, 0.94].map((z) =>
        dynamisWay([x, py, (z + 0.02) * h], [x, y + side * 0.085 * h, (z - 0.02) * h], [x, py, (z - 0.04) * h]),
      );
      return (
        `<path d="${holders.join("")}" class="mast fine"/>` +
        `<path d="M${text(bx - low, by)}L${text(tx - top, ty)}${right}" class="tube"/>` +
        `<path d="M${text(bx, by)}L${text(tx, ty)}${right}" class="tube dark"/>`
      );
    };
    return pole(-1) + pole(1);
  },
  /** A wooden pole with two bars. */
  pole: (x, y, h) => {
    const bar = (z, half) => dynamisWay([x, y - half * h, z * h], [x, y + half * h, z * h]);
    return `<path d="${dynamisWay([x, y, 0], [x, y, h])}${bar(0.93, 0.12)}${bar(0.85, 0.095)}" class="mast"/>`;
  },
};

/** The small building of the grid in a street, with its doors to the left. */
function dynamisStation(x, y, size) {
  const [a, b, h] = [22 * size, 15 * size, 36 * size];
  const front = y + b;
  /** A place on the front, from 0 to 1 along it and up. */
  const at = (u, z) => [x - a + 2 * a * u, front, z * h];
  // prettier-ignore
  const door = (u) => dynamisShape([at(u, 0.04), at(u + 0.4, 0.04), at(u + 0.4, 0.82), at(u, 0.82)], "door");
  const slats = [[0.12, 0.34], [0.5, 0.76]].flatMap(([low, high]) =>
    [0.5, 1.5, 2.5, 3.5].map((i) => {
      const z = low + ((high - low) * i) / 4;
      return dynamisWay(at(0.58, z), at(0.88, z));
    }),
  ); // prettier-ignore
  return (
    dynamisShadow(x - a - 5, y - b - 5, x + a + 7, front + 7) +
    dynamisBlock(x - a, y - b, 0, x + a, front, h) +
    `${door(0.1)}${door(0.53)}<path d="${slats.join("")}" class="slats"/>` +
    `<g transform="translate(${dynamisSpot(...at(0.305, 0.52))}) scale(${size}) skewY(30)">` +
    `<path d="M0 -5.6L5 3.4H-5Z" class="sign"/><path d="M.9 -3.2L-1.6 .4H.2L-.7 2.9L1.8 -.5H.1Z" class="bolt"/></g>` +
    dynamisBlock(x - a - 2 * size, y - b - 2 * size, h, x + a + 2 * size, front + 2 * size, h + 4 * size)
  );
}

/**
 * The high voltage: masts with wires that hang a bit. It comes along the side of the home, and then turns away to run
 * behind it. So a mast never stands in a home, with only its feet in sight. On a `small` screen it comes from the left
 * at one height, because the charge and the clock stand above the picture.
 */
function dynamisHighVoltage(kind, small) {
  const h = 118;
  const start = small
    ? [
        [-604, 33],
        [-478, -93],
        [-352, -219],
      ]
    : [
        [-760, -345],
        [-582, -345],
        [-404, -345],
      ];
  // prettier-ignore
  const places = [...start, [-226, -345], [-30, -480], [170, -640], [370, -800]]; // prettier-ignore
  // The ends of the arms, where the wires hang: how far from the middle and how high, for a mast with height 1.
  // prettier-ignore
  const ends = {
    lattice: [[0.2, 0.6], [0.13, 0.78]],
    wintrack: [[0.085, 0.62], [0.085, 0.77], [0.085, 0.92]],
  }[kind].flatMap(([d, z]) => [[-d, z], [d, z]]);
  const wires = places.slice(1).flatMap((place, i) =>
    ends.map(([d, z]) => {
      const [p, q] = [places[i], place].map(([x, y]) => dynamisIso(x, y + d * h, z * h));
      const low = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 23];
      const [a, b, c] = [p, low, q].map((v) => v.map((n) => n.toFixed(1)).join(" "));
      return `M${a}Q${b} ${c}`;
    }),
  );
  return (
    `<g class="behind"><path d="${wires.join("")}" class="wire"/>` +
    `${places.map(([x, y]) => DYNAMIS_MASTS[kind](x, y, h)).join("")}</g>`
  );
}

/** Half of the width of the grid in the picture, so that the text next to it always has the same space. */
function dynamisGridHalf(name, size, tall) {
  const { near } = DYNAMIS_GRIDS[name];
  return near === "station" ? 41 * DYNAMIS_COS * size : (near === "pole" ? 0.08 : 0.17) * tall;
}

/**
 * The grid at x, y. `size` is that of a station, where 1 is in proportion to the home, and `tall` is the height of a
 * mast. `on` is the color of its light while it gives or takes power. During a power cut (`cut`) it is pale with a
 * cross.
 */
function dynamisGrid(name, x, y, size, tall, on, cut) {
  const { near } = DYNAMIS_GRIDS[name];
  const station = near === "station";
  const [cx, cy] = dynamisIso(x, y);
  const half = dynamisGridHalf(name, size, tall);
  const base =
    `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${half.toFixed(1)}" ry="${(half / 2).toFixed(1)}" ` +
    `${on ? `class="base on" style="--c:var(--${on})"` : 'class="base"'}/>`;
  const body = station ? dynamisStation(x, y, size) : base + DYNAMIS_MASTS[near](x, y, tall);
  if (!cut) return `<g class="net">${body}</g>`;
  const r = 9 + 3 * size;
  const [left, top] = [cx - r, cy - (station ? 24 * size : tall * 0.56) - r].map((v) => v.toFixed(1));
  const cross = `M${left} ${top}l${2 * r} ${2 * r}m0 ${-2 * r}l${-2 * r} ${2 * r}`;
  return `<g class="net dead">${body}</g><path d="${cross}" class="gone"/>`;
}
