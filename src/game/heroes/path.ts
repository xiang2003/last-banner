/** The geometry of a chain of footprints (px, pz), oldest first. Nothing here allocates. */

type Points = ArrayLike<number>;

/** Where on a path a point is nearest to it: how far off (m), and how far along (in footprints, 0 = the oldest). */
export interface Nearest {
  off: number;
  along: number;
}

/** The place on the path of `count` points nearest to (x, z), written to `out`. */
export function nearestOnPath(
  px: Points,
  pz: Points,
  count: number,
  x: number,
  z: number,
  out: Nearest,
): Nearest {
  out.off = count > 0 ? Math.hypot(px[0] - x, pz[0] - z) : Infinity;
  out.along = 0;
  for (let k = 1; k < count; k++) {
    const dx = px[k] - px[k - 1];
    const dz = pz[k] - pz[k - 1];
    const long = dx * dx + dz * dz;
    const t = long > 0 ? ((x - px[k - 1]) * dx + (z - pz[k - 1]) * dz) / long : 0;
    const at = Math.min(1, Math.max(0, t));
    const off = Math.hypot(px[k - 1] + dx * at - x, pz[k - 1] + dz * at - z);
    if (off >= out.off) continue;
    out.off = off;
    out.along = k - 1 + at;
  }
  return out;
}

/** On which side of the line a→b point c is (its sign), 0 on the line. */
function side(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number {
  return Math.sign((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
}

/** Whether the stretches i→i+1 and k→k+1 of the path cross. */
export function stretchesCross(px: Points, pz: Points, i: number, k: number): boolean {
  const ax = px[i];
  const az = pz[i];
  const bx = px[i + 1];
  const bz = pz[i + 1];
  const cx = px[k];
  const cz = pz[k];
  const dx = px[k + 1];
  const dz = pz[k + 1];
  return (
    side(ax, az, bx, bz, cx, cz) * side(ax, az, bx, bz, dx, dz) < 0 &&
    side(cx, cz, dx, dz, ax, az) * side(cx, cz, dx, dz, bx, bz) < 0
  );
}

/** The loops of a path: loop k goes from footprint `from[k]` to `to[k]` and back. */
export interface Loops {
  count: number;
  readonly from: Uint8Array;
  readonly to: Uint8Array;
}

export function newLoops(most: number): Loops {
  return { count: 0, from: new Uint8Array(most), to: new Uint8Array(most) };
}

/** Whether a loop i…k would share only a part of another (the same round, a step later). */
function overlaps(loops: Loops, i: number, k: number): boolean {
  for (let n = 0; n < loops.count; n++) {
    if (i < loops.to[n] && i >= loops.from[n]) return true;
    if (i < loops.from[n] && k <= loops.to[n] && k > loops.from[n]) return true;
  }
  return false;
}

/**
 * Find where the path has closed itself: it crosses an older stretch, or comes within `near` of a
 * footprint at least `apart` steps back.
 */
export function findLoops(
  px: Points,
  pz: Points,
  count: number,
  near: number,
  apart: number,
  out: Loops,
): number {
  out.count = 0;
  for (let k = apart; k < count && out.count < out.from.length; k++) {
    for (let i = 0; i <= k - apart; i++) {
      const met = Math.hypot(px[i] - px[k], pz[i] - pz[k]) <= near;
      if (!met && !stretchesCross(px, pz, i, k - 1)) continue;
      if (overlaps(out, i, k)) continue;
      out.from[out.count] = i;
      out.to[out.count++] = k;
      break;
    }
  }
  return out.count;
}
