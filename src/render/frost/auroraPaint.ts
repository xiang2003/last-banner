/** Side (dots) of the aurora's tile. */
export const AURORA_SIDE = 256;

const GREEN = [70, 240, 170] as const;
const TEAL = [60, 190, 230] as const;
const VIOLET = [150, 90, 235] as const;
/** Steps from dark to bright: laid on as a brush would, no soft gradient. */
const STEPS = 6;
const TURN = Math.PI * 2;

interface Curtain {
  /** Where it hangs on the tile, how far it swings, and where it is strongest along its way (0–1). */
  at: number;
  swing: number;
  phase: number;
  strong: number;
}

const CURTAINS: readonly Curtain[] = [
  { at: 0.3, swing: 0.075, phase: 0.1, strong: 0.25 },
  { at: 0.62, swing: 0.06, phase: 0.55, strong: 0.7 },
  { at: 0.92, swing: 0.05, phase: 0.8, strong: 0.05 },
];

/**
 * Curtains of light as they fall on the ground (RGBA, AURORA_SIDE each way, to be added to it): sharp at
 * their hem, in rays that fade upward from green over blue to violet. It goes on seamlessly past every edge.
 */
export function paintAurora(): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(AURORA_SIDE * AURORA_SIDE * 4);
  for (let y = 0; y < AURORA_SIDE; y++)
    for (let x = 0; x < AURORA_SIDE; x++) {
      const u = x / AURORA_SIDE;
      const v = y / AURORA_SIDE;
      let bright = 0;
      let height = 0;
      for (const { at, swing, phase, strong } of CURTAINS) {
        const hem =
          at +
          swing * Math.sin((u + phase) * TURN) +
          swing * 0.45 * Math.sin((2 * u + phase * 3) * TURN) +
          swing * 0.12 * Math.sin((7 * u + phase) * TURN);
        // How far above its hem, as a share of the tile, past whose edge it goes on. (v runs up the picture.)
        const above = ((((v - hem) % 1) + 1.5) % 1) - 0.5;
        const falls = above < 0 ? Math.max(0, 1 + above / 0.012) : Math.exp(-above / 0.075);
        const ray =
          0.62 +
          0.38 * Math.sin((19 * u + 0.5 * Math.sin((3 * u + phase) * TURN)) * TURN) * Math.sin(5 * u * TURN);
        const along = 0.35 + 0.65 * (0.5 + 0.5 * Math.cos((u - strong) * TURN));
        const light = falls * ray * along;
        if (light > bright) {
          bright = light;
          height = Math.max(0, above) / 0.2;
        }
      }
      const step = Math.floor(Math.min(0.999, bright) * STEPS) / (STEPS - 1);
      const [from, to] = height < 0.45 ? [GREEN, TEAL] : [TEAL, VIOLET];
      const share = height < 0.45 ? height / 0.45 : Math.min(1, (height - 0.45) / 0.55);
      const k = (y * AURORA_SIDE + x) * 4;
      for (let c = 0; c < 3; c++) out[k + c] = (from[c] + (to[c] - from[c]) * share) * step;
      out[k + 3] = 255;
    }
  return out;
}
