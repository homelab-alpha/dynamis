// Clicks, keys, and typing. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardInput {
  _onClick(e) {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.k) {
      this._ui[b.dataset.k] = b.dataset.v;
      this._update();
    } else if (b.dataset.act) {
      if (b.dataset.act === "now") this._goTo(this._ymd(new Date()));
      else if (b.dataset.act !== "calendar") this._stepPeriod(b.dataset.act === "back" ? -1 : 1);
      else if (this._cal) this._closeCalendar(true);
      else this._openCalendar();
    } else if (b.dataset.pick) {
      this._pickCalendar(b.dataset.pick);
    } else if (b.dataset.turn) {
      this._turnCalendar(Number(b.dataset.turn));
    } else if (b.dataset.up) {
      this._cal.level = b.dataset.up;
      this._renderCalendar();
    } else if (b.dataset.z) {
      // The reset button hides itself, so the focus goes to the charts.
      if (b.dataset.z === "reset") {
        this._applyZoom(0, 1);
        this._el.main.querySelector("#plot").focus({ preventScroll: true });
      } else this._zoomStep(b.dataset.z === "in" ? 0.5 : 2);
    } else if (b.dataset.e) {
      this._moreInfo(b.dataset.e);
    }
  }

  _onKey(e) {
    if (dynamisRadioKey(e)) return;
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
