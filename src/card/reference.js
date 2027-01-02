// The view API: the numbers of the sensors, and those in the documentation of Indevolt, for the HTTP API, Modbus, and
// MQTT, and for the BK1600. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardReference {
  /** The battery, the interface, the list, and the state that show now. */
  _apiChoice() {
    return {
      api_model: this._ui.api_model || "sf",
      api_tab: this._ui.api_tab || "http",
      api_keys: this._ui.api_keys || "tested",
      api_show: this._ui.api_show || "all",
    };
  }

  /** The lists of an interface: `http`, `modbus`, `mqtt`, or `bk`. Empty when Indevolt has none. */
  _apiName({ api_model: model, api_tab: tab }) {
    if (model !== "bk") return tab;
    return tab === "http" ? "bk" : "";
  }

  /** The buttons above the lists, and the filter. */
  _apiControls(filter) {
    const cur = this._apiChoice();
    // prettier-ignore
    const seg = (key, label, list) => this._seg(key, label, list.map((v) => [v, this._th(`a_${v}`)]));
    const empty = !this._apiName(cur);
    return (
      seg("api_model", "g_model", ["sf", "bk"]) +
      seg("api_tab", "g_api", ["http", "modbus", "mqtt"]) +
      (empty ? "" : seg("api_keys", "g_keys", ["tested", "docs"]) + filter)
    );
  }

  /** The view API. The lists never change, so they are built only for another choice. */
  _apiHtml() {
    const cur = this._apiChoice();
    const key = [...Object.values(cur), this._filter, this._lang()].join("|");
    if (this._apiKey !== key) {
      this._apiKey = key;
      this._apiText = this._apiLists(cur);
    }
    return this._apiText;
  }

  _apiLists(cur) {
    const name = this._apiName(cur);
    const tested = cur.api_keys === "tested";
    // Only the tested keys have colors; the lists of the documentation show every row.
    this._apiShow = tested && name ? { name, state: cur.api_show } : null;
    const note = `<p class="an">${this._th(name ? `a_note_${name}_${cur.api_keys}` : "a_note_bk_none")}</p>`;
    if (!name) return `<div class="api" id="api">${note}</div>`;
    const parts = tested ? this._apiTested(name) : this._apiDocs(name);
    return (
      `<div class="api" id="api">${note}` +
      // A part that is always there: then the tables below it keep their elements, see `dynamisPatch`.
      `<div>${tested ? this._apiButtons(name) : ""}</div>` +
      `${this._columns(parts.map((c) => c.filter(Boolean).join("")))}</div>`
    );
  }

  /** The rows of the tested keys, from the same lists as the tables: the translation, and the number or numbers. */
  _apiOwn() {
    const units = { voltage: "p_voltage", current: "p_current", power: "p_power", temperature: "p_temperature" };
    const packs = Object.entries(DYNAMIS_PACK_KEYS).map(([field, list]) => [`p_${field}`, list]);
    const inputs = Object.entries(DYNAMIS_MPPT_KEYS).map(([field, list]) => [units[field] || "h_event", list]);
    inputs.push(["r_battery_operating_state", DYNAMIS_MODE_KEYS], ["a_state_old_key", DYNAMIS_OLD_MODE_KEYS]);
    // The number of solar inputs is a value of the system, and the documentation has it with those of the sun.
    const count = "r_number_of_solar_inputs";
    const lists = { a_t_solar: [["r_battery_power", String(DYNAMIS_SOLAR_KEY)]] };
    for (const name of ["battery", "energy", "grid", "bypass", "limits", "system"]) {
      const rows = DYNAMIS_TABLES[name].map(([sensor, key]) => [`r_${sensor}`, String(key)]);
      lists[`t_${name}`] = rows.filter(([key]) => key !== count);
      lists.a_t_solar.push(...rows.filter(([key]) => key === count));
    }
    return { packs, inputs, lists };
  }

  /** The same rows with the numbers of another interface, found by their translation. */
  _apiTranslated(name) {
    const { packs, inputs, lists } = this._apiOwn();
    const docs = DYNAMIS_API[name];
    const alias = DYNAMIS_API_ALIAS[name];
    const find = (rows, key) => (rows || []).find(([k]) => k === (alias[key] || key));
    const matrix = (rows, from) =>
      rows
        .filter(([key]) => key !== "a_state_old_key")
        .map(([key, numbers]) => {
          const row = find(from, key);
          return [key, numbers.map((_, i) => (row && row[1][i] !== null ? row[1][i] : DYNAMIS_API_NONE))];
        });
    // The power of the sun has the name of another value, so it is only in its own list.
    const sun = "a_t_solar";
    const others = Object.keys(docs.lists).filter((list) => list !== sun);
    const list = (title, key, number) => {
      const places = title === sun ? [sun] : [title, ...others];
      const row = places.map((place) => find(docs.lists[place], key)).find(Boolean);
      const own = row ? row[1] : DYNAMIS_API_NONE;
      return [key, own, own === number ? "" : this._t(name === "bk" ? "a_sf_key" : "a_http_key", { n: number })];
    };
    const own = Object.fromEntries(
      Object.entries(lists).map(([title, rows]) => [title, rows.map(([key, number]) => list(title, key, number))]),
    );
    if (docs.packs.length) return { packs: matrix(packs, docs.packs), inputs: matrix(inputs, docs.inputs), lists: own };
    // The BK1600 has one battery, so the main unit is a list.
    const main = packs.map(([key, [number]]) => list("t_battery", key, String(number)));
    main.splice(
      main.findIndex(([key]) => key === "p_serial_number"),
      1,
    );
    return { packs: [], inputs: matrix(inputs, docs.inputs), lists: { a_t_main: main, ...own } };
  }

  /** Every number in `packs`, `inputs`, and `lists`, as text. */
  _apiNumbers({ packs, inputs, lists }) {
    const matrix = [...packs, ...inputs].flatMap(([, numbers]) => numbers.filter((n) => n !== null));
    return [...matrix, ...Object.values(lists).flatMap((rows) => rows.map(([, n]) => n))].map(String);
  }

  /**
   * The rows of the sensors, followed in every table by the keys that are only in the documentation, and how many keys
   * have each state. The texts below a name depend on the language.
   */
  _apiCompare(name) {
    const key = `${name}|${this._lang()}`;
    this._apiSets = this._apiSets || {};
    if (this._apiSets[key]) return this._apiSets[key];
    // The points of MQTT are the keys of the HTTP API.
    const http = name === "http" || name === "mqtt";
    const own = http ? this._apiOwn() : this._apiTranslated(name);
    const docs = DYNAMIS_API[http ? "http" : name];
    const known = new Set(this._apiNumbers(own));
    const listed = new Set(this._apiNumbers(docs));
    const matrix = (mine, rows) => [
      ...mine,
      ...rows
        .map(([row, numbers, , unit]) => [row, numbers.map((n) => (known.has(String(n)) ? null : n)), "", unit])
        .filter(([, numbers]) => numbers.some((n) => n !== null)),
    ];
    const lists = {};
    for (const title of new Set([...Object.keys(own.lists), ...Object.keys(docs.lists)])) {
      const more = (docs.lists[title] || []).filter(([, n]) => !known.has(n)).map(([row, n]) => [row, n]);
      lists[title] = [...(own.lists[title] || []), ...more];
    }
    const dod = lists.t_battery.find(([row]) => row === "r_master_battery_dod");
    if (http) dod[2] = this._t("a_dod_note");
    const set = { known, listed, packs: matrix(own.packs, docs.packs), inputs: matrix(own.inputs, docs.inputs), lists };
    set.other = new Set(Object.values(own.lists).flatMap((rows) => rows.filter((r) => r[2]).map((r) => r[1])));
    this._apiSets[key] = set;
    set.count = { all: 0 };
    DYNAMIS_API_STATES[name].forEach((state) => (set.count[state] = 0));
    // Every number counts once. A sensor without a number counts every time.
    const numbers = this._apiNumbers(set);
    const none = numbers.filter((n) => n === DYNAMIS_API_NONE);
    for (const n of [...new Set(numbers.filter((n) => n !== DYNAMIS_API_NONE)), ...none]) {
      set.count.all += 1;
      set.count[this._apiState(name, n)] += 1;
    }
    return set;
  }

  /** How a number compares with the documentation, see `DYNAMIS_API_STATES`. */
  _apiState(name, number) {
    const { known, listed, other } = this._apiCompare(name);
    const n = String(number);
    if (n === DYNAMIS_API_NONE) return "absent";
    if (!known.has(n)) return "extra";
    if (name === "http" || name === "mqtt") {
      const confirmed = DYNAMIS_API_CONFIRMED.some(([, keys]) => keys.includes(Number(n)));
      if (!listed.has(n) && !confirmed) return "absent";
      if (name === "http") return DYNAMIS_API_SECOND[n] && !confirmed ? "several" : "same";
      return DYNAMIS_API_TESTED.mqtt.includes(Number(n)) ? "tested" : "over_http";
    }
    if (DYNAMIS_API_TESTED[name].includes(Number(n))) return "tested";
    return name === "bk" && other.has(n) ? "other" : "untested";
  }

  /** The words of a state. "Untested" of a BK1600 says that the key is the same as that of the SolidFlex 2000. */
  _apiWord(name, state) {
    const own = { modbus_absent: "a_k_no_register", bk_absent: "a_k_no_key", bk_untested: "a_k_same_key" };
    return own[`${name}_${state}`] || `a_k_${state}`;
  }

  /** The class of a number, with the color of its state. */
  _apiColor(state) {
    return `mk${DYNAMIS_API_COLORS.includes(state) ? ` col k-${state}` : ""}`;
  }

  /** A button for every state, with its color and the number of keys. It shows only those keys. */
  _apiButtons(name) {
    const { count } = this._apiCompare(name);
    const buttons = ["all", ...DYNAMIS_API_STATES[name]].map(
      (state) =>
        `<button type="button" role="radio" aria-checked="false" data-k="api_show" data-v="${state}"` +
        `${count[state] ? "" : " disabled"}>${this._th(this._apiWord(name, state))}` +
        `<b class="${this._apiColor(state)}">${count[state]}</b></button>`,
    );
    return (
      `<div class="cps" role="radiogroup" aria-label="${this._th("g_compare")}" data-g="api_show">` +
      `${buttons.join("")}</div>`
    );
  }

  /** A number, in the color of its state. The words are for a screen reader, and for the mouse. */
  _apiMark(number) {
    const shown = number === DYNAMIS_API_NONE ? this._t("a_none") : number;
    if (!this._apiShow) return dynamisEsc(shown);
    const { name } = this._apiShow;
    const state = this._apiState(name, number);
    if (!DYNAMIS_API_COLORS.includes(state)) return dynamisEsc(shown);
    const word = this._th(this._apiWord(name, state));
    const text = state === "several" ? this._th("a_also", { n: DYNAMIS_API_SECOND[number] }) : word;
    return (
      `<span class="${this._apiColor(state)}" title="${text}">${dynamisEsc(shown)}<span class="sr">, ` +
      `${text}</span></span>`
    );
  }

  /** True when a row has a key with the chosen state. */
  _apiShown(numbers) {
    if (!this._apiShow || this._apiShow.state === "all") return true;
    const { name, state } = this._apiShow;
    return [numbers].flat().some((n) => n !== null && this._apiState(name, n) === state);
  }

  /** The sensors with their numbers, and the numbers that are only in the documentation. */
  _apiTested(name) {
    const { packs, inputs, lists } = this._apiCompare(name);
    const list = (title) => this._apiList(title, lists[title] || [], this._apiHead());
    return [
      [
        this._apiPacks(packs),
        list("a_t_main"),
        this._apiInputs(inputs),
        ...["a_t_solar", "t_bypass", "t_system"].map(list),
      ],
      ["t_battery", "a_t_cells", "t_energy", "t_grid", "t_limits"].map(list),
    ];
  }

  /** Everything in the documentation of Indevolt. The points of MQTT are the keys of the HTTP API. */
  _apiDocs(name) {
    const mqtt = name === "mqtt";
    const { packs, inputs, lists, write } = DYNAMIS_API[mqtt ? "http" : name];
    const list = (title) => this._apiList(title, lists[title] || [], this._apiHead());
    const words = { http: DYNAMIS_API_CALLS, bk: DYNAMIS_API_CALLS, mqtt: DYNAMIS_API_MESSAGES }[name] || [];
    return [
      [
        mqtt ? this._apiTopics() : "",
        ...words.map(([title, rows]) => this._apiMessage(title, rows)),
        this._apiPacks(packs),
        this._apiInputs(inputs),
        ...["t_bypass", "t_system"].map(list),
      ],
      [
        ...["t_battery", "a_t_cells", "t_energy", "a_t_solar", "t_grid", "t_limits"].map(list),
        write ? this._apiList("a_t_write", write, this._apiHead(), "a_write_note") : "",
      ],
    ];
  }

  /** The name of a number: a key, a register, or a point. */
  _apiHead() {
    return { modbus: "a_register", mqtt: "a_point" }[this._apiName(this._apiChoice())] || "key";
  }

  _apiTopics() {
    const rows = DYNAMIS_API.topics.map(([key, topic, way]) => [key, topic, this._t(way)]);
    return this._apiList("a_t_topics", rows, "a_topic", "a_topics_note");
  }

  /** The words of a call or a message, each with its explanation. */
  _apiMessage(title, words) {
    const say = (text) => (text.startsWith("a_") ? this._t(text) : text);
    const rows = words
      .filter(([word, text]) => this._match(this._t(title), say(word), say(text)))
      .map(([word, text]) => `<tr><th scope="row">${dynamisEsc(say(word))}</th><td>${dynamisEsc(say(text))}</td></tr>`)
      .join("");
    return this._wordTable(title, rows);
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

  /** The label of a row, with its unit and a second line. */
  _apiLabel(name, small) {
    return `<th scope="row">${dynamisEsc(name)}${small ? `<small>${dynamisEsc(small)}</small>` : ""}</th>`;
  }

  /** A table with a column for every pack or input. */
  _apiMatrix(title, names, rows) {
    const html = rows
      .map(([key, numbers, small = "", unit = ""]) => {
        const name = this._t(key) + (unit ? `, ${unit}` : "");
        if (!this._apiShown(numbers) || !this._apiMatch(name, small, numbers)) return "";
        const cells = numbers.map(
          (n) => `<td class="${n === null ? "dim" : "ky"}">${n === null ? "–" : this._apiMark(n)}</td>`,
        );
        return `<tr>${this._apiLabel(name, small)}${cells.join("")}</tr>`;
      })
      .join("");
    return html ? this._section(title, "", this._table(title, ["", ...names], html), "nums mx") : "";
  }

  _apiPacks(rows) {
    return this._apiMatrix("t_packs", [this._th("main"), 1, 2, 3, 4, 5], rows);
  }

  _apiInputs(rows) {
    return this._apiMatrix("t_mppt", [1, 2, 3, 4], rows);
  }

  /** A table with one number in a row. The name at Indevolt and the type stand below the name. */
  _apiList(title, rows, head, note) {
    const html = rows
      .map(([key, number, small = "", unit = "", access = ""]) => {
        const name = this._t(key) + (unit ? `, ${unit}` : "");
        const more = [small, access === "RW" ? this._t("a_writable") : ""].filter(Boolean).join(", ");
        if (!this._apiShown(number) || !this._apiMatch(name, more, number)) return "";
        return `<tr>${this._apiLabel(name, more)}<td class="ky">${this._apiMark(number)}</td></tr>`;
      })
      .join("");
    if (!html) return "";
    return this._section(title, note ? this._th(note) : "", this._table(title, ["", this._th(head)], html), "nums");
  }
}
