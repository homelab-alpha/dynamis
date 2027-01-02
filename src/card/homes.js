// The homes of the wall display, see the option `home_type`, and what stands around them: the panels on the roof, the
// garden, and the vehicle (see card/vehicles.js). Every home stands on the same place: its front is the line y = -288,
// and its door is where the light of the power arrives (x = 30).

/** The part of the picture with a home, for the visual editor. */
const DYNAMIS_HOME_BOX = "750 14 412 372";

/**
 * A number from 0 to 1 that is always the same for the same `n`, so a picture does not change when it is drawn again.
 */
function dynamisRandom(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * The kinds of a room: the hall, the living room, and a bedroom. A number between them is another room of that kind.
 */
const [DYNAMIS_HALL, DYNAMIS_LIVING, DYNAMIS_BED] = [0, 10, 20];
/**
 * Only the home of the user has a kitchen, and the hall that it shares with its neighbors. That hall always has light.
 */
const [DYNAMIS_KITCHEN, DYNAMIS_SHARED] = [30, 40];
/** The home of the user in the simulation of the lights. The neighbors have a number from 0. */
const DYNAMIS_MINE = -18;

/**
 * The homes by their name:
 * - `draw(lit, other)` draws the home. A window of the user gets its class from `lit(room)`. In a building with more
 *   homes, the other windows get theirs from `other(home, room)`.
 * - `floor` is the part of the floor with its shadow; a home on the water has none.
 * - `gift` is a place on the roof.
 * - `roof` has the solar panels: the corners of the `glass`, and on a flat roof the `side` below it.
 * - `wire` is the way of their power over the wall to the home, beside the windows.
 */
const DYNAMIS_HOMES = (() => {
  const [way, shape, block] = [dynamisWay, dynamisShape, dynamisBlock];
  const [HALL, LIVING, BED] = [DYNAMIS_HALL, DYNAMIS_LIVING, DYNAMIS_BED];
  const [KITCHEN, SHARED] = [DYNAMIS_KITCHEN, DYNAMIS_SHARED];
  const F = DYNAMIS_FRONT;
  const edge = (...points) => `<path d="${way(...points)}" class="edge"/>`;
  const line = (d) => `<path d="${d}" class="rail"/>`;
  const list = (n, get) => Array.from({ length: n }, (_, i) => get(i)).join("");

  /** A window in the front, from a to b and from height c to d, and one in the right side. */
  // prettier-ignore
  const pane = (a, b, c, d, name, y = F) => shape([[a, y, c], [b, y, c], [b, y, d], [a, y, d]], name);
  // prettier-ignore
  const sidePane = (x, a, b, c, d, name) => shape([[x, a, c], [x, b, c], [x, b, d], [x, a, d]], name);
  /** A row of `n` windows in the front and in the side. `name` is a class, or gives the class of each window. */
  const row = (a, b, c, d, name, n, y) =>
    list(n, (i) => {
      const step = (b - a) / n;
      return pane(a + step * i + 2, a + step * (i + 1) - 2, c, d, name.call ? name(i) : name, y);
    });
  const sideRow = (x, a, b, c, d, name, n) =>
    list(n, (i) => {
      const step = (b - a) / n;
      return sidePane(x, a + step * i + 2, a + step * (i + 1) - 2, c, d, name.call ? name(i) : name);
    });
  /** The rail of a terrace. */
  const terrace = (x1, x2, y, z, deep = 60) =>
    line(way([x1, y, z], [x1, y, z + 11], [x2, y, z + 11], [x2, y - deep, z + 11]) + way([x2, y, z], [x2, y, z + 11]));
  const chimney = (x, y, z, top) => block(x - 7, y - 7, z, x + 7, y + 7, top);

  /** A roof with its ridge along the front. */
  const roofAlong = (x1, y1, x2, y2, z, h) => {
    const [m, t] = [(y1 + y2) / 2, z + h];
    return (
      shape([[x1, y1, z], [x2, y1, z], [x2, m, t], [x1, m, t]], "b1") +
      shape([[x2, y1, z], [x2, y2, z], [x2, m, t]], "b3") +
      shape([[x1, y2, z], [x2, y2, z], [x2, m, t], [x1, m, t]], "rf") +
      edge([x1, y2, z], [x2, y2, z], [x2, m, t], [x1, m, t])
    ); // prettier-ignore
  };
  /** A roof with its ridge from the front to the back, so that the front has a gable. */
  const roofAcross = (x1, y1, x2, y2, z, h) => {
    const [m, t] = [(x1 + x2) / 2, z + h];
    return (
      shape([[x1, y1, z], [x1, y2, z], [m, y2, t], [m, y1, t]], "b1") +
      shape([[x2, y1, z], [x2, y2, z], [m, y2, t], [m, y1, t]], "rs") +
      shape([[x1, y2, z], [x2, y2, z], [m, y2, t]], "b2") +
      edge([x1, y2, z], [m, y2, t], [x2, y2, z]) +
      edge([m, y2, t], [m, y1, t])
    ); // prettier-ignore
  };
  /** A roof that slopes on all four sides. */
  const roofHip = (x1, y1, x2, y2, z, h, inset) => {
    const m = (y1 + y2) / 2;
    const [a, b] = [[x1 + inset, m, z + h], [x2 - inset, m, z + h]]; // prettier-ignore
    return (
      shape([[x1, y1, z], [x2, y1, z], b, a], "b1") +
      shape([[x1, y1, z], [x1, y2, z], a], "b1") +
      shape([[x1, y2, z], [x2, y2, z], b, a], "rf") +
      shape([[x2, y1, z], [x2, y2, z], b], "rs") +
      edge([x1, y2, z], [x2, y2, z], [x2, y1, z]) +
      edge([x1, y2, z], a, b, [x2, y2, z]) +
      edge(b, [x2, y1, z])
    ); // prettier-ignore
  };

  /**
   * The solar panels on a slope. `low` is the middle of its lower edge, `along` one step to the right on that edge, and
   * `up` the way from the edge to the ridge. `wide` is the length of the edge, and `top` that of the ridge, which is
   * shorter on a roof that slopes on all sides. All panels have the same size, and as many as fit lie in the middle of
   * the slope.
   */
  const onSlope = (low, along, up, wide, top = wide) => {
    const deep = Math.hypot(...up);
    const ways = [[20, 32], [32, 20]].map(([w, h]) => {
      let best = { n: 0 };
      for (let rows = 1; rows * (h + 2) - 2 <= deep - 10; rows += 1) {
        const high = rows * (h + 2) - 2;
        const middle = ((deep / 3) * (wide + 2 * top)) / (wide + top);
        const from = Math.min(deep - 5 - high, Math.max(5, middle - high / 2));
        const room = wide - ((wide - top) * (from + high)) / deep - 10;
        const cols = Math.floor((room + 2) / (w + 2));
        if (rows * cols > best.n) best = { n: rows * cols, rows, cols, from, w, h };
      }
      return best;
    }); // prettier-ignore
    const { rows, cols, from, w, h } = ways[1].n > ways[0].n ? ways[1] : ways[0];
    const at = (a, b) => low.map((v, k) => v + along[k] * a + (up[k] * b) / deep + (k === 2 ? 1 : 0));
    return Array.from({ length: rows * cols }, (_, i) => {
      const a = (i % cols) * (w + 2) - (cols * (w + 2) - 2) / 2;
      const b = from + Math.floor(i / cols) * (h + 2);
      return { glass: [at(a, b), at(a + w, b), at(a + w, b + h), at(a, b + h)] };
    });
  };
  /** The front of a roof along, with `inset` for one that slopes on all sides, and the right side of a roof across. */
  const onFront = (x1, y1, x2, y2, z, h, inset = 0) =>
    onSlope([(x1 + x2) / 2, y2, z], [1, 0, 0], [0, (y1 - y2) / 2, h], x2 - x1, x2 - x1 - 2 * inset);
  const onRight = (x1, y1, x2, y2, z, h) => onSlope([x2, (y1 + y2) / 2, z], [0, -1, 0], [(x1 - x2) / 2, 0, h], y2 - y1);
  /** Rows of panels that lean on a flat roof, in the middle of it. The row at the back comes first. */
  const onFlat = (x1, y1, x2, y2, z) => {
    const cols = Math.floor((x2 - x1 - 8) / 34);
    const rows = Math.floor((y2 - y1 - 20 + 15) / 33);
    const x0 = (x1 + x2 - cols * 34 + 2) / 2;
    // The back of a panel stands higher, so the middle is a bit more to the front.
    const y0 = (y1 + y2 - rows * 33 + 15) / 2 + 3;
    return Array.from({ length: rows * cols }, (_, i) => {
      const x = x0 + (i % cols) * 34;
      const y = y0 + Math.floor(i / cols) * 33;
      return {
        glass: [[x, y + 18, z + 2], [x + 32, y + 18, z + 2], [x + 32, y, z + 9], [x, y, z + 9]],
        side: [[x + 32, y + 18, z + 2], [x + 32, y, z + 9], [x + 32, y, z]],
      };
    }); // prettier-ignore
  };

  /**
   * A narrow house at a canal. `top` is half of its gable: pairs of a part of the width and a height above the wall.
   */
  const canalHouse = (x1, x2, z, h, top, name) => {
    const at = (part) => x1 + (x2 - x1) * part;
    const gable = [
      [x1, F, 0],
      [x2, F, 0],
      ...top.map(([part, up]) => [at(1 - part), F, z + up]),
      ...[...top].reverse().map(([part, up]) => [at(part), F, z + up]),
    ];
    const upper = [z * 0.4, z * 0.72].map((c) => {
      const room = (part) => (c > z / 2 ? BED + (part > 0.5 ? 1 : 0) : LIVING);
      return [0.1, 0.4, 0.7].map((part) => pane(at(part), at(part + 0.2), c, c + z * 0.21, name(room(part)))).join("");
    });
    return (
      block(x1, -396, 0, x2, F - 1, z) +
      roofAcross(x1, -396, x2, F - 1, z, h) +
      shape(gable, "b2") +
      edge(...gable.slice(2)) +
      upper.join("") +
      pane(at(0.4), at(0.6), z + 4, z + 18, name(HALL + 3)) +
      pane(at(0.34), at(0.64), 0, z * 0.31, name(HALL)) +
      pane(at(0.72), at(0.92), z * 0.1, z * 0.3, name(LIVING + 3)) +
      pane(at(0.08), at(0.27), z * 0.1, z * 0.3, name(LIVING + 3))
    );
  };

  return {
    modern: {
      gift: [-30, -360, 138],
      floor: [-90, -440, 150, -280],
      roof: onFlat(-80, -430, 62, F, 138),
      wire: [[56, F, 138], [56, F, 0], [52, F, 0]], // prettier-ignore
      draw: (lit) =>
        block(-80, -430, 0, 140, F, 74) +
        pane(-62, 14, 20, 56, lit(LIVING)) +
        pane(32, 50, 0, 56, lit(HALL)) +
        pane(68, 122, 20, 56, lit(KITCHEN)) +
        block(-80, -430, 74, 62, F, 138) +
        pane(-62, -14, 92, 124, lit(BED)) +
        pane(0, 44, 92, 124, lit(BED + 1)),
    },
    // One home with a roof, a chimney, and a garage next to it.
    detached: {
      gift: [-20, -356, 129],
      floor: [-80, -420, 160, -280],
      roof: onFront(-70, -410, 82, F, 80, 52),
      wire: [[77, F, 80], [77, F, 0], [42, F, 0]], // prettier-ignore
      draw: (lit) =>
        block(-70, -410, 0, 82, F, 80) +
        sidePane(82, -372, -330, 56, 72, lit(BED + 2)) +
        chimney(48, -372, 96, 152) +
        roofAlong(-70, -410, 82, F, 80, 52) +
        pane(-54, 10, 16, 50, lit(LIVING)) +
        pane(22, 40, 0, 46, lit(HALL)) +
        pane(52, 72, 16, 50, lit(KITCHEN)) +
        pane(-54, -26, 60, 74, lit(BED)) +
        pane(-8, 20, 60, 74, lit(HALL + 1)) +
        pane(38, 66, 60, 74, lit(BED + 1)) +
        block(82, -400, 0, 148, -304, 46) +
        pane(92, 138, 0, 34, "pane", -304),
    },
    // Two homes below one roof. The right one is the home of the user.
    semi_detached: {
      gift: [74, -351, 129],
      floor: [-100, -410, 150, -280],
      roof: onFront(24, -400, 140, F, 82, 50),
      wire: [[133, F, 82], [133, F, 0], [52, F, 0]], // prettier-ignore
      draw: (lit, other) => {
        const half = (right) => {
          const name = (room) => (right ? lit(room) : other(0, room));
          const at = (a, b) => (right ? [24 + a, 24 + b] : [24 - b, 24 - a]);
          return (
            pane(...at(8, 26), 0, 46, name(HALL)) +
            pane(...at(42, 102), 14, 48, name(LIVING)) +
            pane(...at(8, 40), 58, 76, name(BED)) +
            pane(...at(62, 102), 58, 76, name(BED + 1))
          );
        };
        return (
          block(-92, -400, 0, 140, F, 82) +
          sidePane(140, -366, -322, 24, 56, lit(KITCHEN)) +
          chimney(24, -362, 100, 154) +
          roofAlong(-92, -400, 140, F, 82, 50) +
          half(true) +
          half(false) +
          edge([24, F, 0], [24, F, 82], [24, -344, 132])
        );
      },
    },
    // Four homes in a row. The third one is the home of the user.
    terraced: {
      gift: [42, -347, 121],
      floor: [-136, -400, 186, -280],
      roof: onFront(24, -392, 100, F, 78, 46),
      wire: [[96, F, 78], [96, F, 0], [48, F, 0]], // prettier-ignore
      draw: (lit, other) =>
        block(-128, -392, 0, 176, F, 78) +
        [-52, 24, 100, 162].map((x) => chimney(x, -358, 96, 144)).join("") +
        roofAlong(-128, -392, 176, F, 78, 46) +
        [-128, -52, 24, 100]
          .map((x, i) => {
            const name = (room) => (i === 2 ? lit(room) : other(i, room));
            return (
              pane(x + 6, x + 22, 0, 44, name(HALL)) +
              pane(x + 31, x + 68, 14, 46, name(LIVING)) +
              pane(x + 8, x + 32, 54, 72, name(BED)) +
              pane(x + 44, x + 68, 54, 72, name(BED + 1)) +
              (i ? edge([x, F, 0], [x, F, 78], [x, -340, 124]) : "")
            );
          })
          .join(""),
    },
    // Three narrow houses, each with another gable. The one in the middle, with the steps, is that of the user.
    canal_house: {
      gift: [26, -345, 143],
      floor: [-68, -404, 134, -280],
      roof: onRight(2, -396, 62, F, 112, 34),
      wire: [[60, F, 112], [60, F, 0], [42, F, 0]], // prettier-ignore
      draw: (lit, other) => {
        const neck = [[0, 0], [0.22, 6], [0.28, 30], [0.4, 32], [0.5, 42]]; // prettier-ignore
        // prettier-ignore
        const steps = [[0, 0], [0, 9], [0.13, 9], [0.13, 20], [0.27, 20], [0.27, 31], [0.41, 31], [0.41, 43]];
        const bell = [[0, 0], [0.08, 12], [0.24, 22], [0.32, 36], [0.5, 42]]; // prettier-ignore
        return (
          canalHouse(-58, 1, 104, 32, neck, (room) => other(0, room)) +
          canalHouse(2, 62, 112, 34, steps, lit) +
          canalHouse(63, 122, 92, 30, bell, (room) => other(1, room))
        );
      },
    },
    // Low and wide, with a wide roof.
    bungalow: {
      gift: [10, -351, 75],
      floor: [-122, -412, 172, -276],
      roof: onFront(-116, -408, 166, F + 8, 44, 34, 62),
      wire: [[48, F + 8, 44], [48, F, 40], [48, F, 0], [44, F, 0]], // prettier-ignore
      draw: (lit) =>
        block(-108, -400, 0, 158, F, 44) +
        sidePane(158, -376, -320, 10, 36, lit(BED + 1)) +
        pane(-96, -40, 8, 37, lit(LIVING)) +
        pane(-30, 8, 8, 37, lit(LIVING)) +
        pane(20, 42, 0, 37, lit(HALL)) +
        pane(54, 98, 12, 37, lit(KITCHEN)) +
        pane(110, 148, 12, 37, lit(BED)) +
        chimney(96, -360, 56, 96) +
        roofHip(-116, -408, 166, F + 8, 44, 34, 62),
    },
    // A large home with a wing, a porch with columns, and a pool.
    villa: {
      gift: [-34, -361, 135],
      floor: [-116, -430, 176, -276],
      roof: onFront(-112, -426, 70, F + 6, 92, 46, 56),
      wire: [[-57, F + 6, 92], [-57, F, 90], [-57, F, 0], [-4, F, 0]], // prettier-ignore
      draw: (lit) => {
        const deck = (a, b, c, d, name) => shape([[a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0]], name); // prettier-ignore
        return (
          chimney(-44, -380, 110, 160) +
          block(-106, -420, 0, 64, F, 92) +
          roofHip(-112, -426, 70, F + 6, 92, 46, 56) +
          [
            [12, 42, LIVING, LIVING],
            [56, 82, BED, BED + 1],
          ]
            .map(([c, d, one, two]) => pane(-94, -62, c, d, lit(one)) + pane(-52, -20, c, d, lit(two)))
            .join("") +
          pane(18, 44, 56, 82, lit(HALL + 1)) +
          pane(18, 44, 0, 42, lit(HALL)) +
          block(64, -412, 0, 166, -306, 52) +
          pane(78, 112, 12, 42, lit(KITCHEN), -306) +
          pane(122, 156, 12, 42, lit(KITCHEN), -306) +
          sidePane(166, -384, -334, 12, 42, lit(BED + 2)) +
          roofHip(64, -418, 172, -300, 52, 34, 46) +
          block(-2, F, 0, 62, -270, 4) +
          block(2, -276, 4, 7, -271, 46) +
          block(54, -276, 4, 59, -271, 46) +
          block(-4, F, 46, 64, -268, 50) +
          deck(60, 112, -286, -248, "b1") +
          deck(65, 107, -281, -253, "pool")
        );
      },
    },
    // A home with a large roof and a barn next to it.
    farmhouse: {
      gift: [4, -359, 105],
      floor: [-86, -430, 186, -280],
      roof: onFront(-80, -420, 74, F + 4, 46, 62),
      wire: [[12, F + 4, 46], [12, F, 44], [12, F, 0], [20, F, 0]], // prettier-ignore
      draw: (lit) =>
        block(-74, -416, 0, 68, F, 46) +
        chimney(-30, -376, 80, 136) +
        roofAlong(-80, -420, 74, F + 4, 46, 62) +
        sidePane(74, -368, -340, 60, 76, lit(BED)) +
        pane(-62, -34, 14, 38, lit(LIVING)) +
        pane(-24, 4, 14, 38, lit(LIVING)) +
        pane(20, 40, 0, 38, lit(HALL)) +
        pane(48, 62, 14, 38, lit(KITCHEN)) +
        block(92, -424, 0, 176, -306, 54) +
        roofAcross(88, -428, 180, -302, 54, 42) +
        pane(110, 158, 0, 42, "pane", -306) +
        line(
          way([134, -306, 0], [134, -306, 42]) +
            way([110, -306, 0], [134, -306, 42]) +
            way([134, -306, 0], [158, -306, 42]),
        ) +
        pane(126, 142, 62, 78, "pane", -302),
    },
    // A very small home on a deck.
    tiny_house: {
      gift: [18, -327, 87],
      floor: [-44, -374, 96, -262],
      roof: onFront(-26, -356, 72, F + 4, 60, 30),
      wire: [[44, F + 4, 60], [44, F, 58], [44, F, 6]], // prettier-ignore
      draw: (lit) =>
        block(-36, -360, 0, 88, -266, 6) +
        block(-22, -352, 6, 68, F, 60) +
        sidePane(68, -338, -304, 22, 46, lit(BED)) +
        pane(-14, 14, 20, 48, lit(LIVING)) +
        pane(22, 40, 6, 48, lit(HALL)) +
        pane(48, 62, 26, 48, lit(KITCHEN)) +
        chimney(-6, -332, 70, 106) +
        roofAlong(-26, -356, 72, F + 4, 60, 30),
    },
    // A home on the water, with a bridge to its door.
    houseboat: {
      gift: [-40, -350, 62],
      water: true,
      roof: onFlat(-72, -388, 104, -306, 62),
      wire: [[48, -306, 62], [48, -306, 16]], // prettier-ignore
      draw: (lit) => {
        const waves = [
          [-120, -276, -70, -276],
          [-30, -268, 6, -268],
          [70, -270, 120, -270],
          [150, -330, 150, -290],
          [160, -400, 160, -366],
        ].map(([a, b, c, d]) => way([a, b], [c, d]));
        return (
          shape([[-140, -424], [176, -424], [176, -250], [-140, -250]], "water") +
          `<path d="${waves.join("")}" class="wave"/>` +
          block(-104, -396, 0, 132, -292, 16) +
          terrace(-104, 132, -292, 16, 104) +
          block(-72, -388, 16, 104, -306, 62) +
          sideRow(104, -380, -314, 26, 54, (i) => lit(BED + i), 2) +
          pane(-62, -14, 26, 54, lit(LIVING), -306) +
          pane(-4, 12, 26, 54, lit(HALL + 1), -306) +
          pane(22, 42, 16, 54, lit(HALL), -306) +
          pane(54, 94, 26, 54, lit(KITCHEN), -306) +
          block(18, -306, 14, 46, -256, 17)
        ); // prettier-ignore
      },
    },
    // A flat with five floors, a hall in the middle, and a balcony for each home. One home is that of the user.
    apartment: {
      gift: [-70, -330, 172],
      floor: [-104, -406, 130, -280],
      roof: [...onFlat(-94, -396, 4, F, 172), ...onFlat(48, -396, 120, F, 172)],
      wire: [[45, F, 172], [45, F, 88], [57, F, 88]], // prettier-ignore
      draw: (lit, other) => {
        const level = (f) => {
          const z = f * 34;
          // Two homes on each floor. The right one also has the windows in the side.
          const name = (right, room) => (f === 2 && right ? lit(room) : other(f * 2 + right, room));
          const front = [[-84, -50], [-40, -6], [58, 84], [90, 112]].map(([a, b], i) =>
            pane(a, b, z + 11, z + 28, name(i > 1 ? 1 : 0, i % 2 ? BED : LIVING)),
          ); // prettier-ignore
          const balcony = (a, b) =>
            block(a, F, z + 2, b, F + 9, z + 5) + line(way([a, F + 9, z + 13], [b, F + 9, z + 13]));
          return (
            front.join("") +
            (f ? pane(20, 38, z + 9, z + 28, lit(SHARED)) : pane(14, 46, 0, 27, lit(SHARED))) +
            (f ? balcony(-88, -2) + balcony(54, 116) : "") +
            sidePane(120, -372, -350, z + 11, z + 28, name(1, BED + 1)) +
            sidePane(120, -334, -312, z + 11, z + 28, name(1, LIVING))
          );
        };
        return block(-94, -396, 0, 120, F, 172) + block(4, -372, 172, 48, -326, 184) + list(5, level);
      },
    },
    // Homes with a large terrace and glass from the floor to the ceiling. The user lives below the top floor.
    apartment_luxury: {
      gift: [-60, -306, 80],
      floor: [-110, -424, 160, -276],
      roof: onFlat(-82, -414, 74, -326, 167),
      // prettier-ignore
      wire: [[63, -326, 162], [63, -334, 160], [63, -334, 120], [63, -312, 120], [109, -312, 120], [109, -312, 82]],
      draw: (lit, other) =>
        block(-100, -416, 0, 150, F, 40) +
        row(-90, 6, 6, 32, (i) => other(0, i < 2 ? LIVING : BED), 4) +
        pane(18, 44, 0, 32, lit(SHARED)) +
        row(58, 142, 6, 32, () => other(1, LIVING), 3) +
        sideRow(150, -404, -300, 6, 32, (i) => other(1, i > 1 ? LIVING : BED), 4) +
        block(-100, -416, 40, 150, F, 80) +
        row(-90, 142, 46, 73, (i) => (i < 4 ? other(2, i < 2 ? BED : LIVING) : other(3, i < 6 ? BED : LIVING)), 8) +
        sideRow(150, -404, -300, 46, 73, (i) => other(3, i > 1 ? LIVING : BED + 1), 4) +
        terrace(-100, 150, F, 80) +
        block(-88, -412, 80, 112, -312, 120) +
        row(-80, 106, 85, 113, (i) => lit(i < 2 ? BED + i : i < 5 ? LIVING : KITCHEN), 7, -312) +
        sideRow(112, -402, -320, 85, 113, (i) => lit(i > 1 ? KITCHEN : BED + 2), 3) +
        terrace(-88, 112, -312, 120) +
        block(-76, -408, 120, 66, -334, 162) +
        row(-70, 60, 124, 155, (i) => other(4, i < 3 ? LIVING : BED), 5, -334) +
        sideRow(66, -400, -342, 124, 155, () => other(4, BED), 2) +
        block(-82, -414, 162, 74, -326, 167),
    },
    // A tower with a home of its own on the roof, with a terrace around it and very high windows.
    penthouse: {
      gift: [-30, -350, 186],
      floor: [-72, -402, 104, -278],
      roof: onFlat(-50, -392, 72, -308, 186),
      wire: [[69, -308, 181], [63, -318, 176], [63, -318, 132]], // prettier-ignore
      draw: (lit, other) => {
        const level = (k) => {
          const f = k + 1;
          const [low, high] = [f * 22 + 3, f * 22 + 18];
          const front = (i) => (i < 3 ? other(f * 3, i < 2 ? LIVING : BED) : other(f * 3 + 1, i < 5 ? BED : LIVING));
          return (
            row(-54, 88, low, high, front, 7) +
            sideRow(94, -386, -296, low, high, (i) => other(f * 3 + 2, i < 2 ? LIVING : BED), 4)
          );
        };
        return (
          block(-62, -394, 0, 94, F, 132) +
          list(5, level) +
          row(-54, 10, 3, 18, (i) => other(0, i < 2 ? LIVING : BED), 3) +
          pane(16, 44, 0, 18, lit(SHARED)) +
          row(50, 88, 3, 18, () => other(1, LIVING), 2) +
          sideRow(94, -386, -296, 3, 18, (i) => other(2, i < 2 ? LIVING : BED), 4) +
          terrace(-62, 94, F, 132, 106) +
          block(-44, -386, 132, 66, -318, 180) +
          row(-38, 60, 136, 173, (i) => lit(i < 3 ? LIVING : KITCHEN), 4, -318) +
          sideRow(66, -378, -326, 136, 173, (i) => lit(BED + i), 2) +
          block(-50, -392, 180, 72, -308, 186)
        );
      },
    },
  };
})();

/** The homes with neighbors in the same building. */
const DYNAMIS_SHARED_HOMES = ["semi_detached", "terraced", "canal_house", "apartment", "apartment_luxury", "penthouse"];

/** A tree with leaves in the color of the season, and without leaves in winter. `size` is the radius of its top. */
function dynamisTree(x, y, size, season) {
  const [px, py] = dynamisIso(x, y);
  const p = (dx, dy) => `${(px + dx * size).toFixed(1)} ${(py + (dy - 1.9) * size).toFixed(1)}`;
  const branch = (...parts) =>
    `<path d="${parts.map((q) => `M${q.map(([a, b]) => p(a, b)).join("L")}`).join("")}" class="branch"/>`;
  const shade =
    `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(size * 0.75).toFixed(1)}" ` +
    `ry="${(size * 0.36).toFixed(1)}" class="shadow"/>`;
  if (season === "winter")
    return shade + branch(
      [[0, 1.9], [0, -0.75]], [[0, 0.75], [-0.62, -0.1]], [[0, 0.55], [0.66, -0.25]], [[0, 0.1], [-0.42, -0.62]],
      [[0, -0.05], [0.4, -0.78]], [[-0.36, 0.26], [-0.8, 0.22]], [[0.38, 0.09], [0.84, 0.14]],
    ); // prettier-ignore
  const arc = (r, sweep, to) => `A${(size * r).toFixed(1)} ${(size * r).toFixed(1)} 0 0 ${sweep} ${to}`;
  return (
    `${shade}${branch([[0, 1.9], [0, 0.6]])}<g class="leaf-${season}"><circle cx="${px.toFixed(1)}" ` +
    `cy="${(py - 1.9 * size).toFixed(1)}" r="${size}"/><path d="M${p(0, -1)}${arc(1, 1, p(0, 1))}` +
    `${arc(1.5, 0, p(0, -1))}Z" class="dim"/></g>`
  ); // prettier-ignore
}

/** A bush without a trunk: some round tops that stand on the ground. It is an evergreen, so it is the same all year. */
function dynamisBush(x, y, size) {
  const [px, py] = dynamisIso(x, y);
  // Each top: its place, and its radius.
  // prettier-ignore
  const tops = [[-0.95, -0.42, 0.62], [0.95, -0.4, 0.6], [-0.35, -0.82, 0.72], [0.42, -0.74, 0.68], [0, -0.45, 0.74]];
  const at = (dx, dy) => `${(px + dx * size).toFixed(1)} ${(py + dy * size).toFixed(1)}`;
  const ball = (dx, dy, r) =>
    `<circle cx="${(px + dx * size).toFixed(1)}" cy="${(py + dy * size).toFixed(1)}" r="${(r * size).toFixed(1)}"/>`;
  const light = tops.slice(0, 4).map(([dx, dy, r]) => ball(dx - 0.16, dy - 0.2, r * 0.5));
  return (
    `<ellipse cx="${px.toFixed(1)}" cy="${(py + size * 0.08).toFixed(1)}" rx="${(size * 1.9).toFixed(1)}" ` +
    `ry="${(size * 0.5).toFixed(1)}" class="shadow"/><g class="bush"><path d="M${at(-1.5, -0.3)}Q${at(-1.45, 0.16)} ` +
    `${at(-0.9, 0.2)}Q${at(0, 0.38)} ${at(0.9, 0.2)}Q${at(1.48, 0.14)} ${at(1.5, -0.3)}Z"/>` +
    `${tops.map((t) => ball(...t)).join("")}<g class="shine">${light.join("")}</g></g>`
  );
}

class DynamisCardHomes {
  _home() {
    return DYNAMIS_HOMES[this._config.home_type];
  }

  /** What it is like outside: whether it is dark, how high the sun stands, and the season. */
  _outside() {
    const spot = this._spot();
    const now = Date.now();
    const { month, hour } = this._parts(new Date(now));
    // Without a location, the day is from 7:00 to 19:00.
    const alt = spot ? dynamisSunAt(now, spot).alt : hour >= 7 && hour < 19 ? 20 : -20;
    const [season] = DYNAMIS_SEASONS[dynamisSeason(month - 1, spot ? spot.lat : 0)];
    return { alt, dark: alt < DYNAMIS_SUN_LEVEL, season };
  }

  /** The home with its windows, the panels on its roof, the garden, and the vehicle. */
  _homeHtml(m, outside) {
    const c = this._config;
    const home = this._home();
    const { cut } = this._bypass(m);
    // With `light_at_night`, the time decides and not the power. Without the grid, no home has light.
    // Power that only goes on to the battery gives no light.
    const { meter, use, home: grid } = m.net;
    const feeds = [m.home, use, meter !== null && use === null ? grid : 0, this._roofPower()];
    const night = outside.dark && !cut;
    const all = (c.light_at_night ? night : feeds.some((w) => w > 0 && this._flows(w))) ? "pane on" : "pane";
    const lights = (c.show_neighbors || c.home_routine) && !cut ? this._routine(outside.alt) : () => "";
    const look = (which, room) => ({ on: "pane near", tv: "pane near tv" })[lights(which, room)] || "pane";
    const other = c.show_neighbors ? look : () => "pane";
    // With `home_routine`, each room has its own light. The hall of a building has light all night.
    const own = (room) =>
      room === DYNAMIS_SHARED
        ? night
          ? "pane on"
          : "pane"
        : { on: "pane on", tv: "pane on tv" }[lights(DYNAMIS_MINE, room)] || "pane";
    const lit = c.home_routine ? own : () => all;
    const { season } = outside;
    return (
      `<g>${home.floor ? dynamisShadow(...home.floor) : ""}${home.draw(lit, other)}</g>` +
      `<g>${c.roof_entities.length ? this._roofPanels(home) : ""}</g>` +
      `<g>${
        c.show_garden
          ? dynamisTree(208, -372, 30, season) +
            dynamisTree(226, -318, 22, season) +
            // A home on the water has no ground for the bushes.
            (home.water ? "" : dynamisBush(-74, -262, 11) + dynamisBush(-36, -256, 8.5))
          : ""
      }</g><g>${c.show_car ? this._vehicleHtml(outside) : ""}</g>`
    );
  }

  /** The vehicle of the home, for what it does at this moment. */
  _vehicleHtml({ dark, season }) {
    const { year, month, day, hour, minute } = this._parts(new Date());
    const today = Date.UTC(year, month - 1, day) / DYNAMIS_DAY_MS;
    const { home_type: home } = this._config;
    const name = DYNAMIS_VEHICLE_OF[home];
    return dynamisVehicle(home, dynamisVehicleDay(name, today, hour * 60 + minute, season === "winter"), dark);
  }

  /**
   * The solar panels on the roof, and the line of their power to the home. They are not connected to the battery, and
   * shine while their own sensor has power.
   */
  _roofPanels({ roof, wire }) {
    const watt = this._roofPower();
    const look = this._flows(watt) ? "glass on" : "glass";
    // The line starts at the corner of the panels that is the nearest to it.
    const [x, y] = dynamisIso(...wire[0]);
    const away = (p) => {
      const [a, b] = dynamisIso(...p);
      return Math.hypot(a - x, b - y);
    };
    const [start] = roof.flatMap(({ glass }) => glass).sort((a, b) => away(a) - away(b));
    return (
      `<g class="thin">${roof
        .map(({ glass, side }) => (side ? dynamisShape(side, "b3") : "") + dynamisShape(glass, look))
        .join("")}</g>` +
      `<g class="lights thin">` +
      `${this._lightHtml([{ points: [start, ...wire] }], watt, "solar", { pace: "roof", size: 0.45, turn: 4 })}</g>`
    );
  }

  /**
   * The lights of the neighbors, and with `home_routine` those of the user: a simulation that knows nothing about real
   * people. It returns a function that gives "on", "tv", or an empty text for a home and a room. Each home has its own
   * times to get up, to come home, and to go to bed, with small changes each day, and some evenings nobody is at home.
   * In some homes, somebody is at home all day, and on a free day in most of them: they have light as soon as it is
   * dark. The lights depend only on the time and the height of the sun, so they do not jump when the card draws again.
   */
  _routine(alt) {
    const { hour, minute } = this._parts(new Date());
    // The night belongs to the evening before it, so nobody changes at midnight.
    const evening = this._ymd(new Date(Date.now() - DYNAMIS_DAY_MS / 2));
    const day = Date.UTC(evening.y, evening.m, evening.d) / DYNAMIS_DAY_MS;
    const t = hour < 12 ? hour * 60 + minute + 1440 : hour * 60 + minute;
    const late = evening.m === 11 && evening.d === 31 && this._holidays().includes("new_year");
    const free = dynamisFreeDay(day);
    const random = dynamisRandom;
    return (home, room) => {
      const own = (n) => random(home * 37 + n * 5.3 + 11);
      const today = (n) => random(home * 53 + day * 3.7 + n * 7.1 + 2);
      // Some people turn the light on earlier than others.
      if (alt > 4 * own(1) - 1 || today(1) < 0.08) return "";
      const kind = Math.floor(room / 10) * 10;
      // A kitchen has light as often as a bedroom when people get up, and is in between in the evening.
      const chance = (hall, living, bed) =>
        ({
          [DYNAMIS_HALL]: hall,
          [DYNAMIS_LIVING]: living,
          [DYNAMIS_BED]: bed,
          [DYNAMIS_KITCHEN]: living > 0.5 ? (living + hall) / 2 : hall,
        })[kind];
      const up = 1440 + 375 + 100 * own(2) + 20 * today(2);
      const inside = free ? today(6) < 0.75 : own(6) < 0.35 && today(6) < 0.85;
      const back = inside ? 720 : 985 + 110 * own(3) + 40 * today(3);
      // Everybody stays up late on New Year's Eve.
      const bed = late ? 1500 + 70 * own(4) : 1330 + 120 * own(4) + 30 * today(4);
      let part = 0;
      if (t >= up) part = t < up + 30 ? chance(0.4, 0.3, 0.75) : t < up + 90 ? chance(0.4, 0.85, 0.2) : 0.1;
      else if (t >= back && t < bed) part = bed - t < 35 ? chance(0.4, 0.3, 0.85) : chance(0.3, 0.9, 0.18);
      // Now and then somebody gets up at night.
      else if (t >= bed) return random(home * 71 + room * 3.1 + day + Math.floor(t / 5) * 1.9) < 0.008 ? "on" : "";
      const step = Math.floor((t + 40 * random(room + home * 13)) / 40);
      if (random(home * 91 + room * 7.7 + day * 2.3 + step * 4.9) >= part) return "";
      const tv = kind === DYNAMIS_LIVING && own(5) < 0.45 && t > 1170 && t < bed && today(5) < 0.8;
      return tv ? "tv" : "on";
    };
  }
}
