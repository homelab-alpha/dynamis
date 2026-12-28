// Clicks, keys, and typing. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardInput {
  _onClick(e) {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.k) {
      this._ui[b.dataset.k] = b.dataset.v;
      this._update();
    } else if (b.dataset.act) {
      this._act(b.dataset.act, b);
    } else if (b.dataset.period) {
      this._closeCalendar(true);
      this._choosePeriod(b.dataset.period);
    } else if (b.dataset.pick) {
      this._pickCalendar(b.dataset.pick);
    } else if (b.dataset.turn) {
      this._turnCalendar(Number(b.dataset.turn));
    } else if (b.dataset.up) {
      this._cal.level = b.dataset.up;
      this._renderCalendar();
    } else if (b.dataset.e) {
      this._moreInfo(b.dataset.e);
    }
  }

  /** The buttons of the traces. */
  _act(name, el) {
    if (name === "now") this._choosePeriod("day");
    else if (name === "back" || name === "forward") this._stepPeriod(name === "back" ? -1 : 1);
    else if (name === "unzoom") {
      const { bar } = el.closest(".zb").dataset;
      this._applyZoom(bar, 0, 1);
      // The bar hides, so the focus goes to its chart.
      this._el.main.querySelector(`[data-chart="${bar}"]`).focus({ preventScroll: true });
    } else if (this._cal) this._closeCalendar(true);
    else this._openCalendar();
  }

  _onKey(e) {
    if (dynamisRadioKey(e) || this._barKey(e)) return;
    if (e.key === "Escape" && this._cal) {
      e.preventDefault();
      e.stopPropagation();
      this._closeCalendar(true);
      return;
    }
    this._plotKey(e);
  }

  /** Opens the Home Assistant dialog of a sensor, with its history. */
  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  _onInput(e) {
    if (e.target.id !== "flt") return;
    this._filter = e.target.value;
    this._update();
  }
}
