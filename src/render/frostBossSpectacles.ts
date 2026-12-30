import type { FrostBossCue } from "../game/frostBossCues";
import type { Effects } from "./Effects";
import { ROD_TIP } from "./frostBoss/solids";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/**
 * What 霜嶺雪原's bosses look like as they act; spread into SPECTACLES. What they set up is FrostWorksView's.
 * Lightning is a thin bolt and a glow on the ground, never a bright picture.
 */
const { cos, sin, PI, random } = Math;

/** Snow whirled up: a white puff that settles. */
const DRIFT = sparkLook({
  shape: SPARK.puff,
  color: 0xf2f8ff,
  endColor: 0x9cb4cc,
  life: 0.8,
  size: 0.3,
  endSize: 0.75,
  gravity: 0.4,
  drag: 2.6,
  solid: true,
});
const FLAKE = sparkLook({
  shape: SPARK.snow,
  color: 0xffffff,
  endColor: 0xa8d0f4,
  life: 1.1,
  size: 0.2,
  endSize: 0.1,
  gravity: 4,
  drag: 1.4,
});
/** A lump of it that rolls down the lane. */
const LUMP = sparkLook({
  shape: SPARK.chip,
  color: 0xffffff,
  endColor: 0xc4dcf0,
  life: 1,
  size: 0.24,
  endSize: 0.3,
  gravity: 7,
  drag: 0.3,
  spin: 2,
  solid: true,
});
const STAVE = sparkLook({
  shape: SPARK.chip,
  color: 0xc08048,
  endColor: 0x5c3a20,
  life: 0.85,
  size: 0.3,
  endSize: 0.18,
  gravity: 15,
  drag: 0.5,
  spin: 3,
  solid: true,
});
const SMOKE = sparkLook({
  shape: SPARK.puff,
  color: 0x8a8078,
  endColor: 0x3a3438,
  life: 1,
  size: 0.45,
  endSize: 1.05,
  gravity: -1.4,
  drag: 2,
  solid: true,
});
const STEAM = sparkLook({
  ...SMOKE,
  color: 0xe8ecf0,
  endColor: 0x8a98a8,
  life: 0.7,
  size: 0.2,
  endSize: 0.55,
});
const EMBER = sparkLook({
  shape: SPARK.streak,
  color: 0xfff0b0,
  endColor: 0xff8a2a,
  life: 0.45,
  size: 0.2,
  endSize: 0.05,
  gravity: 9,
  drag: 0.8,
});
const VOLT = sparkLook({
  shape: SPARK.streak,
  color: 0xe4f4ff,
  endColor: 0x4e9cff,
  life: 0.4,
  size: 0.22,
  endSize: 0.05,
  gravity: 6,
  drag: 1,
});
const BONE = sparkLook({
  shape: SPARK.chip,
  color: 0xf4ead0,
  endColor: 0xa89878,
  life: 0.8,
  size: 0.24,
  endSize: 0.14,
  gravity: 13,
  drag: 0.5,
  spin: 3,
  solid: true,
});
const STAR = sparkLook({
  shape: SPARK.star,
  color: 0xfff4c0,
  endColor: 0xffc040,
  life: 0.9,
  size: 0.32,
  endSize: 0.12,
  gravity: -0.4,
  drag: 1.4,
});
const GLEAM = sparkLook({
  shape: SPARK.glow,
  color: 0xfff0c4,
  endColor: 0xffc878,
  life: 2.4,
  size: 0.16,
  endSize: 0.05,
  gravity: -0.5,
  drag: 0.6,
});
const GOLD = toneOf(0xffd860);
const ICE = TONES.frost;

/** The hero has done it: one golden ring, for a fuse, a rod, a totem or a spell that is broken. */
function done(fx: Effects, x: number, z: number, radius: number): void {
  fx.mark(MARK.shock, x, z, radius, 0.45, GOLD, { from: 0.25, param: 0.18 });
  fx.burst(STAR, 5, x, 0.9, z, 1.8, 1.6);
}

/** A thin bolt out of the clouds, and the light of it on the snow. */
function bolt(fx: Effects, x: number, z: number, radius: number): void {
  const aside = (random() - 0.5) * 3;
  fx.bolt(x + aside, 14, z - 2, x, 0, z, TONES.storm, 0.13, 0.26);
  fx.bolt(x + aside * 0.4, 6, z - 0.8, x, 0, z, TONES.storm, 0.06, 0.34);
  fx.mark(MARK.web, x, z, radius, 0.5, TONES.storm);
  fx.burst(VOLT, 7, x, 0.2, z, 4, 4);
}

export const FROST_BOSS_SPECTACLES: Record<FrostBossCue, Spectacle> = {
  // 爆破大師.
  frostBarrel: {
    play(fx, x, z) {
      fx.burst(DRIFT, 4, x, 0.15, z, 1.8, 0.7);
      fx.burst(FLAKE, 5, x, 0.1, z, 2, 2.4);
    },
  },
  frostFuse: {
    play(fx, x, z) {
      fx.burst(EMBER, 10, x, 0.2, z, 2.4, 3.4);
      fx.mark(MARK.glow, x, z, 1.4, 0.4, TONES.fire);
    },
  },
  frostStamp: {
    play(fx, x, z) {
      done(fx, x, z, 1.5);
      fx.burst(STEAM, 5, x, 0.15, z, 0.8, 1.4);
    },
  },
  frostHiss: { most: 4, play: (fx, x, z) => fx.burst(EMBER, 6, x, 1, z, 1.6, 3) },
  frostBlast: {
    play(fx, x, z, size) {
      // (The fire itself is the blow's own landing.)
      fx.burst(STAVE, 11, x, 0.5, z, 2.4 + size * 1.4, 7.5);
      fx.burst(SMOKE, 5, x, 0.4, z, 1.6, 1.8);
      fx.mark(MARK.scorch, x, z, size * 0.72, 5, TONES.fire);
    },
  },
  frostKick: {
    play(fx, x, z, _size, way) {
      fx.fan(DRIFT, 5, x, 0.2, z, way + PI, 0.6, 3.6, 1);
      fx.mark(MARK.shock, x, z, 0.9, 0.25, GOLD, { from: 0.3, param: 0.3 });
    },
  },
  frostBackfire: {
    play(fx, x, z, size) {
      fx.blast(x, z, size, 0xff9a3a, 0.36);
      fx.burst(STAVE, 14, x, 0.6, z, 5, 8);
      fx.burst(SMOKE, 6, x, 0.6, z, 1.6, 2);
      // He sees stars.
      fx.rim(STAR, 7, x, z, 0.8, 0.2, 1.6, 6);
      done(fx, x, z, size * 1.2);
    },
  },
  frostRide: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2, 0.35, TONES.earth, { from: 0.3, param: 0.2 });
      fx.rim(DRIFT, 9, x, z, 0.9, 2.4, 0.9);
    },
  },
  // 雷霆守望者.
  frostStorm: {
    play(fx, x, z, size) {
      // The clouds open over him: a wind that turns outward, and three bolts down round his feet.
      fx.mark(MARK.swirl, x, z, size, 2.4, TONES.storm, { param: -0.35, alpha: 0.55 });
      fx.mark(MARK.web, x, z, 3.6, 1.4, TONES.storm);
      fx.pillar(x, z, TONES.storm, 0.3, 0.9, 13, { alpha: 0.55 });
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * PI * 2 + 0.5;
        const [bx, bz] = [x + cos(a) * 2.6, z + sin(a) * 2.6];
        fx.bolt(x, 13, z - 2, bx, 0, bz, TONES.storm, 0.12, 0.4 + k * 0.12);
        fx.burst(VOLT, 6, bx, 0.2, bz, 3.4, 4, k * 0.12);
      }
      fx.rim(DRIFT, 16, x, z, 1.6, size * 0.7, 0.9, 2);
      fx.rim(FLAKE, 18, x, z, 1, size * 0.8, 2.6, 3);
    },
  },
  frostRod: {
    play(fx, x, z) {
      fx.mark(MARK.cracks, x, z, 1.1, 1.6, TONES.storm);
      fx.burst(DRIFT, 5, x, 0.2, z, 2.4, 0.9);
      fx.burst(VOLT, 5, x, ROD_TIP, z, 2, 2);
    },
  },
  // The lines glow by themselves (FrostWorksView).
  frostHum: { play: (fx, x, z) => fx.burst(VOLT, 4, x, ROD_TIP, z, 1.6, 1.6) },
  frostArc: {
    play(fx, x, z, far, way) {
      const [tx, tz] = [x + cos(way) * far, z + sin(way) * far];
      fx.bolt(x, 0.35, z, tx, 0.35, tz, TONES.storm, 0.12, 0.3);
      fx.bolt(x, ROD_TIP, z, tx, ROD_TIP, tz, TONES.storm, 0.06, 0.36);
      for (let k = 1; k <= 3; k++) {
        const [mx, mz] = [x + ((tx - x) * k) / 4, z + ((tz - z) * k) / 4];
        fx.mark(MARK.glow, mx, mz, 1.1, 0.3, TONES.storm, { alpha: 0.45 });
        fx.burst(VOLT, 2, mx, 0.3, mz, 2, 2.6);
      }
    },
  },
  frostTopple: {
    play(fx, x, z) {
      done(fx, x, z, 1.7);
      fx.burst(VOLT, 14, x, 1.6, z, 3.4, 3);
      fx.burst(DRIFT, 5, x, 0.2, z, 2, 0.8);
    },
  },
  frostCloud: { most: 4, play: (fx, x, z, size) => bolt(fx, x, z, size * 0.9) },
  frostHammer: {
    play(fx, x, z, _size, way) {
      fx.slash(x, z, way, 0.9, 1.9, 0.7, TONES.storm, 0.26);
      fx.fan(VOLT, 9, x, 1, z, way, 0.35, 8, 1.6);
    },
  },
  frostTurn: {
    play(fx, x, z) {
      fx.burst(VOLT, 9, x, 1.5, z, 3, 1.4);
      fx.mark(MARK.shock, x, z, 1.4, 0.35, TONES.storm, { from: 0.4, param: 0.2 });
    },
  },
  frostCatch: { play: (fx, x, z) => fx.burst(VOLT, 7, x, 1.4, z, 2.4, 2) },
  frostDawn: {
    play(fx, x, z, size) {
      // It is still; the light comes down where he stood, and the last flakes rise in it.
      fx.mark(MARK.rays, x, z, size, 4.2, GOLD, { alpha: 0.4 });
      fx.mark(MARK.glow, x, z, size * 1.3, 4.6, GOLD, { alpha: 0.3 });
      fx.pillar(x, z, GOLD, 1.5, 4, 14, { alpha: 0.28 });
      fx.rise(GLEAM, 26, x, z, size * 0.8, 2.4, 3);
    },
  },
  // 獸人先知.
  frostCall: {
    play(fx, x, z) {
      fx.mark(MARK.swirl, x, z, 2.2, 2.6, ICE, { param: 0.6, alpha: 0.75 });
      fx.rise(FLAKE, 16, x, z, 1.5, 4.5, 2);
    },
  },
  frostTrickle: {
    play(fx, x, z, near, way) {
      fx.fan(LUMP, 1 + near * 1.6, x, 0.3, z, way, 0.2, 4 + 6 * near, 1.4);
      fx.fan(DRIFT, near * 1.8, x, 0.15, z, way, 0.4, 3 + 3 * near, 0.5);
    },
  },
  frostAvalanche: {
    play(fx, x, z, half, way) {
      for (let k = -2; k <= 2; k++) {
        const aside = (k / 2) * half * 0.85;
        const [px, pz] = [x - sin(way) * aside, z + cos(way) * aside];
        fx.fan(DRIFT, 3, px, 0.4, pz, way, 0.7, 7, 2.2);
        fx.fan(FLAKE, 3, px, 0.6, pz, way, 0.6, 11, 4.5);
      }
    },
  },
  frostBreak: {
    play(fx, x, z) {
      done(fx, x, z, 2);
      fx.burst(FLAKE, 16, x, 1.2, z, 4, 3);
      fx.rim(STAR, 7, x, z, 0.7, 0.2, 1.6, 6);
    },
  },
  frostTotem: {
    play(fx, x, z) {
      fx.burst(DRIFT, 5, x, 0.15, z, 2, 0.9);
      fx.burst(BONE, 5, x, 0.2, z, 2.4, 4.5);
      fx.mark(MARK.cracks, x, z, 1, 1.4, ICE);
    },
  },
  frostTotemBreak: {
    play(fx, x, z) {
      done(fx, x, z, 1.6);
      fx.burst(BONE, 15, x, 1, z, 3.6, 4.6);
      fx.burst(DRIFT, 4, x, 0.3, z, 1.6, 0.9);
    },
  },
  // 爆破大師 as a general: his powder burns golden for the hero.
  frostChain: { most: 6, play: (fx, x, z) => fx.burst(DRIFT, 3, x, 0.15, z, 1.6, 0.7) },
  frostChainBlast: {
    most: 6,
    play(fx, x, z, size) {
      fx.blast(x, z, size, 0xffa63a, 0.32);
      fx.burst(STAVE, 8, x, 0.5, z, 4.6, 7);
      fx.burst(SMOKE, 3, x, 0.4, z, 1.4, 1.8);
      fx.mark(MARK.scorch, x, z, size * 0.6, 3.5, TONES.fire);
    },
  },
  // (What hangs over them from then on is FrostWorksView's.)
  frostFlare: {
    play(fx, x, z) {
      fx.pillar(x, z, GOLD, 0.14, 0.45, 5, { alpha: 0.6 });
      fx.burst(EMBER, 12, x, 2.6, z, 2.8, 2);
      fx.mark(MARK.shock, x, z, 2.2, 0.5, GOLD, { from: 0.2, param: 0.14 });
    },
  },
};
