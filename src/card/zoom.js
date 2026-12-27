// Zoom of the time axis of the traces, for all charts together. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardZoom {
  /** Whether zoom is on for the device in use: touchscreens use `zoom_touch`, others `zoom_desktop`. */
  _zoomOn() {
    return !!this._config[this._coarse() ? "zoom_touch" : "zoom_desktop"];
  }

  /** The smallest part of the period that can show: six steps. */
  _minZoom() {
    return Math.min(1, 6 / Math.max(1, this._drawn ? this._drawn.count : 1));
  }

  /** Sets the window from its start and its width, both as a part of the period. The full width ends the zoom. */
  _applyZoom(a, w) {
    const nw = dynamisClamp(w, this._minZoom(), 1);
    const na = dynamisClamp(a, 0, 1 - nw);
    this._zoom = nw >= 0.999 ? null : { a: na, b: na + nw };
    if (this._zoomRaf) return;
    this._zoomRaf = requestAnimationFrame(() => {
      this._zoomRaf = 0;
      this._drawTraces();
    });
  }

  /** Zooms by a factor, below 1 zooms in, around a point of the window from 0 to 1. */
  _zoomBy(factor, focus = 0.5) {
    const z = this._zoom || { a: 0, b: 1 };
    const w = z.b - z.a;
    const nw = dynamisClamp(w * factor, this._minZoom(), 1);
    this._applyZoom(z.a + focus * (w - nw), nw);
  }

  /** Zooms with a button or a key. A chosen moment comes to the middle, so the zoom reaches every moment. */
  _zoomStep(factor) {
    if (this._at === null || !this._drawn) {
      this._zoomBy(factor);
      return;
    }
    const z = this._zoom || { a: 0, b: 1 };
    const nw = dynamisClamp((z.b - z.a) * factor, this._minZoom(), 1);
    this._applyZoom((this._at + 0.5) / this._drawn.count - nw / 2, nw);
  }

  /** Moves the window when the step `i` is outside it. */
  _reveal(i) {
    const z = this._zoom;
    if (!z) return;
    const f = (i + 0.5) / this._drawn.count;
    if (f < z.a || f > z.b) this._applyZoom(f - (z.b - z.a) / 2, z.b - z.a);
  }

  _zoomHtml() {
    if (!this._zoomOn() || !this._config[this._coarse() ? "zoom_buttons_touch" : "zoom_buttons_desktop"]) return "";
    const b = (id, icon) =>
      `<button type="button" data-z="${id}" aria-label="${this._th(`zoom_${id}`)}" ` +
      `title="${this._th(`zoom_${id}`)}">${dynamisIcon(icon)}</button>`;
    return (
      `<div class="zm" role="group" aria-label="${this._th("zoom")}">` +
      `${b("reset", "fit")}${b("out", "minus")}${b("in", "plus")}</div>`
    );
  }

  _syncZoom() {
    const zm = this._el.main.querySelector(".zm");
    if (!zm) return;
    const z = this._zoom;
    zm.classList.toggle("on", !!z);
    zm.querySelector('[data-z="reset"]').hidden = !z;
    zm.querySelector('[data-z="out"]').disabled = !z;
    zm.querySelector('[data-z="in"]').disabled = !!z && z.b - z.a <= this._minZoom() + 1e-6;
  }
}
