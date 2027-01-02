// Keeps the form and the config in step, and handles the input. Mixed into DynamisCardEditor (see editor/assemble.js).

class DynamisCardEditorSync {
  /** Attaches the event handlers once, on the root; the rows come and go. */
  _wire(root) {
    root.addEventListener("keydown", (e) => {
      if (dynamisRadioKey(e)) return;
      if (e.key !== "Escape" || !(this._page || this._find)) return;
      // Escape goes back to the menu, and does not close the dialog of Home Assistant.
      e.preventDefault();
      e.stopPropagation();
      if (this._page) this._open("");
      else this._search("");
    });
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const d = b.dataset;
      if (d.page) this._open(d.page);
      else if (d.act === "back") this._open("");
      else if (d.act === "reset") this._reset();
      else if (d.k) this._set(d.k, d.v);
      else if (d.off) {
        this._setEntity(d.off, Number(d.i), { entity: "" });
        // The button is gone, so the focus goes to the list that adds a sensor.
        [...root.querySelectorAll(`[data-l="${d.off}"]`)].pop().focus();
      } else if (d.all) this._setList(d.of, d.all === "on" ? [...DYNAMIS_ROWS[d.of].o] : []);
      else if (d.d) this._toggle(d.d, d.v);
      else if (d.b) this._set(d.b, b.getAttribute("aria-checked") !== "true");
    });
    root.addEventListener("input", (e) => {
      const t = e.target;
      if (t.id === "find") this._search(t.value);
      // The value moves along with the slider; the card gets it at the end.
      else if (t.dataset.r) t.closest(".er").querySelector("b").textContent = `${t.value} %`;
    });
    root.addEventListener("change", (e) => {
      const t = e.target;
      const { s, l, m, u, w, i, r, t: text, n } = t.dataset;
      if (s) this._set(s, t.value);
      else if (l) this._setEntity(l, Number(i), { entity: t.value });
      else if (m) this._setEntity(m, Number(i), { name: t.value.trim() });
      else if (w) this._pickName(w, Number(i), t.value);
      else if (u) this._setEntity(u, Number(i), { voltage: t.value });
      else if (r) this._set(r, Number(t.value));
      else if (text) this._typed(text, t.value.trim(), this._checkText(text, t.value.trim()));
      else if (n) this._typed(n, t.value.trim(), this._checkNumber(n, t.value.trim()));
    });
  }

  _search(text) {
    this._find = text;
    this._render();
  }

  /** The value of a text, or a message when it is not allowed. */
  _checkText(key, text) {
    const bad = key === "entity_prefix" && text !== "" && !DYNAMIS_PREFIX.test(text);
    return bad ? { text: this._e("ui", "bad_prefix") } : { value: text };
  }

  /** The value of a number, or a message when it is not allowed. An empty field is the default. */
  _checkNumber(key, text) {
    const { min, max, int } = DYNAMIS_NUMBERS[key];
    const n = Number(text.replace(",", "."));
    if (text === "") return { value: undefined };
    if (Number.isFinite(n) && n >= min && n <= max && (!int || Number.isInteger(n))) return { value: n };
    const say = this._e("ui", int ? "bad_int" : "bad_number");
    return { text: say.replace("{min}", min).replace("{max}", max) };
  }

  /**
   * Saves what the user typed. A value that is not allowed stays in its field with a message, and never reaches the
   * card.
   */
  _typed(key, typed, { value, text }) {
    if (text) {
      this._bad[key] = { typed, text };
      this._render();
      return;
    }
    delete this._bad[key];
    this._set(key, value);
  }

  /** Saves an option. A default is not saved, so the config only has what the user changed. */
  _set(key, value) {
    // The pictures of a switch give a text.
    const val = typeof DYNAMIS_DEFAULTS[key] === "boolean" ? String(value) === "true" : value;
    const c = { ...this._config };
    if (val === undefined || val === "" || String(val) === String(DYNAMIS_DEFAULTS[key])) delete c[key];
    else c[key] = val;
    this._save(c);
  }

  _save(config) {
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
    this._render();
  }

  /** The names that are on without a list in the config: the charts with values, and the holidays of the country. */
  _ownList(key) {
    return key === "traces" ? DYNAMIS_TRACES_AUTO : dynamisOwnHolidays(this._hass);
  }

  /** The names that are on in a list. */
  _list(key) {
    const v = this._val(key);
    return Array.isArray(v) ? v : v === "all" ? DYNAMIS_ROWS[key].o : this._ownList(key);
  }

  /** Turns one name of a list on or off. */
  _toggle(key, name) {
    const now = this._list(key);
    // prettier-ignore
    this._setList(key, DYNAMIS_ROWS[key].o.filter((d) => (d === name ? !now.includes(d) : now.includes(d))));
  }

  /** Saves a list. It goes away when it is the same as the automatic one. */
  _setList(key, next) {
    this._set(key, String(next) === String(this._ownList(key)) ? undefined : next);
  }

  /** One entity of a list, as `{ id, name, voltage }`. */
  _entry(key, i) {
    return dynamisEntry(this._val(key)[i]);
  }

  /** Changes the entity, the name, or the voltage of one item of a list. An empty entity takes it away. */
  _setEntity(key, i, change) {
    const list = [...this._val(key)];
    const { id, name, voltage } = this._entry(key, i);
    const next = { entity: id, name, voltage, ...change };
    const more = Object.entries(next).filter(([, value]) => value);
    list[i] = more.length > 1 ? Object.fromEntries(more) : next.entity;
    this._set(key, next.entity ? list : list.filter((_, n) => n !== i));
  }

  /**
   * The choice in the list with names of an inverter: a name that has a translation, `*` for one of the user, or
   * nothing.
   */
  _inverterPick(key, i) {
    const { id, name } = this._entry(key, i);
    const known = Object.values(DYNAMIS_INVERTERS).some((list) => list.includes(name));
    return this._ownNames.has(id) || (name && !known) ? "*" : name;
  }

  /**
   * Saves the choice of a name. A name of the user starts with the one that was there, and its field gets the focus.
   */
  _pickName(key, i, pick) {
    const { id, name } = this._entry(key, i);
    if (pick !== "*") {
      this._ownNames.delete(id);
      this._setEntity(key, i, { name: pick });
      return;
    }
    this._ownNames.add(id);
    this._setEntity(key, i, { name: dynamisInverter(name, this._lang()) });
    const field = this.shadowRoot.querySelector(`[data-m="${key}"][data-i="${i}"]`);
    field.focus();
    field.select();
  }

  /** Whether a row has no effect, because the option above it is off or has another value, or has no effect itself. */
  _idle({ dep, is, also }) {
    if (also && !this._val(also)) return true;
    if (!dep) return false;
    const value = this._val(dep);
    return !(is ? is.includes(String(value)) : value) || this._idle(DYNAMIS_ROWS[dep]);
  }

  /** The text of a field: what the user typed when it is not allowed, and otherwise the value with a comma in Dutch. */
  _shown(key) {
    if (this._bad[key]) return this._bad[key].typed;
    const v = String(this._val(key) ?? "");
    return DYNAMIS_NUMBERS[key] && this._lang() === "nl" ? v.replace(".", ",") : v;
  }

  /** Puts the values in the controls. A field in which the user types stays as it is. */
  _sync() {
    const root = this.shadowRoot;
    const each = (sel, set) => root.querySelectorAll(sel).forEach(set);
    each("[data-g]", (group) => {
      const all = [...group.querySelectorAll("button")];
      const idx = all.findIndex((b) => b.dataset.v === String(this._val(group.dataset.g)));
      all.forEach((b, i) => b.setAttribute("aria-checked", String(i === idx)));
      dynamisRadioTabs(all, idx);
      group.style.setProperty("--i", Math.max(0, idx));
      group.classList.toggle("none", idx < 0);
    });
    each("[data-b]", (b) => b.setAttribute("aria-checked", String(!!this._val(b.dataset.b))));
    each("[data-d]", (b) => b.setAttribute("aria-checked", String(this._list(b.dataset.d).includes(b.dataset.v))));
    each("[data-s]", (el) => (el.value = String(this._val(el.dataset.s))));
    each("[data-l]", (el) => (el.value = this._entry(el.dataset.l, el.dataset.i).id || ""));
    each("[data-u]", (el) => (el.value = this._entry(el.dataset.u, el.dataset.i).voltage));
    each("[data-w]", (el) => (el.value = this._inverterPick(el.dataset.w, Number(el.dataset.i))));
    each("[data-m]", (el) => {
      if (el !== root.activeElement) el.value = this._entry(el.dataset.m, el.dataset.i).name;
    });
    each("[data-r]", (el) => (el.value = String(this._val(el.dataset.r))));
    each("[data-t],[data-n]", (el) => {
      if (el !== root.activeElement) el.value = this._shown(el.dataset.t || el.dataset.n);
    });
    const find = root.getElementById("find");
    if (find && find !== root.activeElement) find.value = this._find;
  }
}
