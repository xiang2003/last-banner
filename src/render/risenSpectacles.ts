import type { CueName } from "../game/cues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What 亡者大軍 looks like as it happens; spread into SPECTACLES. The risen themselves are RisenView's. */

/** The lich king's own fire. */
const SOUL = toneOf(0x3fe0b4);
const EARTH = sparkLook({
  shape: SPARK.chip,
  color: 0x7c7468,
  endColor: 0x443e3a,
  life: 0.5,
  size: 0.18,
  endSize: 0.1,
  gravity: 16,
  drag: 0.4,
  solid: true,
});
const FLAME = sparkLook({
  color: 0xe6fff6,
  endColor: 0x2fb890,
  life: 0.7,
  size: 0.2,
  endSize: 0.05,
  gravity: -2.4,
});
const BONE = sparkLook({
  shape: SPARK.chip,
  color: 0xf4ecd4,
  endColor: 0xa89c80,
  life: 0.6,
  size: 0.22,
  endSize: 0.14,
  gravity: 13,
  drag: 0.6,
  solid: true,
});

export const RISEN_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  risen: {
    most: 6,
    play(fx, x, z) {
      fx.mark(MARK.rune, x, z, 0.95, 0.8, SOUL, { param: 1.4, alpha: 0.75 });
      fx.burst(EARTH, 4, x, 0.1, z, 1.8, 4);
      fx.rise(FLAME, 5, x, z, 0.4, 1.8, 0.2);
    },
  },
  risenBurst: {
    most: 6,
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.15, 0.32, SOUL, { from: 0.25, param: 0.16 });
      fx.mark(MARK.glow, x, z, r * 1.1, 0.3, TONES.wind, { alpha: 0.55 });
      fx.burst(BONE, 7, x, 0.7, z, 5.5, 4.5);
      fx.rise(FLAME, 4, x, z, 0.5, 2, 0.1);
    },
  },
};
