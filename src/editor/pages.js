// The menu of the visual editor, its pages, and the search. Mixed into DynamisCardEditor (see editor/assemble.js).

class DynamisCardEditorPages {
  /** The frame, once. `_render` fills it and changes only what is different, so a field keeps its focus. */
  _build() {
    this._built = true;
    // The pictures are always dark, as a wall display is.
    const colors = { ...DYNAMIS_TOK_WALL.dark, ...DYNAMIS_TOK_OUTSIDE.dark };
    const night = Object.entries(colors).map(([name, color]) => `--${name}:${color}`);
    this.shadowRoot.innerHTML =
      `<style id="tok"></style><style>${DYNAMIS_EDITOR_CSS}.pics{${night.join(";")}}</style>` +
      `<div class="ed" id="ed"></div>`;
    this._applyScheme();
    this._wire(this.shadowRoot);
    this._render();
  }

  _render() {
    this._builtLang = this._lang();
    const el = this.shadowRoot.getElementById("ed");
    const page = DYNAMIS_PAGES.find(({ id }) => id === this._page);
    const html = page ? this._pageHtml(page) : this._menuHtml();
    el.lang = this._builtLang;
    // Another page gets elements of its own, so no field takes over the state of another one.
    if (el.dataset.page !== this._page) {
      el.dataset.page = this._page;
      el.replaceChildren();
    }
    dynamisPatch(el, html);
    this._sync();
  }

  _pageHtml(page) {
    const back = this._e("ui", "back");
    const groups = page.groups.map((g) =>
      this._groupHtml(
        this._e("group", g.id),
        g.rows.map((r) => this._rowHtml(r)),
      ),
    );
    const reset = this._changes(page)
      ? `<button type="button" class="big" data-act="reset">${dynamisEsc(this._e("ui", "reset"))}</button>`
      : "";
    return (
      `<header><button type="button" class="back" data-act="back" aria-label="${dynamisEsc(back)}">` +
      `${dynamisIcon("left")}</button><h2 tabindex="-1">${dynamisEsc(this._e("page", page.id)[0])}</h2></header>` +
      `${groups.join("")}<div>${reset}</div>`
    );
  }

  _menuHtml() {
    const hint = dynamisEsc(this._e("ui", "find"));
    const list = this._find.trim()
      ? this._foundHtml()
      : this._groupHtml(
          "",
          DYNAMIS_PAGES.map((page) => this._linkHtml(page)),
        );
    return (
      `<label class="find">${dynamisIcon("search")}<input type="search" id="find" autocomplete="off" ` +
      `aria-label="${hint}" placeholder="${hint}"></label><div class="found">${list}</div>` +
      `<div class="foot">Dynamis · v${DYNAMIS_VERSION}</div>`
    );
  }

  /** A group of rows with its title. A group without rows stays away. */
  _groupHtml(title, rows) {
    const html = rows.join("");
    if (!html) return "";
    const name = title ? `<h3>${dynamisEsc(title)}</h3>` : "";
    return `<section class="group">${name}<div class="list">${html}</div></section>`;
  }

  /** A button of the menu: the page, what it is about, and how many options of it are changed. */
  _linkHtml(page) {
    const [name, about] = this._e("page", page.id);
    const n = this._changes(page);
    const changed = n ? `<em>${dynamisEsc(this._e("ui", "changed").replace("{n}", n))}</em>` : "";
    const icon = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${DYNAMIS_PAGE_ICONS[page.id]}</svg>`;
    return (
      `<button type="button" class="link" data-page="${page.id}">${icon}<span>${dynamisEsc(name)}` +
      `<small>${dynamisEsc(about)}</small></span>${changed}${dynamisIcon("right")}</button>`
    );
  }

  /** How many options of a page differ from their defaults. */
  _changes(page) {
    return page.groups.flatMap((g) => g.rows).filter(({ k }) => String(this._val(k)) !== String(DYNAMIS_DEFAULTS[k]))
      .length;
  }

  /** True when the texts hold every word of the search. */
  _fits(...texts) {
    // A long name has places where it can break, which nobody types.
    const all = texts.flat().join(" ").replaceAll("\u00ad", "").toLowerCase();
    return this._find
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .every((word) => all.includes(word));
  }

  /**
   * The rows that fit the search, by their page. A row that needs another option gives way to that option while it is
   * off. A list only shows the names that fit, and the pictures stay on their own page.
   */
  _foundHtml() {
    const groups = DYNAMIS_PAGES.map((page) => {
      const [title] = this._e("page", page.id);
      const rows = new Map();
      for (const group of page.groups)
        for (const row of group.rows) {
          const names = this._names(row).map(({ name, part }) => `${part} ${name}`);
          const about = [this._e("label", row.k), this._e("hint", row.k) || "", title, this._e("group", group.id)];
          if (!this._fits(...about, ...names)) continue;
          if (row.t === "pictures") rows.set(row.k, this._linkHtml(page));
          else {
            let show = row;
            while (this._idle(show)) show = DYNAMIS_ROWS[show.dep];
            if (show.t === "pictures") rows.set(show.k, this._linkHtml(page));
            else
              rows.set(
                show.k,
                this._rowHtml(
                  show,
                  names.some((name) => this._fits(name)),
                ),
              );
          }
        }
      return this._groupHtml(title, [...rows.values()]);
    });
    return groups.join("") || `<p class="none" role="status">${dynamisEsc(this._e("ui", "none"))}</p>`;
  }

  /** Opens a page from its top, or the menu again with the focus on the page that was open. */
  _open(page) {
    const from = this._page;
    this._page = page;
    this._bad = {};
    this._render();
    const el =
      this.shadowRoot.querySelector(page ? "h2" : `[data-page="${from}"]`) || this.shadowRoot.getElementById("find");
    el.focus();
  }

  /** Sets every option of the open page back to its default. */
  _reset() {
    const page = DYNAMIS_PAGES.find(({ id }) => id === this._page);
    const c = { ...this._config };
    page.groups.flatMap((g) => g.rows).forEach(({ k }) => delete c[k]);
    this._bad = {};
    this._save(c);
    this.shadowRoot.querySelector("h2").focus();
  }
}
