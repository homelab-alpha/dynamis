// Clicks, keys, and typing. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardInput {
  _onClick(e) {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.k === "period") {
      this._closeCalendar();
      this._choosePeriod(b.dataset.v);
    } else if (b.dataset.jump) this._jump(b.dataset.jump);
    else if (b.dataset.part) this._openPart(b.dataset.part);
    else if (b.dataset.show) this._toggleChart(b.dataset.show);
    else if (b.dataset.pack) this._togglePack(Number(b.dataset.pack));
    else if (b.dataset.k) {
      this._ui[b.dataset.k] = b.dataset.v;
      // Another list has other states.
      if (["api_model", "api_tab", "api_keys"].includes(b.dataset.k)) this._ui.api_show = "all";
      this._update();
    } else if (b.dataset.act) {
      this._act(b.dataset.act);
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
    } else if (b.dataset.go) {
      this._openChart(b.dataset.go);
    } else if (b.dataset.e) {
      this._moreInfo(b.dataset.e);
    }
  }

  /** The buttons of the traces. */
  _act(name) {
    if (name === "back" || name === "forward") this._stepPeriod(name === "back" ? -1 : 1);
    else if (name === "unzoom") {
      this._applyZoom(0, 1);
      // The bar hides, so the focus goes to the charts.
      const first = this._el.main.querySelector(".cv");
      if (first) first.focus({ preventScroll: true });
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
