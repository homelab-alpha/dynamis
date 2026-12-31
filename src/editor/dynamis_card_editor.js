// The class DynamisCardEditor.

/** Visual editor: collapsible inset-grouped sections with iOS-style rows. */
class DynamisCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._hass = null;
    this._built = false;
    this.attachShadow({ mode: "open" });
  }

  setConfig(config) {
    this._config = { ...config };
    if (!this._built) this._build();
    else this._sync();
  }

  set hass(hass) {
    this._hass = hass;
    // The language is only known once Home Assistant passes `hass`: build the texts again when it differs.
    if (this._built && this._builtLang !== this._lang()) this._build();
    // The country decides which holidays are on by default.
    else if (this._built && this._country !== (hass.config || {}).country) this._sync();
    this._country = (hass.config || {}).country;
    this._applyScheme();
  }

  _applyScheme() {
    const dark = !!(this._hass && this._hass.themes && this._hass.themes.darkMode);
    const tok = this.shadowRoot.getElementById("tok");
    if (tok) tok.textContent = dynamisTokens(dark ? "dark" : "light", true);
  }

  _lang() {
    const h = this._hass;
    const loc =
      (h && ((h.locale && h.locale.language) || h.language)) ||
      (typeof navigator !== "undefined" && navigator.language) ||
      "en";
    return String(loc).toLowerCase().split("-")[0];
  }

  /** Editor text of a group (label, hint, opt, section, ui) in the language of Home Assistant, else English. */
  _e(group, key) {
    const d = DYNAMIS_ED[this._lang()] || DYNAMIS_ED.en;
    return (d[group] && d[group][key]) || DYNAMIS_ED.en[group][key];
  }

  _val(k) {
    const v = this._config[k];
    return v !== undefined ? v : DYNAMIS_DEFAULTS[k];
  }
}
