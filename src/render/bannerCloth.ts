import * as THREE from "three";
import { EMBLEM_ROWS, type EmblemId } from "../content/emblems";
import { DYES, readBlazon, type Blazon, type DyeId, type PatternId, type ShapeId } from "../content/heraldry";

/**
 * How a banner of 旗幟工坊 is painted: dot by dot, from its code alone. It hangs from its upper edge, 25 dots
 * wide and 34 long, or any whole multiple of that; the emblem's dots stay whole. What stands on the field
 * has it as a texture, one for each banner whoever shows it.
 */
export const CLOTH = { width: 25, height: 34 } as const;
/** The emblem lies in the middle, this far from the left and the upper edge. */
const EMBLEM = { size: 15, left: 5, top: 7 } as const;
/** Patterns have their middle behind the emblem's (dots from the upper edge). */
const HEART = 14;

export type Rgb = readonly [number, number, number];
type Dye = [number, number, number];

const rgbOf = (color: number): Rgb => [color >> 16, (color >> 8) & 255, color & 255];
const light = ([r, g, b]: Rgb): number => (0.3 * r + 0.59 * g + 0.11 * b) / 255;
const toward = (c: Rgb, to: number, k: number): Dye => [
  c[0] + (to - c[0]) * k,
  c[1] + (to - c[1]) * k,
  c[2] + (to - c[2]) * k,
];

/** The colours of a banner: its cloth, what the pattern is sewn of, its emblem. */
export const dyesOf = ({ field, second, mark }: Blazon): Rgb[] =>
  [field, second, mark].map((id) => rgbOf(DYES[id].color));

/** How much of each column's foot is torn away (dots), and the holes (x, y, radius): always the same ones. */
const RAGGED = [9, 6, 8, 3, 1, 4, 2, 7, 11, 8, 5, 2, 0, 3, 6, 4, 9, 13, 10, 7, 11, 6, 3, 8, 12];
const HOLES: readonly (readonly [number, number, number])[] = [
  [4.5, 24, 1.7],
  [20, 6.5, 1.4],
  [17.5, 26, 2],
];

/** 1 in the middle of each of `n` stretches of 0–1, 0 where two of them meet. */
const peaks = (u: number, n: number): number => 1 - Math.abs(((u * n) % 1) * 2 - 1);
/** …the same as round bows. */
const bows = (u: number, n: number): number => Math.sqrt(1 - (1 - peaks(u, n)) ** 2);

/** Where the cloth ends below, at `u` (0–1 across it), as a share of its length. */
const FOOT: Readonly<Record<ShapeId, (u: number) => number>> = {
  points: (u) => 0.84 + 0.16 * peaks(u, 3),
  square: () => 0.86,
  swallow: (u) => 0.76 + 0.24 * Math.abs(u * 2 - 1),
  pennon: () => 1,
  tattered: (u) => 1 - RAGGED[Math.min(24, Math.floor(u * 25))] / 34,
  forked: (u) => (Math.abs(u - 0.5) < 0.1 ? 0.7 : 0.82 + 0.18 * peaks(Math.abs(u - 0.5) - 0.1, 2.5)),
  gonfalon: (u) => (Math.abs(u - 0.5) < 0.17 ? 1 - Math.abs(u - 0.5) * 0.5 : 0.82 - Math.abs(u - 0.5) * 0.1),
  toothed: (u) => 0.86 + 0.12 * peaks(u, 5),
  lobed: (u) => 0.83 + 0.15 * bows(u, 3),
  shield: (u) => 0.6 + 0.39 * (1 - Math.abs(u * 2 - 1) ** 2.2),
};

/** Half the cloth's width at `v` (0–1 down it), as a share of the whole; without one it is as wide as can be. */
const SIDE: Partial<Record<ShapeId, (v: number) => number>> = {
  pennon: (v) => 0.5 * (1 - Math.max(0, (v - 0.2) / 0.8) ** 1.9),
  gonfalon: () => 0.44,
  toothed: (v) => 0.42 + 0.08 * peaks(v, 6),
};

/** Within this many dots of the cloth's edge. */
type Near = (dots: number) => boolean;

/** Whether the pattern covers a place: `x` dots to the right of the middle, `y` below the upper edge. */
const COVERS: Readonly<Record<PatternId, (x: number, y: number, near: Near) => boolean>> = {
  plain: () => false,
  halves: (x) => x > 0,
  fess: (_, y) => Math.abs(y - HEART) < 5.5,
  stripes: (_, y) => Math.floor((y + 1) / 4) % 2 === 1,
  chevron: (x, y) => wrap(y - 1.2 * Math.abs(x), 14) < 5,
  border: (_x, _y, near) => near(3.4),
  bend: (x, y) => Math.abs(y - HEART - 1.15 * x) < 5,
  quarters: (x, y) => x > 0 !== y > HEART,
  cross: (x, y) => Math.abs(x) < 3.5 || Math.abs(y - HEART) < 3.5,
  rays: (x, y) =>
    Math.hypot(x, y - HEART) > 2.5 && Math.floor((Math.atan2(y - HEART, x) / Math.PI + 1.0625) * 8) % 2 === 0,
  wave: (x, y) => Math.floor((y + 1 + 1.4 * Math.sin((x * Math.PI) / 6)) / 4.2) % 2 === 1,
  checks: (x, y) => (Math.floor((x + 12.5) / 5) + Math.floor((y + 0.5) / 5)) % 2 === 1,
  lozenges: (x, y) => Math.abs(wrap(x + 4, 8) - 4) / 4 + Math.abs(wrap(y + 1, 10) - 5) / 5 < 0.9,
  scales: (x, y) => {
    const row = Math.floor(y / 4);
    const d = Math.hypot((wrap(x + 4 + (row % 2) * 4, 8) - 4) / 4.1, (y - row * 4) / 3.2);
    return d > 0.87 && d < 1.12;
  },
};

const wrap = (n: number, by: number): number => ((n % by) + by) % by;

/** Whether there is cloth at (`u`, `v`), both 0–1 from its upper left corner. */
function inside(shape: ShapeId, torn: boolean, u: number, v: number): boolean {
  if (u < 0 || u >= 1 || v < 0) return false;
  let foot = FOOT[shape](u);
  const rags = torn && shape !== "tattered";
  if (rags) foot = Math.min(foot, 1.06 - RAGGED[Math.floor(u * 25)] / 34);
  if (v >= foot || Math.abs(u - 0.5) > (SIDE[shape]?.(v) ?? 0.5)) return false;
  return (
    !(rags || shape === "tattered") || !HOLES.some(([x, y, r]) => Math.hypot(u * 25 - x, v * 34 - y) < r)
  );
}

/** The emblem's dot at (x, y) from its own corner: "." where there is none. */
const dotAt = (rows: readonly string[], x: number, y: number): string => rows[y]?.[x] ?? ".";
const beside = (rows: readonly string[], x: number, y: number): boolean =>
  dotAt(rows, x - 1, y) !== "." ||
  dotAt(rows, x + 1, y) !== "." ||
  dotAt(rows, x, y - 1) !== "." ||
  dotAt(rows, x, y + 1) !== ".";

/** The colour of the emblem dyed `mark` at one of its dots, or of the line round it; null: neither. */
function emblemColor(rows: readonly string[], x: number, y: number, mark: Rgb, ground: Rgb): Rgb | null {
  const dot = dotAt(rows, x, y);
  if (dot === "m") return mark;
  if (dot === "l") return toward(mark, 255, 0.35);
  if (dot === "d") return toward(mark, 0, 0.3);
  if (!beside(rows, x, y)) return null;
  // The line has to part the two: dark under a light emblem, in its own dark on a light ground, and light
  // round one that is dark itself.
  if (light(mark) >= light(ground)) return toward(ground, 0, 0.55);
  return light(mark) > 0.25 ? toward(mark, 0, 0.55) : toward(ground, 255, 0.5);
}

/**
 * A banner's dots (RGBA, the first row its upper edge) in `colors` (as `dyesOf` gives them), `scale` times
 * its size; `torn` as it lies where an army fell.
 */
export function paintCloth(
  { shape, pattern, emblem }: Pick<Blazon, "shape" | "pattern" | "emblem">,
  [field, second, mark]: readonly Rgb[],
  scale = 1,
  torn = false,
): Uint8ClampedArray {
  const wide = CLOTH.width * scale;
  const high = CLOTH.height * scale;
  const out = new Uint8ClampedArray(wide * high * 4);
  const rows = EMBLEM_ROWS[emblem];
  const covers = COVERS[pattern];
  const [across, down] = [1 / CLOTH.width, 1 / CLOTH.height];
  let u = 0;
  let v = 0;
  const near: Near = (n) =>
    v < n * down ||
    [-1, 1].some(
      (side) =>
        !inside(shape, torn, u + side * n * across, v) ||
        !inside(shape, torn, u + side * n * 0.7 * across, v + n * 0.7 * down),
    ) ||
    !inside(shape, torn, u, v + n * down);
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++) {
      u = (x + 0.5) / wide;
      v = (y + 0.5) / high;
      if (!inside(shape, torn, u, v)) continue;
      const covered = covers(u * CLOTH.width - CLOTH.width / 2, v * CLOTH.height - 0.5, near);
      const ground = covered ? second : field;
      const ex = Math.floor(x / scale) - EMBLEM.left;
      const ey = Math.floor(y / scale) - EMBLEM.top;
      const color = emblemColor(rows, ex, ey, mark, ground) ?? ground;
      const hem = v < 2 * down || near(1);
      const shade = hem ? 0.62 : (1 + 0.07 * Math.sin(u * 15 + v * 2.2)) * (1.03 - 0.09 * v);
      const o = (y * wide + x) * 4;
      for (let c = 0; c < 3; c++) out[o + c] = color[c] * shade;
      out[o + 3] = 255;
    }
  return out;
}

export const clothDots = (blazon: Blazon, scale = 1, torn = false): Uint8ClampedArray =>
  paintCloth(blazon, dyesOf(blazon), scale, torn);

/** The side of an emblem with the line round it (dots). */
export const SIGN = EMBLEM.size + 2;

/** An emblem by itself, as it looks on a cloth dyed `field` (RGBA, `SIGN` dots square, nothing round it). */
export function emblemDots(emblem: EmblemId, mark: DyeId, field: DyeId): Uint8ClampedArray {
  const out = new Uint8ClampedArray(SIGN * SIGN * 4);
  const [dye, ground] = [rgbOf(DYES[mark].color), rgbOf(DYES[field].color)];
  for (let y = 0; y < SIGN; y++)
    for (let x = 0; x < SIGN; x++) {
      const color = emblemColor(EMBLEM_ROWS[emblem], x - 1, y - 1, dye, ground);
      if (color) out.set([...color, 255], (y * SIGN + x) * 4);
    }
  return out;
}

/**
 * Put a cloth of `dots` (`wide` in a row) into the picture `out` (`across` in a row) with its upper left
 * corner at (left, top), as the wind has it `now` (s): waves run down it, the wider the farther down.
 */
export function wave(
  dots: Uint8ClampedArray,
  wide: number,
  out: Uint8ClampedArray,
  across: number,
  left: number,
  top: number,
  now: number,
  bright = 1,
): void {
  const high = dots.length / 4 / wide;
  const rows = out.length / 4 / across;
  for (let y = 0; y < high && top + y < rows; y++) {
    const v = y / high;
    const swing = 5.4 * v - 2.2 * now;
    const sway = Math.round((0.06 * wide * v + 0.02 * wide) * v * Math.sin(swing));
    for (let x = 0; x < wide; x++) {
      const from = (y * wide + x) * 4;
      const to = left + x + sway;
      if (dots[from + 3] === 0 || to < 0 || to >= across) continue;
      const shade = bright * (1 + (0.04 + 0.16 * v) * Math.sin(swing + (2.4 * x) / wide + 1.1));
      const o = ((top + y) * across + to) * 4;
      for (let c = 0; c < 3; c++) out[o + c] = dots[from + c] * shade;
      out[o + 3] = 255;
    }
  }
}

/** The banner `code` stands for as a picture for pages and scrolls; null if it stands for none. */
export function bannerCanvas(
  code: string | null | undefined,
  scale = 1,
  torn = false,
): HTMLCanvasElement | null {
  const blazon = readBlazon(code);
  if (!blazon) return null;
  const canvas = document.createElement("canvas");
  canvas.width = CLOTH.width * scale;
  canvas.height = CLOTH.height * scale;
  const ctx = canvas.getContext("2d")!;
  const picture = ctx.createImageData(canvas.width, canvas.height);
  picture.data.set(clothDots(blazon, scale, torn));
  ctx.putImageData(picture, 0, 0);
  return canvas;
}

const textures = new Map<string, THREE.DataTexture>();

/** The banner `code` stands for as a texture for what hangs on the field; null if it stands for none. */
export function bannerTexture(code: string | null | undefined, torn = false): THREE.Texture | null {
  if (!code) return null;
  const key = `${code}${torn ? "t" : ""}`;
  const made = textures.get(key);
  if (made) return made;
  const blazon = readBlazon(code);
  if (!blazon) return null;
  const { width, height } = CLOTH;
  const dots = clothDots(blazon, 1, torn);
  const data = new Uint8Array(dots.length);
  // (A texture's first row is the lowest.)
  for (let y = 0; y < height; y++)
    data.set(dots.subarray(y * width * 4, (y + 1) * width * 4), (height - 1 - y) * width * 4);
  const texture = new THREE.DataTexture(data, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  textures.set(key, texture);
  return texture;
}

/** The colour of the banner's cloth, for effects about it (`plain`: there is none). */
export function bannerColor(code: string | null | undefined, plain: number): number {
  const blazon = readBlazon(code);
  return blazon ? DYES[blazon.field].color : plain;
}
