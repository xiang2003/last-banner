/** Where the arrows toward what lies off screen stand: toward bosses and elites, relics and chests. */

export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface PointerBox extends Rect {
  /** What lies at the screen's sides and must stay readable: lists, the loadout, buttons. */
  panels: readonly Rect[];
}

/** The pointers keep this many CSS pixels from the screen edge (or the HUD rows)… */
const MARGIN = 34;
/** …and this many from a panel at the side… */
const CLEAR = 26;
/** …unless that brought them nearer to the hero than this share of the half-screen. */
const NEAREST = 0.45;

/**
 * Where a pointer toward a point `dx`, `dy` CSS px from the screen centre stands: on the line to it,
 * `MARGIN` inside `box`, or further in where a panel would lie under it.
 */
export function edgePoint(
  box: PointerBox,
  halfW: number,
  halfH: number,
  dx: number,
  dy: number,
): { x: number; y: number } {
  const [ax, ay] = [Math.abs(dx || 1e-6), Math.abs(dy || 1e-6)];
  const roomX = (dx > 0 ? box.right - halfW : halfW - box.left) - MARGIN;
  const roomY = (dy > 0 ? box.bottom - halfH : halfH - box.top) - MARGIN;
  let k = Math.min(Math.max(roomX, 0) / ax, Math.max(roomY, 0) / ay);
  for (const panel of box.panels) {
    const [x, y] = [halfW + dx * k, halfH + dy * k];
    if (x <= panel.left - CLEAR || x >= panel.right + CLEAR) continue;
    if (y <= panel.top - CLEAR || y >= panel.bottom + CLEAR) continue;
    // Back along the line, the first way out: past the panel's inner side, or its end toward the middle.
    const toSide = (dx > 0 ? panel.left - CLEAR - halfW : halfW - panel.right - CLEAR) / ax;
    const toEnd = (dy > 0 ? panel.top - CLEAR - halfH : halfH - panel.bottom - CLEAR) / ay;
    const out = Math.max(toSide, toEnd);
    if (out * Math.max(ax / halfW, ay / halfH) >= NEAREST) k = Math.min(k, out);
  }
  return { x: halfW + dx * k, y: halfH + dy * k };
}
