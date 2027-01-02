// The pictures of the holidays on the wall display. The CSS moves them, and with `holidays: still` or less motion on
// the device they stand still. Everything comes from fixed numbers, so nothing jumps when the card draws again.

const DYNAMIS_DECORATIONS = (() => {
  const [iso, shape, random] = [dynamisIso, dynamisShape, dynamisRandom];
  const at = (x, y, z) => dynamisSpot(x, y, z);
  const list = (n, get) => Array.from({ length: n }, (_, i) => get(i)).join("");
  /** The style of a motion of `length` seconds that started a part of it ago. */
  const move = (length, part = 0) =>
    `animation-duration:${length.toFixed(1)}s;animation-delay:-${(length * part).toFixed(2)}s`;
  const shade = (w, h = w * 0.36) => `<ellipse rx="${w}" ry="${h.toFixed(1)}" class="shadow"/>`;
  /** A picture that stands on the floor at x, y. */
  const stand = (x, y, content, size = 1) => {
    const [a, b] = iso(x, y).map((v) => v.toFixed(1));
    return `<g transform="translate(${a} ${b})${size === 1 ? "" : ` scale(${size})`}">${content}</g>`;
  };
  /** Something that comes from behind the battery and goes along the front of the home. */
  const parade = (length, content) =>
    stand(-74, -208, `<g class="parade" style="${move(length, 0.45)}">${content}</g>`);
  const bob = (i, content) => `<g class="bob" style="${move(0.7, (i * 0.37) % 1)}">${content}</g>`;
  const four = (i, shift) => [13.13, 27.71, 41.37, 59.91].map((k) => random(i * k + shift));

  const HEART = "M0 5C-9 -1 -8 -9 -3.6 -9C-1.4 -9 0 -7 0 -5.6C0 -7 1.4 -9 3.6 -9C8 -9 9 -1 0 5Z";
  const STAR = "M0 -11L2.9 -3.9L10.5 -3.4L4.6 1.5L6.5 8.9L0 4.8L-6.5 8.9L-4.6 1.5L-10.5 -3.4L-2.9 -3.9Z";
  const SPARKS = ["#ffd60a", "#64d2ff", "#ff7ab8", "#30d158", "#b79cff", "#ff9f0a"];

  /** Snow in a part of the picture. The large flakes fall faster, as if they are closer. */
  const snow = (x, y, w, h, count, shift) =>
    `<g class="flakes">${list(count, (i) => {
      const [a, b, c, d] = four(i, shift);
      const top = b * h;
      const side = 30 * (random(i + shift) - 0.5);
      return (
        `<circle cx="${(x + a * w).toFixed(1)}" cy="${(y + top).toFixed(1)}" r="${(1.3 + 2.3 * c).toFixed(1)}" ` +
        `style="--up:${(-top - 8).toFixed(0)}px;--down:${(h - top + 8).toFixed(0)}px;--side:${side.toFixed(0)}px;` +
        `${move(17 - 7 * c, d)}"/>`
      );
    })}</g>`;

  /** One firework: a rocket that goes up, and sparks that spread and fade. */
  const firework = (i, x, y, size, length) => {
    const color = SPARKS[i % SPARKS.length];
    const rays = 14 + (i % 3) * 2;
    const line = (from, to, turn) =>
      list(rays, (k) => {
        const angle = ((k + turn) / rays) * 2 * Math.PI;
        const p = (r) => `${(Math.cos(angle) * r * size).toFixed(1)} ${(Math.sin(angle) * r * size).toFixed(1)}`;
        return `M${p(from)}L${p(to)}`;
      });
    const time = move(length, random(i * 6.1 + 3));
    return (
      `<g transform="translate(${x.toFixed(0)} ${y})"><path d="M0 0V16" class="rocket" stroke="${color}" ` +
      `style="${time}"/><g class="burst" stroke="${color}" style="${time}"><path d="${line(0.55, 1, 0)}"/>` +
      `<path d="${line(0.2, 0.5, 0.5)}" stroke-opacity=".6"/></g></g>`
    );
  };
  /** Fireworks up to `right`, behind the home. */
  const fireworks = (right, many) => {
    const [a, b] = [790, Math.max(1000, Math.min(1110, right - 190))];
    // prettier-ignore
    const places = many
      ? [[0.06, 92, 58], [0.3, 52, 46], [0.52, 104, 64], [0.76, 58, 52], [0.96, 134, 60], [0.18, 170, 44],
         [0.66, 176, 48]]
      : [[0.24, 70, 44], [0.8, 100, 50]];
    return places
      .map(([part, y, size], i) => firework(i, a + (b - a) * part, y, size, many ? 4 + (i % 3) * 0.7 : 11 + 4 * i))
      .join("");
  };

  /** The Dutch flag on a pole. `half` is at half-mast, and `pennant` is the orange one of King's Day. */
  const flag = (half, pennant) => {
    const wave = (dy) =>
      `M0 ${dy}C16 ${dy - 6} 30 ${dy + 7} 48 ${dy}V${dy + 11}C30 ${dy + 18} 16 ${dy + 5} 0 ${dy + 11}Z`;
    const cloth = ["#ae1c28", "#ffffff", "#21468b"].map((c, k) => `<path d="${wave(k * 11)}" fill="${c}"/>`).join("");
    return stand(
      -44,
      -246,
      `${shade(9, 4.4)}<path d="M0 0V-132" class="pole"/><circle cy="-134" r="3" fill="#ff9f0a"/>` +
        `<g transform="translate(1.5 ${half ? -88 : -128})"${half ? ' class="half"' : ""}><g class="cloth" ` +
        `style="${move(3.4, 0.3)}">${cloth}</g>` +
        (pennant
          ? `<path d="M0 -3C24 -10 44 2 74 -5C46 9 24 -1 0 5Z" fill="#ff7f1a" class="cloth" style="${move(2.6, 0.7)}"/>`
          : "") +
        `</g>`,
    );
  };
  /** Small flags on a string in front of the home, from the flagpole to a second pole. */
  const bunting = (colors) => {
    const [ax, ay] = iso(-44, -246, 80);
    const [bx, by] = iso(170, -224, 66);
    const on = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t + 30 * 4 * t * (1 - t)];
    const text = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    const string = Array.from({ length: 21 }, (_, k) => text(on(k / 20))).join("L");
    const flags = list(14, (k) => {
      const [p, q] = [on((k + 0.16) / 14), on((k + 0.84) / 14)];
      const tip = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 14];
      return `<path d="M${text(p)}L${text(q)}L${text(tip)}Z" fill="${colors[k % colors.length]}"/>`;
    });
    return `<path d="M${at(170, -224)}V${by.toFixed(1)}" class="pole"/><path d="M${string}" class="cable"/>${flags}`;
  };

  /** Colored eggs in the grass, and a hare that hops along. */
  const eggs = () => {
    // prettier-ignore
    const places = [[112, -238], [130, -222], [150, -240], [164, -222], [-36, -244], [-16, -232], [4, -248]];
    const colors = [
      ["#ff7ab8", "#ffffff"],
      ["#64d2ff", "#ffffff"],
      ["#ffd60a", "#ff7f1a"],
      ["#30d158", "#ffffff"],
      ["#b79cff", "#ffd60a"],
      ["#ff9f0a", "#ffffff"],
      ["#64d2ff", "#ffd60a"],
    ];
    const egg = ([x, y], i) => {
      const [a, b] = colors[i];
      return stand(
        x,
        y,
        `<g transform="translate(0 -9) rotate(${i % 2 ? 12 : -10})"><ellipse cy="9" rx="7" ry="2.6" class="shadow"/>` +
          `<path d="M0 -11C6 -11 8 -1 8 3A8 7.6 0 0 1 -8 3C-8 -1 -6 -11 0 -11Z" fill="${a}"/>` +
          `<path d="M-7.6 0L-4 -3L0 0L4 -3L7.6 0" fill="none" stroke="${b}" stroke-width="2.2"/></g>`,
      );
    };
    const hare =
      `<ellipse cx="1" cy="1" rx="13" ry="4" class="shadow"/><g class="hop" style="${move(0.6)}">` +
      `<path d="M-13 -24C-17 -38 -13 -42 -10 -27M-8 -25C-9 -40 -4 -41 -5 -25" fill="#d9c3a5" stroke="#8a6f4f"/>` +
      `<ellipse cx="3" cy="-9" rx="13" ry="9.5" fill="#d9c3a5"/><circle cx="-9" cy="-19" r="7.4" fill="#d9c3a5"/>` +
      `<circle cx="15" cy="-10" r="4.2" fill="#ffffff"/><circle cx="-12" cy="-20" r="1.3" fill="#2b2118"/>` +
      `<path d="M-6 -1H-1M8 -1H14" stroke="#b89d7a" stroke-width="4" stroke-linecap="round"/></g>`;
    return places.map(egg).join("") + stand(176, -206, `<g class="hare" style="${move(15, 0.35)}">${hare}</g>`);
  };

  /** A present with a ribbon, on x, y, z. */
  const gift = (x, y, z, s, color, ribbon) => {
    const [h, m] = [s * 0.8, s / 2];
    const face = (points, c) => `<path d="${dynamisWay(...points)}Z" fill="${c}"/>`;
    const [xs, ys, zh] = [x + s, y + s, z + h];
    return (
      face([[x, ys, z], [xs, ys, z], [xs, ys, zh], [x, ys, zh]], color) +
      face([[xs, ys, z], [xs, y, z], [xs, y, zh], [xs, ys, zh]], dynamisMixColor(color, "#000000", 0.32)) +
      face([[x, y, zh], [xs, y, zh], [xs, ys, zh], [x, ys, zh]], dynamisMixColor(color, "#ffffff", 0.22)) +
      `<path d="${dynamisWay([x + m, ys, z], [x + m, ys, zh], [x + m, y, zh])}` +
      `${dynamisWay([xs, y + m, z], [xs, y + m, zh], [x, y + m, zh])}" fill="none" stroke="${ribbon}" ` +
      `stroke-width="2.4"/><path d="M${at(x + m, y + m, zh)}q-9 -10 -10 -3q2 4 10 3q9 -10 10 -3q-2 4 -10 3" ` +
      `fill="${ribbon}" stroke="${ribbon}"/>`
    ); // prettier-ignore
  };
  /** Presents at the door, and two on the roof. At a home on the water they stand on the quay. */
  const gifts = (home) => {
    const [x, y, z] = home.gift;
    const quay = home.water ? 14 : 0;
    return (
      gift(-46, -266 + quay, 0, 20, "#c23b4a", "#ffd98a") +
      gift(-20, -262 + quay, 0, 15, "#3f6fc4", "#ffffff") +
      gift(-40, -240 + quay, 0, 14, "#3d8a55", "#ffd98a") +
      gift(84, -240, 0, 17, "#8a63c9", "#ffd98a") +
      gift(108, -236, 0, 13, "#c23b4a", "#ffffff") +
      gift(x, y, z, 15, "#3f6fc4", "#ffd98a") +
      gift(x + 20, y, z, 12, "#c23b4a", "#ffffff")
    );
  };

  /**
   * A Christmas tree with lights and some snow. At the houseboat it stands on the other side, because its boat is here.
   */
  const tree = (home) => {
    const layer = ([w, low, high]) => {
      const half = low - (low - high) * 0.45;
      return (
        `<path d="M${-w} ${low}Q0 ${low + 9} ${w} ${low}L0 ${high}Z" fill="#2f6b45"/>` +
        `<path d="M${w} ${low}Q${w * 0.5} ${low + 6} 0 ${low + 4.5}L0 ${high}Z" class="dim"/>` +
        `<path d="M${(-w * 0.55).toFixed(1)} ${half.toFixed(1)}L0 ${high}L${(w * 0.55).toFixed(1)} ${half.toFixed(1)}` +
        `Q0 ${high + 13} ${(-w * 0.55).toFixed(1)} ${half.toFixed(1)}Z" fill="#eef2f8" fill-opacity=".85"/>`
      );
    };
    const colors = ["#ffd60a", "#ff6b6b", "#64d2ff", "#ffd98a", "#ff7ab8"];
    const lamps = [
      [-17, -11], [-5, -8], [9, -9], [19, -12], [-12, -20], [3, -19], [13, -21], [-14, -33], [-2, -30], [11, -33],
      [-7, -41], [6, -42], [-9, -53], [4, -51], [0, -60],
    ]
      .map(
        ([a, b], i) =>
          `<circle cx="${a}" cy="${b}" r="2.1" fill="${colors[i % 5]}" class="twinkle" ` +
          `style="${move(2.4 + (i % 4) * 0.5, random(i + 4))}"/>`,
      )
      .join(""); // prettier-ignore
    return stand(
      ...(home.water ? [-36, -228] : [140, -226]),
      `${shade(24, 9)}<path d="M-4 0V-12H4V0Z" fill="#6f5640"/>` +
        `${[[26, -10, -42], [21, -32, -62], [15, -52, -80]].map(layer).join("")}${lamps}` +
        `<path d="${STAR}" transform="translate(0 -83) scale(.88)" fill="#ffd60a"/>`,
    ); // prettier-ignore
  };

  /** Hearts that float up from the home. */
  const hearts = (home) => {
    const [x, y0] = iso(...home.gift);
    const y = Math.max(y0, 165);
    const colors = ["#ff5c7a", "#ff8fa6", "#e8385c"];
    return list(9, (i) => {
      const px = x - 46 + 118 * random(i * 9.7 + 2);
      const py = y - 12 + 34 * random(i * 5.3 + 8);
      const place = `${px.toFixed(1)} ${py.toFixed(1)}`;
      const size = (1 + 0.9 * random(i * 3.3)).toFixed(2);
      return (
        `<g transform="translate(${place}) scale(${size})"><path d="${HEART}" fill="${colors[i % 3]}" class="float" ` +
        `style="--off:${(-14 - 66 * random(i * 7.7)).toFixed(0)}px;${move(6 + (i % 4), random(i * 4.9 + 1))}"/></g>`
      );
    });
  };

  /** Colored paper that falls around the home. */
  const confetti = () => {
    const colors = ["#e8385c", "#ffd60a", "#30d158", "#64d2ff", "#ff9f0a"];
    return `<g class="flakes">${list(46, (i) => {
      const [a, b, c, d] = four(i, 17);
      const side = 50 * (random(i + 3) - 0.5);
      return (
        `<rect x="${(780 + a * 330).toFixed(1)}" y="${(20 + b * 390).toFixed(1)}" width="${(3 + 3 * c).toFixed(1)}" ` +
        `height="${(5 + 2 * d).toFixed(1)}" rx="1" fill="${colors[i % 5]}" ` +
        `style="--up:${(-b * 390 - 10).toFixed(0)}px;--down:${((1 - b) * 390 + 10).toFixed(0)}px;` +
        `--side:${side.toFixed(0)}px;${move(9 - 3 * c, d)}"/>`
      );
    })}</g>`;
  };

  /** A wooden cross with a purple cloth. It never moves. */
  const cross = () =>
    stand(
      130,
      -228,
      `${shade(15)}<path d="M-3.5 0V-70H3.5V0ZM-21 -53V-46H21V-53Z" fill="#7a5a3d"/><path d="M3.5 0V-70L5.5 ` +
        `-71.5V-1ZM21 -53V-46L23 -47.5V-54.5L-19 -54.5L-21 -53Z" fill="#573f2a"/><path d="M-19 -54C-12 -44 12 -44 19 ` +
        `-54L15 -30C12 -36 10 -40 0 -40C-10 -40 -12 -36 -15 -24Z" fill="#6f4aa8"/>`,
      1.1,
    );

  /** Two bicycles, for a ride in the early morning, as many people do on Ascension Day. */
  const bikes = () => {
    const bike = (color) =>
      `<ellipse cy="1" rx="26" ry="4" class="shadow"/><g fill="none" stroke-linecap="round"><g class="iron" ` +
      `stroke-width="2"><circle cx="-16" cy="-10" r="10"/><circle cx="16" cy="-10" r="10"/></g>` +
      `<path d="M-16 -10L-7 -25H10L-1 -10H-16M-1 -10L-8 -28M16 -10L9 -31" stroke="${color}" stroke-width="2.6"/>` +
      `<path d="M-12 -29H-4M9 -31L3 -33M9 -31L12 -34" stroke="#c9b08a" stroke-width="2.6"/></g>`;
    const mist = [[800, 330, 90, 9], [930, 392, 120, 10], [1040, 430, 80, 8]].map(
      ([x, y, w, h]) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}"/>`,
    ); // prettier-ignore
    return (
      stand(134, -222, bike("#e8604c"), 1.05) +
      stand(98, -234, bike("#4f9bd9"), 1.05) +
      `<g class="mist" style="${move(14, 0.2)}">${mist.join("")}</g>`
    );
  };

  const stem = (d, w = 2) => `<path d="${d}" fill="none" stroke="#4c8052" stroke-width="${w}" stroke-linecap="round"/>`;
  /** Tulips, and a big bunch of flowers at the door. */
  const flowers = () => {
    const colors = ["#ff7ab8", "#ffd60a", "#e8385c", "#ff9f0a", "#b79cff"];
    const tulip = (x, h, color) =>
      stem(`M${x} 0V${-h}M${x} ${(-h * 0.35).toFixed(1)}q5 -3 6 -8`) +
      `<path d="M${x - 5} ${-h - 7}L${x - 2.4} ${-h - 3}L${x} ${-h - 8}L${x + 2.4} ${-h - 3}L${x + 5} ` +
      `${-h - 7}V${-h}A5 5 0 0 1 ${x - 5} ${-h}Z" fill="${color}"/>`;
    const bed = [88, 106, 124, 142].map((x, i) =>
      stand(x, -236, [-7, 0, 7].map((dx, k) => tulip(dx, 13 + ((i + k) % 3) * 4, colors[(i + k) % 5])).join(""), 1.05),
    );
    const bunch = [[-9, -22, 0], [0, -28, 2], [9, -22, 1], [-4, -18, 3], [5, -17, 4]].map(
      ([x, y, c]) =>
        `<circle cx="${x}" cy="${y}" r="6" fill="${colors[c]}"/><circle cx="${x}" cy="${y}" r="2.2" fill="#fff5c9"/>`,
    ); // prettier-ignore
    const heart =
      `<g transform="translate(0 -44)">` + `<path d="${HEART}" fill="#ff5c7a" class="beat" style="${move(1.6)}"/></g>`;
    return (
      bed.join("") +
      stand(-14, -252, `${shade(11)}<path d="M-8 -12L-5 0H5L8 -12Z" fill="#f1e6d6"/>${bunch.join("")}${heart}`, 1.15)
    );
  };

  /** A white dove that flies around above the home. */
  const dove = () =>
    `<g transform="translate(930 74)"><g class="glide" style="${move(16, 0.3)}"><path d="M-14 2C-6 -7 8 -7 15 -3L22 ` +
    `-5L18 1C10 9 -4 10 -14 2Z" class="bird"/><path d="M-14 2L-27 -3L-25 3L-28 8Z" class="bird"/><g class="flap" ` +
    `style="${move(0.9)}"><path d="M-3 0C-8 -16 -20 -24 -28 -24C-18 -14 -14 -6 -6 3Z" class="bird"/>` +
    `<path d="M4 -2C6 -18 0 -30 -8 -34C-6 -20 -6 -10 -4 1Z" class="bird"/></g><circle cx="16" cy="-2.6" r="1.1" ` +
    `fill="#33363d"/>${stem("M21 -4.4L26 -2.4M24 -3L27 -6M26 -2.4L30 -4", 1.8)}</g></g>`;

  /** A barbecue with smoke, and a present. */
  const barbecue = () => {
    const smoke = list(
      3,
      (i) =>
        `<circle cx="${i * 5 - 5}" cy="-42" r="${5 + i}" class="float" ` +
        `style="--off:${-10 - 14 * i}px;${move(4.5, i / 3)}"/>`,
    );
    return (
      gift(150, -240, 0, 14, "#3f6fc4", "#ffffff") +
      stand(
        112,
        -226,
        `${shade(18)}<path d="M-9 -20L-14 0M9 -20L14 0M0 -18V-2" class="iron" stroke-width="2.6" ` +
          `stroke-linecap="round"/><path d="M-18 -31H18C18 -20 9 -15 0 -15C-9 -15 -18 -20 -18 -31Z" fill="#b8372f"/>` +
          `<ellipse cy="-31" rx="18" ry="5.4" fill="#2c2623"/><g fill="#ff9f0a"><circle cx="-8" cy="-30" r="1.6"/>` +
          `<circle cx="3" cy="-29" r="1.8"/><circle cx="9" cy="-31" r="1.4"/></g><g fill="#a8623c"><ellipse cx="-6" ` +
          `cy="-33" rx="5" ry="2.2"/><ellipse cx="6" cy="-32.6" rx="5" ry="2.2"/></g><g class="smoke">${smoke}</g>`,
        1.1,
      )
    );
  };

  /** White carnations, the flower of the Dutch veterans. */
  const carnations = () =>
    [[-60, -236], [-34, -234], [-14, -236]]
      .map(([x, y], i) =>
        stand(
          x,
          y,
          [-6, 1, 8]
            .map((dx, k) => {
              const h = 17 + ((i + k) % 3) * 4;
              return (
                `${stem(`M${dx} 0V${3 - h}`)}<circle cx="${dx}" cy="${-h}" r="5" fill="#ffffff" stroke="#cfd4de"/>` +
                `<path d="M${dx - 3} ${-h}h6M${dx} ${-h - 3}v6" stroke="#cfd4de"/>`
              );
            })
            .join(""),
        ),
      )
      .join(""); // prettier-ignore

  /** The coach of Prinsjesdag with two horses. */
  const coach = () => {
    const horse = (dx, color, mane, i) =>
      `<g transform="translate(${dx} 0)">${bob(
        i,
        `<path d="M-9 -15L-11 -7L-9 0M-5 -14L-5 0M7 -14L6 0M10 -15L13 -8L11 0" fill="none" stroke="${color}" ` +
          `stroke-width="3.4" stroke-linecap="round"/><path d="M-13 -22C-10 -27 4 -26 8 -25C11 -31 13 -36 16 -40C20 ` +
          `-43 25 -40 27 -36L33 -30C33 -26 29 -26 26 -28L22 -30C20 -24 17 -17 13 -14C6 -11 -8 -11 -12 -14C-15 -16 ` +
          `-15 -20 -13 -22Z" fill="${color}"/><path d="M-13 -21C-19 -20 -19 -12 -17 -7M7 -26C10 -33 12 -38 16 -41" ` +
          `fill="none" stroke="${mane}" stroke-width="3.4" stroke-linecap="round"/><path d="M17 -40L18 -45L21 -41Z" ` +
          `fill="${color}"/><circle cx="24" cy="-35" r="1.1" fill="#1d1712"/><path d="M-3 -26V-12M27 -36L24 -28L6 ` +
          `-20" fill="none" stroke="#8f2430" stroke-width="1.6"/>`,
      )}</g>`;
    const wheel = (x, r) =>
      `<circle cx="${x}" cy="${-r}" r="${r}" fill="none" stroke="#d9a520" stroke-width="2.4"/>` +
      `<path d="M${x - r} ${-r}H${x + r}M${x} ${-2 * r}V0" stroke="#d9a520" stroke-width="1.4"/>`;
    return parade(
      26,
      `<g transform="scale(1.05)"><ellipse cx="22" cy="2" rx="70" ry="6" class="shadow"/><path d="M14 -16H84" ` +
        `stroke="#7a5a3d" stroke-width="2"/><path d="M-32 -40H14L9 -14C0 -9 -18 -9 -27 -14Z" fill="#c8921a"/><path ` +
        `d="M-28 -37H-11V-20H-25ZM-7 -37H10L7 -20H-7Z" fill="#aedcf0" fill-opacity=".9"/><path d="M-35 -40C-28 -49 ` +
        `10 -49 17 -40Z" fill="#e3b341"/><path d="M-13 -47L-12 -54L-9 -50L-7 -55L-5 -50L-2 -54L-1 -47Z" ` +
        `fill="#ffd60a"/><path d="M17 -27H27V-18H14Z" fill="#8f2430"/>${wheel(-20, 10)}${wheel(12, 8)}` +
        `${horse(50, "#7d5c40", "#3c2a1d", 0)}${horse(64, "#a07b57", "#5b4128", 1)}</g>`,
    );
  };

  /** A dog and a cat in the grass. */
  const pets = () =>
    stand(
      118,
      -226,
      `${shade(17)}<g class="wag" style="${move(0.5)}"><path d="M-14 -17C-20 -22 -21 -28 -18 -31" fill="none" ` +
        `stroke="#b9824c" stroke-width="4" stroke-linecap="round"/></g><path d="M-14 -19C-12 -24 6 -24 10 -21L11 ` +
        `-8C4 -5 -10 -5 -14 -8Z" fill="#c08a52"/><path d="M-11 -9V0M-5 -8V0M5 -8V0M9 -9V0" stroke="#a8743f" ` +
        `stroke-width="4" stroke-linecap="round"/><path d="M7 -33C14 -36 20 -32 20 -27L27 -25C28 -21 24 -19 19 ` +
        `-19C12 -17 6 -21 7 -33Z" fill="#c08a52"/><path d="M8 -33C3 -33 2 -24 5 -21C9 -22 11 -29 8 -33Z" ` +
        `fill="#7d5227"/><circle cx="17" cy="-28" r="1.5" fill="#1d1712"/><circle cx="27" cy="-24" r="2" ` +
        `fill="#1d1712"/><path d="M8 -20L14 -18" stroke="#e8385c" ` +
        `stroke-width="3"/>`,
      1.1,
    ) +
    stand(
      -22,
      -240,
      `${shade(11)}<g class="wag" style="${move(2.2, 0.4)}"><path d="M9 -4C19 -4 20 -14 15 -19" fill="none" ` +
        `stroke="#7f858f" stroke-width="3.6" stroke-linecap="round"/></g><path d="M-8 0C-10 -14 -5 -20 0 -20C6 -20 ` +
        `11 -12 9 0Z" fill="#9aa0aa"/><circle cy="-24" r="7.6" fill="#9aa0aa"/><path d="M-7 -28L-6 -36L-1 -31ZM7 ` +
        `-28L6 -36L1 -31Z" fill="#9aa0aa"/><path d="M-3.4 0C-4 -9 4 -9 3.4 0Z" fill="#e6e9ee"/><circle cx="-2.8" ` +
        `cy="-25" r="1.2" fill="#24401f"/><circle cx="2.8" cy="-25" r="1.2" fill="#24401f"/><path d="M0 -22.4V-21M-5 ` +
        `-22H-11M5 -22H11" stroke="#4a4d55" stroke-width=".9"/>`,
      1.1,
    );

  /** Pumpkins with light inside, and bats. */
  const pumpkins = () => {
    const pumpkin = (x, y, size) =>
      stand(
        x,
        y,
        `${shade(16)}<ellipse cx="-8" cy="-11" rx="8" ry="11" fill="#d96a16"/><ellipse cx="8" cy="-11" rx="8" ` +
          `ry="11" fill="#c25a0e"/><ellipse cy="-11" rx="9" ry="12" fill="#f07c1e"/>` +
          `${stem("M-1 -22C-1 -27 2 -28 5 -28", 3)}<path d="M-8 -13L-4 -18L-2 -13ZM2 -13L5 -18L9 -13ZM-9 -9L-5.5 ` +
          `-7L-3 -9L0 -6.5L3 -9L5.5 -7L9 -9C7 -1 -7 -1 -9 -9Z" fill="#ffe27a" class="glowing" ` +
          `style="${move(1.9, random(x))}"/>`,
        size,
      );
    const bat = (x, y, size, i) =>
      `<g transform="translate(${x} ${y}) scale(${size})"><g class="glide" ` +
      `style="${move(9 + 2 * i, random(i * 3.1))}"><path d="M0 -3L2.5 -7L3.5 -3C8 -9 16 -10 24 -6C19 -4 18 0 17 4C13 ` +
      `1 10 1 7 5L0 8L-7 5C-10 1 -13 1 -17 4C-18 0 -19 -4 -24 -6C-16 -10 -8 -9 -3.5 -3L-2.5 -7Z" class="bat flap" ` +
      `style="${move(0.55, i * 0.3)}"/></g></g>`;
    return (
      pumpkin(-18, -246, 1.15) +
      pumpkin(4, -238, 0.8) +
      pumpkin(112, -230, 1.3) +
      pumpkin(140, -222, 0.95) +
      bat(850, 74, 0.9, 0) +
      bat(980, 52, 1.1, 1) +
      bat(1040, 124, 0.8, 2) +
      bat(915, 128, 0.65, 3)
    );
  };

  /** A child with a warm coat, and something on a stick. */
  const child = (dx, coat, i, top, hat = "") => {
    const cap = `<path d="M-5.5 -24A5.5 5.5 0 0 1 5.5 -24Z" fill="${coat}"/><circle cy="-30" r="1.8" fill="#ffffff"/>`;
    return (
      `<g transform="translate(${dx} ${(dx * 0.577).toFixed(1)})">${shade(8, 3)}` +
      bob(
        i,
        `<path d="M-3 -4V0M3 -4V0" stroke="#3a3c42" stroke-width="3" stroke-linecap="round"/><path d="M-7 -3L-4.5 ` +
          `-19H4.5L7 -3Z" fill="${coat}"/><circle cy="-23" r="5" fill="#e5b894"/>${hat || cap}` +
          `<path d="M3 -14L12 -20L13 -32" fill="none" stroke="#a98b63" stroke-width="1.6" stroke-linecap="round"/>` +
          `${top}`,
      ) +
      `</g>`
    );
  };
  /** Children with paper lanterns, that go from door to door. */
  const lanterns = () => {
    const colors = ["#ffb02e", "#ff6b6b", "#7ed957", "#64d2ff", "#ff9ff3"];
    const coats = ["#4f7fc9", "#b8455a", "#4c8a5c", "#8a63c9", "#c98a3c"];
    const lantern = (c) =>
      `<circle cx="13" cy="-26" r="13" fill="${c}" fill-opacity=".2"/><path d="M8 -31H18L19.5 -26L18 -20H8L6.5 -26Z" ` +
      `fill="${c}"/><path d="M11 -31V-20M15 -31V-20" stroke="#ffffff" stroke-opacity=".6"/>`;
    return parade(34, colors.map((c, i) => child(-24 * i, coats[i], i, lantern(c))).join(""));
  };
  /** The star, and three children as the three kings. */
  const kings = () => {
    const crown = (c) => `<path d="M-5.5 -25V-32L-2.5 -29L0 -33L2.5 -29L5.5 -32V-25Z" fill="${c}"/>`;
    const star = `<path d="${STAR}" transform="translate(13 -36) scale(.8)" fill="#ffe27a"/>`;
    const people = [["#6f4aa8", "#ffd60a"], ["#b8372f", "#ffd98a"], ["#2f6b8a", "#ffd60a"]]; // prettier-ignore
    return (
      `<g transform="translate(1010 62)"><g class="glowing" style="${move(3.6)}"><circle r="26" fill="#ffe27a" ` +
      `fill-opacity=".14"/><path d="${STAR}" transform="scale(1.7)" fill="#ffe27a"/></g><path d="M-14 12L-62 44M-9 ` +
      `16L-40 50" stroke="#ffe27a" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/></g>` +
      parade(34, people.map(([coat, gold], i) => child(-26 * i, coat, i, i ? "" : star, crown(gold))).join(""))
    );
  };

  /** Everything that stands around the home, by the name of the picture. */
  const around = {
    eggs,
    half: () => flag(true, false),
    flag: () => flag(false, false),
    orange: () => bunting(["#ff7f1a", "#ffa04d"]) + flag(false, true),
    carnations: () => flag(false, false) + carnations(),
    carnival: () =>
      bunting(["#e8385c", "#ffd60a", "#30d158"]) + stand(-44, -246, '<path d="M0 0V-82" class="pole"/>') + confetti(),
    gifts,
    snow: tree,
    hearts,
    cross,
    bikes,
    flowers,
    dove,
    barbecue,
    coach,
    pets,
    pumpkins,
    lanterns,
    kings,
  };

  return {
    /**
     * Behind the home, for the part of the picture [x, y, width, height]: snow on the floor and in the air, or
     * fireworks.
     */
    behind: (look, [x, y, w, h], flakes) =>
      look === "snow"
        ? `<ellipse cx="628" cy="440" rx="640" ry="300" fill="url(#w-fade)" class="field"/>` +
          `${snow(x, y, w, h, flakes, 5)}`
        : look === "fireworks" || look === "rockets"
          ? fireworks(x + w, look === "fireworks")
          : "",
    /** Snow that falls, for the real weather too. */
    snow,
    /** Around the home. */
    front: (look, home) => (around[look] ? around[look](home) : ""),
    /** The snow in front of the home. The battery stands in front of this, so its values stay readable. */
    air: (look, [x, y, w, h], flakes) => (look === "snow" ? snow(x, y, w, h, flakes, 71) : ""),
    /** The grass, for a home on land. */
    // prettier-ignore
    lawn: (season) => shape([[-160, -446], [250, -446], [250, -224], [-160, -224]], `lawn-${season}`),
  };
})();
