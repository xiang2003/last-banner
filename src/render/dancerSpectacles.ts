import { DANCE, reachOf } from "../content/dancer";
import type { CueName } from "../game/cues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What 步步生花 looks like as it happens; spread into SPECTACLES. What stays on the ground is DancerView's. */

const PETAL = sparkLook({
  shape: SPARK.petal,
  color: 0xd8fff0,
  endColor: 0x3cc496,
  life: 0.75,
  size: 0.2,
  endSize: 0.1,
  gravity: 3.4,
  drag: 2.2,
});
const FALLEN = sparkLook({
  shape: SPARK.petal,
  color: 0x9ad8c0,
  endColor: 0x3c6458,
  life: 0.6,
  size: 0.17,
  endSize: 0.08,
  gravity: 5,
  drag: 1.6,
});
const GLINT = sparkLook({
  shape: SPARK.streak,
  color: 0xffffff,
  endColor: 0x7ce8c0,
  life: 0.28,
  size: 0.16,
  endSize: 0.03,
  gravity: 0,
  drag: 3,
});

export const DANCER_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  // (The flower itself is the view's: only a breath of it here, as it comes many times a second.)
  petal: {
    play(fx, x, z) {
      fx.rise(PETAL, 1, x, z, 0.15, 0.9);
    },
  },
  petalsLost: {
    play(fx, x, z) {
      fx.burst(FALLEN, 6, x, 0.3, z, 2.6, 1.8);
    },
  },
  danceClosed: {
    play(fx, x, z, r) {
      fx.rim(GLINT, 8, x, z, r * 0.92, 0.4, 1.6);
    },
  },
  // The flowers spring up behind the blade, along its way.
  blossom: {
    play(fx, x, z, _reach, way) {
      fx.fan(PETAL, 2, x, 0.25, z, way + 1.35, 0.4, 2.4, 2.4);
      fx.fan(PETAL, 2, x, 0.25, z, way - 1.35, 0.4, 2.4, 2.4);
    },
  },
  figure: {
    play(fx, x, z) {
      fx.burst(GLINT, 4, x, 0.6, z, 3, 1.4);
    },
  },
  danceCrescent: {
    play(fx, x, z, range, way) {
      // As wide as it cuts: that goes with the chain, as its way does.
      const wide = reachOf((range - DANCE.flight) / DANCE.flightPerPetal);
      fx.flyingSlash(x, z, way, wide, DANCE.flightSpeed, range, TONES.wind);
    },
  },
  roundDance: {
    play(fx, x, z, r) {
      fx.mark(MARK.glow, x, z, r, 0.4, TONES.wind, { alpha: 0.3 });
      fx.spiral(PETAL, 10 + r * 6, x, z, r * 0.25, r * 0.95, 1.1, 2.6, 0.15, 0.12);
    },
  },
};
