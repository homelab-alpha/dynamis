// The electric vehicles of the wall display, see the option `show_car`. Each home has the one that fits it. They stand
// next to the home, along x, with the front to the right. What they do is a simulation: the card knows nothing about a
// real vehicle.

/**
 * The vehicles by their name:
 * - `color` is the color of the body.
 * - `left` is the most left point in the picture, as x - y. It gives every vehicle the same space to its charger.
 * - `plug` is the place of the charging cable.
 * - `nose` is the end of the front, for the light on the floor.
 * - `draw(lamp)` draws it. `lamp` is the class of its lights.
 */
const DYNAMIS_VEHICLES = (() => {
  const [way, shape, block] = [dynamisWay, dynamisShape, dynamisBlock];
  const line = (points, name) => `<path d="${way(...points)}" class="${name}"/>`;
  const shade = (x1, x2, y1 = -280, y2 = -232) => dynamisShadow(x1, y1, x2, y2);
  /** A light in the front at x, from a to b and from height c to d. */
  const lampAt = (x, a, b, c, d, name) => shape([[x, a, c], [x, b, c], [x, b, d], [x, a, d]], name); // prettier-ignore
  /** Two lights in the front, next to the sides y1 and y2. */
  const lamps = (x, y1, y2, c, d, name, w = 8) => lampAt(x, y1, y1 + w, c, d, name) + lampAt(x, y2 - w, y2, c, d, name);

  /** A body from its side view, as `[x, z]` from the lower back over the top to the lower front, between y1 and y2. */
  const hull = (points, y1, y2, name = "") => {
    const faces = points.slice(1).map((b, i) => {
      const a = points[i];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      // A face that looks to the back does not show.
      if (dx - dz <= 0.5) return "";
      const flat = dx / Math.hypot(dx, dz);
      const look = flat > 0.8 ? "b1" : flat > 0.25 ? "b4" : "b3";
      return shape([[a[0], y1, a[1]], [a[0], y2, a[1]], [b[0], y2, b[1]], [b[0], y1, b[1]]], look + name);
    }); // prettier-ignore
    const side = points.map(([x, z]) => [x, y2, z]);
    return faces.join("") + shape(side, `b2${name}`) + line(side, "edge");
  };
  /** A window in the side at y, from points `[x, z]`. */
  const sideWindow = (y, points) => shape(points.map(([x, z]) => [x, y, z]), "screen"); // prettier-ignore
  /** A window on a sloping face from `a` to `b`, a bit smaller than that face. */
  const frontWindow = ([xa, za], [xb, zb], y1, y2) => {
    const at = (k) => [xa + (xb - xa) * k, za + (zb - za) * k];
    const [[a, c], [b, d]] = [at(0.1), at(0.9)];
    return shape([[a, y1 + 3, c], [a, y2 - 3, c], [b, y2 - 2, d], [b, y1 + 2, d]], "screen"); // prettier-ignore
  };
  /** A wheel in the side at y, with a radius `r`. */
  const wheel = (x, y, r, hub = 0.38) => {
    const [cx, cy] = dynamisIso(x, y, r).map((v) => v.toFixed(1));
    const ring = (a, b, name) =>
      `<ellipse cx="${cx}" cy="${cy}" rx="${(r * a).toFixed(1)}" ry="${(r * b).toFixed(1)}" class="${name}"/>`;
    return ring(0.86, 1.06, "wheel") + ring(hub, hub * 1.22, "hub");
  };

  /**
   * The drawing of a car from its side view. `front` is the number of the point above the front window, `side` are the
   * side windows, `wheels` their places and radius, and `lights` the height of the lights.
   */
  const car =
    ({ body, front, side, wheels, lights, y1 = -274, y2 = -238, over = "" }) =>
    (lamp) => {
      const nose = body[body.length - 1][0];
      return (
        shade(body[0][0] - 8, nose + 2, y1 - 6, y2 + 6) +
        hull(body, y1, y2) +
        frontWindow(body[front], body[front + 1], y1, y2) +
        side.map((w) => sideWindow(y2, w)).join("") +
        wheels.map(([x, r]) => wheel(x, y2, r)).join("") +
        lamps(nose, y1 + 2, y2 - 2, lights, lights + 5, lamp) +
        over
      );
    };

  // prettier-ignore
  return {
    // A smooth car.
    fastback: {
      color: "#8f9bb0", left: 426, plug: [194, -238, 15], nose: 262,
      draw: car({
        body: [[188, 6], [188, 18], [193, 22], [213, 32.5], [228, 32.5], [245, 20.5], [258, 17.5], [262, 13], [262, 6]],
        front: 4,
        side: [[[200, 22.5], [213.5, 29.8], [219, 29.8], [219, 21.8]], [[221.5, 21.7], [221.5, 29.8], [227, 29.8],
          [239, 21.2]]],
        wheels: [[202, 7.5], [248, 7.5]], lights: 8,
      }),
    },
    // A high car for the whole family.
    suv: {
      color: "#4f7564", left: 426, plug: [193, -238, 18], nose: 262,
      draw: car({
        body: [[188, 8], [188, 23], [193, 38], [234, 38], [244, 25], [260, 22.5], [262, 20], [262, 8]],
        front: 3,
        side: [
          [[192.5, 25], [196, 35], [207, 35], [207, 25]], [[209.5, 25], [209.5, 35], [221, 35], [221, 25]],
          [[223.5, 25], [223.5, 35], [232.5, 35], [240, 25.3]],
        ],
        wheels: [[203, 9], [248, 9]], lights: 14,
        over: line([[198, -241, 40], [229, -241, 40]], "bar") + line([[198, -271, 40], [229, -271, 40]], "bar"),
      }),
    },
    // A station wagon with a box on its roof.
    wagon: {
      color: "#93525c", left: 424, plug: [191, -238, 15], nose: 262,
      draw: car({
        body: [[186, 6], [186, 20], [191, 32], [231, 32], [243, 21], [258, 18], [262, 14], [262, 6]],
        front: 3,
        side: [
          [[190.5, 21.5], [194, 29.5], [204, 29.5], [204, 21.5]], [[206.5, 21.5], [206.5, 29.5], [217.5, 29.5],
            [217.5, 21.5]],
          [[220, 21.5], [220, 29.5], [229, 29.5], [238, 21.5]],
        ],
        wheels: [[201, 7.5], [248, 7.5]], lights: 9,
        over: hull([[196, 33.5], [194, 37], [198, 41], [219, 41], [227, 35], [227, 33.5]], -266, -250, " box"),
      }),
    },
    // A small car for the town.
    hatchback: {
      color: "#5b83a8", left: 438, plug: [204, -238, 15], nose: 258,
      draw: car({
        body: [[200, 6], [200, 20], [205, 33], [231, 33], [243, 21], [255, 18.5], [258, 15], [258, 6]],
        front: 3,
        side: [[[204.5, 21.5], [208, 30.3], [217, 30.3], [217, 21.5]], [[219.5, 21.5], [219.5, 30.3], [229.5, 30.3],
          [238.5, 21.5]]],
        wheels: [[212, 7.2], [246, 7.2]], lights: 9,
      }),
    },
    // A car for two.
    micro: {
      color: "#7fa89a", left: 452, plug: [215, -240, 14], nose: 254,
      draw: car({
        y1: -272, y2: -240,
        body: [[212, 6], [212, 20], [215, 35], [237, 35], [248, 22], [253, 20], [254, 17], [254, 6]],
        front: 3,
        side: [[[218, 21.5], [219.5, 32], [235.5, 32], [243.5, 21.5]]],
        wheels: [[220, 6.8], [246, 6.8]], lights: 10,
      }),
    },
    // A classic car with a long nose and a trunk.
    saloon: {
      color: "#7c6a58", left: 424, plug: [191, -238, 15], nose: 264,
      draw: car({
        body: [[186, 6], [186, 19], [201, 20.5], [210, 31.5], [228, 31.5], [238, 20.5], [262, 18.5], [264, 16],
          [264, 6]],
        front: 4,
        side: [[[204.5, 21.5], [211.5, 29.2], [217.5, 29.2], [217.5, 21.5]], [[220, 21.5], [220, 29.2], [227, 29.2],
          [234, 21.5]]],
        wheels: [[200, 7.5], [250, 7.5]], lights: 10,
      }),
    },
    // A long car for the luxury apartments.
    limousine: {
      color: "#565c6b", left: 420, plug: [187, -238, 15], nose: 266,
      draw: car({
        body: [[182, 6], [182, 19], [193, 21], [206, 31.5], [232, 31.5], [245, 20.5], [263, 17.5], [266, 14], [266, 6]],
        front: 4,
        side: [
          [[197.5, 21.8], [207.5, 29.2], [215, 29.2], [215, 21.8]], [[217.5, 21.8], [217.5, 29.2], [224, 29.2],
            [224, 21.8]],
          [[226.5, 21.8], [226.5, 29.2], [231, 29.2], [239.5, 21.8]],
        ],
        wheels: [[197, 7.8], [251, 7.8]], lights: 9,
      }),
    },
    // A low sports car.
    coupe: {
      color: "#a8423f", left: 424, plug: [191, -238, 13], nose: 264,
      draw: car({
        body: [[187, 5], [187, 17], [193, 18.5], [212, 27], [224, 27], [242, 17], [260, 12.5], [264, 9], [264, 5]],
        front: 4,
        side: [[[205, 20], [213.5, 24.8], [223, 24.8], [233.5, 18.6]]],
        wheels: [[201, 7.8], [248, 7.8]], lights: 6,
        over: shape([[186, -274, 22], [193, -274, 22], [193, -238, 22], [186, -238, 22]], "b2"),
      }),
    },
    // An open car.
    cabriolet: {
      color: "#3f6f9c", left: 425, plug: [191, -238, 13], nose: 264,
      draw: (lamp) =>
        shade(180, 266) +
        hull([[187, 5], [187, 17], [203, 18.5], [236, 18], [260, 14], [264, 10], [264, 5]], -274, -238) +
        shape([[205, -270, 18.6], [233, -270, 18.2], [233, -242, 18.2], [205, -242, 18.6]], "seat") +
        `<g class="leather">${block(206, -268, 18, 209, -258, 24)}${block(206, -254, 18, 209, -244, 24)}` +
        `${block(219, -268, 18, 222, -258, 24)}${block(219, -254, 18, 222, -244, 24)}</g>` +
        shape([[232, -271, 27], [232, -241, 27], [239, -241, 18], [239, -271, 18]], "screen clear") +
        wheel(201, -238, 7.8) + wheel(248, -238, 7.8) + lamps(264, -272, -240, 6, 10, lamp),
    },
    // A camper, which is about as large as the tiny house.
    camper: {
      color: "#b9b3a2", left: 422, plug: [191, -238, 15], nose: 266,
      draw: car({
        body: [[184, 8], [184, 46], [189, 49], [240, 49], [250, 43], [258, 26], [265, 23], [266, 20], [266, 8]],
        front: 4,
        side: [
          [[194, 29], [194, 41], [208, 41], [208, 29]], [[213, 29], [213, 41], [227, 41], [227, 29]],
          [[236, 27], [236, 41], [247, 41], [253.5, 27]],
        ],
        wheels: [], lights: 12,
        over:
          shape([[184, -238, 15], [266, -238, 15], [266, -238, 20], [184, -238, 20]], "stripe") +
          line([[231, -238, 10], [231, -238, 42]], "seam") + wheel(200, -238, 8.2) + wheel(250, -238, 8.2),
      }),
    },
    // A tractor for the farm.
    tractor: {
      color: "#5b8a3c", left: 428, plug: [197, -244, 31], nose: 256,
      draw: (lamp) =>
        shade(184, 262) + wheel(204, -274, 16) + wheel(246, -270, 9) +
        hull([[222, 12], [222, 27], [252, 25], [256, 22], [256, 12]], -264, -248) +
        hull([[196, 14], [196, 27], [199, 46], [220, 46], [224, 27], [224, 14]], -268, -244) +
        frontWindow([220, 46], [224, 27], -268, -244) +
        sideWindow(-244, [[199.5, 28], [201.5, 43], [218, 43], [221, 28]]) +
        block(197, -269, 46, 222, -243, 48.5) + line([[236, -262, 26], [236, -262, 40]], "bar") +
        lamps(256, -262, -250, 16, 20, lamp, 4) + wheel(204, -240, 16) + wheel(246, -243, 9),
    },
    // A cargo bike, because the canal has no room for a car.
    cargo_bike: {
      color: "#7a5a3c", left: 451.5, plug: [214, -254, 15], nose: 250,
      draw: (lamp) =>
        shade(192, 254, -268, -246) + wheel(204, -256, 8.5, 0.14) +
        line([[204, -256, 8.5], [215, -256, 10], [211, -256, 22], [204, -256, 8.5]], "bar") +
        line([[215, -256, 10], [225, -256, 12]], "bar") + line([[207, -256, 23], [215, -256, 23]], "bar saddle") +
        line([[224, -256, 10], [221, -256, 28], [217, -252, 29]], "bar") + line([[221, -256, 28], [217, -262, 29]],
          "bar") +
        hull([[227, 8], [224, 22], [248, 22], [245, 8]], -266, -247) +
        shape([[226, -264.5, 22], [246.5, -264.5, 22], [246.5, -248.5, 22], [226, -248.5, 22]], "seat") +
        wheel(246, -247, 7, 0.14) + lampAt(248, -258, -254, 15, 19, lamp),
    },
    // A boat next to the houseboat.
    sloop: {
      color: "#8a5f42", left: 349, plug: [96, -262, 9], nose: 172,
      draw: (lamp) =>
        shape([[88, -284, 0.2], [150, -284, 0.2], [170, -273, 0.2], [150, -262, 0.2], [88, -262, 0.2]], "wake") +
        shape([[90, -262, 2], [148, -262, 2], [168, -273, 3], [172, -273, 13], [150, -261, 11], [88, -261, 10]], "b2") +
        shape([[88, -285, 10], [150, -285, 11], [172, -273, 13], [150, -261, 11], [88, -261, 10]], "b1") +
        shape([[92, -281, 9], [144, -281, 9], [158, -273, 10], [144, -265, 9], [92, -265, 9]], "seat") +
        `<g class="leather">${block(100, -281, 7, 106, -265, 12)}${block(118, -281, 7, 124, -265, 12)}` +
        `${block(128, -277, 7, 134, -269, 17)}</g>` +
        line([[88, -261, 10], [150, -261, 11], [172, -273, 13], [150, -285, 11]], "edge") +
        line([[171, -273, 13], [171, -273, 18]], "bar") +
        shape([[169, -274.5, 17], [173, -274.5, 17], [173, -271.5, 17], [169, -271.5, 17]], lamp),
    },
  };
})();

/** The vehicle of each home. */
const DYNAMIS_VEHICLE_OF = {
  modern: "fastback",
  detached: "suv",
  semi_detached: "wagon",
  terraced: "hatchback",
  canal_house: "cargo_bike",
  bungalow: "saloon",
  villa: "cabriolet",
  farmhouse: "tractor",
  tiny_house: "camper",
  houseboat: "sloop",
  apartment: "micro",
  apartment_luxury: "limousine",
  penthouse: "coupe",
};

/**
 * The habits of each vehicle, in hours:
 * - `work` is when it leaves and comes back on a working day. The real times differ up to twelve minutes each day. The
 *   boat has none: it only makes trips on free days outside the winter.
 * - `charge` is when it starts to charge, or `null` for as soon as it is back, and how long that takes. Some use the sun of
 *   the afternoon, some the evening, and some the quiet hours of the night.
 */
const DYNAMIS_HABITS = {
  tractor: { work: [6.2, 11.8], charge: [null, 4] },
  hatchback: { work: [6.8, 16.2], charge: [null, 2.5] },
  wagon: { work: [7.3, 17.2], charge: [0.5, 5] },
  fastback: { work: [7.7, 17.6], charge: [23.5, 4.5] },
  micro: { work: [8, 18], charge: [19.5, 2] },
  cargo_bike: { work: [8.3, 15], charge: [null, 1.5] },
  suv: { work: [8.6, 16.7], charge: [null, 3.5] },
  limousine: { work: [8.9, 19], charge: [21, 5] },
  cabriolet: { work: [9.3, 18.5], charge: [22, 3.5] },
  saloon: { work: [9.8, 14], charge: [null, 3] },
  camper: { work: [10.3, 15.6], charge: [2, 4] },
  coupe: { work: [10.8, 19.6], charge: [3, 3.5] },
  sloop: { charge: [null, 2.5] },
};

/**
 * What a vehicle does on a day, in days since 1970, at `t` minutes after midnight. On most working days it leaves and
 * comes back at its own times, and on other days it makes a shorter trip. Every day it charges once, also past midnight,
 * and it stands without a cable for the rest of the day. The same moment always gives the same picture.
 */
function dynamisVehicleDay(name, day, t, winter) {
  const { work, charge } = DYNAMIS_HABITS[name];
  const own = Object.keys(DYNAMIS_VEHICLES).indexOf(name);
  const chance = (x, n) => dynamisRandom(x * 4.3 + n * 9.7 + own * 23.9 + 5);
  /** A weekend, Christmas, or New Year's Day. January 1, 1970 was a Thursday. */
  const free = (x) => {
    const date = new Date(x * DYNAMIS_DAY_MS);
    const key = `${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
    return [0, 6].includes((x + 4) % 7) || ["12-25", "12-26", "1-1"].includes(key);
  };
  /** The trip of a day, as [leaves, comes back] in minutes, or null. */
  const trip = (x) => {
    const quiet = free(x);
    if (!work && (!quiet || winter)) return null;
    if (!quiet && chance(x, 1) < 0.8) return work.map((hour, i) => hour * 60 - 12 + 24 * chance(x, 2 + i));
    const start = (quiet ? 620 : 780) + 120 * chance(x, 5);
    return [start, start + 50 + 150 * chance(x, 6)];
  };
  const [from, to] = trip(day) || [Infinity, Infinity];
  const [hour, long] = charge;
  /** The charge that belongs to a day, in minutes of today: the cable goes in, the start, the end, and the cable out. */
  const turn = (x) => {
    const found = trip(x);
    const ready = (found ? found[1] : 780) + 8;
    // A start at night is after midnight, so on the next day.
    let start = hour === null ? ready : hour * 60 - 12 + 24 * chance(x, 13);
    while (start < ready) start += 1440;
    const end = start + (found ? long : 1.5) * 60 * (0.85 + 0.3 * chance(x, 8));
    const into = start - (hour === null ? 0 : 15 + 30 * chance(x, 12));
    return [into, start, end, end + 15 + 30 * chance(x, 14)].map((v) => v + (x - day) * 1440);
  };
  const now = [turn(day - 1), turn(day)].find(([into, , , out]) => t >= into && t < out);
  const away = t >= from && t < to;
  const plugged = !!now && !away && !(t >= from - 8 && t < from);
  return {
    away,
    // The lights are on just before it leaves and just after it came back.
    lights: (t >= from - 6 && t < from) || (t >= to && t < to + 6),
    plugged,
    charging: plugged && t >= now[1] && t < now[2],
  };
}

/** The vehicle of a home with its charger, for what it does now. `dark` is whether the sun is down. */
function dynamisVehicle(home, { away, lights, plugged, charging }, dark) {
  const v = DYNAMIS_VEHICLES[DYNAMIS_VEHICLE_OF[home]];
  const boat = home === "houseboat";
  const on = lights && dark;
  // The charger stands behind the vehicle, and for the boat on the quay. Every vehicle moves along x until the space
  // between the two is the same in the picture, whatever its length is.
  const [x, y] = boat ? [84, -244] : [170, -244];
  const move = x + 8 - y + 13 - v.left;
  const nose = v.nose + move;
  const light = [[nose + 1, -270], [nose + 1, -242], [nose + 90, -222], [nose + 90, -290]]; // prettier-ignore
  const place = `${(move * DYNAMIS_COS).toFixed(1)} ${(move * DYNAMIS_SIN).toFixed(1)}`;
  const body = away
    ? ""
    : `${on && !boat ? dynamisShape(light, "headlight") : ""}<g class="vehicle" style="--paint:${v.color}" ` +
      `transform="translate(${place})">${v.draw(on ? "lamp" : "lamp rest")}</g>`;
  const [ax, ay] = dynamisIso(x + 7, y + 4, 24);
  // The cable hangs at the charger, or goes to the vehicle.
  const [bx, by] = plugged ? dynamisIso(v.plug[0] + move, v.plug[1], v.plug[2]) : dynamisIso(x + 8, y + 7, 9);
  const cable = plugged
    ? `Q${((ax + bx) / 2 + 3).toFixed(1)} ${(Math.max(ay, by) + 12).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`
    : `q7 16 1 ${(by - ay).toFixed(1)}q-5 -4 -1 -11`;
  const sign = [[x + 1.5, 25], [x + 6.5, 25], [x + 6.5, 30], [x + 1.5, 30]].map(([a, z]) => [a, y +
    8, z]); // prettier-ignore
  return (
    `${body}${dynamisBlock(x, y, 0, x + 8, y + 8, 34)}` +
    `<path d="M${ax.toFixed(1)} ${ay.toFixed(1)}${cable}" class="cable"/>` +
    dynamisShape(sign, charging ? "ready busy" : plugged ? "ready" : "ready rest")
  );
}
