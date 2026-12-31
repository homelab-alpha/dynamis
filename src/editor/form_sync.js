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
    root.querySelectorAll("[data-s]").forEach((el) => (el.value = String(this._val(el.dataset.s))));
    root.querySelectorAll("[data-t],[data-n]").forEach((el) => {
      // A field with an invalid entry keeps what the user typed, so the message stays next to it.
      if (el === root.activeElement || el.getAttribute("aria-invalid") === "true") return;
      el.value = this._config[el.dataset.t || el.dataset.n] ?? "";
    });
    // Rows that depend on another option are greyed out and inert while it is off.
    root.querySelectorAll(".er[data-dep]").forEach((row) => {
      const value = this._val(row.dataset.dep);
      const off = row.dataset.is ? value !== row.dataset.is : !value;
      row.classList.toggle("off", off);
      row.querySelectorAll("input,select,button").forEach((el) => (el.disabled = off));
    });
  }
}
