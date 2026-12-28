// The marks of the charts: bars, areas, lines, and the labels on them. Mixed into DynamisCard (see card/assemble.js).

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

  /** The points of one run, flat to the edges of its first and last step. With `steps`, every step is flat. */
  _points(values, [a, b], { x0, x1, x, y, now }, steps) {
    // The step of this moment is not over, so its line ends at now.
    const end = (i) => (now !== null && x0(i) <= now ? Math.min(x1(i), now) : x1(i));
    const list = steps ? [] : [[x0(a), y(values[a])]];
    for (let i = a; i <= b; i += 1) {
      if (steps) list.push([x0(i), y(values[i])], [end(i), y(values[i])]);
      else if (x(i) < end(i)) list.push([x(i), y(values[i])]);
    }
    if (!steps) list.push([end(b), y(values[b])]);
    return list;
  }

  /** The bars of one list, as one path for each of five tints. `side` 1 is above zero, -1 below, and 0 both. */
  _barPaths(b, side, c) {
    const { x0, x1, y, i0, i1, zero, k } = c;
    const pitch = x1(i0) - x0(i0);
    const gap = pitch > 6 ? 1.5 : pitch > 3 ? 1 : 0.5;
    const paths = {};
    for (let i = i0; i <= i1; i += 1) {
      const v = b.v[i];
      if (v === null || v === undefined || (side && v * side <= 0) || (!side && v === 0 && !b.base)) continue;
      const low = b.base ? y(b.base[i]) : zero;
      if (b.base && Math.abs(low - y(v)) < 0.1) continue;
      const w = Math.max(1, x1(i) - x0(i) - gap);
      const tint = b.full ? Math.round(dynamisClamp(Math.abs(v) / b.full, 0, 1) * 4) : 4;
      const path = dynamisBar(x0(i) + gap / 2, w, y(v), low, b.flat ? 0 : 1.5 * k, b.base ? 0 : 1);
      paths[tint] = (paths[tint] || "") + path;
    }
    return paths;
  }

  /** All marks of a chart. `c` holds the scales and the part that shows; `id` makes the names in the SVG unique. */
  _marks(chart, c, id) {
    const { ml, pw, H, zero, y, i0, i1, top, bottom } = c;
    const paint = (name, prop) => `style="${prop}:var(--${name})"`;
    const clip = (name, from, to) =>
      `<clipPath id="${name}"><rect x="${ml}" y="${from.toFixed(1)}" width="${pw}" height="${Math.max(0, to - from).toFixed(1)}"/></clipPath>`;
    const path = (pts) =>
      chart.steps ? `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}` : dynamisCurve(pts);
    const line = (d, tone, dash, thin) =>
      d
        ? `<path class="li${thin ? " th" : ""}" d="${d}" ${paint(tone, "stroke")}${dash ? ` stroke-dasharray="${dash}"` : ""}/>`
        : "";
    let defs = clip(id, 0, H);
    let html = "";
    const solid = this._opacity("bar_opacity");
    for (const b of chart.bars) {
      const parts = b.down && b.down !== b.c ? [[1, b.c], [-1, b.down]] : [[0, b.c]]; // prettier-ignore
      for (const [side, tone] of parts) {
        for (const [tint, d] of Object.entries(this._barPaths(b, side, c))) {
          // Without a fill the bars keep their outline, so the values stay visible.
          html += solid
            ? `<path class="ba" d="${d}" fill-opacity="${(solid * (0.6 + 0.1 * tint)).toFixed(2)}" ${paint(tone, "fill")}/>`
            : `<path class="bo" d="${d}" ${paint(tone, "stroke")}/>`;
        }
      }
    }
    const soft = this._opacity("line_opacity");
    const fade = (name, tone, from, to) =>
      `<linearGradient id="${name}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${from.toFixed(1)}" ` +
      `y2="${to.toFixed(1)}"><stop offset="0" stop-opacity="${(soft * 0.75).toFixed(2)}" ` +
      `${paint(tone, "stop-color")}/><stop offset="1" stop-opacity=".02" ${paint(tone, "stop-color")}/></linearGradient>`;
    chart.areas.forEach((a, n) => {
      const { hi, lo } = this._extremes([a.v], i0, i1);
      if (!hi) return;
      const sides = [["u", a.c, hi.v, 0, zero]];
      if (a.down && lo.v < 0) sides.push(["d", a.down, lo.v, zero, H]);
      const runs = this._runs(a.v, i0, i1).map((r) => this._points(a.v, r, c, chart.steps));
      const edge = runs.map(path).join("");
      const shape = runs
        .map((p) => `M${p[0][0].toFixed(1)} ${zero.toFixed(1)}L${path(p).slice(1)}V${zero.toFixed(1)}Z`)
        .join("");
      // One shape, cut at zero: the part above has the first color, the part below the second.
      for (const [side, tone, far, from, to] of sides) {
        const name = `${id}${side}${n}`;
        const end = Math.abs(y(far) - zero) < 1 ? (side === "u" ? top : bottom) : y(far);
        // The line on zero is as wide as the others, so the clip has room for it.
        defs += clip(name, from ? from - 1 : 0, side === "u" ? to + 1 : to);
        let fill = "";
        if (soft && chart.steps)
          fill = `<path d="${shape}" fill-opacity="${(soft * 0.75).toFixed(2)}" ${paint(tone, "fill")}/>`;
        else if (soft) {
          defs += fade(`${name}f`, tone, end, zero);
          fill = `<path d="${shape}" fill="url(#${name}f)"/>`;
        }
        html += `<g clip-path="url(#${name})">${fill}${line(edge, tone)}</g>`;
      }
    });
    if (chart.band) {
      const { low, high, o, edge } = chart.band;
      const runs = this._runs(high, i0, i1).map((r) => [high, low].map((v) => this._points(v, r, c, chart.steps)));
      const d = runs.map(([up, down]) => `${path(up)}L${path(down.reverse()).slice(1)}Z`).join("");
      if (d && o) html += `<path class="bd" d="${d}" fill-opacity="${o.toFixed(2)}" ${paint("green", "fill")}/>`;
      if (edge) html += [0, 1].map((n) => line(runs.map((r) => path(r[n])).join(""), "green", "", n)).join("");
    }
    for (const l of chart.lines) {
      const d = this._runs(l.v, i0, i1)
        .map((r) => path(this._points(l.v, r, c, chart.steps)))
        .join("");
      html += line(d, l.c, l.dash);
    }
    return { defs, html: `<g clip-path="url(#${id})">${html}</g>` };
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

  /** The first and the last step with their middle in the part that shows. */
  _inView({ v0, v1, starts }) {
    const mid = (i) => (starts[i] + starts[i + 1]) / 2;
    let a = 0;
    let b = starts.length - 2;
    while (a < b && mid(a) < v0) a += 1;
    while (b > a && mid(b) > v1) b -= 1;
    return [a, b];
  }

  /** A dot and a label at the highest and the lowest value of the part that shows. */
  _extremeLabels(chart, { hi, lo }, { ml, pw, x, y, k, top }) {
    if (!this._config.show_extremes || !hi || hi.v === lo.v) return "";
    return [hi, lo]
      .map((e) => {
        const text = this._num(e.v, chart.dec);
        const w = (text.length * 6.8 + 10) * k;
        const [px, py] = [x(e.i), y(e.v)];
        const lx = dynamisClamp(px, ml + w / 2, ml + pw - w / 2);
        const ly = py - 9 * k < top - 4 ? py + 22 * k : py - 9 * k;
        return (
          `<circle class="ex" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${4 * k}"/>` +
          `<rect class="lblbg" x="${(lx - w / 2).toFixed(1)}" y="${(ly - 12 * k).toFixed(1)}" width="${w.toFixed(1)}" ` +
          `height="${16 * k}" rx="${5 * k}"/>` +
          `<text class="lbl" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle">${text}</text>`
        );
      })
      .join("");
  }
}
