// Pointer, wheel, and keys on the traces. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardGestures {
  /** The place of the pointer in the charts, from 0 to 1. */
  _fraction(clientX) {
    const svg = this._el.main.querySelector("svg.c");
    const r = svg.getBoundingClientRect();
    return ((clientX - r.left) * (this._geo.W / (r.width || 1)) - this._geo.ml) / this._geo.pw;
  }

  /** The step under the pointer, or null outside the charts and where there is no data yet. */
  _stepAt(clientX, clamp) {
    const d = this._drawn;
    let f = this._fraction(clientX);
    if (!clamp && (f < -0.01 || f > 1.01)) return null;
    f = dynamisClamp(f, 0, 1);
    const { v0, v1 } = this._geo;
    const i = Math.floor((v0 + f * (v1 - v0) - d.span.t0) / d.step);
    return d.last < 0 ? null : dynamisClamp(i, 0, d.last);
  }

  _onDown(e) {
    const plot = e.target.closest(".plot");
    if (!plot || !this._geo || (e.pointerType === "mouse" && e.button !== 0)) return;
    const mouse = e.pointerType === "mouse";
    const i = this._stepAt(e.clientX);
    if (mouse) {
      // A click keeps the moment, a click on the same moment lets it go. A drag moves a zoomed period.
      if (this._zoom && this._zoomOn()) this._drag = { x: e.clientX, z: this._zoom, moved: false };
      if (i !== null) this._choose(this._pin === i ? null : i, this._pin !== i);
      return;
    }
    this._touch.set(e.pointerId, e.clientX);
    try {
      plot.setPointerCapture(e.pointerId);
    } catch (err) {
      // The pointer is already gone.
    }
    if (this._touch.size === 2 && this._zoomOn()) {
      this._tap = null;
      this._drag = { x: this._middle(), z: this._zoom, moved: true };
      this._choose(null);
    } else if (this._touch.size === 1) {
      this._tap = { id: e.pointerId, x: e.clientX, y: e.clientY, i, was: this._pin, moved: false };
      if (i !== null) this._choose(i, false);
    }
  }

  /** The middle between two fingers. */
  _middle() {
    const all = [...this._touch.values()];
    return all.reduce((a, b) => a + b, 0) / all.length;
  }

  _panTo(x) {
    const { z } = this._drag;
    const w = z.b - z.a;
    const width = this._el.main.querySelector("svg.c").getBoundingClientRect().width || 1;
    this._applyZoom(z.a - ((x - this._drag.x) / (width * (this._geo.pw / this._geo.W))) * w, w);
  }

  _onMove(e) {
    if (!this._geo || !e.target.closest(".plot")) return;
    if (e.pointerType === "mouse") {
      const g = this._drag;
      if (g && e.buttons & 1) {
        if (!g.moved && Math.abs(e.clientX - g.x) < 5) return;
        if (!g.moved) this._choose(null);
        g.moved = true;
        this._panTo(e.clientX);
        return;
      }
      this._drag = null;
      if (this._pin !== null) return;
      const i = this._stepAt(e.clientX);
      if (i !== this._at) this._choose(i, false);
      return;
    }
    if (!this._touch.has(e.pointerId)) return;
    this._touch.set(e.pointerId, e.clientX);
    if (this._drag) {
      if (this._drag.z && this._touch.size === 2) this._panTo(this._middle());
      return;
    }
    const t = this._tap;
    if (!t || t.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 6) t.moved = true;
    const i = this._stepAt(e.clientX, true);
    if (i !== null) this._choose(i, false);
  }

  /** A tap keeps the moment, a drag lets it go. With zoom, a double tap zooms in, and out again. */
  _onUp(e, cancelled) {
    if (e.pointerType === "mouse") {
      this._drag = null;
      return;
    }
    if (!this._touch.delete(e.pointerId)) return;
    if (this._drag) {
      if (!this._touch.size) this._drag = null;
      return;
    }
    const t = this._tap;
    if (!t || t.id !== e.pointerId) return;
    this._tap = null;
    const last = this._lastTap;
    if (!cancelled && !t.moved && this._zoomOn()) {
      const now = e.timeStamp;
      this._lastTap = { now, x: e.clientX, y: e.clientY };
      if (last && now - last.now < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 32) {
        this._lastTap = null;
        this._choose(null);
        if (this._zoom) this._applyZoom(0, 1);
        else this._zoomBy(0.25, dynamisClamp(this._fraction(e.clientX), 0, 1));
        return;
      }
    }
    if (cancelled || t.moved || t.i === null || t.was === t.i) this._choose(null);
    else this._choose(t.i, true);
  }

  _onLeave(e) {
    if (e.pointerType === "mouse" && this._pin === null && this._at !== null && this._drawn) this._choose(null);
  }

  /** The wheel zooms, a trackpad moves sideways. Without zoom the page scrolls as usual. */
  _onWheel(e) {
    if (!this._geo || !e.target.closest(".plot") || !this._config.zoom_desktop) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const [dx, dy] = [e.deltaX * unit, e.deltaY * unit];
    const z = this._zoom;
    if (z && Math.abs(dx) > Math.abs(dy) && !e.ctrlKey) {
      e.preventDefault();
      this._applyZoom(z.a + (dx / this._geo.pw) * (z.b - z.a), z.b - z.a);
      return;
    }
    const factor = Math.exp(dy * (e.ctrlKey ? 0.01 : 0.0015));
    if (!z && factor >= 1) return;
    e.preventDefault();
    this._zoomBy(factor, dynamisClamp(this._fraction(e.clientX), 0, 1));
  }

  /** The keys on the charts: arrows, Page, Home, and End choose a moment; + - 0 zoom. */
  _plotKey(e) {
    const d = this._drawn;
    if (e.target.id !== "plot" || !d || e.ctrlKey || e.metaKey || e.altKey) return;
    if (this._zoomOn() && ["+", "=", "-", "_", "0"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "0") this._applyZoom(0, 1);
      else this._zoomStep(e.key === "+" || e.key === "=" ? 0.5 : 2);
      return;
    }
    if (e.key === "Escape") {
      this._choose(null);
      return;
    }
    if (d.last < 0) return;
    const from = this._at === null ? d.last : this._at;
    const hour = Math.max(1, Math.round(DYNAMIS_HOUR_MS / d.step));
    const page = hour === 1 ? 24 : hour;
    const to = {
      ArrowRight: from + 1,
      ArrowUp: from + 1,
      ArrowLeft: from - 1,
      ArrowDown: from - 1,
      PageDown: from + page,
      PageUp: from - page,
      Home: 0,
      End: d.last,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    // The first key shows the latest moment, so nothing is skipped.
    const i = this._at === null && e.key.startsWith("Arrow") ? from : dynamisClamp(to, 0, d.last);
    this._reveal(i);
    this._choose(i, true, true);
  }
}
