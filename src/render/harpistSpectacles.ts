import type { CueName } from "../game/cues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What 五音 looks like as it happens; spread into SPECTACLES. The strings and the rings themselves are HarpView's. */

const LEAF = sparkLook({
  shape: SPARK.petal,
  color: 0xe4fff0,
  endColor: 0x58c890,
  life: 0.8,
  size: 0.19,
  endSize: 0.1,
  gravity: 1.6,
  drag: 1.8,
});
const NOTE = sparkLook({
  shape: SPARK.star,
  color: 0xfff6d0,
  endColor: 0xf0b848,
  life: 0.55,
  size: 0.2,
  endSize: 0.06,
  gravity: -1.2,
  drag: 2,
});
const BREATH = sparkLook({
  shape: SPARK.streak,
  color: 0xf0fff8,
  endColor: 0x7ce0b4,
  life: 0.3,
  size: 0.12,
  endSize: 0.03,
  gravity: 0,
  drag: 2.5,
});

export const HARPIST_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  harpNote: {
    play(fx, x, z) {
      fx.rise(NOTE, 1, x, z, 0.9, 1.1);
    },
  },
  // The more strings, the more leaves the wind has in it.
  harpChord: {
    play(fx, x, z, reach, n) {
      fx.mark(MARK.glow, x, z, reach * 0.7, 0.35, TONES.wind, { alpha: 0.05 + 0.03 * n });
      if (n > 1) fx.spiral(LEAF, 4 + n * 4, x, z, 0.5, reach * 0.8, 1.2, 3.2, 0.2, 0.2);
    },
  },
  harpRing: {
    play(fx, x, z, reach) {
      fx.rim(BREATH, 5, x, z, reach * 0.35, 0.35, 5);
    },
  },
  harpBack: {
    play(fx, x, z, reach, n) {
      fx.rim(LEAF, 8 + n * 2, x, z, reach * 0.95, 0.4, -5);
    },
  },
  harpHush: {
    play(fx, x, z) {
      fx.burst(BREATH, 4, x, 0.6, z, 3, 1.2);
    },
  },
};
