// Zoom of the time axis of the traces, for every chart on its own. The gestures and the bar are the same as in the history
// of Home Assistant: `ha-chart-zoom-slider`. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardZoom {
  /** The smallest part of the period that can show: six steps. */
  _minZoom() {
    return Math.min(1, 6 / Math.max(1, this._drawn ? this._drawn.count : 1));
  }

  /** The part of the period that a chart shows. */
  _zoomOf(id) {
    return this._zooms[id] || { a: 0, b: 1 };
  }

  /** Sets the window of a chart from its start and its width, as parts of the period. The full width ends the zoom. */
  _applyZoom(id, a, w) {
    const nw = dynamisClamp(w, this._minZoom(), 1);
    const na = dynamisClamp(a, 0, 1 - nw);
    if (nw >= 0.9999) delete this._zooms[id];
    else this._zooms[id] = { a: na, b: na + nw };
    if (this._zoomRaf) return;
    this._zoomRaf = requestAnimationFrame(() => {
      this._zoomRaf = 0;
      this._drawTraces();
    });
  }

  /** Zooms by a factor, below 1 zooms in, around a point of the window from 0 to 1. */
  _zoomBy(id, factor, focus = 0.5) {
    const z = this._zoomOf(id);
    const w = z.b - z.a;
    const nw = dynamisClamp(w * factor, this._minZoom(), 1);
    this._applyZoom(id, z.a + focus * (w - nw), nw);
  }

  /** Zooms with a key. A chosen moment comes to the middle, so the zoom reaches every moment. */
  _zoomStep(id, factor) {
    if (this._at === null || !this._drawn) {
      this._zoomBy(id, factor);
      return;
    }
    const z = this._zoomOf(id);
    const nw = dynamisClamp((z.b - z.a) * factor, this._minZoom(), 1);
    this._applyZoom(id, this._stepPlace(this._at) - nw / 2, nw);
  }

  /** A double click or a double tap: 30% of the period around that point, and all of it the next time. */
  _zoomToggle(id, clientX) {
    if (this._zooms[id]) this._applyZoom(id, 0, 1);
    else this._applyZoom(id, dynamisClamp(this._fraction(clientX), 0, 1) - 0.15, 0.3);
  }

  /** The middle of a step as a part of the period. */
  _stepPlace(i) {
    const { starts, count } = this._drawn;
    return ((starts[i] + starts[i + 1]) / 2 - starts[0]) / (starts[count] - starts[0]);
  }

  /** Moves the window when the step `i` is outside it. */
  _reveal(id, i) {
    const z = this._zooms[id];
    if (!z) return;
    const f = this._stepPlace(i);
    if (f < z.a || f > z.b) this._applyZoom(id, f - (z.b - z.a) / 2, z.b - z.a);
  }

  /** The bar below a chart: the part that shows, with a handle at each end. */
  _zoomHtml(id, title) {
    const part = (name, text) =>
      `<div class="${name === "range" ? "zr" : "zh"}" data-zoom="${name}" role="slider" tabindex="0" ` +
      `aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-label="${title}: ${this._th(text)}">` +
      `${name === "range" ? "" : dynamisIcon("grip")}</div>`;
    const reset = this._th("zoom_reset");
    return (
      `<div class="zb off" data-bar="${id}"><button type="button" class="zx" data-act="unzoom" ` +
      `aria-label="${title}: ${reset}" title="${reset}">${dynamisIcon("restore")}</button><div class="zt">` +
      `${part("range", "zoom_range")}${part("start", "zoom_start")}${part("end", "zoom_end")}</div></div>`
    );
  }

  /** The bar of a chart shows only while that chart is zoomed, or while the bar is in use. */
  _syncZoom() {
    for (const bar of this._el.main.querySelectorAll(".zb")) this._syncBar(bar);
  }

  _syncBar(bar) {
    const id = bar.dataset.bar;
    const z = this._zoomOf(id);
    const zoomed = !!this._zooms[id];
    const active = this.shadowRoot.activeElement;
    const held =
      (this._grip && this._grip.id === id) || (active && bar.contains(active) && active.matches(":focus-visible"));
    bar.classList.toggle("off", !zoomed && !held);
    bar.querySelector(".zx").disabled = !zoomed;
    const room = `(100% - ${DYNAMIS_ZOOM_PX}px)`;
    const percent = (v) => `${this._num(v * 100, (v * 100) % 1 ? 1 : 0)} %`;
    const both = `${percent(z.a)} – ${percent(z.b)}`;
    for (const [part, left, now, text] of [
      ["range", `calc(${room} * ${z.a})`, z.a, both],
      ["start", `calc(${room} * ${z.a})`, z.a, percent(z.a)],
      ["end", `calc(${room} * ${z.b} + ${DYNAMIS_ZOOM_PX - 24}px)`, z.b, percent(z.b)],
    ]) {
      const el = bar.querySelector(`[data-zoom="${part}"]`);
      el.style.left = left;
      if (part === "range") el.style.width = `calc(${room} * ${z.b - z.a} + ${DYNAMIS_ZOOM_PX}px)`;
      el.setAttribute("aria-valuenow", Math.round(now * 100));
      el.setAttribute("aria-valuetext", text);
    }
  }

  /** Moves the part that shows, or one end of it, by a part of the period. */
  _moveZoom(id, part, { a, b }, by) {
    const least = this._minZoom();
    if (part === "range") this._applyZoom(id, a + dynamisClamp(by, -a, 1 - b), b - a);
    else if (part === "start") {
      const next = dynamisClamp(a + by, 0, Math.max(0, b - least));
      this._applyZoom(id, next, b - next);
    } else {
      this._applyZoom(id, a, dynamisClamp(b + by, Math.min(1, a + least), 1) - a);
    }
  }

  /** The room of the bar in which its middle can move, in pixels. */
  _barRoom(track) {
    return Math.max(1, track.getBoundingClientRect().width - DYNAMIS_ZOOM_PX);
  }

  /** A press on the bar: drag a handle or the part between them. Next to it, the part comes to that place. */
  _barDown(e) {
    const track = e.target.closest(".zt");
    if (!track || e.button !== 0 || !e.isPrimary) return false;
    const id = track.closest(".zb").dataset.bar;
    const part = e.target.closest("[data-zoom]");
    const last = this._barTap;
    this._barTap = null;
    if (last && last.id === id && e.timeStamp - last.time < 300 && Math.abs(e.clientX - last.x) < 24) {
      // A double tap on the bar shows the full period again.
      this._grip = null;
      this._applyZoom(id, 0, 1);
      return true;
    }
    const now = this._zoomOf(id);
    this._grip = { id, track, part: part ? part.dataset.zoom : "range", x: e.clientX, from: now, moved: false };
    if (!part) {
      const x = (e.clientX - track.getBoundingClientRect().left - DYNAMIS_ZOOM_PX / 2) / this._barRoom(track);
      this._moveZoom(id, "range", now, x - (now.a + now.b) / 2);
      this._grip.from = this._zooms[id] || now;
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
    if (g.moved) this._moveZoom(g.id, g.part, g.from, (e.clientX - g.x) / this._barRoom(g.track));
    return true;
  }

  _barUp(e, cancelled) {
    if (!this._grip) return false;
    if (!cancelled && !this._grip.moved) this._barTap = { id: this._grip.id, time: e.timeStamp, x: e.clientX };
    this._grip = null;
    this._syncZoom();
    return true;
  }

  /** The keys on the bar: the arrows move a tenth of the part that shows, Home and End go to the ends. */
  _barKey(e) {
    const el = e.target.closest("[data-zoom]");
    if (!el) return false;
    const id = el.closest(".zb").dataset.bar;
    const z = this._zoomOf(id);
    const w = z.b - z.a;
    const part = el.dataset.zoom;
    const back = e.key === "ArrowLeft" || e.key === "ArrowDown";
    // A ninth of a part that shrank undoes a tenth of the part before.
    const step = part !== "range" && (part === "start") === back ? w / 9 : w / 10;
    const by = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, Home: -1, End: 1 }[e.key];
    if (by === undefined) return false;
    e.preventDefault();
    this._moveZoom(id, part, z, by);
    return true;
  }
}
