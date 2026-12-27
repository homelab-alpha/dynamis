// Small helpers of the card and the editor: escaping, keyboard handling of radio groups, and mixins.

/** Escapes text for HTML content and double- or single-quoted attributes. Every dynamic value goes through it. */
function dynamisEsc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Arrow keys, Home, and End move to and choose the next radio in a radio group, as in the ARIA radio group pattern.
 * The arrows wrap at the ends, and Left and Right follow the text direction (RTL). Disabled radios are skipped.
 * Returns true when the key was handled.
 */
function dynamisRadioKey(e) {
  const btn = e.target.closest && e.target.closest('[role="radio"]');
  const group = btn && btn.closest('[role="radiogroup"]');
  if (!group || e.altKey || e.ctrlKey || e.metaKey) return false;
  const rtl = getComputedStyle(group).direction === "rtl";
  const step = {
    ArrowDown: 1,
    ArrowUp: -1,
    ArrowRight: rtl ? -1 : 1,
    ArrowLeft: rtl ? 1 : -1,
  }[e.key];
  const all = [...group.querySelectorAll('[role="radio"]')];
  const on = all.filter((b) => !b.disabled && b.getAttribute("aria-disabled") !== "true");
  if (!on.length || (!step && e.key !== "Home" && e.key !== "End")) return false;
  let next;
  if (e.key === "Home") next = on[0];
  else if (e.key === "End") next = on[on.length - 1];
  else next = on[(on.indexOf(btn) + step + on.length) % on.length] || on[0];
  e.preventDefault();
  if (next !== btn) {
    const v = next.dataset.v;
    // The root is taken before the click: a button that was replaced has no root anymore.
    const root = btn.getRootNode();
    next.click();
    // A click can build the group again; focus the radio with the same value.
    const now = group.isConnected ? next : null;
    const target = now && now.isConnected ? now : root.querySelector(`[role="radio"][data-v="${CSS.escape(v)}"]`);
    if (target) target.focus();
  }
  return true;
}

/** Keeps one tab stop per radio group: the checked radio, or the first one when none is checked. */
function dynamisRadioTabs(btns, idx) {
  const stop = idx >= 0 ? idx : 0;
  btns.forEach((b, i) => (b.tabIndex = i === stop ? 0 : -1));
}

/**
 * Copies the methods, getters, and setters of each mixin class onto the prototype of `target`, as if they were
 * written in its class. Throws when a name already exists, so one source file cannot silently replace a method of
 * another.
 */
function dynamisMix(target, ...mixins) {
  for (const mixin of mixins) {
    for (const name of Object.getOwnPropertyNames(mixin.prototype)) {
      if (name === "constructor") continue;
      if (Object.prototype.hasOwnProperty.call(target.prototype, name)) {
        throw new Error(`Dynamis: ${mixin.name}.${name} already exists on ${target.name}`);
      }
      Object.defineProperty(target.prototype, name, Object.getOwnPropertyDescriptor(mixin.prototype, name));
    }
  }
}

/** Limits a number to a range. */
function dynamisClamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/** A time of the statistics of Home Assistant in milliseconds; older versions send text. */
function dynamisMs(t) {
  return typeof t === "number" ? t : Date.parse(t);
}

/**
 * Changes the content of an element to `html`, and touches only what differs. Replacing everything with `innerHTML`
 * makes the page jump to the top in WebKit (Safari and the app on iPhone, iPad, and Mac), and it loses the focus and
 * the sideways scroll of a table.
 */
function dynamisPatch(el, html) {
  const next = document.createElement("template");
  next.innerHTML = html;
  const sync = (now, want) => {
    const a = [...now.childNodes];
    const b = [...want.childNodes];
    b.forEach((node, i) => {
      const old = a[i];
      if (!old) now.appendChild(node);
      else if (old.nodeName !== node.nodeName) now.replaceChild(node, old);
      else if (node.nodeType !== 1) {
        if (old.nodeValue !== node.nodeValue) old.nodeValue = node.nodeValue;
      } else {
        for (const { name } of [...old.attributes]) if (!node.hasAttribute(name)) old.removeAttribute(name);
        for (const { name, value } of [...node.attributes]) {
          if (old.getAttribute(name) !== value) old.setAttribute(name, value);
        }
        sync(old, node);
      }
    });
    a.slice(b.length).forEach((node) => node.remove());
  };
  sync(el, next.content);
}
