// Registers the card and the editor with Home Assistant and logs the version.

if (!customElements.get("dynamis-card")) {
  customElements.define("dynamis-card", DynamisCard);
}
if (!customElements.get("dynamis-card-editor")) {
  customElements.define("dynamis-card-editor", DynamisCardEditor);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === "dynamis-card")) {
  window.customCards.push({
    type: "dynamis-card",
    name: "Dynamis",
    description: "Charge, power, battery packs, and solar inputs of an Indevolt home battery.",
    preview: true,
    documentationURL: "https://github.com/homelab-alpha/dynamis",
  });
}

console.info(`%c DYNAMIS-CARD %c v${DYNAMIS_VERSION} `, "color:white;background:#1b7a34", "");
