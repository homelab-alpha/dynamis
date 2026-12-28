// The tab Help: the words and the colors of the card in plain language. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardHelp {
  /** The tables of the tab, or the text that nothing matches the filter. */
  _helpHtml() {
    const body = DYNAMIS_HELP.map((column) => column.map(([title, rows]) => this._helpTable(title, rows)).join(""));
    return (
      `<div class="help" id="help"><p class="an">${this._th("x_note")}</p>` +
      `${this._columns(body)}</div>`
    );
  }

  /** A table without a head: the word is the first column, and its explanation the second. */
  _helpTable(title, rows) {
    const html = rows
      .map(([word, text, state]) => {
        // The unit of a value belongs to the tables, not to its explanation.
        const name = this._t(word).replace(/, (%|°C|A|V|W)$/, "");
        const label = state ? this._t(`a_k_${state}`) : "";
        if (!this._match(name, this._t(text), label)) return "";
        const mark = state ? `<span class="mk k-${state}">${dynamisEsc(label)}</span>` : "";
        return `<tr><th scope="row">${dynamisEsc(name)}</th><td>${mark}<span>${this._th(text)}</span></td></tr>`;
      })
      .join("");
    if (!html) return "";
    const table = `<div class="tw"><table aria-label="${this._th(title)}"><tbody>${html}</tbody></table></div>`;
    return this._section(title, "", table);
  }
}
