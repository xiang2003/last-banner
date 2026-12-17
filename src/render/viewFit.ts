/**
 * How much of the world the screen shows, by its shape. A 16:9 window shows `baseHeight` metres
 * from top to bottom, and enemies spawn just beyond its corners. Any other shape sees out to the
 * same corner distance (so enemies still walk in from off-screen) but never less than `baseHeight`
 * from top to bottom: a portrait phone sees about 9 m across and 20 m up and down instead of a
 * 5 m sliver, and 16:9 or wider stays as it was.
 */
const REFERENCE_ASPECT = 16 / 9;

/** Screen metres from the top to the bottom of a window of `aspect` (width / height). */
export function viewHeightFor(aspect: number, baseHeight: number, pitchDeg: number): number {
  // A window with no size yet (a background tab, a hidden pane) has no shape: show the base view.
  if (!(aspect > 0 && Number.isFinite(aspect))) return baseHeight;
  // The ground is foreshortened up and down: a screen metre is 1/sin(pitch) metres of ground.
  const stretch = 1 / Math.sin((pitchDeg * Math.PI) / 180);
  const corner = (baseHeight / 2) * Math.hypot(REFERENCE_ASPECT, stretch);
  return Math.max(baseHeight, (2 * corner) / Math.hypot(aspect, stretch));
}

/** A length that can size a canvas or divide by: at least 1, and never NaN or infinite. */
export function atLeastOne(n: number): number {
  return n >= 1 && Number.isFinite(n) ? n : 1;
}

/** The low-resolution canvas for a window: device pixels per game pixel, and its size in game pixels. */
export interface PixelFit {
  scale: number;
  width: number;
  height: number;
}

/**
 * Size the low-resolution canvas for a window of `deviceW` × `deviceH` device pixels: about
 * `targetHeight` game pixels tall on a 16:9 window (taller ones show more metres, see
 * `viewHeightFor`), scaled up by a whole number, with `margin` spare game pixels past each edge.
 * A window with no size (0 or NaN, as in a background tab) still gets a small valid canvas, and
 * the next resize fits the real window.
 */
export function fitPixelView(
  deviceW: number,
  deviceH: number,
  targetHeight: number,
  baseHeight: number,
  pitchDeg: number,
  margin: number,
): PixelFit {
  const w = atLeastOne(deviceW);
  const h = atLeastOne(deviceH);
  const metres = viewHeightFor(w / h, baseHeight, pitchDeg);
  const target = (targetHeight * metres) / baseHeight;
  const scale = Math.max(1, Math.round(h / target));
  return {
    scale,
    width: Math.ceil(w / scale) + 2 * margin,
    height: Math.ceil(h / scale) + 2 * margin,
  };
}
