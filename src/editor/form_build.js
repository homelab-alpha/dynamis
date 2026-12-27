// Builds the form of the editor from DYNAMIS_FORM and wires its controls.
// Mixed into DynamisCardEditor (see editor/assemble.js).

class DynamisCardEditorForm {
  /** Sections that are open: all of them, or only the ones marked `open` when the option is off. */
  _openSet() {
    const all = this._val("editor_expand_sections") !== false;
    return new Set(DYNAMIS_FORM.filter((x) => all || x.open).map((x) => x.title));
  }

  /** Applies the expand option to every section, as the user flips it. */
  _applyOpen() {
    this._open = this._openSet();
    this.shadowRoot.querySelectorAll(".sec").forEach((sec) => {
      const open = this._open.has(DYNAMIS_FORM[Number(sec.dataset.sec)].title);
      sec.dataset.open = String(open);
      sec.querySelector(".sh").setAttribute("aria-expanded", String(open));
    });
  }

  _rowHtml(r) {
    const esc = dynamisEsc;
    const label = esc(this._e("label", r.k));
    const hint = esc(this._e("hint", r.k) || "");
    const opt = (o) => esc(this._e("opt", o) || o);
    const stack = r.t === "text" || (r.t === "seg" && r.o.length > 2);
    let ctl;
    if (r.t === "seg") {
      ctl =
        `<div class="seg" role="radiogroup" aria-label="${label}" data-g="${r.k}" style="--n:${r.o.length}">` +
        `<span class="th"></span>` +
        r.o
          .map(
            (o) =>
              `<button type="button" role="radio" aria-checked="false" data-k="${r.k}" data-v="${o}">${opt(o)}</button>`,
          )
          .join("") +
        `</div>`;
    } else if (r.t === "bool") {
      ctl =
        `<button type="button" class="sw" role="switch" aria-checked="false" data-b="${r.k}" aria-label="${label}">` +
        `<span class="swl">${label}</span><span class="track"><span class="mark"></span><span class="k"></span>` +
        `</span></button>`;
    } else if (r.t === "select") {
      ctl =
        `<div class="sl"><select data-s="${r.k}" aria-label="${label}">` +
        r.o.map((o) => `<option value="${o}">${opt(o)}</option>`).join("") +
        `</select><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 9.5 5-4.5 5 4.5M7 14.5l5 4.5 5-4.5"/></svg></div>`;
    } else if (r.t === "num") {
      // The decimal keyboard of a phone has no minus sign.
      const mode = DYNAMIS_NUMBERS[r.k].min < 0 ? "text" : "decimal";
      ctl =
        `<div class="nf"><input type="text" inputmode="${mode}" data-n="${r.k}" aria-label="${label}" ` +
        `aria-describedby="d-${r.k}" placeholder="${esc(DYNAMIS_DEFAULTS[r.k])}">` +
        `<span class="u" aria-hidden="true">${esc(r.u || "")}</span></div>`;
    } else {
      ctl =
        `<input type="text" class="wide" data-t="${r.k}" aria-label="${label}" aria-describedby="d-${r.k}" ` +
        `autocapitalize="off" spellcheck="false" placeholder="${esc(DYNAMIS_DEFAULTS[r.k])}">`;
    }
    return (
      `<div class="er${stack ? " stack" : ""}" data-row="${r.k}"${r.dep ? ` data-dep="${r.dep}"` : ""}>` +
      `<div class="lb"><span class="t">${label}</span><span class="d" id="d-${r.k}" data-hint="${hint}">${hint}</span>` +
      `</div>${ctl}</div>`
    );
  }

  _build() {
    this._built = true;
    this._builtLang = this._lang();
    this._open = this._openSet();
    const chev =
      `<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" ` +
      `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 5.5 6.5 6.5-6.5 6.5"/></svg>`;
    this.shadowRoot.innerHTML =
      `<style id="tok"></style><style>${DYNAMIS_EDITOR_CSS}</style><div class="ed">` +
      DYNAMIS_FORM.map((sec, i) => {
        const open = this._open.has(sec.title);
        const title = dynamisEsc(this._e("section", sec.title) || sec.title);
        return (
          `<div class="sec" data-sec="${i}" data-open="${open}">` +
          `<button type="button" class="sh" aria-expanded="${open}" aria-controls="sec-${i}">` +
          `<span>${title}</span>${chev}</button><div class="body"><div class="list" id="sec-${i}" role="group" ` +
          `aria-label="${title}">${sec.rows.map((r) => this._rowHtml(r)).join("")}</div></div></div>`
        );
      }).join("") +
      `<div class="foot">Dynamis · v${DYNAMIS_VERSION}</div></div>`;
    this._applyScheme();
    if (!this._wired) this._wire(this.shadowRoot);
    this._sync();
  }

  /** Attaches the event handlers once; they work on the rows, which are built again for a new language. */
  _wire(root) {
    this._wired = true;
    root.addEventListener("keydown", (e) => dynamisRadioKey(e));
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      if (b.classList.contains("sh")) {
        const sec = b.closest(".sec");
        const open = sec.dataset.open !== "true";
        sec.dataset.open = String(open);
        b.setAttribute("aria-expanded", String(open));
      } else if (b.dataset.k) this._set(b.dataset.k, b.dataset.v);
      else if (b.dataset.b) this._set(b.dataset.b, b.getAttribute("aria-checked") !== "true");
    });
    root.addEventListener("change", (e) => {
      const t = e.target;
      if (t.dataset.s) this._set(t.dataset.s, t.value);
      else if (t.dataset.t) {
        const v = t.value.trim();
        const bad = t.dataset.t === "entity_prefix" && v !== "" && !DYNAMIS_PREFIX.test(v);
        this._flag(t, bad, this._e("ui", "bad_prefix"));
        // An invalid value never reaches the card.
        if (!bad) this._set(t.dataset.t, v);
      } else if (t.dataset.n) {
        const n = this._number(t);
        if (n !== false) this._set(t.dataset.n, n);
      }
    });
  }
}
