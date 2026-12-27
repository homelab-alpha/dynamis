// The marks of the charts: bars, areas, lines, and the labels on them, in the style of Kairos. Mixed into DynamisCard
// (see card/assemble.js).

class DynamisCardMarks {
  /** An opacity option as a part of 1. */
  _opacity(key) {
    return this._config[key] / 100;
  }

  /** The steps with a value, as `[first, last]` pairs. */
  _runs(values, i0, i1) {
    const runs = [];
    for (let i = i0, from = -1; i <= i1 + 1; i += 1) {
      const known = i <= i1 && values[i] !== null;
      if (known && from < 0) from = i;
      if (!known && from >= 0) {
        runs.push([from, i - 1]);
        from = -1;
      }
    }
    return runs;
  }

  /** The points of one run, flat to the edges of its first and last step. */
  _points(values, [a, b], { x0, x1, x, y }) {
    const list = [[x0(a), y(values[a])]];
    for (let i = a; i <= b; i += 1) list.push([x(i), y(values[i])]);
    list.push([x1(b), y(values[b])]);
    return list;
  }

  /** The bars of one list as one path. `side` 1 takes the values above zero, -1 the ones below, and 0 all of them. */
  _barPath(b, side, c) {
    const { x0, x1, y, i0, i1, zero, bottom, k } = c;
    const pitch = x1(i0) - x0(i0);
    const gap = pitch > 6 ? 1.5 : pitch > 3 ? 1 : 0.5;
    let path = "";
    for (let i = i0; i <= i1; i += 1) {
      const v = b.v[i];
      if (v === null || v === undefined || (side && v * side <= 0) || (!side && v === 0 && !b.base)) continue;
      const low = b.base === "axis" ? bottom : Array.isArray(b.base) ? y(b.base[i]) : zero;
      if (b.base && Math.abs(low - y(v)) < 0.1) continue;
      const w = Math.max(1, x1(i) - x0(i) - gap);
      path += dynamisBar(x0(i) + gap / 2, w, y(v), low, b.flat ? 0 : 3 * k, b.base ? 0 : 2);
    }
    return path;
  }

  /** All marks of a chart. `c` holds the scales and the part that shows; `id` makes the names in the SVG unique. */
  _marks(chart, c, id) {
    const { ml, pw, H, zero, y, i0, i1, top, bottom } = c;
    const paint = (name, prop) => `style="${prop}:var(--${name})"`;
    const clip = (name, from, to) =>
      `<clipPath id="${name}"><rect x="${ml}" y="${from.toFixed(1)}" width="${pw}" height="${Math.max(0, to - from).toFixed(1)}"/></clipPath>`;
    const near = ` clip-path="url(#${id})"`;
    let defs = clip(id, 0, H);
    let html = "";
    const solid = this._opacity("bar_opacity");
    for (const b of chart.bars) {
      const parts = b.down ? [[1, b.c], [-1, b.down]] : [[0, b.c]]; // prettier-ignore
      for (const [side, tone] of parts) {
        const d = this._barPath(b, side, c);
        if (!d) continue;
        // Without a fill the bars keep their outline, so the values stay visible.
        html += solid
          ? `<path class="ba" d="${d}" fill-opacity="${(solid * (b.soft ? 0.4 : 1)).toFixed(2)}" ${paint(tone, "fill")}/>`
          : `<path class="bo" d="${d}" ${paint(tone, "stroke")}/>`;
      }
    }
    const soft = this._opacity("line_opacity");
    const fade = (name, tone, from, to) =>
      `<linearGradient id="${name}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${from.toFixed(1)}" ` +
      `y2="${to.toFixed(1)}"><stop offset="0" stop-opacity="${Math.min(0.9, soft + 0.15).toFixed(2)}" ` +
      `${paint(tone, "stop-color")}/><stop offset="1" stop-opacity=".03" ${paint(tone, "stop-color")}/></linearGradient>`;
    chart.areas.forEach((a, n) => {
      const { hi, lo } = this._extremes([a.v], i0, i1);
      if (!hi) return;
      const sides = [["u", a.c, hi.v, 0, zero]];
      if (a.down && lo.v < 0) sides.push(["d", a.down, lo.v, zero, H]);
      const runs = this._runs(a.v, i0, i1).map((r) => this._points(a.v, r, c));
      const line = runs.map((p) => dynamisCurve(p)).join("");
      const shape = runs
        .map((p) => `M${p[0][0].toFixed(1)} ${zero.toFixed(1)}L${dynamisCurve(p).slice(1)}V${zero.toFixed(1)}Z`)
        .join("");
      // One shape, cut at zero: the part above has the first color, the part below the second.
      for (const [side, tone, edge, from, to] of sides) {
        const name = `${id}${side}${n}`;
        const end = Math.abs(y(edge) - zero) < 1 ? (side === "u" ? top : bottom) : y(edge);
        defs += clip(name, from, to);
        if (soft) defs += fade(`${name}f`, tone, end, zero);
        html +=
          `<g clip-path="url(#${name})">${soft ? `<path d="${shape}" fill="url(#${name}f)"/>` : ""}` +
          `<path class="li" d="${line}" ${paint(tone, "stroke")}/></g>`;
      }
    });
    if (chart.band && soft) {
      const [low, high] = chart.band;
      const d = this._runs(high, i0, i1)
        .map((r) => {
          const back = this._points(low, r, c).reverse();
          return `${dynamisCurve(this._points(high, r, c))}L${dynamisCurve(back).slice(1)}Z`;
        })
        .join("");
      html += `<path d="${d}" fill-opacity="${(soft / 2).toFixed(2)}" ${paint("green", "fill")}/>`;
    }
    for (const l of chart.lines) {
      const d = this._runs(l.v, i0, i1)
        .map((r) => dynamisCurve(this._points(l.v, r, c)))
        .join("");
      if (!d) continue;
      html += `<path class="li" d="${d}" ${paint(l.c, "stroke")}${l.dash ? ` stroke-dasharray="${l.dash}"` : ""}/>`;
    }
    return { defs, html: `<g${near}>${html}</g>` };
  }

  /** The average as a dashed line; energy has one for each direction. */
  _averageLine(chart, { ml, pw, y }) {
    if (!this._config.show_average_line) return "";
    const width = { small: 1.25, medium: 2.5, large: 4 }[this._config.average_line_size];
    return (chart.average || [chart.main])
      .map((lists) => this._meanOf(lists))
      .filter((v) => v !== null)
      .map((v) => {
        const at = y(v).toFixed(1);
        return `<path class="ref" d="M${ml} ${at}H${ml + pw}" style="stroke-width:${width}"/>`;
      })
      .join("");
  }

  /** A dot and a label at the highest and the lowest value of the part that shows. */
  _extremeLabels(chart, { ml, pw, x, y, k, top, v0, v1, starts }) {
    if (!this._config.show_extremes) return "";
    // Only the steps with their middle in view.
    const mid = (i) => (starts[i] + starts[i + 1]) / 2;
    let a = 0;
    let b = starts.length - 2;
    while (a < b && mid(a) < v0) a += 1;
    while (b > a && mid(b) > v1) b -= 1;
    const { hi, lo } = this._extremes(chart.main, a, b);
    if (!hi || hi.v === lo.v) return "";
    return [hi, lo]
      .map((e) => {
        const text = this._num(e.v, chart.dec);
        const w = (text.length * 6.8 + 10) * k;
        const [px, py] = [x(e.i), y(e.v)];
        const lx = dynamisClamp(px, ml + w / 2, ml + pw - w / 2);
        const ly = py - 9 * k < top + 4 ? py + 22 * k : py - 9 * k;
        return (
          `<circle class="ex" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${4 * k}"/>` +
          `<rect class="lblbg" x="${(lx - w / 2).toFixed(1)}" y="${(ly - 12 * k).toFixed(1)}" width="${w.toFixed(1)}" ` +
          `height="${16 * k}" rx="${5 * k}"/>` +
          `<text class="lbl" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle">${text}</text>`
        );
      })
      .join("");
  }

  /** The line of this moment in every chart, and its name above the first one. */
  _nowMark({ ml, pw, k, top, bottom, now }, first) {
    if (now === null) return "";
    const line = `<path class="nowline" d="M${now.toFixed(1)} ${(first ? top - 6 * k : top).toFixed(1)}V${bottom.toFixed(1)}"/>`;
    if (!first) return line;
    const name = this._th("now");
    const w = (name.length * 6.8 + 18) * k;
    const left = dynamisClamp(now - w / 2, ml, ml + pw - w);
    return (
      `${line}<rect class="nowpill" x="${left.toFixed(1)}" y="${(top - 26 * k).toFixed(1)}" width="${w.toFixed(1)}" ` +
      `height="${18 * k}" rx="${9 * k}"/><text class="nowtxt" x="${(left + w / 2).toFixed(1)}" ` +
      `y="${(top - 13 * k).toFixed(1)}" text-anchor="middle">${name}</text>`
    );
  }
}
