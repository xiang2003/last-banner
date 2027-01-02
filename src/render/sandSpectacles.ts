import type { SandCue } from "../game/sand/sandCues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** The moments of 沙盤推演 on the sand; spread into SPECTACLES. The table itself is SandView's. */

const SAND = sparkLook({
  shape: SPARK.puff,
  color: 0xe6d09a,
  endColor: 0xa88a52,
  life: 0.55,
  size: 0.26,
  endSize: 0.6,
  drag: 3.4,
  solid: true,
});
const GRAIN = sparkLook({
  color: 0xf0dca8,
  endColor: 0xb8965a,
  life: 0.5,
  size: 0.13,
  gravity: 12,
  solid: true,
});
const COIN = sparkLook({
  shape: SPARK.star,
  color: 0xfff2b0,
  endColor: TONES.holy.base,
  life: 0.7,
  size: 0.34,
  endSize: 0.12,
  gravity: 7,
});
const GLINT = sparkLook({
  shape: SPARK.star,
  color: 0xfffbe0,
  endColor: TONES.holy.base,
  life: 0.9,
  size: 0.46,
  endSize: 0.1,
});
const PAPER = sparkLook({
  shape: SPARK.petal,
  color: 0xf4e6c0,
  endColor: 0xc2a468,
  life: 0.9,
  size: 0.3,
  gravity: 2,
  drag: 2.2,
  solid: true,
});
const TAU = Math.PI * 2;

export const SAND_SPECTACLES: Record<SandCue, Spectacle> = {
  sandBuy: {
    play(fx, x, z, size) {
      if (size === 0) return;
      fx.mark(MARK.ripple, x, z, 1.25, 0.5, TONES.earth, { param: 2, alpha: 0.8 });
      fx.burst(SAND, 7, x, 0.15, z, 2.2, 0.9);
      fx.burst(GRAIN, 6, x, 0.2, z, 2.6, 3);
    },
  },
  sandMove: {
    play(fx, x, z) {
      fx.mark(MARK.ripple, x, z, 0.95, 0.4, TONES.earth, { param: 2, alpha: 0.7 });
      fx.burst(SAND, 4, x, 0.12, z, 1.7, 0.6);
    },
  },
  sandMerge: {
    play(fx, x, z, _size, star) {
      const wide = star > 2 ? 2.9 : 2.1;
      fx.mark(MARK.rays, x, z, wide, 0.9, TONES.holy, { alpha: 0.85 });
      fx.mark(MARK.shock, x, z, wide, 0.5, TONES.holy, { from: 0.15, param: 0.12, alpha: 0.9 });
      if (star > 2) fx.mark(MARK.rune, x, z, 1.7, 1.1, TONES.holy, { alpha: 0.8 });
      fx.rise(GLINT, star > 2 ? 20 : 12, x, z, 0.7, 2.6, 0.3);
      fx.burst(SAND, 6, x, 0.15, z, 2.6, 0.9);
    },
  },
  sandSell: {
    play(fx, x, z) {
      fx.burst(COIN, 9, x, 1, z, 2.4, 3.6);
    },
  },
  // (What is new lies on the screen, not on the table.)
  sandDeal: { play() {} },
  sandGrow: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 5.4, 0.7, TONES.holy, { from: 0.1, param: 0.05, alpha: 0.75 });
      fx.mark(MARK.glow, x, z, 2, 0.45, TONES.holy, { alpha: 0.5 });
      fx.rise(GLINT, 12, x, z, 1.2, 2.2, 0.3);
    },
  },
  sandTactic: {
    play(fx, x, z) {
      fx.mark(MARK.rays, x, z, 3, 0.9, TONES.holy, { alpha: 0.6 });
      fx.mark(MARK.swirl, x, z, 2.2, 1, TONES.earth, { param: 0.6, alpha: 0.5 });
      fx.burst(PAPER, 14, x, 1.2, z, 3, 3);
    },
  },
  sandDrum: {
    play(fx, x, z) {
      // Two beats: the sand jumps, all the way to the rim.
      for (const at of [0, 0.34]) {
        fx.mark(MARK.shock, x, z, 9.5, 0.75, TONES.earth, {
          from: 0.05,
          param: 0.035,
          alpha: 0.6,
          delay: at,
        });
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * TAU + at;
          fx.spark(
            SAND,
            x + Math.cos(a) * 3.4,
            0.1,
            z + Math.sin(a) * 3.4,
            Math.cos(a) * 5,
            1.2,
            Math.sin(a) * 5,
            at + 0.08,
          );
        }
      }
    },
  },
  sandCharge: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 6, 0.6, TONES.holy, { from: 0.15, param: 0.06, alpha: 0.75 });
      fx.mark(MARK.rays, x, z, 3.2, 0.6, TONES.holy, { alpha: 0.5 });
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * TAU;
        fx.spark(
          SAND,
          x + Math.cos(a) * 1.4,
          0.12,
          z + Math.sin(a) * 1.4,
          Math.cos(a) * 7,
          0.8,
          Math.sin(a) * 7,
        );
      }
    },
  },
  sandBroken: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 9.5, 0.95, TONES.holy, { from: 0.05, param: 0.045, alpha: 0.85 });
      fx.mark(MARK.rays, x, z, 4.6, 1.2, TONES.holy, { alpha: 0.65 });
      fx.rise(GLINT, 26, x, z, 3.2, 2.6, 0.5);
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * TAU;
        fx.spark(SAND, x + Math.cos(a) * 2, 0.12, z + Math.sin(a) * 2, Math.cos(a) * 8, 1, Math.sin(a) * 8);
      }
    },
  },
  sandLost: {
    play(fx, x, z) {
      fx.mark(MARK.swirl, x, z, 4.6, 1.3, TONES.earth, { param: -0.8, alpha: 0.7 });
      fx.mark(MARK.shock, x, z, 3, 0.6, TONES.blood, { from: 0.1, param: 0.1, alpha: 0.7 });
      fx.burst(SAND, 16, x, 0.3, z, 4, 1.6);
    },
  },
};
