import type { ForestCue } from "../../game/forest/forestCues";
import type { Effects } from "../Effects";
import type { Spectacle } from "../spectacles";
import { MARK } from "../vfx/Marks";
import { TONES, toneOf } from "../vfx/palette";
import { SPARK, sparkLook } from "../vfx/Sparks";

/** The moments of 千年古森 on the field; spread into SPECTACLES. */

const LEAF = sparkLook({
  shape: SPARK.chip,
  color: 0xc8e070,
  endColor: 0x6a8a30,
  life: 1.2,
  size: 0.16,
  endSize: 0.1,
  gravity: 2.2,
  drag: 2.4,
  spin: 2,
  solid: true,
});
const TWIG = sparkLook({
  shape: SPARK.chip,
  color: 0x9a7a4a,
  endColor: 0x5a4630,
  life: 0.55,
  size: 0.13,
  endSize: 0.08,
  gravity: 12,
  spin: 3,
  solid: true,
});
const EARTH = sparkLook({
  shape: SPARK.puff,
  color: 0xa08a64,
  endColor: 0x5c5040,
  life: 0.5,
  size: 0.26,
  endSize: 0.55,
  drag: 3,
  solid: true,
});
const GLOW = sparkLook({
  color: 0xe4ffb0,
  endColor: 0x5ac060,
  life: 1,
  size: 0.13,
  endSize: 0.04,
  gravity: -1.6,
});
const GOLD = sparkLook({
  shape: SPARK.star,
  color: 0xfffbe0,
  endColor: TONES.holy.base,
  life: 1,
  size: 0.4,
  endSize: 0.1,
});
const ROOT = toneOf(0x9a7440);
const PALE = toneOf(0xd8f4c0);
const TAU = Math.PI * 2;
const { random, cos, sin } = Math;

/** A stone cries: the sound goes out over the ground. */
const cry: Spectacle = {
  play(fx, x, z) {
    fx.mark(MARK.ripple, x, z, 3.4, 0.9, PALE, { param: 3, alpha: 0.5 });
  },
};

/** Roots out of the ground anywhere within `size`, leaning away from the trunk. */
function roots(fx: Effects, x: number, z: number, size: number, count: number): void {
  for (let k = 0; k < count; k++) {
    const a = ((k + random()) / count) * TAU;
    const r = 1.7 + random() * (size - 2);
    fx.spike(x + cos(a) * r, z + sin(a) * r, 0.6 + random() * 0.6, a, ROOT, 0.55, true, random() * 0.14, 0.7);
  }
}

export const FOREST_SPECTACLES: Record<ForestCue, Spectacle> = {
  treeWake: {
    play(fx, x, z, size, golden) {
      const light = golden > 0 ? TONES.holy : TONES.heal;
      fx.mark(MARK.shock, x, z, size, 0.9, light, { from: 0.1, param: 0.1, alpha: 0.7 });
      fx.mark(MARK.cracks, x, z, size * 0.8, 1.6, TONES.earth, { alpha: 0.5 });
      fx.rim(LEAF, 30, x, z, 2.2, 2.4, 3.4, 1.6);
      fx.rise(golden > 0 ? GOLD : GLOW, 22, x, z, 3, 2.6, 0.7);
      roots(fx, x, z, size, 8);
    },
  },
  treeRoots: {
    play(fx, x, z, size) {
      roots(fx, x, z, size, 9);
      fx.rim(EARTH, 7, x, z, size * 0.55, 0.8, 1.2);
    },
    every: 0.2,
  },
  brambleCut: {
    play(fx, x, z, size, count) {
      const n = Math.min(4, Math.max(1, count));
      fx.burst(TWIG, 3 * n, x, 0.3, z, 2 + size * 0.5, 3.4);
      fx.burst(LEAF, 2 * n, x, 0.4, z, 1.6 + size * 0.4, 2.2);
    },
    every: 0.12,
  },
  cryOwl: cry,
  cryDeer: cry,
  cryWolf: cry,
  cryFrog: cry,
  cryCrow: cry,
  stagRun: {
    play(fx, x, z, size, heading) {
      // Light where its hooves come down, one after the other.
      const steps = Math.max(1, Math.floor(size / 2.2));
      for (let k = 0; k < Math.min(12, steps); k++) {
        const far = (k + 0.5) * 2.2;
        const [sx, sz] = [x + cos(heading) * far, z + sin(heading) * far];
        const delay = far / 15;
        fx.mark(MARK.shock, sx, sz, 1.5, 0.45, PALE, { from: 0.15, param: 0.2, alpha: 0.55, delay });
        fx.burst(LEAF, 3, sx, 0.2, sz, 2.2, 2.6, delay);
        fx.burst(GLOW, 2, sx, 0.5, sz, 1, 1, delay);
      }
    },
  },
  stagToss: {
    play(fx, x, z) {
      fx.burst(EARTH, 3, x, 0.3, z, 2.4, 2);
      fx.burst(GLOW, 4, x, 0.8, z, 3, 2);
    },
    most: 3,
  },
};
