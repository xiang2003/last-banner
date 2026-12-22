import type { CueName } from "../game/cues";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What the fused skills (融合技) look like; spread into SPECTACLES. */

const { cos, sin, random } = Math;
const TAU = Math.PI * 2;

const DROP = sparkLook({ color: 0xff8a8a, endColor: TONES.blood.base, life: 0.5, size: 0.14, endSize: 0.05 });
const LIFE_MOTE = sparkLook({
  color: 0xffb0a8,
  endColor: TONES.blood.base,
  life: 0.7,
  size: 0.16,
  endSize: 0.05,
});
const WISP = sparkLook({
  color: TONES.arcane.bright,
  endColor: TONES.shadow.base,
  life: 0.8,
  size: 0.2,
  endSize: 0.04,
});
const RUBBLE = sparkLook({
  color: 0xb8a48c,
  endColor: 0x5c4c44,
  life: 0.6,
  size: 0.17,
  gravity: 14,
  solid: true,
});
const GLINT = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: TONES.wind.base,
  life: 0.35,
  size: 0.8,
  endSize: 0.1,
});
const GUST = sparkLook({ color: 0xe8fff6, endColor: TONES.wind.base, life: 0.3, size: 0.12, endSize: 0.04 });
const MOTE = sparkLook({ color: 0xfff6c8, endColor: TONES.holy.base, life: 0.8, size: 0.13, endSize: 0.04 });
const CHIP = sparkLook({
  color: 0xf0fbff,
  endColor: TONES.frost.base,
  life: 0.5,
  size: 0.16,
  gravity: 9,
  solid: true,
});
const HOT_STAR = sparkLook({
  shape: SPARK.star,
  color: 0xfff0c0,
  endColor: TONES.fire.base,
  life: 0.8,
  size: 0.4,
  endSize: 0.1,
});
const COLD_STAR = sparkLook({
  shape: SPARK.star,
  color: 0xf0fbff,
  endColor: TONES.frost.base,
  life: 0.8,
  size: 0.4,
  endSize: 0.1,
});

/** Fire and ice wound round one another: the mark of every fusion. */
function entwine(fx: Effects, x: number, z: number, r: number, life: number): void {
  fx.mark(MARK.rune, x, z, r, life, TONES.fire, { param: 1.4 });
  fx.mark(MARK.rune, x, z, r * 0.72, life, TONES.frost, { param: -1.8 });
  fx.spiral(HOT_STAR, 14, x, z, r * 1.2, 0.3, 5, 2.6, 0.2, life * 0.4, true);
  fx.spiral(COLD_STAR, 14, x, z, r * 1.2, 0.3, -5, 2.6, 0.2, life * 0.4, true);
}

export const FUSION_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  fusionReady: {
    play(fx, x, z) {
      entwine(fx, x, z, 2.4, 1.3);
      fx.mark(MARK.shock, x, z, 5, 0.7, TONES.fire, { from: 0.05, param: 0.1 });
      fx.mark(MARK.shock, x, z, 5, 0.7, TONES.frost, { from: 0.05, param: 0.1, delay: 0.15 });
    },
  },
  fuse: {
    play(fx, x, z) {
      entwine(fx, x, z, 4, 2);
      fx.pillar(x, z, TONES.fire, 0.55, 1.2, 12, { follow: true, alpha: 0.6 });
      fx.pillar(x, z, TONES.frost, 0.3, 1.5, 12, { follow: true, alpha: 0.8, delay: 0.12 });
      fx.mark(MARK.shock, x, z, 8, 0.9, TONES.fire, { from: 0.05, param: 0.1 });
      fx.mark(MARK.shock, x, z, 9.5, 1.1, TONES.frost, { from: 0.05, param: 0.08, delay: 0.18 });
      fx.burst(HOT_STAR, 16, x, 1, z, 9, 6);
      fx.burst(COLD_STAR, 16, x, 1, z, 9, 6, 0.18);
    },
  },

  // 噬血龍捲
  tornadoRise: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.2, 0.45, TONES.blood, { from: 0.1, param: 0.14 });
      fx.spiral(DROP, 22, x, z, r, 0.4, 6, 4, 0.1, 0.4);
    },
  },
  tornado: {
    play(fx, x, z, r) {
      fx.mark(MARK.swirl, x, z, r, 0.4, TONES.blood, { param: 2.2, alpha: 0.7 });
      fx.spiral(DROP, 5, x, z, r, 0.4, 5, 3, 0.2, 0.2);
    },
  },
  tornadoEnd: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.2, 0.5, TONES.blood, { from: 0.15, param: 0.12 });
      fx.rim(DROP, 20, x, z, r * 0.4, r * 1.6, 3, 5);
      fx.burst(DROP, 12, x, 1.4, z, 5, 4);
    },
  },
  tornadoHeal: {
    play(fx, x, z) {
      fx.mark(MARK.glow, x, z, 1.5, 0.9, TONES.heal, { follow: true, alpha: 0.6 });
      fx.rise(LIFE_MOTE, 12, x, z, 1, 1.8, 0.5, true);
    },
  },

  // 深淵地裂
  abyssRift: {
    play(fx, x, z, half, heading) {
      const c = cos(heading);
      const s = sin(heading);
      fx.rift(x, z, x + c * half, z + s * half, TONES.arcane, 0.55, 3.1);
      fx.rift(x, z, x - c * half, z - s * half, TONES.arcane, 0.55, 3.1);
      for (let d = 1.2, k = 0; d < half; d += 1.1, k++) {
        for (const way of [1, -1]) {
          const px = x + c * d * way;
          const pz = z + s * d * way;
          const side = heading + (k % 2 ? 1 : -1) * (Math.PI / 2);
          const out = 0.75 + random() * 0.3;
          fx.spike(
            px + cos(side) * out,
            pz + sin(side) * out,
            0.45 + random() * 0.5,
            side,
            TONES.earth,
            2.8,
            true,
            d / 22,
          );
          fx.rise(WISP, 2, px, pz, 0.45, 1.5, 2.6);
          fx.burst(RUBBLE, 2, px, 0.2, pz, 2.5, 5, d / 22);
        }
      }
    },
  },
  riftSwallow: {
    most: 8,
    play(fx, x, z) {
      fx.mark(MARK.swirl, x, z, 1, 0.5, TONES.arcane, { param: 3 });
      fx.spiral(WISP, 6, x, z, 1, 0.1, 9, -0.8, 1.1, 0.1);
    },
  },

  // 千刃歸巢
  bladeHang: {
    most: 6,
    play(fx, x, z) {
      fx.spark(GLINT, x, 1.2, z, 0, 0, 0);
      fx.mark(MARK.shock, x, z, 0.7, 0.3, TONES.wind, { from: 0.2, param: 0.2 });
    },
  },
  bladesHome: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.3, 0.35, TONES.wind, { from: 0.1, param: 0.1 });
      fx.rim(GUST, 22, x, z, r * 1.6, -r * 3.4, 0.6, 4);
    },
  },
  bladeHome: {
    most: 10,
    play(fx, x, z, _r, heading) {
      const c = cos(heading) * 1.3;
      const s = sin(heading) * 1.3;
      fx.thrust(x - c, z - s, x + c, z + s, TONES.wind, 0.16, 0.2);
      fx.fan(GUST, 2, x, 0.8, z, heading, 0.5, 8, 1.5);
    },
  },

  // 巡行聖光
  pilgrimCall: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.target, x, z, r, seconds + 0.1, TONES.holy, { alpha: 0.7 });
    },
  },
  pilgrimLight: {
    play(fx, x, z, r) {
      fx.pillar(x, z, TONES.holy, r * 0.3, 0.5, 9, { alpha: 0.5 });
      fx.mark(MARK.ripple, x, z, r, 0.5, TONES.holy, { alpha: 0.6 });
      fx.rise(MOTE, 3, x, z, r * 0.9, 2, 0.25);
    },
  },

  // 時停霜域
  timeStop: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.shock, x, z, r, 0.4, TONES.frost, { from: 0.05, param: 0.1 });
      fx.mark(MARK.rune, x, z, r, seconds, TONES.frost, { param: 0, alpha: 0.5 });
      // A clock face: the hours stand round it in ice, the quarters taller.
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * TAU;
        fx.spike(
          x + cos(a) * r,
          z + sin(a) * r,
          h % 3 ? 0.55 : 1.1,
          a,
          TONES.frost,
          seconds,
          false,
          h * 0.015,
        );
      }
    },
  },
  timeTick: {
    play(fx, x, z, r, angle) {
      fx.thrust(x, z, x + cos(angle) * r * 0.92, z + sin(angle) * r * 0.92, TONES.frost, 0.12, 0.32);
      fx.burst(CHIP, 3, x + cos(angle) * r, 0.5, z + sin(angle) * r, 1.6, 3);
    },
  },
  shotFrozen: {
    most: 6,
    play(fx, x, z) {
      fx.burst(CHIP, 4, x, 0.9, z, 2, 2);
      fx.mark(MARK.shock, x, z, 0.7, 0.25, TONES.frost, { from: 0.2, param: 0.25 });
    },
  },
  timeBurst: {
    most: 14,
    play(fx, x, z) {
      fx.burst(CHIP, 4, x, 0.7, z, 4, 4);
      fx.mark(MARK.shock, x, z, 1.1, 0.28, TONES.frost, { from: 0.15, param: 0.25 });
    },
  },
  timeFlow: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.1, 0.5, TONES.frost, { from: 0.2, param: 0.1 });
      fx.rim(CHIP, 26, x, z, r, 3, 4, 3);
    },
  },
};
