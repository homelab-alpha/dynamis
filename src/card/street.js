// The top of the Dashboard: the charge, what the battery does, and the street of today. Every hour is a house. The
// higher the house, the fuller the battery, and each row of lit windows is 10%. Yesterday is the dark street behind it.
// Mixed into DynamisCard (see card/assemble.js).

class DynamisCardStreet {
  /** The charge in %. A full battery is 100, and below that it never shows as 100. */
  _charge(v, dec) {
    if (v === null) return "–";
    return v >= 100 ? this._num(100) : this._num(Math.min(v, 100 - 10 ** -dec), dec);
  }

  /**
   * What the battery does, in words: a title, and the parts of the line below it. A wall display has a `short` title.
   */
  _headline(m, short) {
    const w = this._num(m.power);
    const full = m.soc !== null && m.soc >= 100;
    if (m.state === "standby") {
      // A few watts are no flow, but the tile with the power shows them, so the words name them too.
      const little = Math.round(m.power || 0) > 0 ? (m.discharge > 0 ? "little_out" : "little_in") : "no_power";
      const line = full && this._flows(m.pv) ? (m.net.home < 0 ? "sun_grid" : "sun_home") : little;
      return [this._t(full ? "is_full" : "standby"), [this._t(line, { w })]];
    }
    const word = m.power === null ? "" : this._t(`${m.state}_with`, { w });
    if (full && m.state === "charging") return [this._t("is_full"), [word]];
    const goal = m.state === "charging" ? "full" : "reserve";
    if (m.end === null) return [this._t(m.state), [m.power === null ? "" : `${w} W`]];
    if (m.minutes > DYNAMIS_LONG_MIN) return [this._t(`${goal}_later`), [word]];
    return [
      this._t(short && goal === "reserve" ? "reserve_short" : `${goal}_at`, { t: this._moment(new Date(m.end)) }),
      [word, this._t("to_go", { d: this._dur(m.minutes) })],
    ];
  }

  _streetTile(m) {
    const [title, parts] = this._headline(m);
    const line = parts.filter(Boolean).map((x) => `<span>${dynamisEsc(x)}</span>`);
    const kwh = (v) => (v === null ? "–" : `${this._num(v, 2)} kWh`);
    const fact = (name, value, more) =>
      `<div><div class="soft">${this._th(name)}</div><div class="wn">${value}</div><div class="soft">` +
      `${more}</div></div>`;
    const before = this._config.show_yesterday && this._now24 ? this._now24.sameTime(Date.now()) : null;
    const facts = [
      before === null ? "" : fact("yesterday", `${this._charge(before, 2)} %`, this._th("same_time")),
      fact("in_battery", kwh(m.stored), this._th("of_all", { a: kwh(m.capacity) })),
      fact("ready", kwh(m.usable), this._th("above_reserve")),
    ];
    const [W, H] = [Math.max(280, this._room), this._room <= 640 ? 270 : 340];
    return (
      `<section class="tile hero"><div class="ht0"><div class="soc">${this._charge(m.soc, m.socDec)}` +
      `<small>%</small></div><div class="say"><div class="wn">${dynamisEsc(title)}</div><div class="soft">` +
      `${line.join(", ")}</div></div>${this._skyHtml(m)}<div class="facts">${facts.join("")}</div></div>` +
      this._press(
        "street",
        "street",
        this._opens("battery_soc_high_precision", "battery_soc"),
        `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${this._streetSvg(m, W, H)}</svg>`,
        ` aria-label="${this._th("street_name")}"`,
      ) +
      `</section>`
    );
  }

  /**
   * The houses of today, for one hour or two hours each: over (`past`), `now`, still to come (`next`), or not known.
   * The charge is the average of the hour, and now it is the present charge. `old` is the same hour of yesterday.
   */
  _houses(m, count) {
    const each = 24 / count;
    const data = this._now24;
    const mean = (list) => {
      const known = list.filter((v) => v !== null);
      return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
    };
    const part = (name, i) => (data ? mean(data[name].slice(i * each, (i + 1) * each)) : null);
    const { hour, minute } = this._parts(new Date());
    const time = hour + minute / 60;
    const end = m.end === null ? 0 : (m.end - Date.now()) / DYNAMIS_HOUR_MS;
    const goal = m.state === "charging" ? 100 : m.reserve || 0;
    return Array.from({ length: count }, (_, i) => {
      const [from, to] = [i * each, (i + 1) * each];
      const old = part("socYesterday", i);
      if (time >= to) return { kind: "past", v: part("soc", i), old };
      if (time >= from) return { kind: "now", v: m.soc, old };
      const ahead = (from + to) / 2 - time;
      const v = m.soc !== null && end && ahead <= end ? m.soc + ((goal - m.soc) * ahead) / end : null;
      return { kind: "next", v, old };
    });
  }

  /** Draws the street for its size in px. On a narrow card, a house is two hours. */
  _streetSvg(m, W, H) {
    const narrow = W < 560;
    const count = narrow ? 12 : 24;
    const list = this._houses(m, count);
    // The width of one house with its space, and one step to the front. The depth is the same for both streets.
    const edge = narrow ? 14 : 22;
    const pitch = (W - 2 * edge) / (count + 1.1);
    const [dx, dy] = [Math.min(17, pitch * 0.38), Math.min(13, pitch * 0.29)];
    const ground = H - 34 - 2.9 * dy;
    const scale = (ground - 34) / 100;
    const at = (t, q, z = 0) => [edge + 2.9 * dx + t * pitch - q * dx, ground + q * dy - z];
    const line = (points) => `M${points.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}`;
    const face = (points, name) => `<path d="${line(points)}Z" class="${name}"/>`;
    const [wide, deep] = [0.82, 1.1];

    const house = (i, q, v, name) => {
      const z = Math.max(3, v * scale);
      const a = (dt, dq, dz) => at(i + 0.09 + dt, q + dq, dz);
      const roof = [a(0, deep, z), a(wide, deep, z), a(wide, 0, z)];
      const walls =
        face([a(0, deep, 0), a(wide, deep, 0), a(wide, deep, z), a(0, deep, z)], "s-front") +
        face([a(wide, 0, 0), a(wide, deep, 0), a(wide, deep, z), a(wide, 0, z)], "s-side") +
        face([a(0, 0, z), a(wide, 0, z), a(wide, deep, z), a(0, deep, z)], "s-top");
      // Two windows in each row. A row stands for 10% of the charge.
      const [w, h] = [(pitch * 0.24).toFixed(1), (10 * scale * 0.48).toFixed(1)];
      let windows = "";
      for (let row = 0; row < Math.floor(v / 10 + 0.001); row += 1) {
        for (const k of [0.12, 0.46]) windows += `${line([a(k, deep, (row * 10 + 2.9) * scale)])}h${w}v-${h}h-${w}z`;
      }
      const light = ["past", "now"].includes(name)
        ? `<path d="${line(roof)}" class="s-glow"/><path d="${line(roof)}" class="s-light"/>`
        : "";
      return (
        `<g class="s-${name}">${walls}<path d="${windows}" class="s-win"/><path d="${line(roof)}" class="s-edge"/>` +
        `${light}</g>`
      );
    };

    // The ground, with the lines of the floor of the wall display.
    let floor = "";
    for (let q = -1; q <= 4; q += 1) floor += line([at(-3, q), at(count + 3, q)]);
    for (let t = -3; t <= count + 3; t += count / 20) floor += line([at(t, -1), at(t, 4)]);
    const stops = [[0, 0], [0.12, 1], [0.88, 1], [1, 0]]
      .map(([x, o]) => `<stop offset="${x}" stop-color="#fff" stop-opacity="${o}"/>`)
      .join(""); // prettier-ignore
    const yesterday = this._config.show_yesterday ? list.map((h) => h.old) : list.map(() => null);
    const html = [
      `<defs><linearGradient id="s-fade">${stops}</linearGradient><mask id="s-floor">` +
        `<rect width="${W}" height="${H}" fill="url(#s-fade)"/></mask></defs>`,
      `<path d="${floor}" class="s-lines" mask="url(#s-floor)"/>`,
      `<g>${yesterday.map((v, i) => (v === null ? "" : house(i, 0, v, "old"))).join("")}</g>`,
      `<g>${list.map((h, i) => (h.v === null ? "" : house(i, 1.8, h.v, h.kind))).join("")}</g>`,
    ];
    return html.join("") + this._streetNames(list, yesterday, { W, count, narrow, scale, at });
  }

  /** The names in the street: yesterday above a house of it that is free, the time of now, and the hours. */
  _streetNames(list, yesterday, { W, count, narrow, scale, at }) {
    const label = (x, y, text, anchor = "middle", name = "") =>
      `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" class="${name}">` +
      `${dynamisEsc(text)}</text>`;
    const out = [];
    const last = list.reduce((k, h, i) => (h.v === null ? k : i), 0);
    // In the evening the houses of today come near, so the name moves along until there is no room.
    const spot = Math.max(Math.round(count * 0.83), last + 3);
    const near = yesterday.slice(spot - 1, spot + 2);
    const [mid, top] = at(spot + 0.5, 0, Math.max(0, ...near) * scale);
    if (spot < count && mid < W - 36 && near.every((v) => v !== null)) {
      out.push(label(mid, top - 10, this._t("yesterday")));
    }
    const now = list.findIndex((h) => h.kind === "now");
    const [x, y] = at(now + 0.5, 2.35, (list[now].v || 0) * scale);
    const half = this._hour12() === true ? 38 : 26;
    out.push(`<path d="M${x.toFixed(1)} ${(y - 7).toFixed(1)}v-9" class="s-pin"/>`);
    out.push(label(dynamisClamp(x, half, W - half), y - 21, this._time(new Date()), "middle", "s-time"));
    // The hours of a day on which the clock does not change.
    const day = this._midnight({ y: 2026, m: 0, d: 10 });
    const clock = (h) =>
      h === 24 && this._hour12() !== true ? this._axisTime24() : this._axisTime(day + h * DYNAMIS_HOUR_MS);
    for (const h of [0, 6, 12, 18]) {
      const [a, b] = at((h / 24) * count, 2.9);
      out.push(label(a, b + 22, clock(h), "start"));
    }
    // On a narrow card the last hour starts at its own place, as the others do, so that it does not touch 18:00.
    const end = clock(24);
    const [a, b] = at(count - (narrow ? 0 : 0.09), 2.9);
    out.push(
      narrow ? label(Math.min(a, W - 6 - end.length * 7.4), b + 22, end, "start") : label(a, b + 22, end, "end"),
    );
    return out.join("");
  }

  /** Midnight at the end of a day: 24, or 24:00 with minutes. */
  _axisTime24() {
    return this._config.axis_minutes ? "24:00" : "24";
  }
}
