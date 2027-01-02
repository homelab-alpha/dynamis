// Builds the rows of the visual editor from DYNAMIS_PAGES. Mixed into DynamisCardEditor (see editor/assemble.js).

class DynamisCardEditorForm {
  /**
   * A row: the name and the hint of an option, and its control. `some` shows only the names of a list that fit the
   * search.
   */
  _rowHtml(r, some = false) {
    if (this._idle(r)) return "";
    if (r.t === "set") return this._setHtml(r, some);
    const label = dynamisEsc(this._e("label", r.k));
    const bad = this._bad[r.k];
    const hint = dynamisEsc(bad ? bad.text : this._e("hint", r.k) || "");
    const wide = !["bool", "num"].includes(r.t);
    const value = r.t === "range" ? `<b>${this._val(r.k)} %</b>` : "";
    return (
      `<div class="er${wide ? " wide" : ""}${r.dep && !r.apart ? " child" : ""}${bad ? " bad" : ""}" ` +
      `data-row="${r.k}"><div class="lb"><span class="t"><span>${label}</span>${value}</span>` +
      `<span class="d" id="d-${r.k}"${bad ? ' role="alert"' : ""}>${hint}</span></div>` +
      `${this._controlHtml(r, label, bad)}</div>`
    );
  }

  _controlHtml(r, label, bad) {
    const name = (o) => dynamisEsc(this._e("opt", o) || o);
    const about = `aria-label="${label}" aria-describedby="d-${r.k}"`;
    const wrong = bad ? ' aria-invalid="true"' : "";
    const radio = (o, html) =>
      `<button type="button" role="radio" aria-checked="false" data-k="${r.k}" data-v="${o}">${html}</button>`;
    switch (r.t) {
      case "bool":
        return this._switchHtml(`data-b="${r.k}" ${about}`);
      case "seg": {
        // Many choices have a width of their own, so they fit next to each other.
        const free = r.o.length > 4;
        // The card can only start in a view that is there.
        const list =
          r.k === "view" ? r.o.filter((o) => o !== "data" || this._val("show_data") || this._val("view") === o) : r.o;
        return (
          `<div class="seg${free ? " free" : ""}" role="radiogroup" ${about} data-g="${r.k}" ` +
          `style="--n:${list.length}"><span class="th"></span>${list.map((o) => radio(o, name(o))).join("")}</div>`
        );
      }
      case "pictures":
        return (
          `<div class="pics${r.o.length === 2 ? " two" : ""}" role="radiogroup" ${about} data-g="${r.k}">` +
          `${r.o.map((o) => radio(o, `${this._pictureHtml(r.k, o)}<span>${name(o)}</span>`)).join("")}</div>`
        );
      case "select":
        return (
          `<div class="sl"><select data-s="${r.k}" ${about}>` +
          `${r.o.map((o) => `<option value="${o}">${name(o)}</option>`).join("")}</select>${dynamisIcon("down")}</div>`
        );
      case "entity": {
        const now = this._val(r.k);
        const all = this._entities(r.pick);
        const there = all.includes(now);
        return (
          this._entityHtml(`data-s="${r.k}" ${about}`, there ? all : [now, ...all]) +
          (there ? "" : this._goneHtml(r.pick))
        );
      }
      case "entities": {
        // A list for every chosen sensor, with a button to take it away, and one more to add another one.
        const list = this._val(r.k).map(dynamisEntry);
        const now = list.map(({ id }) => id);
        const all = this._entities(r.pick);
        const rest = all.filter((id) => !now.includes(id));
        const field = (i) => `data-l="${r.k}" data-i="${i}" aria-label="${label} ${i + 1}" aria-describedby="d-${r.k}"`;
        const off = dynamisEsc(this._e("ui", "take_away"));
        // The sensor of the voltage is a choice. One that is gone stays in the list, with a message.
        const volts = this._entities("voltage");
        const lost = list.map(({ voltage: own }) => !!own && !volts.includes(own));
        const voltage = (i) => {
          const about = dynamisEsc(`${this._e("ui", "voltage")}: ${this._entityName(now[i])}`);
          const choices = lost[i] ? [list[i].voltage, ...volts] : volts;
          return this._entityHtml(
            `data-u="${r.k}" data-i="${i}" aria-label="${about}"`,
            choices,
            this._e("ui", "voltage"),
          );
        };
        const rows = now.map(
          (id, i) =>
            `<div class="ent">${this._entityHtml(field(i), [id, ...rest])}<button type="button" class="off" ` +
            `data-off="${r.k}" data-i="${i}" aria-label="${off}: ${dynamisEsc(this._entityName(id))}" title="${off}">` +
            `${dynamisIcon("close")}</button>${this._inverterHtml(r.k, i)}${voltage(i)}</div>`,
        );
        const more =
          rest.length || !now.length ? this._entityHtml(field(now.length), rest, this._e("ui", "no_sensor")) : "";
        const gone = now.some((id) => !all.includes(id)) ? this._goneHtml(r.pick) : "";
        return (
          `<div class="ents">${rows.join("")}${more}</div>${gone}` +
          `${lost.includes(true) ? this._goneHtml("voltage") : ""}`
        );
      }
      case "range":
        return `<input type="range" min="0" max="100" step="${this._val(r.k) % 5 ? 1 : 5}" data-r="${r.k}" ${about}>`;
      case "num": {
        // The decimal keyboard of a phone has no minus sign.
        const mode = DYNAMIS_NUMBERS[r.k].min < 0 ? "text" : "decimal";
        return (
          `<div class="nf"><input type="text" inputmode="${mode}" data-n="${r.k}" ${about}${wrong}>` +
          `<span class="u" aria-hidden="true">${dynamisEsc(r.u)}</span></div>`
        );
      }
      default:
        return `<input type="text" data-t="${r.k}" ${about}${wrong} autocapitalize="off" spellcheck="false">`;
    }
  }

  /** The name of an inverter: a list with names that have a translation, and a field for a name of the user. */
  _inverterHtml(key, i) {
    const { id } = this._entry(key, i);
    const about = (text) => `aria-label="${dynamisEsc(`${this._e("ui", text)}: ${this._entityName(id)}`)}"`;
    const item = (value, text) => `<option value="${value}">${dynamisEsc(text)}</option>`;
    const groups = Object.entries(DYNAMIS_INVERTERS).map(
      ([group, names]) =>
        `<optgroup label="${dynamisEsc(this._e("ui", group))}">` +
        `${names.map((name) => item(name, dynamisInverter(name, this._lang()))).join("")}</optgroup>`,
    );
    const other = dynamisEsc(this._e("ui", "other"));
    const own = `<optgroup label="${other}">${item("*", this._e("ui", "custom"))}</optgroup>`;
    return (
      `<div class="sl"><select data-w="${key}" data-i="${i}" ${about("name")}>${item("", this._e("ui", "name"))}` +
      `${groups.join("")}${own}</select>${dynamisIcon("down")}</div>` +
      (this._inverterPick(key, i) === "*"
        ? `<input type="text" data-m="${key}" data-i="${i}" maxlength="40" autocomplete="off" ` +
          `placeholder="${dynamisEsc(this._e("ui", "own_name"))}" ${about("own_name")}>`
        : "")
    );
  }

  /** An entity with the name that the user gave it. */
  _entityName(id) {
    const states = (this._hass && this._hass.states) || {};
    const own = ((states[id] || {}).attributes || {}).friendly_name;
    return own ? `${own} (${id})` : id;
  }

  /** A list with entities. With `none`, its first choice is none of them. */
  _entityHtml(attributes, list, none = "") {
    const item = (id) => `<option value="${dynamisEsc(id)}">${dynamisEsc(this._entityName(id))}</option>`;
    const first = none ? `<option value="">${dynamisEsc(none)}</option>` : "";
    return (
      `<div class="sl"><select ${attributes}>${first}${list.map(item).join("")}</select>` +
      `${dynamisIcon("down")}</div>`
    );
  }

  _goneHtml(pick) {
    return `<p class="gone" role="status">${dynamisEsc(this._e("ui", `no_${pick}`))}</p>`;
  }

  /**
   * The entities of Home Assistant for a list: of the weather, or the sensors of a power or a voltage that are
   * not of the battery.
   */
  _entities(pick) {
    const states = (this._hass && this._hass.states) || {};
    const own = this._val("entity_prefix");
    const units = { power: DYNAMIS_WATT, voltage: DYNAMIS_VOLT }[pick];
    const fits = (id) => {
      if (!units) return DYNAMIS_WEATHER_ID.test(id);
      const { device_class: kind, unit_of_measurement: unit } = (states[id] || {}).attributes || {};
      return DYNAMIS_SENSOR_ID.test(id) && kind === pick && !!units[unit] && !id.startsWith(own);
    };
    return Object.keys(states).filter(fits).sort();
  }

  _switchHtml(attributes) {
    return (
      `<button type="button" class="sw" role="switch" aria-checked="false" ${attributes}>` +
      `<span class="track"><span class="mark"></span><span class="k"></span></span></button>`
    );
  }

  /** The picture of a choice, drawn with the same code as on the wall display. */
  _pictureHtml(key, name) {
    const home = (type) =>
      DYNAMIS_HOMES[type].draw(
        () => "pane on",
        () => "pane",
      );
    const [box, html] =
      key === "home_type"
        ? [DYNAMIS_HOME_BOX, home(name)]
        : key === "real_size"
          ? dynamisSizePicture(name === "true", home(this._val("home_type")))
          : dynamisGridPicture(name);
    return `<svg class="scene" viewBox="${box}" aria-hidden="true">${html}</svg>`;
  }

  /** The names of a list, as `{ o, name, part }`. The charts stand in the parts of the traces. */
  _names(r) {
    const part = (o) => Object.keys(r.parts || {}).find((p) => r.parts[p].includes(o));
    return (r.o || []).map((o) => ({ o, name: this._e("opt", o) || o, part: part(o) ? this._e("part", part(o)) : "" }));
  }

  /** A switch for every name of a list. The holidays have their next date, with the first one on top. */
  _setHtml(r, some) {
    const days = r.k === "holiday_days" ? dynamisNextHolidays(new Date()) : null;
    const format = days && new Intl.DateTimeFormat(this._lang(), DYNAMIS_DATE_LONG);
    const names = this._names(r).filter(({ name, part }) => !some || this._fits(name, part));
    const list = days ? names.sort((a, b) => days[a.o] - days[b.o]) : names;
    const rows = list.map(({ o, name, part }, n) => {
      const date = days ? `<span class="d">${dynamisEsc(format.format(days[o]))}</span>` : "";
      const head = part && part !== (list[n - 1] || {}).part ? `<h4>${dynamisEsc(part)}</h4>` : "";
      // Several parts have a chart with the same name.
      const full = dynamisEsc(part ? `${part}: ${name}` : name);
      return (
        `${head}<div class="er"><div class="lb"><span class="t"><span>${dynamisEsc(name)}</span></span>${date}</div>` +
        `${this._switchHtml(`data-d="${r.k}" data-v="${o}" aria-label="${full}"`)}</div>`
      );
    });
    const all = (on) =>
      `<button type="button" data-all="${on ? "on" : "off"}" data-of="${r.k}">` +
      `${dynamisEsc(this._e("ui", on ? "all_on" : "all_off"))}</button>`;
    return (days && !some ? `<div class="all">${all(true)}${all(false)}</div>` : "") + rows.join("");
  }
}
