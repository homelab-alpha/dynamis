// The view Data: every sensor in tables, with the API key and a filter. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardTables {
  /** True when a row matches the filter: every word is in its label, its sensor, or one of its keys. */
  _match(...parts) {
    const words = this._filter.toLowerCase().split(/\s+/).filter(Boolean);
    const text = parts.flat().join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  }

  /** A value in a table: a button that opens the history of its sensor. */
  _cell(name, html) {
    return (
      `<td><button type="button" class="vb" data-e="${dynamisEsc(this._id(name))}" ` +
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
    return (
      `<div class="tw"><table aria-label="${this._th(name)}"><thead><tr>${th}</tr></thead><tbody>` +
      `${rows}</tbody></table></div>`
    );
  }

  _packTable(m) {
    const text = ["state", "electric_heating_state", "bms_firmware_version", "dc_dc_firmware_version", "serial_number"];
    const dec = { voltage: 1, current: 2, power: 0, cell_1_voltage: 2, cell_2_voltage: 2 };
    const ids = m.packs.map((p) => p.i);
    const fields = ["state", "soc", "soh", "power", ...Object.keys(DYNAMIS_PACK_KEYS).slice(3)];
    const middle = this._middle(m.packs);
    const charts = Object.fromEntries(Object.entries(DYNAMIS_TRACE_FIELDS).map(([chart, field]) => [field, chart]));
    /** Why a value stands out, see the options `limit_*`. */
    const reason = (field, v, k) => {
      if (field === "state") return v === "Protection" ? this._t("why_protection") : "";
      return this._oddReason(charts[field], v, middle, k);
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
      const firmware = field.endsWith("firmware_version") ? this._oddFirmware(vals) : [];
      const cells = vals.map((v, k) => {
        const show = isText ? dynamisEsc(this._state(v)) : this._num(v, dec[field] || 0);
        const name = this._packName(ids[k], field);
        const sensor = field === "power" ? this._sensorOr(name, this._packName(ids[k], "voltage")) : name;
        return this._cell(sensor, this._flag(firmware[k] ? this._t("why_firmware") : reason(field, v, k), show));
      });
      rows += `<tr><th scope="row">${this._th("p_" + field)}</th>${cells.join("")}</tr>`;
    }
    if (!rows) return "";
    const head = ["", ...ids.map((i) => i || this._th("main"))];
    return this._section("t_packs", "", this._table("t_packs", head, rows), "packs");
  }

  _mpptTable(m) {
    let rows = "";
    for (const x of m.mppt) {
      const keys = Object.values(DYNAMIS_MPPT_KEYS).map((k) => k[x.n - 1]);
      if (!this._match(`MPPT ${x.n}`, this._t("t_mppt"), keys)) continue;
      const c = (field, v, d, u) => this._cell(`mppt_${x.n}_${field}`, v === null ? "–" : `${this._num(v, d)} ${u}`);
      const why = this._inputProblem(x.event) ? this._t("why_event") : "";
      rows +=
        `<tr><th scope="row">MPPT ${x.n}</th>${c("voltage", x.voltage, 1, "V")}${c("current", x.current, 2, "A")}` +
        `${c("power", x.power, 0, "W")}${c("temperature", x.temperature, 0, "°C")}` +
        `${this._cell(`mppt_${x.n}_event`, this._flag(why, dynamisEsc(this._state(x.event))))}</tr>`;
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
      // The battery always reports 0% here, so the card calculates it, see `_calculated`.
      if (sensor === "master_battery_dod") continue;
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
      const why = this._alarms().some((x) => x.sensor === sensor) ? this._t("why_event") : "";
      rows +=
        `<tr><th scope="row">${this._th("r_" + sensor)}</th>` +
        `${own ? this._ownCell(sensor, html) : this._cell(sensor, this._flag(why, html))}` +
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
    if (m.mppt.length) right.unshift(this._mpptTable(m));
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
