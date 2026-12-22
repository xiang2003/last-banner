/** Closed outlines through points `from`…`to` of (px, pz): a loop of footprints, a figure of stars. */

type Points = ArrayLike<number>;

/** The area inside (m²). */
export function outlineArea(px: Points, pz: Points, from: number, to: number): number {
  let twice = 0;
  for (let a = to, b = from; b <= to; a = b++) twice += px[a] * pz[b] - px[b] * pz[a];
  return Math.abs(twice) / 2;
}

/** Whether (x, z) is inside, or within `margin` of one of the points. */
export function inOutline(
  px: Points,
  pz: Points,
  from: number,
  to: number,
  x: number,
  z: number,
  margin: number,
): boolean {
  let inside = false;
  for (let a = to, b = from; b <= to; a = b++) {
    if (Math.hypot(px[b] - x, pz[b] - z) <= margin) return true;
    if (pz[a] > z !== pz[b] > z && x < ((px[a] - px[b]) * (z - pz[b])) / (pz[a] - pz[b]) + px[b])
      inside = !inside;
  }
  return inside;
}
