import * as THREE from "three";

/** Dots of the drawing per metre: about one for each game pixel. */
const DOTS = 22;
/** The drawing goes on under the wall (m). */
const MORE = 0.3;

type Ink = readonly [number, number, number, number];
const ink = (hex: number, alpha: number): Ink => [
  (hex >> 16) & 255,
  (hex >> 8) & 255,
  hex & 255,
  alpha * 255,
];

/** The polished ground lets through what is seen in it, the engraving hardly, the bronze not at all. */
const GROUND = ink(0x22333d, 0.52);
const LIGHTER = ink(0x2c444e, 0.56);
const SHEEN = ink(0x3a5661, 0.56);
const CUT = ink(0x0c1419, 0.9);
const PATINA = ink(0x3f6f68, 0.92);
const BRONZE = ink(0x8c6a34, 0.97);
const BRIGHT = ink(0xc79a4c, 1);

/** 雷紋: one square of the fret that runs round the mirror. */
const FRET = [
  "########",
  "#......#",
  "#.####.#",
  "#.#..#.#",
  "#.#.##.#",
  "#.#....#",
  "#.######",
  "#.......",
].map((row) => Array.from(row, (c) => c === "#"));

const TURN = Math.PI * 2;
const fract = (v: number) => v - Math.floor(v);
/** On a line of width `w` along the circle `at`. */
const on = (r: number, at: number, w: number) => Math.abs(r - at) < w / 2;

/** The angle to the nearest of `n` spokes, the first of them at `from`. */
const toSpoke = (a: number, n: number, from = 0) => {
  const step = TURN / n;
  const k = (a - from) / step;
  return (k - Math.round(k)) * step;
};

/** A cloud scroll: a line that winds outward round its own middle and runs off to one side as a tail. */
function scroll(u: number, v: number, size: number): boolean {
  const r = Math.hypot(u, v) / size;
  // (Straight up from its outermost turn, bending away.)
  if (Math.abs(v / size + 0.98 - 0.22 * (u / size) ** 2) < 0.11 && u > 0 && u < 1.9 * size) return true;
  if (r > 1.08) return false;
  return fract(r * 2.2 - Math.atan2(v, u) / TURN + 0.25) < 0.42;
}

/** What is at `r` metres from the middle and the angle `a` of a mirror of `radius`. */
function dot(r: number, a: number, radius: number): Ink {
  // The knob in the middle, and eight petals round it.
  if (r < 0.24) return BRIGHT;
  if (r < 0.46) return BRONZE;
  if (r < 0.56) return CUT;
  const petal = 0.8 + 0.62 * Math.abs(Math.cos(4 * a));
  if (on(r, petal, 0.1)) return BRONZE;
  if (r < petal) return LIGHTER;
  if (on(r, 1.78, 0.09)) return BRONZE;
  // The flower of eight lobes.
  const lobe = 3.75 + 0.85 * Math.abs(Math.cos(4 * a)) ** 0.6;
  if (on(r, lobe, 0.09)) return BRONZE;
  if (on(r, lobe - 0.22, 0.06)) return PATINA;
  if (r < 5.2) {
    // Between the lobes, a scroll to either side.
    const s = toSpoke(a, 8, TURN / 16);
    return on(r, 2.75, 1.5) && scroll(r * s, r - 2.75, 0.42) ? PATINA : r < lobe ? LIGHTER : GROUND;
  }
  const band = radius - 2.35;
  if (on(r, 5.25, 0.06) || on(r, 5.42, 0.06) || on(r, band, 0.1)) return r > 6 ? BRONZE : PATINA;
  if (r < band) {
    // The marks of an old mirror: a T toward each quarter, a V between two of them, clouds beside.
    const mid = (5.42 + band) / 2;
    const t = r * toSpoke(a, 4);
    if ((on(r, mid + 0.55, 0.12) && Math.abs(t) < 0.85) || (Math.abs(t) < 0.07 && r > 5.5 && r < mid + 0.55))
      return BRONZE;
    const v = Math.abs(r * toSpoke(a, 4, TURN / 8));
    if (on(r - v * 0.9, mid - 0.45, 0.17) && v < 0.75) return BRONZE;
    const c = r * toSpoke(a, 8, TURN / 16);
    if (scroll(c, r - mid, 0.5)) return PATINA;
    return GROUND;
  }
  if (r < radius - 1.25) {
    const row = Math.floor(((r - band - 0.08) / 1) * 8);
    if (row < 0 || row > 7) return GROUND;
    const cells = Math.round(TURN * (radius - 1.8));
    return FRET[row][Math.floor(fract((a / TURN) * cells) * 8)] ? PATINA : CUT;
  }
  if (on(r, radius - 1.18, 0.1)) return BRONZE;
  if (r > radius - 0.1) return BRIGHT;
  // Teeth all round, the way the edge of such a mirror has them.
  const tooth = Math.abs(fract((a / TURN) * 96) - 0.5) * 2;
  return tooth > (r - radius + 1.12) / 1.02 ? LIGHTER : CUT;
}

/** The back of an old bronze mirror, polished until whoever stands on it is seen in it. */
export function mirrorFloor(radius: number): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const half = radius + MORE;
  const size = Math.ceil(half * 2 * DOTS);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size - 0.5) * 2 * half;
      const v = ((y + 0.5) / size - 0.5) * 2 * half;
      let c = dot(Math.hypot(u, v), Math.atan2(v, u), radius);
      // Light lies across it in two bands.
      const lie = u * 0.62 + v * 0.78;
      if (c === GROUND && (Math.abs(lie - 2.6) < 0.5 || Math.abs(lie + 4.4) < 0.9)) c = SHEEN;
      data.set(c, (y * size + x) * 4);
    }
  const map = new THREE.DataTexture(data, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.needsUpdate = true;
  // (Not in the way of anything on the ground, and nothing of it is hidden by what is seen in it.)
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(half, 72).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  mesh.renderOrder = -4;
  return mesh;
}
