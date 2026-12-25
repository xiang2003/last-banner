import type { Rng } from "../util/rng";

/** Something that covers part of the ground in soft patches: moss, a bed of leaves, a drift. */
export interface GroundPatch {
  /** Its colours, the first ones toward its edge. */
  colors: readonly string[];
  /** How broad the patches are (m, about), and the share of the ground they cover. */
  size: number;
  share: number;
}

/** A floor painted in one large tile rather than a small one that repeats every four metres. */
export interface GroundPaint {
  /** Side of the tile (m): a whole number of every patch's `size`. */
  meters: number;
  /** Laid one over the other, in this order. */
  patches: readonly GroundPatch[];
  /** Single bright dots, two pixels each: leaves, petals. `each`: how many a square metre. */
  strewn?: { colors: readonly string[]; each: number };
}

type Rgb = readonly [number, number, number];

const rgbOf = (hex: string): Rgb => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Soft hills between 0 and 1 over a tile, `cells` of them each way, that go on seamlessly past its edge. */
function hills(cells: number, rand: Rng): (u: number, v: number) => number {
  const at = Float32Array.from({ length: cells * cells }, () => rand());
  return (u, v) => {
    const x = u * cells;
    const y = v * cells;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const p = (i: number, j: number) => at[((y0 + j) % cells) * cells + ((x0 + i) % cells)];
    const top = p(0, 0) + (p(1, 0) - p(0, 0)) * fx;
    return top + (p(0, 1) + (p(1, 1) - p(0, 1)) * fx - top) * fy;
  };
}

/**
 * The pixels (RGBA, `side` × `side`) of a floor: earth in the colours of `floor` with `paint` over it. Patches
 * have ragged edges, a dot here and there, as a brush would leave them.
 */
export function paintGround(
  floor: readonly string[],
  paint: GroundPaint,
  side: number,
  rand: Rng,
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(side * side * 4);
  const put = (k: number, c: Rgb) => {
    out[k * 4] = c[0];
    out[k * 4 + 1] = c[1];
    out[k * 4 + 2] = c[2];
    out[k * 4 + 3] = 255;
  };
  const earth = floor.map(rgbOf);
  for (let k = 0; k < side * side; k++) put(k, earth[Math.floor(rand() * rand() * earth.length)]);
  for (const { colors, size, share } of paint.patches) {
    const tones = colors.map(rgbOf);
    const cells = Math.max(2, Math.round(paint.meters / size));
    const broad = hills(cells, rand);
    const fine = hills(cells * 4, rand);
    const high = new Float32Array(side * side);
    for (let k = 0; k < high.length; k++) {
      const u = (k % side) / side;
      const v = Math.floor(k / side) / side;
      high[k] = broad(u, v) * 0.74 + fine(u, v) * 0.26 + (rand() - 0.5) * 0.11;
    }
    // So high that just this share of the ground is over it (every 23rd dot tells well enough).
    const some = high.filter((_, k) => k % 23 === 0).toSorted();
    const from = some[Math.floor(some.length * (1 - share))];
    for (let k = 0; k < high.length; k++) {
      if (high[k] < from) continue;
      const deep = Math.min(1, (high[k] - from) / 0.2);
      put(k, tones[Math.min(tones.length - 1, Math.floor((deep * 0.75 + rand() * 0.4) * tones.length))]);
    }
  }
  const { strewn } = paint;
  if (strewn) {
    const tones = strewn.colors.map(rgbOf);
    for (let n = strewn.each * paint.meters ** 2; n > 0; n--) {
      const x = Math.floor(rand() * side);
      const y = Math.floor(rand() * side);
      const c = tones[Math.floor(rand() * tones.length)];
      put(y * side + x, c);
      if (rand() < 0.7) put(((y + (rand() < 0.4 ? 1 : 0)) % side) * side + ((x + 1) % side), c);
    }
  }
  return out;
}
