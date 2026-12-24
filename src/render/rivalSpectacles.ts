import type { CueName } from "../game/cues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What 宿敵 looks like as he takes up the fight and as he falls; spread into SPECTACLES. (See RivalView.) */

/** Darker and more violet than the enemy's crimson, which is kept for their blows. */
const BLOOD = toneOf(0xa8307c);
const EMBER = sparkLook({
  color: 0xffa07a,
  endColor: 0x7c2460,
  life: 0.8,
  size: 0.17,
  endSize: 0.05,
  gravity: -2,
  drag: 1.4,
});
const EARTH = sparkLook({
  shape: SPARK.chip,
  color: 0x7c6458,
  endColor: 0x3e302c,
  life: 0.6,
  size: 0.2,
  endSize: 0.12,
  gravity: 16,
  drag: 0.4,
  solid: true,
});
const STAR = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: 0xffc84a,
  life: 0.9,
  size: 0.5,
  endSize: 0.12,
  drag: 1.6,
  gravity: 5,
});

export const RIVAL_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  rivalWakes: {
    play(fx, x, z) {
      fx.mark(MARK.cracks, x, z, 2.6, 1.6, BLOOD);
      fx.mark(MARK.shock, x, z, 6, 0.7, BLOOD, { from: 0.1, param: 0.07 });
      fx.mark(MARK.shock, x, z, 4, 0.6, BLOOD, { from: 0.1, param: 0.06, delay: 0.25 });
      fx.pillar(x, z, BLOOD, 0.6, 0.9, 5, { alpha: 0.55 });
      fx.rim(EARTH, 14, x, z, 0.8, 5, 4);
      fx.spiral(EMBER, 18, x, z, 1.4, 0.3, 3, 2.4, 0.1, 0.7);
    },
  },
  rivalFell: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.holy, 0.5, 1.2, 9, { alpha: 0.7 });
      fx.mark(MARK.shock, x, z, 7, 0.8, TONES.holy, { from: 0.08, param: 0.08 });
      fx.mark(MARK.shock, x, z, 4.5, 0.7, BLOOD, { from: 0.08, param: 0.06, delay: 0.12 });
      fx.burst(STAR, 20, x, 1.6, z, 8, 7);
      fx.rim(EARTH, 12, x, z, 1, 5, 4);
    },
  },
};
