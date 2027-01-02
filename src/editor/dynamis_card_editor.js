// The class DynamisCardEditor.

/** Visual editor: a menu with pages, a search field for every option, and small groups of rows on each page. */
class DynamisCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._hass = null;
    this._built = false;
    /** The page that is open, or an empty text for the menu. */
    this._page = "";
    this._find = "";
    /** The fields with a value that is not allowed: what the user typed, and the message. */
    this._bad = {};
    /** The sensors of inverters for which the user wants to type a name. */
    this._ownNames = new Set();
    this.attachShadow({ mode: "open" });
  }

  setConfig(config) {
    this._config = { ...config };
    if (!this._built) this._build();
    else this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const { country } = hass.config || {};
    // The language is only known once Home Assistant passes `hass`, and the country decides which holidays are on.
    const list = ["weather", "power", "voltage"].flatMap((pick) => this._entities(pick)).join();
    const same = this._builtLang === this._lang() && this._country === country && this._entityList === list;
    [this._country, this._entityList] = [country, list];
    if (this._built && !same) this._render();
    this._applyScheme();
  }

  _applyScheme() {
    const dark = !!(this._hass && this._hass.themes && this._hass.themes.darkMode);
    const tok = this.shadowRoot.getElementById("tok");
    const text = dynamisTokens(dark ? "dark" : "light", true);
    if (tok && tok.textContent !== text) tok.textContent = text;
  }

  _lang() {
    const h = this._hass;
    const loc =
      (h && ((h.locale && h.locale.language) || h.language)) ||
      (typeof navigator !== "undefined" && navigator.language) ||
      "en";
    return String(loc).toLowerCase().split("-")[0];
  }

  /** Editor text of a group (label, hint, opt, page, group, ui) in the language of Home Assistant, else English. */
  _e(group, key) {
    const d = DYNAMIS_ED[this._lang()] || DYNAMIS_ED.en;
    return (d[group] && d[group][key]) || DYNAMIS_ED.en[group][key];
  }

  _val(k) {
    const v = this._config[k];
    return v !== undefined ? v : DYNAMIS_DEFAULTS[k];
  }
}
