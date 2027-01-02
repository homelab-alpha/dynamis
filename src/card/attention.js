// What needs attention: values outside the limits of the options `limit_*`, the events of the battery, and the messages
// of a card without values. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardAttention {
  _median(list) {
    const s = list.filter((x) => x !== null && x !== undefined).sort((a, b) => a - b);
    if (!s.length) return null;
    const i = Math.floor(s.length / 2);
    return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
  }

  /**
   * The middle with which a value of a pack is compared: of all charges, and per pack of the cells that do the same.
   * The voltage of a cell is lower while it gives power and higher while it charges, so a pack that rests is only
   * compared with other packs that rest.
   */
  _middle(packs) {
    const known = packs.every((p) => p.current !== null && p.current !== undefined);
    const does = (p) => (known && Math.abs(p.current) >= DYNAMIS_REST_A ? Math.sign(p.current) : 0);
    return {
      soc: this._median(packs.map((p) => p.soc)),
      cells: packs.map((p) => this._median(packs.filter((q) => does(q) === does(p)).flatMap((q) => q.cells))),
    };
  }

  /**
   * Why a value of pack `k` in the list stands out, or an empty text. `id` is a chart, and `middle` is of `_middle`.
   */
  _oddReason(id, v, middle, k) {
    if (v === null || v === undefined) return "";
    const c = this._config;
    const say = (key, n, dec = 0) => this._t(`why_${key}`, { v: this._num(n, dec) });
    if (id === "cell_1" || id === "cell_2") {
      const by = v - middle.cells[k];
      if (Math.abs(by) < c.limit_cell_spread - 1e-9) return "";
      return say(by < 0 ? "cell_below" : "cell_above", Math.abs(by), 2);
    }
    if (id === "soc") {
      const by = v - middle.soc;
      if (Math.abs(by) < c.limit_charge_spread) return "";
      return say(by < 0 ? "soc_below" : "soc_above", Math.abs(by), Number.isInteger(by) ? 0 : 1);
    }
    if (id === "soh") return v < c.limit_health_low ? say("below", c.limit_health_low) : "";
    if (id === "mos") return v >= c.limit_electronics_high ? say("warm", c.limit_electronics_high) : "";
    if (id !== "temperature") return "";
    if (v <= c.limit_temperature_low) return say("cold", c.limit_temperature_low);
    return v >= c.limit_temperature_high ? say("warm", c.limit_temperature_high) : "";
  }

  /** The HTML of a value, in orange with a sign when there is a reason. A screen reader also gets the reason. */
  _flag(why, html) {
    if (!why) return html;
    const text = dynamisEsc(why);
    return `<span class="odd" title="${text}">${dynamisIcon("warn")}${html}<span class="sr">, ${text}</span></span>`;
  }

  /**
   * An event of a solar input that is a problem, or null. "Disconnected" is an input without a panel, which is normal.
   */
  _inputProblem(event) {
    return event && !["No Events", "Disconnected"].includes(event) ? event : null;
  }

  /**
   * What stops or limits the battery: every event of the inverter, four events of the system, and a pack that protects
   * itself. Each one has the name of its part, its sensor, and its text.
   */
  _alarms() {
    const list = [];
    const inverter = this._txt("inverter_event");
    if (inverter && inverter !== "No Events")
      list.push({ part: this._t("inverter"), what: this._t("h_event"), sensor: "inverter_event", state: inverter });
    const system = this._txt("system_event");
    if (["Inverter Fault", "Current Limiting", "Shutting Down", "Powered Off"].includes(system))
      list.push({ part: this._t("t_system"), what: this._t("h_event"), sensor: "system_event", state: system });
    for (const i of this._packs()) {
      const sensor = this._packName(i, "state");
      if (this._txt(sensor) !== "Protection") continue;
      const part = i ? this._t("pack", { n: i }) : this._t("main");
      list.push({
        part,
        what: this._t("p_state"),
        sensor,
        state: "Protection",
        why: this._t("why_protection"),
        pack: i,
      });
    }
    return list;
  }

  /** The most important alarm as text, for the header and the wall display. Empty when there is none. */
  _warning() {
    const [first] = this._alarms();
    if (!first) return "";
    const text = this._state(first.state);
    return first.pack === undefined ? text : `${first.part}: ${text}`;
  }

  /** The values of the packs that stand out: the pack, the chart, the reason, and the value. */
  _oddValues(m) {
    const middle = this._middle(m.packs);
    const fields = [
      ["cell_1", (p) => p.cells[0], "V", 2, "cell_1_voltage"],
      ["cell_2", (p) => p.cells[1], "V", 2, "cell_2_voltage"],
      ["temperature", (p) => p.temperature, "°C", 0, "temperature"],
      ["mos", (p) => p.mos, "°C", 0, "temperature_mos"],
      ["soc", (p) => p.soc, "%", 0, "soc"],
      ["soh", (p) => p.soh, "%", 0, "soh"],
    ];
    return m.packs.flatMap((p, k) =>
      fields.flatMap(([id, get, unit, dec, field]) => {
        const why = this._oddReason(id, get(p), middle, k);
        if (!why) return [];
        const part = p.i ? this._t("pack", { n: p.i }) : this._t("main");
        const value = `${this._num(get(p), dec)} ${unit}`;
        const chart = { soc: "pack_soc", soh: "pack_soh", temperature: "temperature_packs", mos: "temperature_packs" }[
          id
        ];
        return [
          {
            part,
            what: this._chartTitle(id),
            why,
            value,
            sensor: this._packName(p.i, field),
            chart: `${chart || "pack_cells"}-${p.i}`,
          },
        ];
      }),
    );
  }

  /**
   * The list on the Dashboard with what stands out, and why: first the events, and then the values. Different firmware
   * is only in the view Data, because it is not a problem.
   */
  _attentionHtml(m) {
    const inputs = m.mppt
      .filter((x) => this._inputProblem(x.event))
      .map((x) => ({
        part: `MPPT ${x.n}`,
        what: this._t("h_event"),
        value: this._state(x.event),
        sensor: `mppt_${x.n}_event`,
        chart: "solar",
      }));
    const alarms = this._alarms().map((x) => ({ ...x, value: this._state(x.state) }));
    const list = [...alarms, ...inputs, ...this._oddValues(m)];
    if (!list.length) return "";
    const rows = list.map((x) =>
      this._press(
        "row",
        `o:${x.sensor}`,
        this._opens(x.sensor, x.chart),
        `<span>${dynamisEsc(`${x.part}, ${x.what}`)}</span>` +
          `${x.why ? `<small>${dynamisEsc(x.why)}</small>` : ""}<b>${dynamisEsc(x.value)}</b>`,
      ),
    );
    return (
      `<section class="tile stand"><h3>${dynamisIcon("warn")}${this._th("stands_out")}</h3>` +
      `<div class="rows">${rows.join("")}</div></section>`
    );
  }

  /** The packs with other firmware than most packs. Without a version that most packs have, all packs differ. */
  _oddFirmware(values) {
    // The main unit has firmware of its own, so only the packs are compared with each other.
    const list = values.slice(1).filter((v) => v !== null);
    const usual = list.find((v) => list.filter((x) => x === v).length > list.length / 2);
    const differ = new Set(list).size > 1;
    return values.map((v, k) => differ && k > 0 && v !== null && v !== usual);
  }

  /** The message in place of the values: the card loads, finds no sensors, or the battery does not answer. */
  _statusHtml(status) {
    if (status === "loading")
      return `<div class="load" role="status" aria-label="${this._th("st_loading")}">${"<i></i>".repeat(5)}</div>`;
    const id = this._id("battery_operating_state");
    const state = this._hass.states[id];
    const since = status === "off" && state ? new Date(state.last_changed) : null;
    const when = () => (Date.now() - since > 6 * DYNAMIS_DAY_MS ? this._day(since) : this._moment(since));
    const known = since && !Number.isNaN(since.getTime());
    const wall = this._view() === "wall";
    const traces =
      status === "off" && !wall && this._tabsHtml()
        ? `<button type="button" class="btn" data-k="view" data-v="traces" data-f="off">` +
          `${this._th("st_off_traces")}</button>`
        : "";
    return (
      `<section class="tile msg" role="status">${dynamisIcon("no_battery")}<h3>${this._th(`st_${status}`)}</h3>` +
      `<p>${this._th(`st_${status}_d`, { id })}</p>` +
      `${known ? `<p class="soft">${this._th("st_off_since", { t: when() })}</p>` : ""}${traces}</section>`
    );
  }
}
