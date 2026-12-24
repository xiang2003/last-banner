import type { CueName } from "../game/cues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What the rules of 黑旗 look like as they come into play; spread into SPECTACLES. (The guards: GuardView.) */

const STEEL = toneOf(0x9aa8c0);
/** Hot, but not the crimson of an announced blow. */
const RAGE = toneOf(0xff8a2a);
const GRAVE = toneOf(0x8fd06a);
const CINDER = sparkLook({
  color: 0xffc46a,
  endColor: 0x8a3414,
  life: 0.7,
  size: 0.18,
  endSize: 0.05,
  gravity: -3,
  drag: 1.2,
});
const SOIL = sparkLook({
  shape: SPARK.chip,
  color: 0x7a6a52,
  endColor: 0x3a3228,
  life: 0.6,
  size: 0.2,
  endSize: 0.1,
  gravity: 15,
  drag: 0.4,
  solid: true,
});

export const BLACK_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  escort: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.4, 0.7, STEEL, { from: 0.2, param: 0.08 });
      fx.mark(MARK.rays, x, z, r * 1.2, 0.5, TONES.holy, { param: 1.4, alpha: 0.35 });
    },
  },
  fury: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.55, RAGE, { from: 0.1, param: 0.12 });
      fx.mark(MARK.shock, x, z, r * 1.5, 0.7, RAGE, { from: 0.1, param: 0.06, delay: 0.12 });
      fx.mark(MARK.cracks, x, z, r * 0.6, 1.4, RAGE);
      fx.spiral(CINDER, 16, x, z, 1, 0.3, 2.6, 2.6, 0.1, 0.7);
    },
  },
  restless: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.9, GRAVE, { from: 0.06, param: 0.05, alpha: 0.7 });
      fx.rim(SOIL, 14, x, z, r * 0.5, 2, 5);
    },
  },
};
