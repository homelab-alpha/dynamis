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

  /** The points of one run, flat to the edges of its first and last step. */
  _points(values, [a, b], { x0, x1, x, y, now }) {
    // The step of this moment is not over, so its line ends at now.
    const end = (i) => (now !== null && x0(i) <= now ? Math.min(x1(i), now) : x1(i));
    const list = [[x0(a), y(values[a])]];
    for (let i = a; i <= b; i += 1) if (x(i) < end(i)) list.push([x(i), y(values[i])]);
    list.push([end(b), y(values[b])]);
    return list;
  }

  /** The bars of one list as one path. `side` 1 is above zero, -1 below, and 0 both. */
  _barPath(b, side, c) {
    const { x0, x1, y, i0, i1, zero, now, energy } = c;
    let path = "";
    for (let i = i0; i <= i1; i += 1) {
      const v = b.v[i];
      if (v === null || v === undefined || (side && v * side <= 0) || (!side && v === 0 && !b.base)) continue;
      const low = b.base ? y(b.base[i]) : zero;
      if (b.base && Math.abs(low - y(v)) < 0.1) continue;
      // A bar fills its whole step, from line to line, with 1 pixel between two bars. The bar of this moment ends at
      // now.
      const right = !energy && now !== null && x0(i) <= now ? Math.min(x1(i), now) : x1(i);
      const pitch = right - x0(i);
      const w = Math.max(1, pitch - (pitch > 3 ? 1 : 0.7));
      path += dynamisBar((x0(i) + right - w) / 2, w, y(v), low, b.base ? 0 : Math.min(3, w / 5), b.base ? 0 : 1);
    }
    return path;
  }

  /** The bars of one list. Without a fill they keep their outline, so the values stay visible. */
  _bars(b, c) {
    const solid = this._opacity("bar_opacity");
    const parts = b.down && b.down !== b.c ? [[1, b.c], [-1, b.down]] : [[0, b.c]]; // prettier-ignore
    return parts
      .map(([side, tone]) => [this._barPath(b, side, c), tone])
      .filter(([d]) => d)
      .map(([d, tone]) =>
        solid
          ? `<path class="ba" d="${d}" fill-opacity="${solid}" style="fill:var(--${tone})"/>`
          : `<path class="bo" d="${d}" style="stroke:var(--${tone})"/>`,
      )
      .join("");
  }

  /**
   * One line that changes color where it crosses zero, as `[path, first x, last x, side]` for each part. The parts have
   * their ends at the same point, so there is no space between them and they never lie on top of each other. The side
   * is 1 above zero, -1 below, and 0 for a part that stays on zero.
   */
  _crossing(values, run, c) {
    const list = this._points(values, run, c);
    const side = ([, y]) => Math.sign(c.zero - y);
    const pts = list.flatMap((q, i) => {
      const p = list[i - 1];
      if (!p || side(p) * side(q) >= 0) return [q];
      return [[p[0] + ((q[0] - p[0]) * (c.zero - p[1])) / (q[1] - p[1]), c.zero], q];
    });
    const curves = dynamisCurve(pts).split("C").slice(1);
    const parts = [];
    curves.forEach((curve, i) => {
      const now = side(pts[i]) || side(pts[i + 1]);
      if (!i || now !== parts.at(-1)[3])
        parts.push([`M${pts[i].map((v) => v.toFixed(1)).join(" ")}`, pts[i][0], 0, now]);
      parts.at(-1)[0] += `C${curve}`;
      parts.at(-1)[2] = pts[i + 1][0];
    });
    return parts;
  }

  /** The bars of all lists. A step of zero has a flat gray bar, so only a step without data is empty. */
  _allBars(chart, c) {
    const { x0, x1, i0, i1, zero, now, energy } = c;
    const lists = chart.bars.map((b) => (b.base ? b.v.map((v, i) => (v === null ? null : v - b.base[i])) : b.v));
    let flat = "";
    for (let i = i0; i <= i1 && lists.length; i += 1) {
      const known = lists.map((v) => v[i]).filter((v) => v !== null && v !== undefined);
      if (!known.length || known.some((v) => Math.abs(v) >= 0.5 / 10 ** chart.dec)) continue;
      const right = !energy && now !== null && x0(i) <= now ? Math.min(x1(i), now) : x1(i);
      const gap = right - x0(i) > 3 ? 0.5 : 0;
      if (right > x0(i))
        flat +=
          `M${(x0(i) + gap).toFixed(1)} ` +
          `${(zero - 1).toFixed(1)}H${(right - gap).toFixed(1)}v2H${(x0(i) + gap).toFixed(1)}Z`;
    }
    const bars = chart.bars.map((b) => this._bars(b, c)).join("");
    return flat ? `${bars}<path class="ba nil" d="${flat}"/>` : bars;
  }

  /** All marks of a chart. `c` holds the scales and the part that shows; `id` makes the names in the SVG unique. */
  _marks(chart, c, id) {
    const { ml, pw, H, zero, i0, i1 } = c;
    const paint = (name, prop) => `style="${prop}:var(--${name})"`;
    const line = (d, tone, dash) =>
      d ? `<path class="li" d="${d}" ${paint(tone, "stroke")}${dash ? ` stroke-dasharray="${dash}"` : ""}/>` : "";
    const defs = `<clipPath id="${id}"><rect x="${ml}" width="${pw}" height="${H}"/></clipPath>`;
    let html = this._allBars(chart, c);
    const soft = this._opacity("line_opacity");
    const fill = (d, tone) => (soft ? `<path class="ar" d="${d}" fill-opacity="${soft}" ${paint(tone, "fill")}/>` : "");
    for (const a of chart.areas) {
      if (a.down && a.down !== a.c) {
        const least = 0.5 / 10 ** chart.dec;
        const v = a.v.map((w) => (Math.abs(w) > least || w === null ? w : 0));
        const parts = this._runs(v, i0, i1).flatMap((r) => this._crossing(v, r, c));
        for (const [side, tone] of [[0, "label2"], [1, a.c], [-1, a.down]]) {
          const own = parts.filter((p) => p[3] === side);
          const shape = own.map(([d, from, to]) => `${d}L${to.toFixed(1)} ${zero.toFixed(1)}H${from.toFixed(1)}Z`);
          if (side && own.length) html += fill(shape.join(""), tone);
          html += line(own.map(([d]) => d).join(""), tone);
        } // prettier-ignore
        continue;
      }
      const runs = this._runs(a.v, i0, i1).map((r) => [this._points(a.v, r, c), a.base && this._points(a.base, r, c)]);
      const shape = runs.map(([top, low]) => {
        const up = dynamisCurve(top);
        if (low) return `${up}L${dynamisCurve(low.reverse()).slice(1)}Z`;
        return `M${top[0][0].toFixed(1)} ${zero.toFixed(1)}L${up.slice(1)}V${zero.toFixed(1)}Z`;
      });
      if (runs.length) html += fill(shape.join(""), a.c) + line(runs.map(([top]) => dynamisCurve(top)).join(""), a.c);
    }
    for (const l of chart.lines) {
      const d = this._runs(l.v, i0, i1)
        .map((r) => dynamisCurve(this._points(l.v, r, c)))
        .join("");
      html += line(d, l.c, l.dash);
    }
    for (const r of chart.rules) {
      const runs = r.all ? [`M${ml} ${c.y(r.v[0]).toFixed(1)}H${ml + pw}`] : this._ruleRuns(r.v, c);
      html += `<path class="ru" d="${runs.join("")}" ${paint(r.c, "stroke")}/>`;
    }
    return { defs, html: `<g clip-path="url(#${id})">${html}</g>` };
  }

  /** A limit that can change, as steps. Its last value goes on to the edge, because it also counts for what comes. */
  _ruleRuns(values, { x0, y, i0, i1, ml, pw }) {
    const known = values.slice(0, i1 + 1).reduce((k, v, i) => (v === null ? k : i), -1);
    if (known < 0) return [];
    let path = "";
    let old = null;
    for (let i = i0; i <= known; i += 1) {
      const v = values[i];
      if (v === null || v === old) continue;
      path += `${path ? `H${x0(i).toFixed(1)}V` : `M${x0(i).toFixed(1)} `}${y(v).toFixed(1)}`;
      old = v;
    }
    return path ? [`${path}H${ml + pw}`] : [`M${ml} ${y(values[known]).toFixed(1)}H${ml + pw}`];
  }

  /** The average of the part that shows as a dashed line, in the charts that have `main`. */
  _averageLine(chart, c) {
    if (!this._config.show_average_line) return "";
    const mean = this._meanOf(chart.main, ...this._inView(c));
    if (mean === null) return "";
    const { ml, pw, y } = c;
    const width = { small: 1.25, medium: 2.5, large: 4 }[this._config.average_line_size];
    return `<path class="ref" d="M${ml} ${y(mean).toFixed(1)}H${ml + pw}" style="stroke-width:${width}"/>`;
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

  /**
   * A dot and a label at the highest and the lowest value of the part that shows, in the charts that have `main`. A label
   * stands on the outer side of its line, or at another side of the dot when that hides less of the lines.
   */
  _extremeLabels(chart, { hi, lo }, c) {
    if (!this._config.show_extremes || !hi || hi.v === lo.v) return "";
    const { ml, pw, x, y, k, top, bottom } = c;
    const high = 16 * k;
    return [hi, lo]
      .map((e) => {
        const text = this._num(e.v, chart.dec);
        const w = (text.length * 6.8 + 10) * k;
        const [px, py] = [x(e.i), y(e.v)];
        const middle = dynamisClamp(px - w / 2, ml, ml + pw - w);
        const above = [middle, py - 21 * k];
        const below = [middle, py + 8 * k];
        const level = dynamisClamp(py - high / 2, top, bottom - high);
        const sides = [
          [px + 9 * k, level],
          [px - 9 * k - w, level],
        ];
        const places = (e === hi ? [above, below, ...sides] : [below, above, ...sides]).filter(
          ([left, up]) => left >= ml && left + w <= ml + pw && up >= top - 8 * k && up + high <= bottom + 4 * k,
        );
        const hidden = places.map(([left, up]) => this._covered(chart.main, c, left, up, w, high));
        const [left, up] = places[hidden.indexOf(Math.min(...hidden))];
        return (
          `<circle class="ex" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${4 * k}"/>` +
          `<rect class="lblbg" x="${left.toFixed(1)}" y="${up.toFixed(1)}" ` +
          `width="${w.toFixed(1)}" height="${high}" rx="${5 * k}"/>` +
          `<text class="lbl" x="${(left + w / 2).toFixed(1)}" y="${(up + 12 * k).toFixed(1)}" ` +
          `text-anchor="middle">${text}</text>`
        );
      })
      .join("");
  }

  /** How many pixels of some lines are behind a label, from left to right and from top to bottom. */
  _covered(lists, { x, y, i0, i1 }, left, up, w, high) {
    let sum = 0;
    for (const v of lists) {
      for (let i = i0; i < i1; i += 1) {
        const [xa, xb] = [x(i), x(i + 1)];
        if (xb < left || xa > left + w || v[i] === null || v[i + 1] === null) continue;
        const [ya, yb] = [y(v[i]), y(v[i + 1])];
        const steps = Math.ceil(Math.hypot(xb - xa, yb - ya) / 2) || 1;
        for (let s = 0; s < steps; s += 1) {
          const [px, py] = [xa + ((xb - xa) * s) / steps, ya + ((yb - ya) * s) / steps];
          if (px > left && px < left + w && py > up && py < up + high) sum += 2;
        }
      }
    }
    return sum;
  }
}
