// Pointer, wheel, and keys on the traces, the same as on the charts of Home Assistant. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardGestures {
  /** The place of the pointer in the charts, from 0 to 1. */
  _fraction(clientX) {
    const svg = this._el.main.querySelector("svg.c");
    const r = svg.getBoundingClientRect();
    return ((clientX - r.left) * (this._geo.W / (r.width || 1)) - this._geo.ml) / this._geo.pw;
  }

  /** The pointer is on the charts, and not on a zoom bar. */
  _onPlot(e) {
    return !!e.target.closest(".plot") && !e.target.closest(".zb");
  }

  /** The step of a chart under the pointer, or null outside the charts and where there is no data yet. */
  _stepAt(n, clientX, clamp) {
    const d = this._drawn;
    let f = this._fraction(clientX);
    if (!clamp && (f < -0.01 || f > 1.01)) return null;
    f = dynamisClamp(f, 0, 1);
    const { v0, v1 } = this._geo.charts[n];
    return d.last < 0 ? null : dynamisClamp(this._stepOf(d.starts, v0 + f * (v1 - v0)), 0, d.last);
  }

  /** The chart at the height of the pointer: its number. */
  _chartAt(e) {
    const all = [...this._el.main.querySelectorAll(".tc")];
    const n = all.findIndex((el) => e.clientY <= el.getBoundingClientRect().bottom);
    return n < 0 ? all.length - 1 : n;
  }

  /** Remembers the chart and the height of the pointer, for the callout. A gesture stays with the chart it began on. */
  _hover(e, n = this._chartAt(e)) {
    const plot = this._el.main.querySelector("#plot").getBoundingClientRect();
    this._over = { n, id: this._series[n].id, y: e.clientY - plot.top, touch: e.pointerType !== "mouse" };
    return this._over;
  }

  _onDown(e) {
    if (this._barDown(e)) return;
    const plot = e.target.closest(".plot");
    if (!this._onPlot(e) || !this._geo || (e.pointerType === "mouse" && (e.button !== 0 || e.ctrlKey))) return;
    if (e.pointerType === "mouse" || !this._touch.size) this._hover(e);
    const { n, id } = this._over;
    try {
      plot.setPointerCapture(e.pointerId);
    } catch (err) {
      // The pointer is already gone.
    }
    if (e.pointerType === "mouse") {
      this._drag = { n, id, x: e.clientX, f: dynamisClamp(this._fraction(e.clientX), 0, 1), moved: false };
      return;
    }
    this._touch.set(e.pointerId, e.clientX);
    if (this._touch.size === 2) {
      // Two fingers: the moments under them stay under them.
      this._tap = null;
      this._choose(null);
      this._pinch = { id, at: this._fingers().map((x) => this._place(id, x)) };
    } else if (this._touch.size === 1) {
      const i = this._stepAt(n, e.clientX);
      this._tap = { id: e.pointerId, n, x: e.clientX, y: e.clientY, i, was: this._pin, moved: false };
      if (i !== null) this._choose(i, false);
    }
  }

  /** The two fingers from left to right, as places in the charts. */
  _fingers() {
    return [...this._touch.values()].slice(0, 2).sort((a, b) => a - b);
  }

  /** A place of the pointer as a part of the whole period. */
  _place(id, clientX) {
    const z = this._zoomOf(id);
    return z.a + this._fraction(clientX) * (z.b - z.a);
  }

  _pinchTo() {
    const [f, g] = this._fingers().map((x) => this._fraction(x));
    const { id } = this._pinch;
    const [a, b] = this._pinch.at;
    if (g - f < 0.02 || b - a <= 0) return;
    const w = dynamisClamp((b - a) / (g - f), this._minZoom(), 1);
    this._applyZoom(id, (a + b) / 2 - ((f + g) / 2) * w, w);
  }

  _onMove(e) {
    if (this._barMove(e)) return;
    if (!this._geo) return;
    if (!this._onPlot(e)) {
      this._onLeave(e);
      return;
    }
    if (e.pointerType === "mouse") {
      const g = this._drag;
      if (g && e.buttons & 1) {
        if (!g.moved && Math.abs(e.clientX - g.x) < DYNAMIS_DRAG_PX) return;
        if (!g.moved) this._choose(null);
        g.moved = true;
        g.to = dynamisClamp(this._fraction(e.clientX), 0, 1);
        this._showSelection(g);
        return;
      }
      if (g) this._endDrag();
      if (this._pin !== null) return;
      const i = this._stepAt(this._hover(e).n, e.clientX);
      if (i !== null || this._at !== null) this._choose(i, false);
      return;
    }
    if (!this._touch.has(e.pointerId)) return;
    this._touch.set(e.pointerId, e.clientX);
    if (this._pinch) {
      if (this._touch.size >= 2) this._pinchTo();
      return;
    }
    const t = this._tap;
    if (!t || t.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 6) t.moved = true;
    this._hover(e, t.n);
    const i = this._stepAt(t.n, e.clientX, true);
    if (i !== null) this._choose(i, false);
  }

  /** The part that the mouse selects in a chart; without `g` it goes away. */
  _showSelection(g) {
    const { ml, pw } = this._geo;
    this._el.main.querySelectorAll("svg.c .sel").forEach((el, n) => {
      const [a, b] = g && g.n === n ? [g.f, g.to].sort((x, y) => x - y) : [0, 0];
      el.setAttribute("x", (ml + a * pw).toFixed(1));
      el.setAttribute("width", ((b - a) * pw).toFixed(1));
    });
  }

  _endDrag() {
    this._drag = null;
    this._showSelection(null);
  }

  /**
   * Mouse: a drag zooms to the part that it selects, a click keeps the moment and the next click lets it go. Touch: a
   * tap keeps the moment, a drag lets it go, and a double tap zooms.
   */
  _onUp(e, cancelled) {
    if (this._barUp(e, cancelled)) return;
    if (e.pointerType === "mouse") {
      const g = this._drag;
      if (!g) return;
      this._endDrag();
      if (cancelled) return;
      if (g.moved) {
        const z = this._zoomOf(g.id);
        const [a, b] = [g.f, g.to].sort((x, y) => x - y);
        if ((b - a) * this._geo.pw >= DYNAMIS_DRAG_PX) {
          this._applyZoom(g.id, z.a + a * (z.b - z.a), (b - a) * (z.b - z.a));
        }
        return;
      }
      const i = this._stepAt(g.n, e.clientX);
      if (i !== null) this._choose(this._pin === i ? null : i, this._pin !== i);
      return;
    }
    if (!this._touch.delete(e.pointerId)) return;
    if (this._pinch) {
      if (!this._touch.size) this._pinch = null;
      return;
    }
    const t = this._tap;
    if (!t || t.id !== e.pointerId) return;
    this._tap = null;
    const last = this._lastTap;
    this._lastTap = null;
    if (!cancelled && !t.moved) {
      const now = e.timeStamp;
      if (last && last.n === t.n && now - last.now < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 32) {
        this._choose(null);
        this._zoomToggle(this._series[t.n].id, e.clientX);
        return;
      }
      this._lastTap = { now, n: t.n, x: e.clientX, y: e.clientY };
    }
    if (cancelled || t.moved || t.i === null || t.was === t.i) this._choose(null);
    else this._choose(t.i, true);
  }

  _onLeave(e) {
    if (e.pointerType === "mouse" && this._pin === null && this._at !== null && this._drawn) this._choose(null);
  }

  _onDouble(e) {
    // Touch has its own double tap, because not every browser sends this event.
    if (!this._geo || !this._onPlot(e) || this._coarse()) return;
    this._choose(null);
    this._zoomToggle(this._series[this._chartAt(e)].id, e.clientX);
  }

  /**
   * Ctrl or Cmd with the wheel, and a pinch on a trackpad, zoom. Sideways, or with Shift, the zoomed part moves.
   * Everything else scrolls the page.
   */
  _onWheel(e) {
    if (!this._geo || !this._onPlot(e)) return;
    const { id } = this._series[this._chartAt(e)];
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const z = this._zooms[id];
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      // A pinch on a trackpad sends small steps, a wheel large ones.
      const dy = dynamisClamp(e.deltaY * unit, -60, 60);
      this._zoomBy(id, Math.exp(dy * 0.008), dynamisClamp(this._fraction(e.clientX), 0, 1));
      return;
    }
    const by = (e.shiftKey ? e.deltaX || e.deltaY : e.deltaX) * unit;
    if (!z || !by || (!e.shiftKey && Math.abs(e.deltaX) < Math.abs(e.deltaY))) return;
    e.preventDefault();
    this._applyZoom(id, z.a + (by / this._geo.pw) * (z.b - z.a), z.b - z.a);
  }

  /** The keys on a chart: arrows, Page, Home, and End choose a moment; + - 0 zoom that chart. */
  _plotKey(e) {
    const d = this._drawn;
    const id = e.target.dataset.chart;
    if (!id || !d || e.ctrlKey || e.metaKey || e.altKey) return;
    if (["+", "=", "-", "_", "0"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "0") this._applyZoom(id, 0, 1);
      else this._zoomStep(id, e.key === "+" || e.key === "=" ? 0.5 : 2);
      return;
    }
    if (e.key === "Escape") {
      this._choose(null);
      return;
    }
    if (d.last < 0) return;
    const from = this._at === null ? d.last : this._at;
    const page = { "5min": 12, "15min": 4, hour: d.span.days === 1 ? 6 : 24, day: 7, week: 4, month: 3 }[d.res];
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
    this._over = { n: this._series.findIndex((c) => c.id === id), id };
    this._reveal(id, i);
    this._choose(i, true, true);
  }
}
