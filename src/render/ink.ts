/** Turning a picture of the fight into one painted on paper: pure arithmetic on its dots. */

/** Dots of the ground are only a wash on the paper; whatever stands out from it is painted. */
const WASH = 0.2;
/** So far a colour is from the ground's before it begins to stand out, and before it wholly does (0–1.7). */
const NEAR = 0.07;
const FAR = 0.2;
/** A shade of the ground covers at least this share of the picture. */
const COMMON = 0.025;
const INK = [34, 22, 24] as const;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const lift = (c: number): number => 255 * (c / 255) ** 0.62;

/** A number from 0 to 1 that belongs to a place. */
export function grain(x: number, y: number, seed: number): number {
  let h = (x * 374_761_393 + y * 668_265_263 + seed * 2_147_483_647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177);
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296;
}

/** Hills and valleys between 0 and 1, `size` dots from one to the next. */
export function clouds(x: number, y: number, size: number, seed: number): number {
  const u = x / size;
  const v = y / size;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fx = smooth(0, 1, u - i);
  const fy = smooth(0, 1, v - j);
  const top = grain(i, j, seed) * (1 - fx) + grain(i + 1, j, seed) * fx;
  const low = grain(i, j + 1, seed) * (1 - fx) + grain(i + 1, j + 1, seed) * fx;
  return top * (1 - fy) + low * fy;
}

/** The shades the ground is made of: the colours that cover much of the picture. */
function groundShades(rgba: Uint8ClampedArray): number[][] {
  const bins = new Map<number, number[]>();
  for (let k = 0; k < rgba.length; k += 4) {
    const key = ((rgba[k] >> 3) << 10) | ((rgba[k + 1] >> 3) << 5) | (rgba[k + 2] >> 3);
    const bin = bins.get(key);
    if (!bin) bins.set(key, [1, rgba[k], rgba[k + 1], rgba[k + 2]]);
    else {
      bin[0]++;
      bin[1] += rgba[k];
      bin[2] += rgba[k + 1];
      bin[3] += rgba[k + 2];
    }
  }
  const all = [...bins.values()].toSorted((a, b) => b[0] - a[0]);
  const common = all.filter(([n], i) => i === 0 || n > (rgba.length / 4) * COMMON).slice(0, 8);
  return common.map(([n, r, g, b]) => [r / n, g / n, b / n]);
}

/** How much there is within two dots of each place, itself included (0–1). */
function around(of: Float32Array, width: number, height: number): Float32Array {
  const rows = new Float32Array(of.length);
  const all = new Float32Array(of.length);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      for (let d = Math.max(-2, -x); d <= 2 && x + d < width; d++)
        rows[y * width + x] += of[y * width + x + d];
  for (let y = 0; y < height; y++)
    for (let d = Math.max(-2, -y); d <= 2 && y + d < height; d++)
      for (let x = 0; x < width; x++) all[y * width + x] += rows[(y + d) * width + x] / 25;
  return all;
}

/**
 * `rgba`, `width` × `height`, as somebody would have painted it: the ground a pale wash with the paper showing
 * through, everybody on it in light colours with a line of ink around them, and the edges left ragged.
 */
export function paint(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  seed: number,
): Uint8ClampedArray {
  const shades = groundShades(rgba);
  const stands = new Float32Array(width * height);
  for (let i = 0; i < stands.length; i++) {
    const k = i * 4;
    let near = Infinity;
    for (const [r, g, b] of shades)
      near = Math.min(near, Math.hypot(rgba[k] - r, rgba[k + 1] - g, rgba[k + 2] - b) / 255);
    stands[i] = smooth(NEAR, FAR, near);
  }
  // Pebbles and sparks are no figures: whatever has next to nothing around it sinks back into the ground.
  const crowd = around(stands, width, height);
  for (let i = 0; i < stands.length; i++) stands[i] *= smooth(0.13, 0.23, crowd[i]);

  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height ? 0 : stands[y * width + x];
  const out = new Uint8ClampedArray(rgba.length);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const k = i * 4;
      // The line runs around a figure, just outside of it; in the thick of it there are only colours.
      const beside = Math.max(at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1));
      const outside = stands[i] < 0.5 ? smooth(0.45, 0.85, beside) : 0;
      const line = outside * (1 - 0.8 * smooth(0.4, 0.75, crowd[i]));
      // Lighter than on the field, and a little less bright: the colours of a painting.
      const [r, g, b] = [lift(rgba[k]), lift(rgba[k + 1]), lift(rgba[k + 2])];
      const grey = 0.3 * r + 0.59 * g + 0.11 * b;
      const colour = [r, g, b].map((c) => grey + (c - grey) * 0.86);
      for (let c = 0; c < 3; c++) out[k + c] = colour[c] * (1 - line) + INK[c] * line;
      // The brush was lifted before the edge, here sooner and there later.
      const edge = Math.min(x / width, 1 - (x + 1) / width, y / height, 1 - (y + 1) / height);
      const kept = smooth(0.02, 0.13, edge + (clouds(x, y, 9, seed) - 0.5) * 0.11);
      const wash = WASH * (0.55 + 0.9 * clouds(x, y, 26, seed + 7));
      out[k + 3] = 255 * kept * Math.max(line * 0.8, wash + (0.96 - wash) * stands[i]);
    }
  return out;
}
