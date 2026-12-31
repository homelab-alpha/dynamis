// The view Help: the words and the colors of the card in plain language. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardHelp {
  /** The tables of the tab, or the text that nothing matches the filter. */
  _helpHtml() {
    const body = DYNAMIS_HELP.map((column) => column.map(([title, rows]) => this._helpTable(title, rows)).join(""));
    body[1] += this._helpConfirmed() + this._helpCodes();
    return `<div class="help" id="help"><p class="an">${this._th("x_note")}</p>` + `${this._columns(body)}</div>`;
  }

  /** The keys that are correct, although the documentation has a second key or does not have them. */
  _helpConfirmed() {
    const rows = DYNAMIS_API_CONFIRMED.map(([word, keys]) => {
      const second = keys.map((key) => DYNAMIS_API_SECOND[key]).filter(Boolean);
      const text = second.length ? this._t("a_also", { n: second.join(", ") }) : this._t("a_k_absent");
      return this._helpRow(this._helpWord(word), `${text}.`, keys.join(", "));
    }).join("");
    return this._wordTable("x_t_confirmed", rows, this._th("x_confirmed"));
  }

  /** The keys whose codes are wrong in the documentation. */
  _helpCodes() {
    const rows = DYNAMIS_API_CODES.map(([word, key, docs, codes]) => {
      // Spaces that do not break: a code and its state stay on one line.
      const own = Object.entries(codes).map(([code, state]) => `${code}\u00a0=\u00a0${this._state(state)}`);
      return this._helpRow(this._t(word), this._t("x_codes", { docs, own: own.join(", ") }), String(key));
    }).join("");
    return this._wordTable("x_t_codes", rows, this._th("x_wrong_codes"));
  }

  /** A word without its unit; the unit belongs to the tables, not to an explanation. */
  _helpWord(key) {
    return this._t(key).replace(/, (%|°C|A|V|W)$/, "");
  }

  /** A row, or nothing when it does not match the filter. `label` stands above the text, in the color of `state`. */
  _helpRow(name, text, label = "", state = "") {
    if (!this._match(name, text, label)) return "";
    const mark = label ? `<span class="${this._apiColor(state)}">${dynamisEsc(label)}</span>` : "";
    return `<tr><th scope="row">${dynamisEsc(name)}</th><td>${mark}<span>${dynamisEsc(text)}</span></td></tr>`;
  }

  /** A table without a head: the word is the first column, and its explanation the second. */
  _wordTable(title, rows, note = "") {
    if (!rows) return "";
    const table = `<div class="tw"><table aria-label="${this._th(title)}"><tbody>${rows}</tbody></table></div>`;
    return this._section(title, "", `${note ? `<p class="an">${note}</p>` : ""}${table}`, "words");
  }

  _helpTable(title, rows) {
    const html = rows.map(([word, text, state]) =>
      this._helpRow(this._helpWord(word), this._t(text), state ? this._t(`a_k_${state}`) : "", state),
    );
    return this._wordTable(title, html.join(""));
  }
}
