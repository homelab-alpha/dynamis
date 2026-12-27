// The diagrams: the energy flow of the standard mode and the schematic of the advanced mode. Mixed into DynamisCard
// (see card/assemble.js).

class DynamisCardFlow {
  /**
   * A line between two parts. `dir` is "r", "l", "d", "u", or "" (no power). In the wide layout the line fills the
   * width of its cell; in the tall layout it is a short vertical arrow with its text next to it.
   */
  _link(tone, dir, name, label = "") {
    const text = label ? `<span class="ll" aria-hidden="true">${dynamisEsc(label)}</span>` : "";
    return (
      `<span class="lk t-${tone}" data-d="${dir}" role="img" aria-label="${dynamisEsc(name)}">${text}` +
      `<span class="ln"></span></span>`
    );
  }

  /** True when this power is a flow and not only noise. */
  _flows(w) {
    return w !== null && Math.abs(w) >= DYNAMIS_IDLE_W;
  }

  _bar(soc, name) {
    const p = soc === null ? 0 : Math.max(0, Math.min(100, soc));
    return (
      `<span class="bar" role="img" aria-label="${dynamisEsc(name)} ${this._num(soc)} %">` +
      `<span style="width:${p}%"></span></span>`
    );
  }

  /* ------------------------------------------------------------------ standard mode */

  _standardHtml(m) {
    const w = (v) => this._num(v);
    const wide = this._wide;
    const active = m.mppt.filter((x) => this._flows(x.power)).length;
    const solar = this._tile({
      icon: "sun",
      tone: "solar",
      name: "solar",
      value: w(m.pv),
      unit: "W",
      note: this._th("inputs_active", { a: active, b: m.mppt.length }),
      entity: "pv_output",
    });
    const grid = this._tile({
      icon: "grid",
      tone: "grid",
      name: "from_grid",
      value: w(m.acIn),
      unit: "W",
      note: this._th(this._flows(m.acIn) ? "grid_on" : "grid_off"),
      entity: "ac_input",
    });
    const limit = this._val("maximum_ac_output_limit");
    const home = this._tile({
      icon: "home",
      tone: "home",
      name: "to_home",
      value: w(m.acOut),
      unit: "W",
      note: limit === null ? "" : this._th("limit_w", { w: w(limit) }),
      entity: "ac_output",
    });
    const line = (k, v) => `<span class="kv"><span>${this._th(k)}</span><b>${v}</b></span>`;
    const battery =
      `<button type="button" class="stat bat t-green" data-e="${dynamisEsc(this._id("battery_power"))}" data-f="n:bat">` +
      `<span class="sl"><span class="sic">${dynamisIcon("battery")}</span>${this._th("battery")}</span>` +
      `<span class="sv">${w(m.power)}<span class="su">${this._th("w_" + m.state)}</span></span>` +
      `${this._bar(m.soc, this._t("battery"))}` +
      `<span class="kvs">${line("ready", `${this._num(m.usable, 2)} kWh`)}${line("reserve", `${w(m.reserve)} %`)}` +
      `${line("loss", m.loss === null ? "–" : `${w(m.loss)} W`)}` +
      `</span></button>`;
    const say = (key, v) => (this._flows(v) ? this._t(key, { w: w(v) }) : this._t("flow_idle"));
    const on = (v, dir) => (this._flows(v) ? dir : "");
    const ls = this._link("solar", on(m.pv, wide ? "r" : "d"), say("flow_solar", m.pv));
    const lg = this._link("grid", on(m.acIn, wide ? "l" : "d"), say("flow_from_grid", m.acIn));
    const lh = this._link("home", on(m.acOut, wide ? "r" : "d"), say("flow_to_grid", m.acOut));
    if (wide) {
      return (
        `<div class="std"><div class="side"><div class="nl">${solar}${ls}</div></div>${battery}` +
        `<div class="side two"><div class="nl">${lg}${grid}</div><div class="nl">${lh}${home}</div></div></div>`
      );
    }
    return (
      `<div class="col"><div class="pair">${solar}${grid}</div><div class="pair">${ls}${lg}</div>${battery}` +
      `${lh}${home}</div>`
    );
  }

  /* ------------------------------------------------------------------ advanced mode: schematic */

  /** A part of the schematic: an icon, a name, a value, and rows of small values. It opens the history of its sensor. */
  _node({ icon, tone, name, value, rows, entity, off }) {
    return (
      `<button type="button" class="node t-${off ? "mute" : tone}${off ? " off" : ""}" ` +
      `data-e="${dynamisEsc(this._id(entity))}" data-f="n:${entity}">` +
      `<span class="nh"><span class="sic">${dynamisIcon(icon)}</span><span class="nn">${dynamisEsc(name)}</span>` +
      `<b>${value}</b></span><span class="nr">${rows.join("")}</span></button>`
    );
  }

  _row(...cells) {
    return `<span class="rw">${cells.map((x) => `<span>${x}</span>`).join("")}</span>`;
  }

  _schematicHtml(m) {
    const n = (v, d = 0) => this._num(v, d);
    const t = (k, x) => this._th(k, x);
    const row = (...c) => this._row(...c);
    const val = (name, unit, d = 0) => {
      const v = this._val(name);
      return v === null ? "–" : `${n(v, d)} ${unit}`;
    };
    const wide = this._wide;

    const solar = m.mppt.map((x) => {
      const on = this._flows(x.power);
      const event = x.event && x.event !== "No Events" ? dynamisEsc(this._state(x.event)) : null;
      const temp = x.temperature === null ? "–" : `${n(x.temperature)} °C`;
      const node = this._node({
        icon: "sun",
        tone: "solar",
        name: `MPPT ${x.n}`,
        value: event && !on ? "" : `${n(x.power)} W`,
        rows: [event && !on ? row(event, temp) : row(`${n(x.voltage, 1)} V`, `${n(x.current, 2)} A`, temp)],
        entity: `mppt_${x.n}_power`,
        off: !on,
      });
      return { on, node, w: x.power, n: x.n };
    });

    const inverterPower = this._val("inverter_power");
    const inverter = this._node({
      icon: "wave",
      tone: "grid",
      name: this._t("inverter"),
      // The arrows show the direction; the sensor is negative while the battery discharges.
      value: inverterPower === null ? "–" : `${n(Math.abs(inverterPower))} W`,
      rows: [
        row(t("system_efficiency"), m.efficiency === null ? "–" : `${n(m.efficiency, 1)} %`),
        row(t("loss"), m.loss === null ? "–" : `${n(m.loss)} W`),
        row(t("transformer"), val("transformer_temperature", "°C")),
        // The battery reports 0 while it charges or waits: not measured, so not a real power factor.
        row(t("power_factor"), this._factor(this._val("inverter_power_factor") || null)),
      ],
      entity: "inverter_power",
    });

    const range = (list, d) => {
      const k = list.filter((x) => x !== null);
      if (!k.length) return null;
      const [a, b] = [Math.min(...k), Math.max(...k)];
      return [n(a, d), n(b, d)];
    };
    const cells = range(
      m.packs.flatMap((p) => p.cells),
      2,
    );
    const cyc = range(
      m.packs.map((p) => p.cycles),
      0,
    );
    const heat = m.packs.find((p) => p.heating === "ON") ? "ON" : m.packs[0].heating;
    const battery = this._node({
      icon: "battery",
      tone: "green",
      name: this._t("battery"),
      value: `${n(m.stored, 2)} kWh`,
      rows: [
        ...m.packs.map((p) => {
          const name = p.i ? this._t("pack", { n: p.i }) : this._t("main");
          return (
            `<span class="pk"><span class="pn">${dynamisEsc(name)}</span>${this._bar(p.soc, name)}` +
            `<b>${n(p.soc)} %</b><span class="pd">${this._row(
              p.power === null ? "–" : `${n(Math.abs(p.power))} W`,
              `${n(p.voltage, 1)} V`,
              p.temperature === null ? "–" : `${n(p.temperature)} °C`,
            )}</span></span>`
          );
        }),
        `<span class="hr"></span>`,
        row(
          cells ? t("cells_range", { a: cells[0], b: cells[1] }) : "–",
          `${t("reserve")} ${m.reserve === null ? "–" : `${n(m.reserve)} %`}`,
        ),
        row(
          cyc ? t("cycles_range", { a: cyc[0] === cyc[1] ? cyc[0] : `${cyc[0]}–${cyc[1]}` }) : "–",
          `${t("heating")} ${dynamisEsc(this._state(heat))}`,
        ),
      ],
      entity: "battery_power",
    });

    const grid = this._node({
      icon: "grid",
      tone: "grid",
      name: this._t("grid"),
      value: val("ac_input", "W"),
      rows: [
        row(t("voltage"), val("grid_voltage", "V", 1)),
        row(t("frequency"), val("grid_frequency", "Hz", 2)),
        row(t("p1_meter"), val("p1_meter_power", "W")),
      ],
      entity: "ac_input",
      off: !this._flows(m.acIn),
    });
    const out = this._node({
      icon: "home",
      tone: "home",
      name: this._t("ac_output"),
      value: val("ac_output", "W"),
      rows: [
        row(t("output_limit"), val("maximum_ac_output_limit", "W")),
        row(t("feed_in_limit"), val("grid_feed_in_power_limit", "W")),
      ],
      entity: "ac_output",
      off: !this._flows(m.acOut),
    });
    const bypass = this._node({
      icon: "plug",
      tone: "home",
      name: this._t("bypass"),
      value: val("bypass_power", "W"),
      rows: [
        row(t("socket"), dynamisEsc(this._state(this._txt("bypass_status")))),
        row(t("bypass_mode"), dynamisEsc(this._state(this._txt("bypass_operating_mode")))),
        row(t("today"), val("bypass_output_daily_wh", "Wh")),
      ],
      entity: "bypass_power",
      off: !this._flows(m.bypass),
    });

    const w = (v) => `${n(Math.abs(v))} W`;
    const say = (key, v) => (this._flows(v) ? this._t(key, { w: n(Math.abs(v)) }) : this._t("flow_idle"));
    /** The link of a signed power: `plus` is the direction when it is positive. */
    const link = (tone, v, plus, minus, keyPlus, keyMinus, label) =>
      this._link(
        tone,
        !this._flows(v) ? "" : v > 0 ? plus : minus,
        say(v > 0 ? keyPlus : keyMinus, v),
        label && this._flows(v) ? w(v) : "",
      );
    const net = m.charge === null ? null : m.charge - m.discharge;

    if (wide) {
      const bus = (k) => `<div class="bus"><span class="bn">${t(k)}</span></div>`;
      const left = solar
        .map((x) => `<div class="nl">${x.node}${link("solar", x.w, "r", "l", "flow_solar", "flow_solar")}</div>`)
        .join("");
      const dc = link("grid", m.dcFlow, "l", "r", "flow_from_inverter", "flow_to_inverter", true);
      const ac = link("grid", m.acFlow, "l", "r", "flow_from_grid", "flow_to_grid", true);
      const bt = link("green", net, "r", "l", "flow_to_battery", "flow_from_battery", true);
      const lg = link("grid", m.acIn, "l", "l", "flow_from_grid", "flow_from_grid");
      const lo = link("home", m.acOut, "r", "r", "flow_to_grid", "flow_to_grid");
      const lb = link("home", m.bypass, "r", "r", "flow_to_grid", "flow_to_grid");
      return (
        `<div class="sch"><div class="side">${left}</div>${bus("dc_bus")}` +
        `<div class="mid"><div class="nl">${dc}${inverter}${ac}</div>` +
        `<div class="nl">${bt}${battery}<span class="lk void"></span></div></div>${bus("ac_bus")}` +
        `<div class="side"><div class="nl">${lg}${grid}</div><div class="nl">${lo}${out}</div>` +
        `<div class="nl">${lb}${bypass}</div></div></div>`
      );
    }
    const pairs = [];
    for (let i = 0; i < solar.length; i += 2)
      pairs.push(`<div class="pair">${solar[i].node}${solar[i + 1].node}</div>`);
    const tall = (tone, v, plus, minus, kp, km) =>
      this._link(tone, !this._flows(v) ? "" : v > 0 ? plus : minus, say(v > 0 ? kp : km, v), say(v > 0 ? kp : km, v));
    return (
      `<div class="col"><div class="col gap">${pairs.join("")}</div>${tall("solar", m.pv, "d", "d", "flow_solar", "flow_solar")}` +
      `${battery}${tall("grid", m.dcFlow, "u", "d", "flow_from_inverter", "flow_to_inverter")}` +
      `${inverter}${tall("grid", m.acFlow, "u", "d", "flow_from_grid", "flow_to_grid")}` +
      `<div class="col gap"><div class="pair">${grid}${out}</div>${bypass}</div></div>`
    );
  }
}
