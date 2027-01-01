import { BRIDGE, DUELS, FORGE, FUSE, PETALS } from "../content/tales";
import type { TaleCue } from "../game/tale/taleCues";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { STONE_COLORS } from "./tale/stoneColors";
import { MARK } from "./vfx/Marks";
import { toneOf, TONES } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** The moments of 英雄外傳; spread into SPECTACLES. What stands there for long belongs to ./tale. */

const GLITTER = sparkLook({ color: 0xffffff, endColor: 0xffd36a, life: 0.8, size: 0.14, endSize: 0.03 });
const STAR = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: TONES.holy.base,
  life: 0.7,
  size: 0.3,
  endSize: 0.1,
  drag: 2,
});
/** Leaves torn out of a book. */
const LEAF = sparkLook({
  shape: SPARK.petal,
  color: 0xfff2d0,
  endColor: 0xc8a468,
  life: 1.5,
  size: 0.26,
  endSize: 0.2,
  gravity: 1.6,
  drag: 1.4,
  spin: 1.2,
  solid: true,
});
const WOOD = sparkLook({
  shape: SPARK.chip,
  color: 0xc8905a,
  endColor: 0x5c3820,
  life: 0.6,
  size: 0.2,
  endSize: 0.12,
  gravity: 13,
  spin: 3,
  solid: true,
});
const STONE = sparkLook({
  shape: SPARK.chip,
  color: 0xa8a4b4,
  endColor: 0x4c4858,
  life: 0.6,
  size: 0.2,
  endSize: 0.12,
  gravity: 13,
  spin: 3,
  solid: true,
});
const SPLASH = sparkLook({
  color: 0xe8f8ff,
  endColor: 0x4f8cc0,
  life: 0.7,
  size: 0.2,
  endSize: 0.08,
  gravity: 12,
});
const SMOKE = sparkLook({
  shape: SPARK.puff,
  color: 0x8c8894,
  endColor: 0x3a3842,
  life: 0.9,
  size: 0.3,
  endSize: 0.7,
  gravity: -1.2,
});
const STEAM = sparkLook({
  shape: SPARK.puff,
  color: 0xf0f6fa,
  endColor: 0x90a0b0,
  life: 0.8,
  size: 0.28,
  endSize: 0.7,
  gravity: -2,
});
const EMBER = sparkLook({
  color: 0xfff0b0,
  endColor: 0xe8501a,
  life: 0.7,
  size: 0.15,
  endSize: 0.04,
  gravity: 7,
});
const FLAME = sparkLook({
  shape: SPARK.flame,
  color: 0xffe08a,
  endColor: 0xd8481a,
  life: 0.55,
  size: 0.36,
  endSize: 0.1,
  gravity: -2.4,
  drag: 1.4,
});
const SLIVER = sparkLook({
  shape: SPARK.streak,
  color: 0xffffff,
  endColor: TONES.steel.base,
  life: 0.26,
  size: 0.14,
  endSize: 0.04,
  drag: 3,
});
const COIN = sparkLook({
  color: 0xffe48a,
  endColor: 0xd48e18,
  life: 0.8,
  size: 0.2,
  endSize: 0.16,
  gravity: 12,
  solid: true,
});
const GHOST = sparkLook({
  shape: SPARK.flame,
  color: 0xc8fff0,
  endColor: 0x2c9c88,
  life: 0.9,
  size: 0.28,
  endSize: 0.08,
  gravity: -2.4,
  drag: 1.4,
});
const PETAL = sparkLook({
  shape: SPARK.petal,
  color: 0xffc0cc,
  endColor: 0xe0607e,
  life: 0.9,
  size: 0.26,
  endSize: 0.16,
  gravity: 3.4,
  drag: 1.6,
  spin: 1.4,
  solid: true,
});
const WILTED = { ...PETAL, color: 0x8a7478, endColor: 0x4a3c40 };

/** The colour of a stone, and sparks of it. */
const SUNG = STONE_COLORS.map((color) => ({
  tone: toneOf(color),
  spark: sparkLook({
    shape: SPARK.star,
    color: 0xffffff,
    endColor: color,
    life: 0.7,
    size: 0.26,
    endSize: 0.08,
  }),
}));

/** Something of wood bursts. */
const breaks = (fx: Effects, x: number, y: number, z: number, n: number): void => {
  fx.burst(WOOD, n, x, y, z, 3.6, 3.6);
  fx.burst(SMOKE, Math.ceil(n / 4), x, 0.3, z, 1.6, 0.8);
};

const blast = (fx: Effects, x: number, z: number, r: number): void => {
  fx.mark(MARK.flash, x, z, r * 0.7, 0.4, TONES.fire, { from: 0.25, alpha: 0.75 });
  fx.mark(MARK.shock, x, z, r, 0.45, TONES.fire, { from: 0.15, param: 0.14 });
  fx.mark(MARK.scorch, x, z, r * 0.6, 3, TONES.fire, { alpha: 0.7 });
  fx.burst(EMBER, 8 + 4 * r, x, 0.6, z, 2 + 1.2 * r, 4 + 0.4 * r);
  fx.burst(SMOKE, 3 + 2 * r, x, 0.5, z, 0.5 * r, 1.2);
};

export const TALE_SPECTACLES: Record<TaleCue, Spectacle> = {
  taleBegin: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 7, 1, TONES.holy, { from: 0.05, param: 0.05, alpha: 0.55 });
      fx.rim(LEAF, 16, x, z, 0.7, 3.4, 3.2);
    },
  },
  taleMedal: {
    play(fx, x, z, _size, medals) {
      fx.mark(MARK.shock, x, z, 1.8 + 0.5 * medals, 0.5, TONES.holy, {
        from: 0.2,
        param: 0.12,
        follow: true,
      });
      fx.pillar(x, z, TONES.holy, 0.16, 0.8, 8, { follow: true, alpha: 0.55 });
      fx.burst(STAR, 4 + 4 * medals, x, 1.3, z, 3, 3.4);
    },
  },
  taleWon: {
    play(fx, x, z, _size, medals) {
      for (let k = 0; k < 3; k++)
        fx.mark(MARK.shock, x, z, 6 + 3 * k, 0.9, TONES.holy, {
          from: 0.05,
          param: 0.05,
          alpha: 0.6 - 0.15 * k,
          delay: 0.16 * k,
        });
      fx.mark(MARK.rays, x, z, 3, 1.1, TONES.holy, { alpha: 0.5 });
      fx.rim(LEAF, 20 + 8 * medals, x, z, 1, 4.6, 5);
      fx.burst(STAR, 10, x, 1.2, z, 4, 4);
    },
  },
  taleLost: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 4, 0.8, TONES.shadow, { from: 0.1, param: 0.1, alpha: 0.6 });
      fx.rim(WILTED, 12, x, z, 0.5, 1.8, 2);
    },
  },
  cartAway: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.4, 0.5, TONES.holy, { from: 0.2, param: 0.1, alpha: 0.7 });
      fx.rise(GLITTER, 9, x, z, 1, 2.2, 0.3);
    },
  },
  cartBitten: { most: 3, play: (fx, x, z) => breaks(fx, x, 0.8, z, 4) },
  cartLost: {
    play(fx, x, z) {
      breaks(fx, x, 0.8, z, 22);
      fx.mark(MARK.shock, x, z, 2.4, 0.4, TONES.earth, { from: 0.15, param: 0.12, alpha: 0.7 });
    },
  },
  ropeCut: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.8, 0.35, TONES.steel, { from: 0.2, param: 0.12 });
      fx.burst(SLIVER, 9, x, 1.2, z, 6, 2);
      fx.burst(WOOD, 7, x, 1, z, 3, 4);
    },
  },
  bridgeFalls: {
    play(fx, x, z) {
      const { half, bank } = BRIDGE;
      for (let k = 0; k < 9; k++) {
        const at = x + ((k % 3) - 1) * half;
        const deep = z + (Math.floor(k / 3) - 1) * bank * 0.75;
        fx.burst(SPLASH, 9, at, 0.2, deep, 2.6, 7, 0.25 + 0.07 * k);
        if (k % 2 === 0) fx.burst(WOOD, 7, at, 0.6, deep, 3.4, 5, 0.05 * k);
      }
      for (let k = 0; k < 3; k++)
        fx.mark(MARK.ripple, x, z, 4 + 1.6 * k, 1.5, TONES.frost, {
          from: 0.2,
          alpha: 0.5,
          delay: 0.3 + 0.2 * k,
        });
    },
  },
  lampFull: {
    most: 2,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 3.2, 0.6, TONES.holy, { from: 0.15, param: 0.1, alpha: 0.7 });
      fx.rise(FLAME, 6, x, z, 0.35, 2.4, 0.2);
      fx.rise(GLITTER, 9, x, z, 0.9, 2, 0.3);
    },
  },
  lampLow: {
    most: 2,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.5, 0.6, TONES.fire, { from: 1.6, param: 0.12, alpha: 0.5 });
      fx.rise(SMOKE, 3, x, z, 0.2, 1.4, 0.3);
    },
  },
  lampBitten: { most: 3, play: (fx, x, z) => fx.burst(EMBER, 5, x, 1.1, z, 2.8, 2.4) },
  lampOut: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 3, 0.7, TONES.shadow, { from: 0.1, param: 0.12, alpha: 0.7 });
      fx.rise(SMOKE, 12, x, z, 0.5, 2.2, 0.5);
    },
  },
  duelLine: {
    play(fx, x, z) {
      fx.burst(SLIVER, 4, x, 1.5, z, 3, 1.4);
    },
  },
  duelFlash: {
    play(fx, x, z, yaw, long) {
      if (long > 0) {
        const dx = (-Math.sin(yaw) * long) / 2;
        const dz = (-Math.cos(yaw) * long) / 2;
        fx.thrust(x - dx, z - dz, x + dx, z + dz, TONES.steel, 0.34, 0.34);
        fx.burst(SLIVER, 8, x + dx, 0.9, z + dz, 5, 1.6);
        return;
      }
      fx.slash(x, z, 0, Math.PI, DUELS.ring * 0.72, 0.7, TONES.steel, 0.34);
      fx.rim(SLIVER, 16, x, z, DUELS.ring * 0.6, 4, 1);
    },
  },
  duelOpen: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, DUELS.reach, 0.4, TONES.holy, { from: 1.7, param: 0.1 });
      fx.burst(STAR, 7, x, 1.5, z, 2.4, 2.6);
    },
  },
  duelCut: {
    play(fx, x, z, yaw) {
      // (The blade goes across, and a line of light stays where it went.)
      const dx = Math.cos(yaw) * 2.6;
      const dz = -Math.sin(yaw) * 2.6;
      fx.thrust(x - dx, z - dz, x + dx, z + dz, TONES.holy, 0.3, 0.42);
      fx.slash(x, z, -yaw - Math.PI / 2, 1.5, 2, 0.5, TONES.steel, 0.32);
      fx.mark(MARK.shock, x, z, 4.4, 0.6, TONES.holy, { from: 0.08, param: 0.07, alpha: 0.7 });
      fx.burst(SLIVER, 12, x, 1, z, 7, 2.4);
      fx.burst(PETAL, 14, x, 1, z, 3.4, 3.6);
    },
  },
  duelWound: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2, 0.4, TONES.shadow, { from: 0.2, param: 0.14, follow: true });
      fx.burst(SLIVER, 8, x, 1, z, 4, 2.4);
    },
  },
  coalPicked: {
    most: 2,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 0.9, 0.25, TONES.fire, { from: 0.4, param: 0.14, alpha: 0.6, follow: true });
      fx.burst(EMBER, 4, x, 0.6, z, 1.6, 2.6);
    },
  },
  coalThrown: {
    play(fx) {
      fx.rise(FLAME, 5, 0, 0, 0.7, 3.4, 0.15);
      fx.burst(EMBER, 6, 0, 1.7, 0, 2, 4.6, 0.3);
    },
  },
  forgeBlow: {
    play(fx, x, z, _size, blows) {
      const r = FORGE.blow;
      for (let k = 0; k < 2; k++)
        fx.mark(MARK.shock, x, z, r * (1 - 0.3 * k), 0.6, TONES.fire, {
          from: 0.08,
          param: 0.09,
          alpha: 0.9 - 0.3 * k,
          delay: 0.1 * k,
        });
      fx.mark(MARK.cracks, x, z, r * 0.55, 1.6, TONES.fire, { alpha: 0.85 });
      fx.pillar(x, z, TONES.fire, 0.34, 0.8, 11, { alpha: 0.7 });
      fx.burst(EMBER, 26 + 3 * blows, x, 2, z, 7, 7);
      fx.rim(FLAME, 16, x, z, 1.4, 6, 1.6);
      fx.burst(STAR, 8, x, 3.4, z, 3.4, 3);
    },
  },
  forgeDoused: {
    most: 3,
    play: (fx, x, z) => fx.rise(STEAM, 5, x, z, 0.4, 2, 0.2),
  },
  forgeCold: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 4, 0.8, TONES.frost, { from: 0.1, param: 0.12, alpha: 0.6 });
      fx.rise(STEAM, 20, x, z, 1.4, 2.6, 0.7);
    },
  },
  fireJoined: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 5, 0.8, TONES.holy, { from: 0.1, param: 0.08, alpha: 0.7 });
      fx.mark(MARK.glow, x, z, 3, 1.1, TONES.fire, { alpha: 0.6 });
      fx.rise(FLAME, 10, x, z, 0.5, 3.4, 0.35);
      fx.burst(EMBER, 12, x, 0.8, z, 3, 5);
    },
  },
  graveOpens: {
    most: 2,
    play(fx, x, z) {
      fx.pillar(x, z, TONES.heal, 0.2, 0.7, 5, { alpha: 0.5 });
      fx.mark(MARK.cracks, x, z, 1.4, 1, TONES.heal, { alpha: 0.7 });
      fx.rise(GHOST, 7, x, z, 0.5, 2.4, 0.25);
      fx.burst(STONE, 6, x, 0.2, z, 2.4, 3.6);
    },
  },
  gateStruck: {
    most: 2,
    play(fx, x, z) {
      fx.burst(WOOD, 4, x, 1.4, z + 0.5, 2.6, 2.4);
      fx.burst(GHOST, 3, x, 1, z + 0.6, 1.8, 1.4);
    },
  },
  gateFalls: {
    play(fx, x, z) {
      for (let k = -2; k <= 2; k++) breaks(fx, x + k * 1.1, 1.6, z + 0.6, 12);
      fx.mark(MARK.shock, x, z + 1, 7, 0.8, TONES.heal, { from: 0.08, param: 0.08, alpha: 0.7 });
      fx.rise(GHOST, 18, x, z + 1, 2.4, 3.4, 0.6);
    },
  },
  wagerWon: {
    play(fx, x, z, _size, rounds) {
      fx.mark(MARK.shock, x, z, 3 + 0.4 * rounds, 0.6, TONES.holy, { from: 0.1, param: 0.1, follow: true });
      fx.burst(COIN, 8 + 3 * rounds, x, 1, z, 3.4, 5);
    },
  },
  wagerLoss: {
    most: 2,
    play: (fx, x, z) => fx.burst(COIN, 6, x, 1, z, 4, 3.6),
  },
  wagerPlates: {
    play(fx, x, z) {
      fx.mark(MARK.pips, x, z, 2.2, 0.9, TONES.holy, { param: 6, alpha: 0.7, follow: true });
      fx.burst(STAR, 6, x, 1, z, 2.6, 3);
    },
  },
  wagerTaken: {
    play(fx, x, z, _size, pot) {
      fx.mark(MARK.rays, x, z, 2.6, 0.9, TONES.holy, { alpha: 0.7, follow: true });
      fx.pillar(x, z, TONES.holy, 0.24, 0.9, 9, { follow: true, alpha: 0.6 });
      fx.burst(COIN, Math.min(44, 12 + pot / 6), x, 1.2, z, 3.6, 7);
    },
  },
  sparkStamped: {
    every: 0.22,
    play: (fx, x, z) => fx.burst(SMOKE, 2, x, 0.3, z, 1.4, 1.2),
  },
  sparkOut: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2, 0.5, TONES.shadow, { from: 0.2, param: 0.14, alpha: 0.7 });
      fx.rise(SMOKE, 9, x, z, 0.3, 2.2, 0.4);
    },
  },
  sparkLit: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.6, 0.4, TONES.fire, { from: 0.15, param: 0.14 });
      fx.burst(EMBER, 14, x, 0.5, z, 4, 4);
    },
  },
  trailKeg: { most: 3, play: (fx, x, z) => blast(fx, x, z, FUSE.blast) },
  fuseEnd: {
    play(fx, x, z) {
      blast(fx, x, z + 1, 9);
      for (let k = 0; k < 5; k++) {
        const at = x + (k - 2) * 1.7;
        fx.burst(STONE, 12, at, 1.6, z, 5, 8, 0.06 * k);
        fx.burst(FLAME, 7, at, 1, z + 0.6, 3.4, 4.6, 0.08 * k);
      }
      fx.pillar(x, z + 1, TONES.fire, 0.6, 1, 14, { alpha: 0.7 });
    },
  },
  petalStep: {
    most: 2,
    play(fx, x, z, _size, row) {
      const more = Math.min(1, row / 24);
      fx.mark(MARK.shock, x, z, 1.5 + 0.7 * more, 0.35, TONES.rose, { from: 0.3, param: 0.12, alpha: 0.75 });
      fx.bloom(PETAL, 6, x, 0.3, z, 1.5 + more, 2.4, row * 0.4);
      if (row % 4 === 0) fx.burst(STAR, 4, x, 0.6, z, 2, 2.6);
    },
  },
  petalMissed: {
    play: (fx, x, z) => fx.rim(WILTED, 5, x, z, 0.3, 0.9, 1.2),
  },
  petalRing: {
    play(fx, x, z) {
      const r = PETALS.reach;
      fx.mark(MARK.shock, x, z, r, 0.55, TONES.rose, { from: 0.1, param: 0.1 });
      for (let k = 0; k < 2; k++)
        fx.slash(x, z, k * Math.PI, 1.5, r * 0.8, 0.5, TONES.rose, 0.36, { follow: true, delay: 0.05 * k });
      fx.rim(PETAL, 26, x, z, 0.8, 8, 2.6);
    },
  },
  stoneTone: {
    play(fx, x, z, _size, stone) {
      const { tone, spark } = SUNG[Math.abs(Math.round(stone)) % SUNG.length];
      for (let k = 0; k < 2; k++)
        fx.mark(MARK.shock, x, z, 2 + 1.1 * k, 0.6, tone, {
          from: 0.25,
          param: 0.1,
          alpha: 0.85 - 0.3 * k,
          delay: 0.12 * k,
        });
      fx.rise(spark, 7, x, z, 0.9, 2.6, 0.3);
    },
  },
  stoneWrong: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.4, 0.5, TONES.shadow, { from: 0.2, param: 0.16, alpha: 0.8 });
      fx.rise(SMOKE, 6, x, z, 0.6, 1.6, 0.2);
    },
  },
  tuneDone: {
    play(fx, x, z) {
      SUNG.forEach(({ tone, spark }, k) => {
        fx.mark(MARK.shock, x, z, 9, 1, tone, { from: 0.06, param: 0.05, alpha: 0.6, delay: 0.14 * k });
        fx.rim(spark, 6, x, z, 1, 5.4, 3, k, 0.14 * k);
      });
    },
  },
};
