import type { ForestCrowdCue } from "../game/enemies/forest/forestCues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { toneOf } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What 千年古森's crowd looks like as it does its worst; spread into SPECTACLES. */
const { cos, sin, max } = Math;
/** The golden angle: turns of it never line up. */
const GOLDEN = 2.399963;

const SAP = toneOf(0x9ae05a);
const WOOD = toneOf(0x8a6a3e);
const TURF = toneOf(0x4a5a2c);

const LEAF = sparkLook({
  shape: SPARK.petal,
  color: 0xa8d85a,
  endColor: 0x5a7a2c,
  life: 1.5,
  size: 0.3,
  endSize: 0.22,
  gravity: 1.6,
  drag: 2.2,
  spin: 3,
  solid: true,
});
const SPLINTER = sparkLook({
  shape: SPARK.chip,
  color: 0xb08a58,
  endColor: 0x5a432a,
  life: 0.7,
  size: 0.24,
  endSize: 0.14,
  gravity: 15,
  drag: 0.5,
  spin: 2.6,
  solid: true,
});
const EARTH = sparkLook({
  shape: SPARK.puff,
  color: 0x8a7a58,
  endColor: 0x4e4a3a,
  life: 0.6,
  size: 0.4,
  endSize: 0.8,
  gravity: -0.4,
  drag: 3,
  solid: true,
});
const BLADE = sparkLook({
  shape: SPARK.petal,
  color: 0x7aa04a,
  endColor: 0x4a6a30,
  life: 0.6,
  size: 0.18,
  endSize: 0.12,
  gravity: 4,
  drag: 1.8,
  spin: 2,
  solid: true,
});
const GLINT = sparkLook({
  color: 0xe8ffb0,
  endColor: 0x7ac040,
  life: 0.9,
  size: 0.13,
  endSize: 0.04,
  gravity: -1.2,
  drag: 0.9,
});

export const FOREST_CROWD_SPECTACLES: Partial<Record<ForestCrowdCue, Spectacle>> = {
  // Roots feel their way out of it, the ground glows, and it sheds its first leaves.
  treelingRoots: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.glow, x, z, r * 1.5, max(0.3, seconds), SAP, { alpha: 0.7 });
      fx.mark(MARK.cracks, x, z, r * 1.25, max(0.3, seconds) + 0.5, WOOD, { from: 0.3, alpha: 0.8 });
      fx.rise(GLINT, 9, x, z, r * 0.8, 1.8, max(0, seconds - 0.4));
      for (let k = 0; k < 5; k++) {
        const a = k * GOLDEN;
        fx.spike(x + cos(a) * r * 0.75, z + sin(a) * r * 0.75, 0.3, a, WOOD, 1, true, k * 0.1);
      }
    },
  },
  // It stands up: leaves come down all round it.
  treelingGrown: {
    play(fx, x, z, size) {
      fx.mark(MARK.shock, x, z, 1.9, 0.45, SAP, { from: 0.15, param: 0.1 });
      fx.rim(EARTH, 9, x, z, 0.7, 2.6, 0.7);
      fx.burst(LEAF, 16, x, 1.4 * max(1, size), z, 2.4, 2.6);
      fx.burst(SPLINTER, 6, x, 0.4, z, 3, 4);
    },
  },
  thorns: {
    most: 3,
    play(fx, x, z, r, seconds) {
      const count = Math.round(4 + r * 3);
      for (let k = 0; k < count; k++) {
        const a = k * GOLDEN;
        const d = r * 0.88 * Math.sqrt((k + 0.4) / count);
        const lean = (k % 3) - 1;
        fx.spike(
          x + cos(a) * d,
          z + sin(a) * d,
          0.34 + 0.12 * (k % 3),
          a,
          WOOD,
          max(0.4, seconds),
          true,
          k * 0.03,
          lean * 0.3,
        );
      }
      fx.burst(LEAF, 5, x, 0.7, z, 1.8, 2);
      fx.mark(MARK.bog, x, z, r, max(0.4, seconds), SAP, { alpha: 0.35 });
    },
  },
  // Turf flies up behind its heels.
  deerBound: {
    most: 3,
    play(fx, x, z, _size, heading) {
      fx.fan(EARTH, 4, x, 0.15, z, heading + Math.PI, 0.7, 2.2, 0.7);
      fx.fan(LEAF, 3, x, 0.3, z, heading + Math.PI, 0.9, 2.4, 1.6);
    },
  },
  leavesGiven: {
    most: 3,
    play(fx, x, z, r) {
      fx.mark(MARK.glow, x, z, r + 0.9, 0.8, SAP, { alpha: 0.6 });
      fx.spiral(LEAF, 9, x, z, r + 1.6, r + 0.3, 3.2, 1.2, 0.3, 0.3);
    },
  },
  leafStruck: {
    most: 4,
    play(fx, x, z) {
      fx.burst(LEAF, 4, x, 1, z, 2.4, 1.8);
      fx.burst(GLINT, 3, x, 1, z, 3, 1.5);
    },
  },
  // Off the ground, all three at once.
  stagLeap: {
    most: 3,
    play(fx, x, z) {
      fx.rim(EARTH, 6, x, z, 0.5, 2.4, 0.8);
      fx.burst(LEAF, 3, x, 0.3, z, 2, 2.4);
    },
  },
  // Turf behind each of them, and where they trod the grass lies flat for a while.
  herdTreads: {
    most: 3,
    play(fx, x, z, abreast, heading) {
      const [c, s] = [cos(heading), sin(heading)];
      for (let k = 0; k < Math.min(3, abreast); k++) {
        const off = (k - (Math.min(3, abreast) - 1) / 2) * 1.55;
        const [px, pz] = [x - s * off, z + c * off];
        fx.fan(EARTH, 1, px, 0.12, pz, heading + Math.PI, 0.6, 1.8, 0.7);
        fx.mark(MARK.scorch, px, pz, 0.42, 1.6, TURF, { alpha: 0.4 });
      }
    },
  },
  grassStirs: {
    every: 0.12,
    play(fx, x, z) {
      fx.fan(BLADE, 3, x, 0.15, z, 0, Math.PI, 0.9, 1.5);
    },
  },
  crownShaken: {
    play(fx, x, z, size) {
      fx.burst(LEAF, 26, x, 2.6 * max(1, size), z, 4, 1.6);
      fx.burst(SPLINTER, 10, x, 2 * max(1, size), z, 4, 3);
      fx.mark(MARK.shock, x, z, 3, 0.5, SAP, { from: 0.2, param: 0.08 });
    },
  },
};
