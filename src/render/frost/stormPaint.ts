import type { Rng } from "../../util/rng";

/** Side (dots) of the tile of blown snow. */
export const DRIFT_SIDE = 128;
const WISPS = 46;
const VEILS = 9;

/**
 * Snow running over the ground from left to right (RGBA, DRIFT_SIDE each way): thin wisps that thicken
 * toward their head, and a few broad ones of single grains. It goes on seamlessly past every edge.
 */
export function paintDrift(rand: Rng): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(DRIFT_SIDE * DRIFT_SIDE * 4);
  for (let k = 0; k < out.length; k += 4) out.set([240, 247, 255, 0], k);
  const put = (x: number, y: number, alpha: number) => {
    const at = ((Math.floor(y) & (DRIFT_SIDE - 1)) * DRIFT_SIDE + (Math.floor(x) & (DRIFT_SIDE - 1))) * 4 + 3;
    out[at] = Math.max(out[at], alpha * 255);
  };
  for (let k = 0; k < WISPS; k++) {
    const x = rand() * DRIFT_SIDE;
    const y = rand() * DRIFT_SIDE;
    const long = 12 + rand() * 38;
    const bend = 1 + rand() * 2;
    const start = rand() * 6;
    for (let j = 0; j < long; j++) {
      const share = j / long;
      // Torn at its tail, whole at its head.
      if (rand() > 0.35 + share) continue;
      put(x + j, y + Math.sin(start + share * 4) * bend, 0.3 + 0.7 * share);
    }
  }
  for (let k = 0; k < VEILS; k++) {
    const x = rand() * DRIFT_SIDE;
    const y = rand() * DRIFT_SIDE;
    for (let j = 0; j < 90; j++) put(x + rand() * 46, y + (rand() + rand() - 1) * 5, 0.25 + rand() * 0.3);
  }
  return out;
}
