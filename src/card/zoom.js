// Zoom of the time axis of the traces, for all charts together. The gestures and the bar are the same as in the history
// of Home Assistant: `ha-chart-zoom-slider`. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardZoom {
  /**
   * The smallest part of the period that can show: six steps, or some seconds when the history still has every state.
   */
  _minZoom() {
    const d = this._drawn;
    if (!d) return 1;
    if (this._hasDetail(d)) return DYNAMIS_DETAIL_LEAST_MS / (d.span.t1 - d.span.t0);
    return Math.min(1, 6 / Math.max(1, d.count));
  }

  /** Sets the window from its start and its width, both as a part of the period. The full width ends the zoom. */
  _applyZoom(a, w) {
    const nw = dynamisClamp(w, this._minZoom(), 1);
    const na = dynamisClamp(a, 0, 1 - nw);
    this._zoom = nw >= 0.9999 ? null : { a: na, b: na + nw };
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

  /** Zooms with a key. A chosen moment comes to the middle, so the zoom reaches every moment. */
  _zoomStep(factor) {
    if (this._at === null || !this._drawn) {
      this._zoomBy(factor);
      return;
    }
    const z = this._zoom || { a: 0, b: 1 };
    const nw = dynamisClamp((z.b - z.a) * factor, this._minZoom(), 1);
    this._applyZoom(this._stepPlace(this._at) - nw / 2, nw);
  }

  /** A double click or a double tap: 30% of the period around that point, and all of it the next time. */
  _zoomToggle(clientX) {
    if (this._zoom) this._applyZoom(0, 1);
    else this._applyZoom(dynamisClamp(this._fraction(clientX), 0, 1) - 0.15, 0.3);
  }

  /** The middle of a step as a part of the period. */
  _stepPlace(i) {
    const { starts, count } = this._drawn;
    return ((starts[i] + starts[i + 1]) / 2 - starts[0]) / (starts[count] - starts[0]);
  }

  /** Moves the window when the step `i` is outside it. */
  _reveal(i) {
    const z = this._zoom;
    if (!z) return;
    const f = this._stepPlace(i);
    if (f < z.a || f > z.b) this._applyZoom(f - (z.b - z.a) / 2, z.b - z.a);
  }

  /** The bar below the charts: the part that shows, with a handle at each end. */
  _zoomHtml() {
    const part = (id, name) =>
      `<div class="${id === "range" ? "zr" : "zh"}" data-zoom="${id}" role="slider" tabindex="0" ` +
      `aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-label="${this._th(name)}">` +
      `${id === "range" ? "" : dynamisIcon("grip")}</div>`;
    return (
      `<div class="zb off"><button type="button" class="zx" data-act="unzoom" aria-label="${this._th("zoom_reset")}" ` +
      `title="${this._th("zoom_reset")}">${dynamisIcon("restore")}</button><div class="zt">` +
      `${part("range", "zoom_range")}${part("start", "zoom_start")}${part("end", "zoom_end")}</div></div>`
    );
  }

  /** The bar shows only while the charts are zoomed, or while it is in use. The keys always reach it. */
  _syncZoom() {
    const bar = this._el.main.querySelector(".zb");
    if (!bar) return;
    const z = this._zoom || { a: 0, b: 1 };
    const active = this.shadowRoot.activeElement;
    const held = this._grip || (active && bar.contains(active) && active.matches(":focus-visible"));
    bar.classList.toggle("off", !this._zoom && !held);
    bar.querySelector(".zx").disabled = !this._zoom;
    const room = `(100% - ${DYNAMIS_ZOOM_PX}px)`;
    const percent = (v) => `${this._num(v * 100, (v * 100) % 1 ? 1 : 0)} %`;
    const both = `${percent(z.a)} – ${percent(z.b)}`;
    for (const [id, left, now, text] of [
      ["range", `calc(${room} * ${z.a})`, z.a, both],
      ["start", `calc(${room} * ${z.a})`, z.a, percent(z.a)],
      ["end", `calc(${room} * ${z.b} + ${DYNAMIS_ZOOM_PX - 24}px)`, z.b, percent(z.b)],
    ]) {
      const el = bar.querySelector(`[data-zoom="${id}"]`);
      el.style.left = left;
      if (id === "range") el.style.width = `calc(${room} * ${z.b - z.a} + ${DYNAMIS_ZOOM_PX}px)`;
      el.setAttribute("aria-valuenow", Math.round(now * 100));
      el.setAttribute("aria-valuetext", text);
    }
  }

  /** Moves the part that shows, or one end of it, by a part of the period. */
  _moveZoom(id, { a, b }, by) {
    const least = this._minZoom();
    if (id === "range") this._applyZoom(a + dynamisClamp(by, -a, 1 - b), b - a);
    else if (id === "start") {
      const next = dynamisClamp(a + by, 0, Math.max(0, b - least));
      this._applyZoom(next, b - next);
    } else {
      this._applyZoom(a, dynamisClamp(b + by, Math.min(1, a + least), 1) - a);
    }
  }

  /** The room of the bar in which its middle can move, in pixels. */
  _barRoom() {
    return Math.max(1, this._el.main.querySelector(".zt").getBoundingClientRect().width - DYNAMIS_ZOOM_PX);
  }

  /** A press on the bar: drag a handle or the part between them. Next to it, the part comes to that place. */
  _barDown(e) {
    const track = e.target.closest(".zt");
    if (!track || e.button !== 0 || !e.isPrimary) return false;
    const part = e.target.closest("[data-zoom]");
    const last = this._barTap;
    this._barTap = null;
    if (last && e.timeStamp - last.time < 300 && Math.abs(e.clientX - last.x) < 24) {
      // A double tap on the bar shows the full period again.
      this._grip = null;
      this._applyZoom(0, 1);
      return true;
    }
    const now = this._zoom || { a: 0, b: 1 };
    this._grip = { id: part ? part.dataset.zoom : "range", x: e.clientX, from: now, moved: false };
    if (!part) {
      const x = (e.clientX - track.getBoundingClientRect().left - DYNAMIS_ZOOM_PX / 2) / this._barRoom();
      this._moveZoom("range", now, x - (now.a + now.b) / 2);
      this._grip.from = this._zoom || now;
    }
    try {
      track.setPointerCapture(e.pointerId);
    } catch (err) {
      // The pointer is already gone.
    }
    return true;
  }

  _barMove(e) {
    const g = this._grip;
    if (!g) return false;
    if (!e.buttons) {
      this._grip = null;
      return true;
    }
    if (Math.abs(e.clientX - g.x) > 4) g.moved = true;
    if (g.moved) this._moveZoom(g.id, g.from, (e.clientX - g.x) / this._barRoom());
    return true;
  }

  _barUp(e, cancelled) {
    if (!this._grip) return false;
    if (!cancelled && !this._grip.moved) this._barTap = { time: e.timeStamp, x: e.clientX };
    this._grip = null;
    this._syncZoom();
    return true;
  }

  /** The keys on the bar: the arrows move a tenth of the part that shows, Home and End go to the ends. */
  _barKey(e) {
    const el = e.target.closest("[data-zoom]");
    if (!el) return false;
    const z = this._zoom || { a: 0, b: 1 };
    const w = z.b - z.a;
    const id = el.dataset.zoom;
    const back = e.key === "ArrowLeft" || e.key === "ArrowDown";
    // A ninth of a part that shrank undoes a tenth of the part before.
    const step = id !== "range" && (id === "start") === back ? w / 9 : w / 10;
    const by = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, Home: -1, End: 1 }[e.key];
    if (by === undefined) return false;
    e.preventDefault();
    this._moveZoom(id, z, by);
    return true;
  }
}
