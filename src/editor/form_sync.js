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

  _set(key, val) {
    const c = { ...this._config };
    if (val === undefined || val === null || val === "") delete c[key];
    else c[key] = val;
    this._config = c;
    if (key === "editor_expand_sections") this._applyOpen();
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
    root.querySelectorAll("[data-t]").forEach((el) => {
      // A field with an invalid entry keeps what the user typed, so the message stays next to it.
      if (el === root.activeElement || el.getAttribute("aria-invalid") === "true") return;
      el.value = this._config[el.dataset.t] ?? "";
    });
    // Rows that depend on another option are greyed out and inert while it is off.
    root.querySelectorAll(".er[data-dep]").forEach((row) => {
      const off = !this._val(row.dataset.dep);
      row.classList.toggle("off", off);
      row.querySelectorAll("input,select,button").forEach((el) => (el.disabled = off));
    });
  }
}
