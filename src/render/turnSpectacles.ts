import type { CueName } from "../game/cues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/**
 * What a 質變 adds to a skill's own look (which takes on the turn's colour, turnTones.ts); spread into
 * SPECTACLES. They come often, so each is small, and gone soon.
 */

const TAU = Math.PI * 2;

const VOLT = sparkLook({
  shape: SPARK.streak,
  color: 0xffffff,
  endColor: TONES.surge.base,
  life: 0.3,
  size: 0.1,
  endSize: 0.04,
  gravity: 9,
  drag: 2,
});
const EMBER = sparkLook({ color: 0xffe080, endColor: 0xd8481c, life: 0.8, size: 0.12, gravity: -1.6 });
const PETAL = sparkLook({
  shape: SPARK.streak,
  color: TONES.rose.hot,
  endColor: TONES.rose.base,
  life: 0.4,
  size: 0.13,
  endSize: 0.05,
  gravity: 7,
  drag: 2.4,
});
const VOID = sparkLook({ color: 0xe4c4ff, endColor: 0x6426c4, life: 0.6, size: 0.12, endSize: 0.06 });
const LIFE = sparkLook({ color: 0xfff0f4, endColor: TONES.blood.base, life: 0.7, size: 0.11, endSize: 0.05 });
const COIN = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: TONES.holy.base,
  life: 0.7,
  size: 0.26,
  endSize: 0.1,
  gravity: 5,
});

export const TURN_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  turnFrost: {
    most: 3,
    play(fx, x, z, r) {
      fx.mark(MARK.frost, x, z, r, 0.9, TONES.frost);
      fx.mark(MARK.shock, x, z, r, 0.35, TONES.frost, { from: 0.2, param: 0.16, alpha: 0.7 });
      const turn = Math.random() * TAU;
      for (let k = 0; k < 6; k++) {
        const a = turn + (k / 6) * TAU;
        const d = r * (0.45 + 0.35 * (k % 2));
        fx.spike(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.75, a, TONES.frost, 0.8, false, k * 0.015);
      }
    },
  },
  turnBolt: {
    most: 4,
    play(fx, x, z) {
      const lean = (Math.random() - 0.5) * 3;
      fx.bolt(x + lean, 9, z - 0.8, x, 0.1, z, TONES.surge, 0.12, 0.24);
      fx.mark(MARK.web, x, z, 0.9, 0.3, TONES.surge);
      fx.burst(VOLT, 3, x, 0.4, z, 4, 3.5);
    },
  },
  turnBlaze: {
    most: 2,
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.scorch, x, z, r, seconds, TONES.fire);
      fx.mark(MARK.ripple, x, z, r * 0.95, seconds, TONES.fire, { param: 2, alpha: 0.45 });
      fx.rise(EMBER, 7 * seconds, x, z, r * 0.85, 1.7, seconds);
    },
  },
  turnBurst: {
    most: 3,
    play(fx, x, z, r) {
      fx.mark(MARK.flash, x, z, r * 0.6, 0.26, TONES.rose, { from: 0.35, alpha: 0.8 });
      fx.mark(MARK.shock, x, z, r, 0.34, TONES.rose, { from: 0.3, param: 0.2 });
      fx.burst(PETAL, 8, x, 0.4, z, r * 2.6, 3);
    },
  },
  turnVortex: {
    most: 2,
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.swirl, x, z, r, seconds + 0.15, TONES.shadow, { param: 1.4, alpha: 0.85 });
      fx.spiral(VOID, 14, x, z, r * 0.95, 0.3, 7, 0.5, 0.25, 0.15);
    },
  },
  turnLeech: {
    every: 0.5,
    play(fx, x, z, r) {
      fx.spiral(LIFE, 5, x, z, r * 1.6, r * 0.3, 5, 1.5, 0.2, 0.15, true);
      fx.mark(MARK.ripple, x, z, r, 0.6, TONES.blood, { param: 1.4, alpha: 0.5, follow: true });
    },
  },
  turnGold: {
    play(fx, x, z) {
      fx.mark(MARK.rays, x, z, 1.3, 0.5, TONES.holy, { param: 0.8 });
      fx.burst(COIN, 6, x, 0.5, z, 2.4, 4.5);
    },
  },
};
