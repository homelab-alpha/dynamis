// The data view: every sensor in tables, with the API key and a filter. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardTables {
  /** True when a row matches the filter: every word is in its label, its sensor, or one of its keys. */
  _match(...parts) {
    const words = this._filter.toLowerCase().split(/\s+/).filter(Boolean);
    const text = parts.flat().join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  }

  /** A value in a table: a button that opens the history of its sensor. */
  _cell(name, html, tone = "") {
    return (
      `<td><button type="button" class="vb${tone ? ` ${tone}` : ""}" data-e="${dynamisEsc(this._id(name))}" ` +
      `data-f="d:${name}">${html}</button></td>`
    );
  }

  _section(title, note, table, cls = "") {
    return (
      `<section class="tbl o-${title} ${cls}"><header><h3 class="tt">${this._th(title)}</h3>` +
      `<span class="ts">${note}</span></header>${table}</section>`
    );
  }

  _table(name, head, rows) {
    const th = head.map((h) => (h ? `<th scope="col">${h}</th>` : `<td></td>`)).join("");
    return `<div class="tw"><table aria-label="${this._th(name)}"><thead><tr>${th}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  _median(list) {
    const s = list.filter((x) => x !== null).sort((a, b) => a - b);
    if (!s.length) return null;
    const i = Math.floor(s.length / 2);
    return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
  }

  _packTable(m) {
    const c = this._config;
    const text = ["state", "electric_heating_state", "bms_firmware_version", "dc_dc_firmware_version", "serial_number"];
    const dec = { voltage: 1, current: 2, power: 0, cell_1_voltage: 2, cell_2_voltage: 2 };
    const ids = m.packs.map((p) => p.i);
    const fields = ["state", "soc", "soh", "power", ...Object.keys(DYNAMIS_PACK_KEYS).slice(3)];
    const cellMid = this._median(m.packs.flatMap((p) => p.cells));
    const socMid = this._median(m.packs.map((p) => p.soc));
    /** True when a value stands out, see the options `limit_*`. */
    const odd = (field, v, all, k) => {
      if (v === null) return false;
      if (field.startsWith("cell_")) return Math.abs(v - cellMid) >= c.limit_cell_spread - 1e-9;
      if (field === "soc") return Math.abs(v - socMid) >= c.limit_charge_spread;
      if (field === "soh") return v < c.limit_health_low;
      if (field === "temperature") return v <= c.limit_temperature_low || v >= c.limit_temperature_high;
      if (field === "temperature_mos") return v >= c.limit_electronics_high;
      if (field === "state") return v === "Protection";
      // The main unit has firmware of its own, so only the packs are compared with each other.
      if (field.endsWith("firmware_version")) return k > 0 && all.slice(1).some((x) => x !== null && x !== v);
      return false;
    };
    let rows = "";
    for (const field of fields) {
      if (field === "serial_number" && !this._config.show_serials) continue;
      const keys = field === "power" ? [] : DYNAMIS_PACK_KEYS[field];
      if (!this._match(this._t("p_" + field), field, keys)) continue;
      const isText = text.includes(field);
      const vals = ids.map((i, k) =>
        field === "power"
          ? m.packs[k].power
          : isText
            ? this._txt(this._packName(i, field))
            : this._val(this._packName(i, field)),
      );
      if (vals.every((v) => v === null)) continue;
      const cells = vals.map((v, k) => {
        const show = isText ? dynamisEsc(this._state(v)) : this._num(v, dec[field] || 0);
        const name = this._packName(ids[k], field);
        const sensor = field === "power" ? this._sensorOr(name, this._packName(ids[k], "voltage")) : name;
        return this._cell(sensor, show, odd(field, v, vals, k) ? "odd" : "");
      });
      let spread = "–";
      const known = vals.filter((v) => v !== null);
      if (field.endsWith("firmware_version")) {
        const packs = vals.slice(1).filter((v) => v !== null);
        if (packs.length > 1) spread = this._th(packs.every((v) => v === packs[0]) ? "same" : "differs");
      } else if (!isText && !["power", "current", "electric_heating_power"].includes(field)) {
        spread = this._num(Math.max(...known) - Math.min(...known), dec[field] || 0);
      }
      rows +=
        `<tr><th scope="row">${this._th("p_" + field)}</th>${cells.join("")}` +
        `${ids.length > 1 ? `<td class="dim">${spread}</td>` : ""}</tr>`;
    }
    if (!rows) return "";
    const names = ids.map((i) => (i ? this._th("pack", { n: i }) : this._th("main_unit")));
    const head = ["", ...names, ...(ids.length > 1 ? [this._th("spread")] : [])];
    return this._section("t_packs", this._th("stands_out"), this._table("t_packs", head, rows), "packs");
  }

  _mpptTable(m) {
    let rows = "";
    for (const x of m.mppt) {
      const keys = Object.values(DYNAMIS_MPPT_KEYS).map((k) => k[x.n - 1]);
      if (!this._match(`MPPT ${x.n}`, this._t("t_mppt"), keys)) continue;
      const c = (field, v, d, u) => this._cell(`mppt_${x.n}_${field}`, v === null ? "–" : `${this._num(v, d)} ${u}`);
      // An input without a panel reports "Disconnected"; that is normal, so only other events stand out.
      const odd = x.event !== null && !["No Events", "Disconnected"].includes(x.event);
      rows +=
        `<tr><th scope="row">MPPT ${x.n}</th>${c("voltage", x.voltage, 1, "V")}${c("current", x.current, 2, "A")}` +
        `${c("power", x.power, 0, "W")}${c("temperature", x.temperature, 0, "°C")}` +
        `${this._cell(`mppt_${x.n}_event`, dynamisEsc(this._state(x.event)), odd ? "odd" : "")}</tr>`;
    }
    if (!rows) return "";
    const head = ["", ...["h_voltage", "h_current", "h_power", "h_temp", "h_event"].map((k) => this._th(k))];
    return this._section(
      "t_mppt",
      this._th("total_w", { w: this._num(m.pv) }),
      this._table("t_mppt", head, rows),
      "mppt",
    );
  }

  /** A value that the card calculates; it only opens a history when a sensor with its name exists. */
  _ownCell(sensor, html) {
    return this._hass.states[this._id(sensor)] ? this._cell(sensor, html) : `<td><span class="vb">${html}</span></td>`;
  }

  _listTable(name, own = null) {
    let rows = "";
    for (const [sensor, key, unit, dec, factor = 1] of DYNAMIS_TABLES[name]) {
      if (sensor === "device_serial_number" && !this._config.show_serials) continue;
      if (!this._match(this._t("r_" + sensor), sensor, key === null ? "" : String(key))) continue;
      const v = own ? own[sensor] : unit ? this._val(sensor) : this._txt(sensor);
      if (v === undefined) continue;
      const number = () => {
        if (v === null) return "–";
        if (unit === "pf") return this._factor(v);
        if (unit === "ymd") return dynamisEsc(this._durDays(v));
        if (sensor === "battery_soc_high_precision") return `${this._charge(v, dec)} %`;
        return unit === "min" ? dynamisEsc(this._dur(v)) : `${this._num(v * factor, dec)} ${unit}`;
      };
      const html = unit ? number() : dynamisEsc(this._state(v));
      const odd = sensor === "inverter_event" && v !== null && v !== "No Events";
      rows +=
        `<tr><th scope="row">${this._th("r_" + sensor)}</th>` +
        `${own ? this._ownCell(sensor, html) : this._cell(sensor, html, odd ? "odd" : "")}` +
        `${own ? "" : `<td class="dim">${key}</td>`}</tr>`;
    }
    if (!rows) return "";
    const head = ["", this._th("value"), ...(own ? [] : [this._th("key")])];
    return this._section(
      "t_" + name,
      name === "limits" ? this._th("read_only") : "",
      this._table("t_" + name, head, rows),
    );
  }

  _tablesHtml(m) {
    const left = [this._packTable(m), this._listTable("grid"), this._listTable("bypass"), this._listTable("system")];
    const right = ["battery", "energy", "limits"].map((n) => this._listTable(n));
    right.push(this._listTable("calculated", this._calculated(m)));
    right.unshift(this._mpptTable(m));
    return this._columns([left, right].map((c) => c.filter(Boolean).join("")));
  }

  /** Two columns with tables, or one when the filter leaves nothing for the other. */
  _columns(body) {
    if (!body[0] && !body[1])
      return `<div class="status" role="status"><div class="sd">${this._th("no_match")}</div></div>`;
    const one = !body[0] || !body[1];
    return `<div class="tables${one ? " one" : ""}">${body
      .filter(Boolean)
      .map((c) => `<div>${c}</div>`)
      .join("")}</div>`;
  }
}
