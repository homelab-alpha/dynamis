// The wall display: the picture of the battery (see card/scene.js) with the charge, six values with their line of today,
// and the clock. It has no buttons. On a small or a high screen, the values stand below the picture. Mixed into
// DynamisCard (see card/assemble.js).

class DynamisCardWall {
  /**
   * Whether the card is a wall display now. That needs a screen of about 8 inches. A browser does not know inches, so
   * the shortest side of the screen counts. A smartphone shows the Dashboard, also when it lies on its side.
   */
  _isWall() {
    const { width = Infinity, height = Infinity } = window.screen || {};
    return !!(this._config && this._config.kiosk) && Math.min(width, height) >= DYNAMIS_WALL_PX;
  }

  /**
   * The width and the height of the wall display in px, and whether the values stand below the picture. A card that has
   * almost the whole width of the window fills it to the bottom, and any other card is 16:9.
   */
  _wallSize() {
    const { width, top } = this.getBoundingClientRect();
    const W = width || 960;
    const alone = W >= window.innerWidth * 0.6 && this._el.root.dataset.preview !== "true";
    const room = window.innerHeight - top - window.scrollY;
    const H = Math.round(alone ? dynamisClamp(room, W * 0.42, W * 2.2) : (W * 9) / 16);
    return { W, H, small: W <= 900 || H > W };
  }

  _wallHtml(m) {
    const { W, H, small } = this._wallSize();
    const picture = (part, names) =>
      `<svg class="scene" viewBox="${part.map((v) => Number(v.toFixed(1))).join(" ")}" aria-hidden="true">` +
      `${this._scene(m, names, part)}</svg>`;
    const words = `<p class="sr">${this._wallWords(m)}</p>`;
    // Without solar inputs nothing stands on the left, so the picture moves to the middle. With real sizes there is the list
    // of the battery.
    const [aside, far] = m.mppt.length || this._config.real_size ? [0, 0] : DYNAMIS_ASIDE;
    const [x, ...rest] = DYNAMIS_SCENE_SMALL;
    if (small)
      return (
        `<div class="wall small" style="--h:${H}px">${words}<div class="w-top">${this._wallCharge(m)}${this._wallClock()}</div>` +
        `${picture([x + aside, ...rest], false)}${this._wallValues(m)}<div class="lives">${this._livesHtml(m)}</div></div>`
      );
    // The picture fills the room above the strip, whatever the shape of the screen is.
    const shape = W / Math.max(1, H - W * 0.094);
    const wide = Math.max(1240, 660 * shape);
    const high = wide / shape;
    return (
      `<div class="wall" style="--h:${H}px">${words}` +
      `${picture([(1240 - wide) / 2 + far, (660 - high) / 2, wide, high], true)}<div class="w-strip">` +
      `${this._wallCharge(m)}<div class="lives">${this._livesHtml(m)}</div>${this._wallClock()}</div></div>`
    );
  }

  /** The message of a battery that does not answer, on a wall display. */
  _wallStatus(status) {
    const { H, small } = this._wallSize();
    return `<div class="wall${small ? " small" : ""}" style="--h:${H}px">${this._statusHtml(status)}</div>`;
  }

  /** The charge, and next to it what the battery does. A warning takes the place of the second line. */
  _wallCharge(m) {
    const [title, parts] = this._headline(m, true);
    const event = this._warning();
    const more = event
      ? `<span class="hw" role="status">${dynamisIcon("warn")}${dynamisEsc(event)}</span>`
      : parts
          .filter(Boolean)
          .map((x) => `<span>${dynamisEsc(x)}</span>`)
          .join("");
    return (
      `<div class="w-main"><div class="w-soc">${this._charge(m.soc, m.socDec)}<small>%</small></div>` +
      `<div class="w-say"><div class="w-when">${dynamisEsc(title)}</div><div class="w-more">${more}</div></div></div>`
    );
  }

  _wallClock() {
    const c = this._config;
    const weather = this._wallWeather();
    if (!c.show_clock && !c.show_date && !weather) return "";
    const now = new Date();
    // A small AM or PM behind the time.
    const [, time, half] = this._time(now).match(/^(.*?)(?:\s([AP]M))?$/i);
    const date = this._date("wall", now, { weekday: "long", month: "long", day: "numeric" });
    return (
      `<div class="w-clock">${c.show_clock ? `<div class="w-time">${time}${half ? `<small>${half}</small>` : ""}</div>` : ""}` +
      `${c.show_date ? `<div class="w-date">${dynamisEsc(date)}</div>` : ""}${weather}</div>`
    );
  }

  /** What the picture shows, in words. */
  _wallWords(m) {
    const b = this._bypass(m);
    const [grid, watt] = this._gridPower(m);
    const flows = [
      ["solar", this._solarPower(m)],
      [grid === "grid" ? "from_grid" : grid, watt],
      ["from_battery", m.discharge],
      ["to_battery", m.charge],
      ["to_home", m.home],
      ["t_bypass", b.w],
    ].filter(([, w]) => this._flows(w));
    const packs = m.packs.map((p) => `${this._packShort(p)} ${this._num(p.soc)} %`);
    const bypass = b.off ? this._stateHtml("Disabled") : b.odd || b.text;
    return [
      ...flows.map(([name, w]) => `${this._th(name)} ${this._num(Math.abs(w))} W`),
      ...[this._homeUse(m)].filter(Boolean),
      ...(bypass ? [`${this._th("t_bypass")}: ${bypass}`] : []),
      ...(b.cut ? [`${this._th("grid")}: ${this._th("no_flow")}`] : []),
      ...packs,
    ].join(", ");
  }

  /** The values of the parts, below the picture on a narrow card. */
  _wallValues(m) {
    const cell = (name, value, more, on, color, look = "") =>
      `<div class="val${look}"><span class="soft"><i class="on"${on ? ` style="--c:var(--${color})"` : ""}></i>${name}</span>` +
      `<b>${value}</b><small>${more || "&nbsp;"}</small></div>`;
    const power = (name, w, more, color) => cell(this._th(name), this._watt(w), more, this._flows(w), color);
    const inputs = m.mppt.map((x, i) => {
      const [value, more] = this._inputTexts(x, i);
      const none = this._noPanel(x, i);
      return cell(`MPPT ${x.n}`, value || "–", none ? this._stateHtml(x.event) : more, this._flows(x.power), "solar");
    });
    const inverter = this._inverter(m);
    const [volt, hertz] = this._gridTexts(m);
    const [grid, watt] = this._gridPower(m);
    const b = this._bypass(m);
    const parts = [
      power("inverter", inverter.w, inverter.text, inverter.w > 0 ? "grid" : "home"),
      power("r_ac_output", m.acOut, this._homeUse(m) || volt, m.net.line > 0 ? this._lineColor(m) : "home"),
      cell(this._th(grid), this._watt(watt), hertz || volt, this._gridFlows(m), this._gridColor(m)),
      cell(
        this._th("t_bypass"),
        this._watt(b.w),
        b.odd || b.text,
        b.flows,
        b.color,
        b.odd ? " odd" : b.off ? " idle" : "",
      ),
    ];
    // All solar power together has a row of its own, with the inverters of the roof next to it.
    const roof = this._roofRows();
    const all = this._solarPower(m);
    // A name stays on one line with its value.
    const text = ({ name, w, volt }) =>
      `${name} ${this._roofText(w)}${volt === null ? "" : ` (${this._roofVolt(volt)})`}`.replaceAll(" ", "&nbsp;");
    const list = roof.map(text).join(", ");
    if (roof.length) parts.push(cell(this._th("solar"), this._watt(all), list, this._flows(all), "solar", " row"));
    const packs = m.packs.map(
      (p) =>
        `<div class="val"><span class="soft">${p.i || this._th("main_short")}</span><b>${this._num(p.soc)}<small>%</small></b>` +
        `<span class="meter"><span style="width:${dynamisClamp(p.soc || 0, 0, 100)}%;--c:var(--green)"></span></span></div>`,
    );
    return (
      `<div class="vals">${inputs.join("")}${parts.join("")}</div>` +
      `<div class="vals packs" style="--n:${packs.length}">${packs.join("")}</div>`
    );
  }

  _stateHtml(state) {
    return dynamisEsc(this._state(state));
  }

  /** Six values with their line of today. Yesterday stands behind the charge. */
  _livesHtml(m) {
    const lines = (this._now24 && this._now24.lines) || {};
    const now = this._dayPart(Date.now());
    const color = m.state === "discharging" ? "home" : "green";
    const kwh = m.stored === null ? "–" : `${this._num(m.stored, 2)} kWh`;
    // The voltage is the total of all packs, and the current their average, as in the traces of the battery.
    const volt = this._total(m.packs.map((p) => p.voltage));
    const amps = this._total(m.packs.map((p) => p.current));
    const current = amps === null ? null : Math.abs(amps) / m.packs.length;
    const heat = this._val("transformer_temperature");
    const cell = (name, value, line) =>
      `<div class="live"><span class="soft">${name}</span><b>${value}</b>${line}</div>`;
    const spark = (key, v, c, lo, hi, old) => this._spark(lines[key] || [], v, now, `var(--${c})`, lo, hi, old);
    const watt = (w) => (w === null ? "–" : `${this._num(w)} W`);
    const old = this._config.show_yesterday ? lines.old : null;
    return (
      cell(this._th("t_battery"), kwh, spark("soc", m.soc, "green", 0, 100, old)) +
      cell(this._th(m.state), watt(m.power), spark("power", m.power, color, 0)) +
      cell(this._th("c_voltage"), volt === null ? "–" : `${this._num(volt, 2)} V`, spark("volt", volt, "accent")) +
      cell(
        this._th("c_current"),
        current === null ? "–" : `${this._num(current, 1)} A`,
        spark("amps", current, color, 0),
      ) +
      cell(this._th("loss_short"), watt(m.loss), spark("loss", m.loss, "label2", 0)) +
      cell(
        this._th("r_transformer_temperature"),
        heat === null ? "–" : `${this._num(heat, 0)} °C`,
        spark("heat", heat, "grid"),
      )
    );
  }

  /** The part of today that is over, from 0 to 1. */
  _dayPart(time) {
    const day = this._ymd(new Date());
    const [start, end] = [this._midnight(day), this._midnight(this._addDays(day, 1))];
    return (time - start) / (end - start);
  }

  /**
   * A small line of today with a soft area below it, up to the present value `v`. A point is [part of the day, value], and
   * without data for a quarter of an hour the line stops. The width is that of a whole day.
   */
  _spark(points, v, now, color, lo, hi, old) {
    const list = v === null ? points : [...points.filter(([t]) => t < now), [now, v]];
    const values = list.map((p) => p[1]);
    const low = lo ?? values.reduce((a, b) => Math.min(a, b), Infinity);
    const top = hi ?? values.reduce((a, b) => Math.max(a, b), -Infinity);
    const place = ([t, y]) => `${(t * 200).toFixed(1)} ${(38 - ((y - low) / (top - low || 1)) * 34).toFixed(1)}`;
    const parts = (all) => {
      const out = [];
      all.forEach((p, i) => {
        if (!i || p[0] - all[i - 1][0] > 0.0125) out.push([]);
        out[out.length - 1].push(p);
      });
      return out.filter((part) => part.length > 1);
    };
    const line = (all) => parts(all).map((part) => `M${part.map(place).join("L")}`);
    const area = parts(list).map((part) => {
      const [a, b] = [part[0], part[part.length - 1]].map(([t]) => (t * 200).toFixed(1));
      return `M${a} 42L${part.map(place).join("L")}L${b} 42Z`;
    });
    return (
      `<svg viewBox="0 0 200 42" preserveAspectRatio="none" aria-hidden="true" style="--c:${color}">` +
      `<path d="${line(old || []).join("")}" class="l-old"/><path d="${area.join("")}" class="l-area"/>` +
      `<path d="${line(list).join("")}" class="l-now"/></svg>`
    );
  }
}
