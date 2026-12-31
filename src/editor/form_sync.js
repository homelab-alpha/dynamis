// Keeps the form and the config in step. Mixed into DynamisCardEditor (see editor/assemble.js).

class DynamisCardEditorSync {
  /** Marks a row invalid (red outline, message in place of the hint) or clears it. */
  _flag(input, bad, msg) {
    const row = input.closest(".er");
    const d = row.querySelector(".d");
    input.setAttribute("aria-invalid", String(bad));
    row.classList.toggle("bad", bad);
    d.textContent = bad ? msg : d.dataset.hint;
  }

  /** The number in a field: undefined when it is empty, false (and a message) when it is not valid. */
  _number(input) {
    const { min, max, int } = DYNAMIS_NUMBERS[input.dataset.n];
    const text = input.value.trim().replace(",", ".");
    const n = Number(text);
    const ok = text === "" || (Number.isFinite(n) && n >= min && n <= max && (!int || Number.isInteger(n)));
    const msg = this._e("ui", int ? "bad_int" : "bad_number");
    this._flag(input, !ok, msg.replace("{min}", min).replace("{max}", max));
    if (!ok) return false;
    return text === "" ? undefined : n;
  }

  _set(key, val) {
    const c = { ...this._config };
    if (val === undefined || val === null || val === "") delete c[key];
    else c[key] = val;
    this._config = c;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: c }, bubbles: true, composed: true }));
    this._sync();
  }

  /** The names that are on without a list in the config: all charts, and the holidays of the country. */
  _ownList(key) {
    return key === "traces" ? DYNAMIS_TRACES : dynamisOwnHolidays(this._hass);
  }

  /** The names that are on in a list. */
  _list(key) {
    const v = this._val(key);
    return Array.isArray(v) ? v : this._ownList(key);
  }

  /** Turns one name of a list on or off. The list goes away when it is the same as the automatic one. */
  _toggle(key, name) {
    const now = this._list(key);
    const all = key === "traces" ? DYNAMIS_TRACES : DYNAMIS_HOLIDAYS;
    const next = all.filter((d) => (d === name ? !now.includes(d) : now.includes(d)));
    this._set(key, String(next) === String(this._ownList(key)) ? undefined : next);
  }

  /** Whether a row has no effect, because the option above it is off or has another value, or has no effect itself. */
  _idle(row) {
    const { dep, is } = row.dataset;
    if (!dep) return false;
    const value = this._val(dep);
    const on = is ? is.split(",").includes(String(value)) : !!value;
    const above = this.shadowRoot.querySelector(`.er[data-row="${dep}"]`);
    return !on || (!!above && this._idle(above));
  }

  /** Updates values in place so inputs keep focus while the user types. */
  _sync() {
    const root = this.shadowRoot;
    root.querySelectorAll(".seg").forEach((seg) => {
      const btns = [...seg.querySelectorAll("button")];
      const idx = btns.findIndex((b) => b.dataset.v === String(this._val(seg.dataset.g)));
      btns.forEach((b, i) => b.setAttribute("aria-checked", String(i === idx)));
      dynamisRadioTabs(btns, idx);
      seg.style.setProperty("--i", Math.max(0, idx));
      seg.classList.toggle("none", idx < 0);
    });
    root.querySelectorAll("[data-b]").forEach((b) => b.setAttribute("aria-checked", String(!!this._val(b.dataset.b))));
    root
      .querySelectorAll("[data-d]")
      .forEach((b) => b.setAttribute("aria-pressed", String(this._list(b.dataset.d).includes(b.dataset.v))));
    root.querySelectorAll("[data-s]").forEach((el) => (el.value = String(this._val(el.dataset.s))));
    root.querySelectorAll("[data-t],[data-n]").forEach((el) => {
      // A field with an invalid entry keeps what the user typed, so the message stays next to it.
      if (el === root.activeElement || el.getAttribute("aria-invalid") === "true") return;
      el.value = this._config[el.dataset.t || el.dataset.n] ?? "";
    });
    // Rows that depend on another option are greyed out and inert while it is off.
    root.querySelectorAll(".er[data-dep]").forEach((row) => {
      const off = this._idle(row);
      row.classList.toggle("off", off);
      row.querySelectorAll("input,select,button").forEach((el) => (el.disabled = off));
    });
  }
}
