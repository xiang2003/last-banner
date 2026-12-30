import { GIFT, GIFT_IDS, type GiftId } from "../content/arena";
import type { ArenaCue } from "../game/arena/arenaCues";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** The moments of 鏡中擂台; spread into SPECTACLES. Whatever stands there for long is ArenaView's. */

/** A splinter of the mirror, and a drop of it where it gives way like water. */
const GLASS = sparkLook({
  shape: SPARK.chip,
  color: 0xeefaff,
  endColor: 0x6fb0cc,
  life: 0.7,
  size: 0.24,
  endSize: 0.12,
  gravity: 13,
  spin: 3,
  solid: true,
});
const DROP = sparkLook({ color: 0xd4f4ff, endColor: 0x4f9cb8, life: 0.6, size: 0.12, gravity: 11 });
const PETAL = sparkLook({
  shape: SPARK.petal,
  color: 0xffe48e,
  endColor: 0xd08a24,
  life: 2.2,
  size: 0.24,
  endSize: 0.2,
  gravity: 3.4,
  drag: 1.1,
  spin: 0.9,
  solid: true,
});
const BLOSSOM = { ...PETAL, color: 0xffc0cc, endColor: 0xd8607e };
const TWINKLE = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: TONES.holy.base,
  life: 0.6,
  size: 0.28,
  endSize: 0.1,
  drag: 2,
});
const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xb8a898,
  endColor: 0x5e5450,
  life: 0.7,
  size: 0.32,
  endSize: 0.7,
  drag: 2.4,
  solid: true,
});
const HEAL = sparkLook({
  shape: SPARK.plus,
  color: TONES.heal.hot,
  endColor: TONES.heal.base,
  life: 0.9,
  size: 0.24,
  endSize: 0.12,
  gravity: -1.4,
});
const SLIVER = sparkLook({
  shape: SPARK.streak,
  color: 0xf4fff8,
  endColor: TONES.wind.base,
  life: 0.22,
  size: 0.12,
  endSize: 0.04,
  drag: 3,
});

/** Flowers fly in from all round the ring, whose middle is (0, 0). */
const RIM = 12;
function shower(fx: Effects, petals: number): void {
  fx.rim(PETAL, petals * 0.6, 0, 0, RIM, -9, 8);
  fx.rim(BLOSSOM, petals * 0.4, 0, 0, RIM, -6.5, 9);
}

/** What is picked up does its good to the hero. */
const TAKEN: Readonly<Record<GiftId, (fx: Effects, x: number, z: number) => void>> = {
  fruit: (fx, x, z) => {
    fx.mark(MARK.glow, x, z, 1.8, 0.7, TONES.heal, { alpha: 0.6, follow: true });
    fx.rise(HEAL, 9, x, z, 0.8, 1.8, 0.4, true);
  },
  garland: (fx, x, z) => {
    fx.mark(MARK.shock, x, z, 1.5, 0.45, TONES.rose, { from: 1.4, param: 0.16, follow: true });
    fx.spiral(BLOSSOM, 12, x, z, 1.4, 0.6, 5, 1.6, 0.3, 0.3, true);
  },
  drum: (fx, x, z) => {
    for (let k = 0; k < 3; k++)
      fx.mark(MARK.shock, x, z, 1.4 + k * 0.6, 0.34, TONES.fire, {
        from: 0.3,
        param: 0.12,
        alpha: 0.75 - 0.2 * k,
        delay: k * 0.13,
        follow: true,
      });
  },
  net: (fx, x, z) => fx.mark(MARK.shock, x, z, 1.6, 0.4, TONES.wind, { from: 0.2, param: 0.12 }),
  cup: (fx, x, z) => {
    fx.mark(MARK.rays, x, z, 1.7, 0.6, TONES.holy, { alpha: 0.7, follow: true });
    fx.burst(TWINKLE, 12, x, 1, z, 2.6, 3.4);
  },
};

const breaks = (fx: Effects, x: number, z: number, n: number, reach: number) => {
  fx.burst(GLASS, n, x, 1.1, z, 6, 5);
  fx.rim(GLASS, n / 2, x, z, 0.4, 4, 2.4);
  fx.mark(MARK.shock, x, z, reach, 0.4, TONES.steel, { from: 0.15, param: 0.1, alpha: 0.8 });
};

export const ARENA_SPECTACLES: Record<ArenaCue, Spectacle> = {
  arenaRise: {
    most: 4,
    play(fx, x, z) {
      for (let k = 0; k < 3; k++)
        fx.mark(MARK.ripple, x, z, 1.5 + k * 0.7, 0.95, TONES.frost, {
          from: 0.15,
          alpha: 0.75 - k * 0.2,
          delay: k * 0.17,
        });
      fx.rim(DROP, 14, x, z, 0.5, 1.8, 3.6);
    },
  },
  arenaCall: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 6, 0.6, TONES.holy, { from: 0.08, param: 0.07, alpha: 0.7 });
      fx.mark(MARK.rays, x, z, 2.2, 0.6, TONES.holy, { alpha: 0.6 });
      fx.burst(TWINKLE, 12, x, 0.9, z, 3, 3);
    },
  },
  arenaWin: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.9, TONES.holy, { from: 0.04, param: 0.05, alpha: 0.6 });
      shower(fx, 90);
    },
  },
  arenaCheer: { play: (fx) => shower(fx, 34) },
  arenaGift: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.3, 0.4, TONES.holy, { from: 0.15, param: 0.14, alpha: 0.8 });
      fx.burst(TWINKLE, 5, x, 0.5, z, 1.4, 2.4);
    },
  },
  arenaTake: { play: (fx, x, z, _r, value) => TAKEN[GIFT_IDS[value] ?? "cup"](fx, x, z) },
  arenaBoo: {
    most: 4,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.4, 0.5, TONES.shadow, { from: 0.15, param: 0.16 });
      fx.rim(DUST, 14, x, z, 0.5, 3.2, 1.4);
    },
  },
  arenaHair: {
    // (Often: hardly more than a breath of air.)
    most: 1,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1, 0.2, TONES.wind, { from: 0.6, param: 0.07, alpha: 0.3, follow: true });
      fx.rim(SLIVER, 4, x, z, 0.5, 3, 0.8);
    },
  },
  arenaNet: {
    most: 3,
    play(fx, x, z, r) {
      const reach = Math.max(0.8, r);
      fx.mark(MARK.web, x, z, reach * 1.25, GIFT.net.seconds, TONES.wind, { from: 0.4, alpha: 0.85 });
      fx.mark(MARK.shock, x, z, reach * 1.6, 0.35, TONES.wind, { from: 1.2, param: 0.1, alpha: 0.6 });
      fx.rim(DUST, 8, x, z, reach * 0.8, 1.4, 0.8);
    },
  },
  arenaStep: {
    most: 3,
    play(fx, x, z, r) {
      for (let k = 0; k < 2; k++)
        fx.mark(MARK.ripple, x, z, Math.max(1, r) * (0.8 + 0.4 * k), 0.8, TONES.arcane, {
          from: 0.1,
          alpha: 0.7 - 0.25 * k,
          delay: k * 0.15,
        });
      fx.rim(DROP, 10, x, z, 0.4, 1.6, 3.2);
    },
  },
  arenaSplit: {
    play(fx, x, z) {
      breaks(fx, x, z, 26, 3.6);
      fx.mark(MARK.cracks, x, z, 2.6, 1.2, TONES.steel, { alpha: 0.85 });
    },
  },
  arenaBreak: { most: 3, play: (fx, x, z) => breaks(fx, x, z, 16, 1.9) },
};
