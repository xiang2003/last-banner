import type { TurnId } from "../content/affixes";
import { TONES, type Tone } from "./vfx/palette";
import type { SparkLook } from "./vfx/Sparks";

/**
 * 質變: the colour a turned skill takes on, all of it, so that it is seen at a glance to be another
 * skill now. The turns that only change how it is cast leave it its own.
 */
export const TURN_TONES: Readonly<Partial<Record<TurnId, Tone>>> = {
  frost: TONES.frost,
  storm: TONES.surge,
  blaze: TONES.fire,
  burst: TONES.rose,
  vortex: TONES.shadow,
  leech: TONES.blood,
  gold: TONES.holy,
};

/** `tone`, or the colour of `dye` in its place. */
export const dyedTone = (tone: Tone, dye: TurnId | null): Tone => (dye && TURN_TONES[dye]) || tone;

const parts = (color: number): [number, number, number] => [color >> 16, (color >> 8) & 255, color & 255];

/** The step of `tone` that is as light as `color`. */
function asLight(color: number, { deep, base, bright, hot }: Tone): number {
  const [r, g, b] = parts(color);
  const light = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
  return light > 0.9 ? hot : light > 0.62 ? bright : light > 0.3 ? base : deep;
}

/** Smoke, dust and stone: they stay what they are, whatever has thrown them up. */
function plain({ solid, color }: SparkLook): boolean {
  const c = parts(color);
  return solid && Math.max(...c) - Math.min(...c) < 90;
}

const looks = new Map<TurnId, WeakMap<SparkLook, SparkLook>>();

/** `look` in the colour of `dye` (made once for each). */
export function dyedLook(look: SparkLook, dye: TurnId | null): SparkLook {
  const tone = dye && TURN_TONES[dye];
  if (!tone) return look;
  let made = looks.get(dye);
  if (!made) looks.set(dye, (made = new WeakMap()));
  let dyed = made.get(look);
  if (!dyed) {
    dyed = plain(look)
      ? look
      : { ...look, color: asLight(look.color, tone), endColor: asLight(look.endColor, tone) };
    made.set(look, dyed);
  }
  return dyed;
}
