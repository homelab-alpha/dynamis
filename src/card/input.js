// Clicks and typing. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardInput {
  _onClick(e) {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.k) {
      this._ui[b.dataset.k] = b.dataset.v;
      this._update();
    } else if (b.dataset.e) {
      this._moreInfo(b.dataset.e);
    }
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
