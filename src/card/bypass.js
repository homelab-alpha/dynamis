// The bypass on the wall display: the socket on the battery. It can be off, feed a device, or take the power of a
// microinverter. When the grid is gone, it is the only part with power. Mixed into DynamisCard (see card/assemble.js).
// Source: docs.indevolt.com/nl/docs/hardware/technical-note/bypass.

/**
 * The most power in W that the socket can have for a long time, for a device and a microinverter: [with, without the
 * grid].
 */
const DYNAMIS_BYPASS_W = { device: [3600, 2400], micro: [2400, 1200] };
/** How far the plug comes out of the socket, for a drawing with size 1. */
const DYNAMIS_PLUG = 9;
/** The space in px between the post and what is next to it. It is the same in every picture. */
const DYNAMIS_BYPASS_SPACE = 28;

class DynamisCardBypass {
  /**
   * The bypass of this moment. `text` says what it does. On and off have no text: the socket and its value are dim
   * while it is off. `odd` is a text while its power is too high. `cut` is a power cut: the system event says that the
   * battery is off the grid. The state of the battery does not know this: it is then charging, discharging, or standby.
   */
  _bypass(m) {
    const off = this._txt("bypass_status") === "Disabled";
    const micro = this._txt("bypass_operating_mode") === "Microinverter Mode";
    const cut = (this._txt("system_event") || "").startsWith("Off-grid");
    const w = m.bypass === null ? null : off ? 0 : Math.abs(m.bypass);
    const flows = this._flows(w);
    const limit = DYNAMIS_BYPASS_W[micro ? "micro" : "device"][cut ? 1 : 0];
    const odd = flows && w > limit ? this._th("bypass_over", { w: this._num(limit) }) : "";
    const name = off ? "" : micro ? "s_microinverter_mode" : cut ? "bypass_backup" : flows ? "bypass_device" : "";
    return {
      off,
      micro,
      cut,
      w,
      flows,
      odd,
      text: name ? this._th(name) : "",
      color: micro ? "solar" : "home",
      // Without power, a device does not show, but a microinverter does, also at night.
      used: !off && (flows || micro),
    };
  }

  /**
   * The socket on a side of the post, with a plug while something is connected. x, y, z is its middle. `right` is the
   * side of the post that looks to the right, otherwise it is the one that looks to the left.
   */
  _socketHtml(b, [x, y, z], size, right) {
    const sin = right ? -DYNAMIS_SIN : DYNAMIS_SIN;
    const on = (out, html) =>
      `<g transform="matrix(${DYNAMIS_COS} ${sin} 0 1 ` +
      `${dynamisSpot(x + (right ? out : 0), y + (right ? 0 : out), z)}) ` +
      `scale(${size})">${html}</g>`;
    const pins = [-3.8, 3.8].map((cx) => `<circle cx="${cx}" r="1.7" class="pin"/>`).join("");
    const socket = on(
      0,
      `<rect x="-12" y="-12" width="24" height="24" rx="4" class="plate"/><circle r="9" class="hole"/>${pins}`,
    );
    if (!b.used) return `<g class="${b.off ? "socket off" : "socket"}">${socket}</g>`;
    // The plug is a round body: some discs behind each other, and a light one in front.
    const long = DYNAMIS_PLUG * size;
    const body = [0, 0.2, 0.4, 0.6, 0.8].map((k) => on(k * long, '<circle r="7.6" class="plug"/>')).join("");
    const front = on(long, '<circle r="7.6" class="plug front"/><circle r="2.6" class="plug"/>');
    return `<g class="socket">${socket}${body}${front}</g>`;
  }

  /**
   * The solar panel of a microinverter. It looks like the other panels. Its line goes over the floor from `from`, up at
   * `up`, and into the plug at `plug`. It is there at night too, and not while the bypass is off.
   */
  _microPanel(b, { place, from, up, plug }) {
    if (!b.used) return "";
    const lane = [[...from, 0], [...up, 0], [...up, plug[2]], plug]; // prettier-ignore
    const line = this._lightHtml([{ points: lane }], b.w, b.color, {
      pace: "bypass",
      turn: this._config.real_size ? 3 : 9,
    });
    return `<g class="thing"><g class="lights">${line}</g>${dynamisPanel(...place, b.flows)}</g>`;
  }

  /**
   * A lamp for a device, next to the socket at `from`. `size` is 1 in the picture with the large battery. `edge` is the
   * side of the post in the picture, `side` is -1 for the left and 1 for the right, `space` the distance to the post,
   * and `floor` the height of its foot on the floor.
   */
  _lampHtml(b, { edge, side, space, floor }, from, size) {
    if (!b.used) return "";
    const s = (v) => v * size;
    const to = [edge + side * (space + s(15)), floor];
    const [ax, ay] = dynamisIso(...from);
    const text = (...v) => v.map((n) => n.toFixed(1)).join(" ");
    return (
      `<g class="thing"><path d="M${text(ax, ay)}Q${text((ax + to[0]) / 2, Math.max(ay, to[1]) + s(14))} ` +
      `${text(...to)}" class="cable" style="stroke-width:${(1.2 + 1.2 * size).toFixed(1)}"/>` +
      `<g transform="translate(${text(...to)})"><ellipse rx="${s(24)}" ry="${s(12)}" class="gleam"/>` +
      `<ellipse rx="${s(9)}" ry="${s(4.5)}" class="wheel"/>` +
      `<path d="M0 0V${-s(54)}" class="mast" style="stroke-width:${(1 + 1.6 * size).toFixed(1)}"/>` +
      `<path d="M${-s(8)} ${-s(74)}H${s(8)}L${s(15)} ${-s(52)}H${-s(15)}Z" class="shade"/></g></g>`
    );
  }
}
