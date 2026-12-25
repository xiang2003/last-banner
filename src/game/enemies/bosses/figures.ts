/**
 * The figures of 劍舞者's dance, as the corners of a path (x, z pairs). She dances along it, and so does her
 * after-image; as a general she draws the star round the thickest crowd.
 */
export type Figure = "star" | "spiral" | "cross";

/** The corners of a five-pointed star lie this far apart on its circle (rad). */
const STAR_TURN = (Math.PI * 4) / 5;
/** How far a line of the star runs from its middle, and how far its corner lies along it (shares of the radius). */
const STAR_IN = Math.cos((Math.PI * 2) / 5);
const STAR_HALF = Math.sin((Math.PI * 2) / 5);
const SPIRAL_TURNS = 1.5;
const SPIRAL_PARTS = 16;

/** Five lines, the first along `way` through (x, z); its middle, on the side `side` (±1), is untouched. */
export function star(x: number, z: number, way: number, side: number, size: number, out: number[]): number[] {
  const across = way + (side * Math.PI) / 2;
  const off = STAR_IN * size;
  return starRound(x + Math.cos(across) * off, z + Math.sin(across) * off, way, side, size, out);
}

/** The same star, given its middle (x, z). */
export function starRound(
  x: number,
  z: number,
  way: number,
  side: number,
  size: number,
  out: number[],
): number[] {
  const across = way + (side * Math.PI) / 2;
  const from = Math.atan2(
    -Math.sin(way) * STAR_HALF - Math.sin(across) * STAR_IN,
    -Math.cos(way) * STAR_HALF - Math.cos(across) * STAR_IN,
  );
  out.length = 0;
  for (let k = 0; k <= 5; k++) {
    const a = from + side * STAR_TURN * k;
    out.push(x + Math.cos(a) * size, z + Math.sin(a) * size);
  }
  return out;
}

/** Inwards round (x, z), from where whoever goes along `way` comes from; it ends in the middle. */
export function spiral(
  x: number,
  z: number,
  way: number,
  side: number,
  size: number,
  out: number[],
): number[] {
  out.length = 0;
  for (let k = 0; k <= SPIRAL_PARTS; k++) {
    // Corners equally far apart along it, though it grows narrower.
    const t = 1 - Math.sqrt(1 - k / SPIRAL_PARTS);
    const a = way + Math.PI + side * SPIRAL_TURNS * Math.PI * 2 * t;
    const r = size * (1 - t);
    out.push(x + Math.cos(a) * r, z + Math.sin(a) * r);
  }
  return out;
}

/** Along `way` through (x, z), round to the side, and through it again straight across. */
export function cross(
  x: number,
  z: number,
  way: number,
  side: number,
  size: number,
  out: number[],
): number[] {
  const across = way + (side * Math.PI) / 2;
  const [dx, dz] = [Math.cos(way) * size, Math.sin(way) * size];
  const [ex, ez] = [Math.cos(across) * size, Math.sin(across) * size];
  out.length = 0;
  out.push(x - dx, z - dz, x + dx, z + dz, x + ex, z + ez, x - ex, z - ez);
  return out;
}

export const FIGURES: Readonly<Record<Figure, typeof star>> = { star, spiral, cross };
