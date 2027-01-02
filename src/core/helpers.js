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

/** Whether most people are free on a day, in days since 1970: a weekend, Christmas, or New Year's Day. */
function dynamisFreeDay(day) {
  const date = new Date(day * 86400000);
  const key = `${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
  return [0, 6].includes(date.getUTCDay()) || ["12-25", "12-26", "1-1"].includes(key);
}

/** An item of a list with sensors as `{ id, name, voltage }`: the id alone, or `{ entity, name, voltage }`. */
function dynamisEntry(item) {
  const { entity, name, voltage } = typeof item === "object" && item ? item : { entity: item };
  return { id: entity, name: typeof name === "string" ? name.trim() : "", voltage: voltage || "" };
}

/** The name of an inverter in a language, for the names in DYNAMIS_INVERTERS. Another name is the one of the user. */
function dynamisInverter(name, lang) {
  const known = Object.values(DYNAMIS_INVERTERS).some((list) => list.includes(name));
  return known ? (DYNAMIS_I18N[lang] || DYNAMIS_I18N.en)[`inv_${name}`] : name;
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
 * The average of every step of `size` milliseconds from `from` to `end`, weighted by time, from states of the history (`s`
 * the state and `lu` its time in seconds): `{ start, mean }`. A step without a known state is left out.
 */
function dynamisAverages(states, from, end, size) {
  const count = Math.ceil((end - from) / size);
  const sum = new Array(count).fill(0);
  const time = new Array(count).fill(0);
  states.forEach((x, i) => {
    const value = x.s === "" ? NaN : Number(x.s);
    if (!Number.isFinite(value)) return;
    let a = Math.max(from, x.lu * 1000);
    const b = i + 1 < states.length ? Math.min(end, states[i + 1].lu * 1000) : end;
    while (a < b) {
      const n = Math.floor((a - from) / size);
      const to = Math.min(b, from + (n + 1) * size);
      sum[n] += value * (to - a);
      time[n] += to - a;
      a = to;
    }
  });
  return sum
    .map((v, n) => ({ start: from + n * size, mean: time[n] ? v / time[n] : null }))
    .filter((r) => r.mean !== null);
}

/**
 * Changes the content of an element to `html`, and touches only what differs. Replacing everything with `innerHTML`
 * makes the page jump to the top in WebKit (Safari and the app on iPhone, iPad, and Mac), and it loses the focus and
 * the sideways scroll of a table. An element with `data-keep` keeps its content and its own attributes, such as its
 * height: another method fills it.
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
        const keep = node.hasAttribute("data-keep");
        for (const { name } of [...old.attributes]) if (!keep && !node.hasAttribute(name)) old.removeAttribute(name);
        for (const { name, value } of [...node.attributes]) {
          if (old.getAttribute(name) !== value) old.setAttribute(name, value);
        }
        if (!keep) sync(old, node);
      }
    });
    a.slice(b.length).forEach((node) => node.remove());
  };
  sync(el, next.content);
}

/**
 * A bar from `low` to `top`, in pixels, with round corners of `r` pixels at its end only. A bar is at least `least`
 * pixels high.
 */
function dynamisBar(x, w, top, low, r, least) {
  const up = top <= low;
  const end = Math.abs(low - top) < least ? (up ? low - least : low + least) : top;
  const c = Math.max(0, Math.min(r, w / 2, Math.abs(low - end)));
  const s = up ? c : -c;
  const [a, b, y, z] = [x.toFixed(1), (x + w).toFixed(1), end.toFixed(1), low.toFixed(1)];
  if (c < 0.3) return `M${a} ${z}V${y}H${b}V${z}Z`;
  const edge = (end + s).toFixed(1);
  return (
    `M${a} ${z}V${edge}Q${a} ${y} ${(x + c).toFixed(1)} ${y}` +
    `H${(x + w - c).toFixed(1)}Q${b} ${y} ${b} ${edge}V${z}Z`
  );
}

/**
 * A smooth line through the points. The slope at a point is the harmonic mean of the slopes on both sides, and 0 at a
 * peak or a dip, so the line never goes past a value.
 */
function dynamisCurve(pts) {
  const n = pts.length;
  const p = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const dx = pts.slice(1).map((q, i) => q[0] - pts[i][0] || 1e-9);
  const sl = pts.slice(1).map((q, i) => (q[1] - pts[i][1]) / dx[i]);
  const t = pts.map((_, i) => {
    if (i === 0 || i === n - 1) return sl[i ? n - 2 : 0];
    return sl[i - 1] * sl[i] <= 0 ? 0 : (2 * sl[i - 1] * sl[i]) / (sl[i - 1] + sl[i]);
  });
  return pts.slice(1).reduce(
    (path, q, i) => {
      const [a, h] = [pts[i], dx[i] / 3];
      return `${path}C${p(a[0] + h, a[1] + t[i] * h)} ${p(q[0] - h, q[1] - t[i + 1] * h)} ${p(...q)}`;
    },
    `M${p(...pts[0])}`,
  );
}
