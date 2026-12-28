// The API reference below the data view: the keys that the card uses, and the numbers in the documentation of Indevolt
// for the HTTP API, Modbus, and MQTT. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardReference {
  /** The button in the footer. Its text stays the same; the arrow and `aria-expanded` tell whether the list is open. */
  _apiButton() {
    return (
      `<button type="button" class="lnk${this._ui.api ? " on" : ""}" data-act="api" data-f="api" ` +
      `aria-expanded="${!!this._ui.api}" aria-controls="api">${dynamisIcon("table")}<span>${this._th("a_show")}</span>` +
      `${dynamisIcon("down")}</button>`
    );
  }

  /** Renders the reference when it is open. The lists never change, so they are built only for another choice. */
  _renderApi(show) {
    if (!show || !this._ui.api) {
      this._put("api", "");
      return;
    }
    const cur = { api_tab: this._ui.api_tab || "http", api_keys: this._ui.api_keys || "tested" };
    const key = [cur.api_tab, cur.api_keys, this._filter, this._lang(), this._el.root.dataset.mode].join("|");
    if (this._apiKey !== key) {
      this._apiKey = key;
      this._apiText = this._apiHtml(cur);
    }
    this._put("api", this._apiText);
    this._syncSegs(this._el.api, cur);
  }

  _apiHtml({ api_tab: tab, api_keys: keys }) {
    const option = (list) => list.map((v) => [v, this._th(`a_${v}`)]);
    const tested = tab === "http" && keys === "tested";
    const note = tab === "http" ? keys : tab;
    const parts = tested ? this._apiTested() : this._apiDocs(tab);
    const body = parts.map((c) => c.filter(Boolean).join(""));
    return (
      `<header class="ah"><h3 class="at">${this._th("a_title")}</h3><div class="tools">` +
      `${tab === "http" ? this._seg("api_keys", "g_keys", option(["tested", "docs"])) : ""}` +
      `${this._seg("api_tab", "g_api", option(["http", "modbus", "mqtt"]))}</div></header>` +
      `<p class="an">${this._th(`a_note_${note}`)}</p>${tab === "mqtt" ? this._apiTopics() : ""}` +
      (body.some(Boolean)
        ? `<div class="tables${body.every(Boolean) ? "" : " one"}">${body.map((c) => (c ? `<div>${c}</div>` : "")).join("")}</div>`
        : `<div class="status" role="status"><div class="sd">${this._th("no_match")}</div></div>`)
    );
  }

  /** The keys that the card reads, from the same lists as the tables. */
  _apiTested() {
    const units = { voltage: "p_voltage", current: "p_current", power: "p_power", temperature: "p_temperature" };
    const packs = Object.entries(DYNAMIS_PACK_KEYS).map(([field, list]) => [`p_${field}`, list]);
    const inputs = Object.entries(DYNAMIS_MPPT_KEYS).map(([field, list]) => [units[field] || "h_event", list]);
    inputs.push(["r_battery_operating_state", DYNAMIS_MODE_KEYS], ["a_state_old_key", DYNAMIS_OLD_MODE_KEYS]);
    const list = (name) =>
      this._apiList(
        `t_${name}`,
        DYNAMIS_TABLES[name].map(([sensor, key]) => [`r_${sensor}`, String(key)]),
        ["key"],
      );
    const solar = this._apiList("a_t_solar", [["r_battery_power", String(DYNAMIS_SOLAR_KEY)]], ["key"]);
    return [
      [this._apiPacks(packs), this._apiInputs(inputs), solar, list("grid"), list("bypass")],
      [list("battery"), list("energy"), list("limits"), list("system")],
    ];
  }

  /** Everything in the documentation of Indevolt. The points of MQTT are the keys of the HTTP API. */
  _apiDocs(tab) {
    const modbus = tab === "modbus";
    const { packs, inputs, lists, write } = modbus ? DYNAMIS_API.modbus : DYNAMIS_API.http;
    const head = modbus ? ["a_address", "a_type", "a_access"] : [tab === "mqtt" ? "a_point" : "key", "a_name"];
    const list = (name) => (lists[name] ? this._apiList(name, lists[name], head) : "");
    return [
      [
        this._apiPacks(packs),
        this._apiInputs(inputs),
        ...["t_bypass", "a_t_bypass", "t_system"].map(list),
        write ? this._apiList("a_t_write", write, head, "a_write_note") : "",
      ],
      ["t_battery", "t_energy", "a_t_solar", "t_grid", "t_limits"].map(list),
    ];
  }

  _apiTopics() {
    return this._apiList("a_t_topics", DYNAMIS_API.topics, ["a_topic", "a_direction"], "a_topics_note");
  }

  /** True when a row fits the filter. A number also finds the range that holds it, such as 26010 in 26000–26047. */
  _apiMatch(name, more, numbers) {
    const text = [name, more, numbers].flat().join(" ").toLowerCase();
    const ranges = [...String(numbers).matchAll(/(\d+)–(\d+)/g)].map((r) => [Number(r[1]), Number(r[2])]);
    return this._filter
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .every((w) => text.includes(w) || (/^\d+$/.test(w) && ranges.some(([a, b]) => w >= a && w <= b)));
  }

  _apiSection(title, note, table, cls) {
    return (
      `<section class="tbl nums o-${title} ${cls}"><header><h4 class="tt">${this._th(title)}</h4>` +
      `<span class="ts">${note ? this._th(note) : ""}</span></header>${table}</section>`
    );
  }

  /** The label of a row, with its unit and a second line. */
  _apiLabel(name, small) {
    return `<th scope="row">${dynamisEsc(name)}${small ? `<small>${dynamisEsc(small)}</small>` : ""}</th>`;
  }

  /** A table with a column for every pack or input. */
  _apiMatrix(title, note, names, rows) {
    const html = rows
      .map(([key, numbers, small = "", unit = ""]) => {
        const name = this._t(key) + (unit ? `, ${unit}` : "");
        if (!this._apiMatch(name, small, numbers)) return "";
        const cells = numbers.map((n) => `<td class="${n === null ? "dim" : "ky"}">${n === null ? "–" : n}</td>`);
        return `<tr>${this._apiLabel(name, small)}${cells.join("")}</tr>`;
      })
      .join("");
    return html ? this._apiSection(title, note, this._table(title, ["", ...names], html), "mx") : "";
  }

  _apiPacks(rows) {
    return this._apiMatrix("t_packs", "", [this._th("main"), 1, 2, 3, 4, 5], rows);
  }

  _apiInputs(rows) {
    return this._apiMatrix("t_mppt", "a_mppt_note", [1, 2, 3, 4], rows);
  }

  /** A table with one number in a row. On a smartphone, everything after the number stands below it. */
  _apiList(title, rows, head, note) {
    const small = this._el.root.dataset.mode === "compact";
    const html = rows
      .map(([key, number, second, unit, access]) => {
        const topic = title === "a_t_topics";
        const name = this._t(key) + (unit && !topic ? `, ${unit}` : "");
        const more = topic ? this._t(second) : second;
        if (!this._apiMatch(name, more || "", number)) return "";
        const below = small && more ? more + (access === "RW" ? ` · ${this._t("a_writable")}` : "") : "";
        const rest = small ? [] : [more, access].slice(0, head.length - 1);
        return (
          `<tr>${this._apiLabel(name)}<td class="ky${topic ? " mono" : ""}">${dynamisEsc(number)}` +
          `${below ? `<small>${dynamisEsc(below)}</small>` : ""}</td>` +
          `${rest.map((v) => `<td class="dim">${dynamisEsc(v)}</td>`).join("")}</tr>`
        );
      })
      .join("");
    if (!html) return "";
    const names = (small ? head.slice(0, 1) : head).map((k) => this._th(k));
    return this._apiSection(title, note, this._table(title, ["", ...names], html), "");
  }
}
