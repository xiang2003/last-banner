import type { Rng } from "../../util/rng";
import { paintGround, type GroundPaint } from "../../world/groundPaint";

/** Side of the ice's tile (m), and its dots per metre (the floor's). */
export const ICE_METERS = 16;
const DOTS = 16;
export const ICE_SIDE = ICE_METERS * DOTS;

/** Clear ice, deep where it is dark and frosted where it is pale. */
const BODY = ["#5b86a5", "#648fad", "#6d99b6", "#547d9c"];
const DEPTHS: GroundPaint = {
  meters: ICE_METERS,
  patches: [
    { colors: ["#4c7696", "#446d8d", "#3c6484"], size: 5.3, share: 0.3 },
    { colors: ["#7fabc5", "#8cb7cf", "#9bc4d9"], size: 4, share: 0.26, long: 2 },
  ],
  // Air frozen in it.
  strewn: { colors: ["#a9cfe2", "#bfdeec"], each: 0.7 },
};
const PALE = [216, 236, 247] as const;
const DEEP = [62, 98, 128] as const;
const CRACKS = 12;
const GLINTS = 16;

/** The pixels (RGBA, ICE_SIDE each way) of the ice: they go on seamlessly past the tile's edge. */
export function paintIce(rand: Rng): Uint8ClampedArray<ArrayBuffer> {
  const out = paintGround(BODY, DEPTHS, ICE_SIDE, rand);
  const put = (x: number, y: number, [r, g, b]: readonly [number, number, number]) => {
    const at = ((Math.floor(y) & (ICE_SIDE - 1)) * ICE_SIDE + (Math.floor(x) & (ICE_SIDE - 1))) * 4;
    out[at] = r;
    out[at + 1] = g;
    out[at + 2] = b;
  };
  /** A crack that wanders on and splits: a pale edge with the depth of it underneath. */
  const crack = (x: number, y: number, heading: number, length: number, splits: number) => {
    for (let k = 0; k < length; k++) {
      if (rand() < 0.2) heading += (rand() - 0.5) * 1.4;
      x += Math.cos(heading);
      y += Math.sin(heading);
      put(x, y + 1, DEEP);
      put(x, y, PALE);
      if (splits > 0 && rand() < 0.03)
        crack(x, y, heading + (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.7), length * 0.45, splits - 1);
    }
  };
  for (let k = 0; k < CRACKS; k++)
    crack(rand() * ICE_SIDE, rand() * ICE_SIDE, rand() * Math.PI * 2, 35 + rand() * 75, k % 3 === 0 ? 2 : 1);
  // Light on it: short strokes, all the same way.
  for (let k = 0; k < GLINTS; k++) {
    const x = rand() * ICE_SIDE;
    const y = rand() * ICE_SIDE;
    const long = 4 + rand() * 7;
    for (let j = 0; j < long; j++) {
      put(x + j, y - j * 0.5, PALE);
      if (k % 3 === 0) put(x + j - 3, y - j * 0.5 + 3, PALE);
    }
  }
  return out;
}

/** Side (dots) of the sheen's tile. */
export const SHEEN_SIDE = 64;

/** Pale bands drifting over the ice, as if the sky lay on it: white, with how much of it in the alpha. */
export function paintSheen(): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(SHEEN_SIDE * SHEEN_SIDE * 4).fill(255);
  for (let y = 0; y < SHEEN_SIDE; y++)
    for (let x = 0; x < SHEEN_SIDE; x++) {
      const along = ((x + y) / SHEEN_SIDE) * Math.PI * 2;
      const wave =
        Math.sin(along) + 0.5 * Math.sin(along * 2 + 1.3 + Math.sin((y / SHEEN_SIDE) * Math.PI * 2));
      // Two steps, no soft edge.
      const step = wave > 1.05 ? 1 : wave > 0.62 ? 0.5 : 0;
      out[(y * SHEEN_SIDE + x) * 4 + 3] = 255 * step;
    }
  return out;
}
