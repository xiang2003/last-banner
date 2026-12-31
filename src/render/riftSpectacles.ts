import { RIFT_IDS, type RiftId } from "../content/rifts";
import { waveTime } from "../game/rift/drumChart";
import type { RiftCue } from "../game/rift/riftCues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, type Tone } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** The moments of 異界裂縫 on the field; spread into SPECTACLES. The rift itself is RiftView's. */

/** Each world's own light. */
const RIFT_TONES: Readonly<Record<RiftId, Tone>> = {
  lilliput: TONES.wind,
  hunt: TONES.fire,
  dream: TONES.arcane,
  snowball: TONES.frost,
  chess: TONES.holy,
  maze: TONES.storm,
  overlord: TONES.arcane,
  gates: TONES.wind,
  puppets: TONES.holy,
  drums: TONES.fire,
  ink: TONES.steel,
  pinball: TONES.wind,
};
const toneAt = (index: number) => RIFT_TONES[RIFT_IDS[Math.round(index) % RIFT_IDS.length]];

const GLITTER = sparkLook({ color: 0xffffff, endColor: 0xffd36a, life: 0.8, size: 0.13, endSize: 0.03 });
const MOTES = sparkLook({ color: 0xffffff, endColor: 0xa864ff, life: 0.7, size: 0.14, endSize: 0.03 });
const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xe4dcb4,
  endColor: 0x9a9a6c,
  life: 0.35,
  size: 0.2,
  endSize: 0.4,
});
/** What is left of tiny people. */
const BITS = sparkLook({
  color: 0xff7a4a,
  endColor: 0x6e4028,
  life: 0.4,
  size: 0.12,
  gravity: 12,
  solid: true,
});
const FLAKES = sparkLook({
  color: 0xffffff,
  endColor: 0xa8c4e4,
  life: 0.45,
  size: 0.17,
  gravity: 9,
  solid: true,
});
const CHIPS = sparkLook({
  color: 0xf4f6ff,
  endColor: 0x7c8cb8,
  life: 0.4,
  size: 0.15,
  gravity: 12,
  solid: true,
});
const CROWNS = sparkLook({
  color: 0xffe48a,
  endColor: 0xe09a20,
  life: 0.7,
  size: 0.18,
  gravity: 10,
  solid: true,
});
const GLINTS = sparkLook({ color: 0xfff2c0, endColor: 0xffb43c, life: 0.35, size: 0.12, gravity: 2 });
const WISPS = sparkLook({ color: 0xd8f0ff, endColor: 0x4e6cff, life: 0.6, size: 0.2, gravity: -3 });
const STEAM = sparkLook({
  shape: SPARK.puff,
  color: 0xf4faff,
  endColor: 0xb8c8dc,
  life: 0.9,
  size: 0.3,
  endSize: 0.7,
});
/** Gold paper, thrown before the cloth. */
const PAPERS = sparkLook({
  color: 0xffa838,
  endColor: 0xffe89a,
  life: 0.6,
  size: 0.16,
  gravity: 9,
  solid: true,
});
/** What springs off a drum's skin, and what little does when it is missed. */
const SKIN_DUST = sparkLook({ color: 0xfff0cc, endColor: 0xc89a5c, life: 0.42, size: 0.13, gravity: 9 });
const DULL = sparkLook({
  shape: SPARK.puff,
  color: 0x8c88a0,
  endColor: 0x4a4860,
  life: 0.4,
  size: 0.24,
  endSize: 0.4,
});
/** Drops of ink, of colour and of water. */
const INK_DROPS = sparkLook({
  shape: SPARK.chip,
  color: 0x2a3058,
  endColor: 0x10142c,
  life: 0.42,
  size: 0.18,
  endSize: 0.07,
  gravity: 12,
  solid: true,
});
const PETALS = [0xf6c04a, 0x5aa4f0, 0xb084f0, 0x4ccaa0].map((color) =>
  sparkLook({
    color,
    endColor: 0xfff6e0,
    life: 0.75,
    size: 0.24,
    endSize: 0.1,
    gravity: 5,
    solid: true,
    spin: 3,
  }),
);
const WATER = sparkLook({
  shape: SPARK.puff,
  color: 0xc8dcf0,
  endColor: 0x8ca4c4,
  life: 0.5,
  size: 0.24,
  endSize: 0.5,
  gravity: 3,
});
const EMBER = sparkLook({ color: 0xecc8ff, endColor: 0x6b2cc0, life: 0.6, size: 0.18, endSize: 0.04 });

export const RIFT_SPECTACLES: Record<RiftCue, Spectacle> = {
  riftOpen: {
    play(fx, x, z, _size, index) {
      const tone = toneAt(index);
      fx.mark(MARK.shock, x, z, 3.4, 0.6, tone, { from: 0.1, param: 0.12 });
      fx.mark(MARK.cracks, x, z, 1.7, 1.2, tone, { alpha: 0.8 });
      fx.spiral(MOTES, 18, x, z, 2.6, 0.4, 2.6, 1.4, 0.2, 2);
    },
  },
  riftClose: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.8, 0.4, TONES.arcane, { from: 0.2, param: 0.1, alpha: 0.7 });
      fx.rise(MOTES, 8, x, z, 0.6, 1.8, 0.3);
    },
  },
  riftEnter: {
    play(fx, x, z, _size, index) {
      const tone = toneAt(index);
      fx.mark(MARK.shock, x, z, 13, 1.1, tone, { from: 0.04, param: 0.05, alpha: 0.8 });
      fx.mark(MARK.shock, x, z, 13, 1.3, tone, { from: 0.04, param: 0.03, alpha: 0.5, delay: 0.18 });
      fx.rise(MOTES, 14, x, z, 1.4, 2.2, 0.3);
    },
  },
  riftLeave: {
    play(fx, x, z, _size, stars) {
      const tone = stars > 0 ? TONES.holy : TONES.steel;
      fx.mark(MARK.shock, x, z, 7, 0.7, tone, { from: 0.06, param: 0.08, alpha: 0.8 });
      fx.burst(GLITTER, 6 + 6 * stars, x, 0.6, z, 3, 3);
    },
  },
  riftStar: {
    play(fx, x, z, _size, stars) {
      fx.mark(MARK.shock, x, z, 2 + 0.5 * stars, 0.5, TONES.holy, { from: 0.2, param: 0.12, follow: true });
      fx.pillar(x, z, TONES.holy, 0.16, 0.9, 8, { follow: true, alpha: 0.6 });
      fx.rise(GLITTER, 10, x, z, 1, 2.4, 0.2, true);
    },
  },
  riftTread: {
    most: 4,
    play(fx, x, z, r, flat) {
      fx.mark(MARK.shock, x, z, r, 0.25, TONES.earth, { from: 0.3, param: 0.14, alpha: 0.6 });
      fx.burst(DUST, 2, x, 0.1, z, 1.8, 0.4);
      if (flat > 0) fx.burst(BITS, Math.min(9, 2 + flat), x, 0.15, z, 2.6, 3.4);
    },
  },
  riftCatch: {
    most: 5,
    play(fx, x, z, r, worth) {
      const tone = worth > 1 ? TONES.holy : TONES.fire;
      fx.mark(MARK.shock, x, z, 0.9 * r, 0.3, tone, { from: 0.2, param: 0.16 });
      fx.burst(GLITTER, 3 + 2 * worth, x, 0.7, z, 2.4, 2.8);
    },
  },
  riftGold: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.holy, 0.3, 1, 10, { alpha: 0.7 });
      fx.rise(GLITTER, 8, x, z, 0.6, 2, 0.3);
    },
  },
  riftFlame: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.4, 0.35, TONES.arcane, { from: 0.2, param: 0.14 });
      fx.rise(EMBER, 9, x, z, 0.5, 2.6, 0.25);
    },
  },
  riftLeap: {
    play(fx, x, z, r) {
      fx.mark(MARK.rune, x, z, r, 1.2, TONES.arcane, { param: 0.7, alpha: 0.6, from: 0.5 });
    },
  },
  riftRoll: {
    most: 3,
    play(fx, x, z, r) {
      fx.burst(FLAKES, 2, x, 0.15, z, 1 + r, 1.2);
    },
  },
  riftStick: {
    most: 5,
    play(fx, x, z) {
      fx.burst(FLAKES, 5, x, 0.5, z, 2.4, 2.6);
    },
  },
  riftMelt: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, 1.4 + r, 0.4, TONES.fire, { from: 0.2, param: 0.14 });
      fx.burst(FLAKES, 14, x, 0.6, z, 4, 3.4);
      fx.rise(STEAM, 9, x, z, 0.9, 2, 0.3);
    },
  },
  riftHop: {
    play() {},
  },
  riftTake: {
    most: 3,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.5, 0.3, TONES.steel, { from: 0.3, param: 0.2 });
      fx.burst(CHIPS, 9, x, 0.6, z, 4.2, 3.6);
    },
  },
  riftKing: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 3.4, 0.5, TONES.holy, { from: 0.2, param: 0.16 });
      fx.burst(CROWNS, 26, x, 1, z, 6, 6);
    },
  },
  riftCaught: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.6, 0.4, TONES.fire, { from: 0.2, param: 0.16 });
      fx.burst(CHIPS, 14, x, 0.4, z, 5, 4);
    },
  },
  riftDot: {
    most: 2,
    play(fx, x, z) {
      fx.burst(GLINTS, 3, x, 0.5, z, 1.4, 1.6);
    },
  },
  riftBeacon: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 5, 0.55, TONES.holy, { from: 0.1, param: 0.12 });
      fx.burst(GLINTS, 22, x, 0.6, z, 5, 4);
    },
  },
  riftBite: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.4, 0.4, TONES.storm, { from: 0.2, param: 0.16 });
      fx.burst(WISPS, 18, x, 0.8, z, 4, 4);
    },
  },
  riftCrash: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.15, 0.4, TONES.arcane, { from: 0.3, param: 0.14 });
      fx.mark(MARK.cracks, x, z, r * 0.8, 0.9, TONES.arcane);
      fx.burst(CHIPS, 10, x, 0.3, z, 4.5, 4);
    },
  },
  riftFelled: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.7, 0.35, TONES.holy, { from: 0.2, param: 0.18 });
      fx.burst(GLINTS, 12, x, 0.9, z, 4.5, 4.5);
    },
  },
  riftSting: {
    most: 2,
    play(fx, x, z) {
      fx.burst(GLINTS, 5, x, 1.2, z, 2.4, 2);
    },
  },
  riftSlide: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.5, 0.3, TONES.wind, { from: 0.6, param: 0.1 });
    },
  },
  riftGong: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.2, 0.5, TONES.holy, { from: 0.15, param: 0.12 });
    },
  },
  riftBreak: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 14, 0.7, TONES.wind, { from: 0.05, param: 0.1 });
      fx.mark(MARK.shock, x, z, 2.6, 0.4, TONES.holy, { from: 0.2, param: 0.18 });
      fx.burst(GLINTS, 24, x, 1.4, z, 6, 5);
    },
  },
  riftShut: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.4, 0.4, TONES.arcane, { from: 0.2, param: 0.18 });
      fx.burst(CHIPS, 12, x, 0.6, z, 4.5, 4);
    },
  },
  riftSpring: {
    play(fx, x, z) {
      fx.burst(DUST, 2, x, 0.1, z, 1.4, 0.5);
    },
  },
  riftHead: {
    most: 3,
    play(fx, x, z, y, row) {
      fx.burst(PAPERS, Math.min(12, 4 + row), x, y, z, 3, 3);
    },
  },
  riftLantern: {
    most: 3,
    play(fx, x, z, y, row) {
      fx.burst(GLINTS, 10 + Math.min(10, row), x, y, z, 4, 1.5);
    },
  },
  riftCheer: {
    play(fx, x, z, y, row) {
      fx.burst(CROWNS, 14 + Math.min(20, row), x, y + 1, z, 5, 5);
    },
  },
  drumBeat: {
    play(fx, x, z, r, beat) {
      // Everybody lands at once: a ring runs out under their feet.
      const alpha = beat === 0 ? 0.4 : 0.22;
      fx.mark(MARK.shock, x, z, r, 0.42, TONES.earth, { from: 0.42, param: 0.05, alpha });
    },
  },
  drumRim: {
    play() {},
  },
  drumTone: {
    play(fx, x, z) {
      fx.rise(SKIN_DUST, 8, x, z, 0.9, 1.9);
    },
  },
  drumHit: {
    play(fx, x, z, r, row) {
      const strong = Math.min(4, row);
      const tone = strong > 3 ? TONES.holy : TONES.fire;
      fx.mark(MARK.shock, x, z, r, waveTime(r), tone, {
        from: 0,
        param: 0.1 + 0.03 * strong,
        alpha: 0.55 + 0.1 * strong,
      });
      fx.burst(DUST, 4 + 3 * strong, x, 0.4, z, 2.6, 2.2);
      if (strong > 1) fx.mark(MARK.shock, x, z, r * 0.6, 0.4, tone, { from: 0.2, param: 0.08, delay: 0.09 });
      if (strong > 2) fx.mark(MARK.cracks, x, z, 1.9, 0.6, TONES.earth, { alpha: 0.6 });
    },
  },
  drumCheer: {
    play(fx, x, z, r, row) {
      fx.mark(MARK.rays, x, z, Math.min(5, r * 0.7), 0.5, TONES.holy, { alpha: 0.35 });
      fx.burst(CROWNS, Math.min(20, 6 + row), x, 0.6, z, 4.6, 5);
    },
  },
  drumEnd: {
    play(fx, x, z, r, row) {
      for (const k of [0, 1, 2])
        fx.mark(MARK.shock, x, z, r * (1 - 0.2 * k), 1.1, TONES.holy, {
          from: 0.05,
          param: 0.08,
          alpha: 0.7 - 0.15 * k,
          delay: 0.14 * k,
        });
      fx.burst(CROWNS, 16 + Math.min(20, row), x, 1, z, 7, 7);
    },
  },
  drumMiss: {
    play(fx, x, z) {
      fx.burst(DULL, 6, x, 0.35, z, 1.4, 0.9);
    },
  },
  drumHold: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.9, 0.4, TONES.frost, { from: 0.4, param: 0.14 });
    },
  },
  drumCall: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.3, 0.45, TONES.arcane, { from: 0.35, param: 0.16 });
    },
  },
  drumRoll: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 7, 0.5, TONES.fire, { from: 0.6, param: 0.04, alpha: 0.45 });
    },
  },
  scrollStroke: {
    most: 1,
    play(fx, x, z) {
      if (Math.random() < 0.3) fx.burst(INK_DROPS, 1, x, 0.1, z, 1.6, 1.6);
    },
  },
  scrollFill: {
    play(fx, x, z, r) {
      const wide = Math.min(9, r * 1.25);
      fx.mark(MARK.shock, x, z, wide, 0.55, TONES.holy, { from: 0.15, param: 0.05, alpha: 0.7 });
      fx.rise(GLITTER, Math.min(26, 5 + Math.round(r * 3)), x, z, r * 0.8, 1.7, 0.4);
    },
  },
  scrollBloom: {
    most: 5,
    play(fx, x, z, r, which) {
      fx.mark(MARK.shock, x, z, r * 1.2, 0.4, TONES.holy, { from: 0.2, param: 0.12, alpha: 0.75 });
      fx.burst(
        PETALS[(Math.round(Math.abs(which)) + PETALS.length - 1) % PETALS.length],
        16,
        x,
        0.5,
        z,
        3.6,
        4,
      );
    },
  },
  scrollSpill: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.3, 0.4, TONES.frost, { from: 0.2, param: 0.14, alpha: 0.8 });
      fx.burst(WATER, 9, x, 0.4, z, 3, 2.6);
      fx.burst(INK_DROPS, 7, x, 0.4, z, 3, 3.4);
    },
  },
  scrollGone: {
    most: 4,
    play(fx, x, z) {
      fx.rise(WATER, 5, x, z, 0.4, 1.3, 0.2);
    },
  },
  scrollCranes: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 6, 0.7, TONES.frost, { from: 0.1, param: 0.05, alpha: 0.5 });
    },
  },
  scrollDragon: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 7, 0.8, TONES.storm, { from: 0.1, param: 0.06, alpha: 0.6 });
      fx.spiral(WISPS, 16, x, z, 2.4, 0.5, 2.4, 1.6, 0.3, 2);
    },
  },
  scrollSun: {
    play(fx, x, z) {
      fx.mark(MARK.rays, x, z, 6, 0.9, TONES.holy, { alpha: 0.35 });
    },
  },
  scrollSeal: {
    play() {},
  },
  pinShoot: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.7, 0.3, TONES.steel, { from: 0.2, param: 0.12, alpha: 0.7 });
      fx.burst(GLITTER, 10, x, 0.5, z, 2.6, 4.4);
    },
  },
  pinRail: {
    most: 2,
    play(fx, x, z, _size, hard) {
      if (hard > 6) fx.burst(CHIPS, 3, x, 0.5, z, 2.4, 2.4);
    },
  },
  pinDrum: {
    most: 4,
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r + 1.3, 0.3, TONES.fire, { from: 0.45, param: 0.1, alpha: 0.75 });
      fx.burst(GLITTER, 9, x, 0.8, z, 3.4, 3.6);
    },
  },
  pinLion: {
    most: 4,
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r + 1.2, 0.3, TONES.holy, { from: 0.45, param: 0.1, alpha: 0.75 });
      fx.burst(CHIPS, 9, x, 0.7, z, 3.2, 3.4);
    },
  },
  pinShield: {
    most: 4,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.5, 0.3, TONES.steel, { from: 0.2, param: 0.12, alpha: 0.75 });
      fx.burst(CHIPS, 12, x, 0.5, z, 3, 3.6);
    },
  },
  pinKnock: {
    most: 8,
    play(fx, x, z) {
      fx.burst(GLITTER, 5, x, 0.7, z, 2.6, 3.4);
      fx.burst(BITS, 3, x, 0.6, z, 2.2, 3);
    },
  },
  pinWave: {
    play(fx, x, z, wide) {
      fx.rise(GLITTER, 44, x, z, wide, 2, 0.8);
    },
  },
  pinRise: {
    play(fx, x, z) {
      fx.rise(GLITTER, 10, x, z, 3, 1, 0.3);
    },
  },
  pinArrow: {
    most: 2,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.5, 0.3, TONES.wind, { from: 0.2, param: 0.1, alpha: 0.7 });
      fx.rise(WISPS, 7, x, z, 0.5, 2.6, 0.15);
    },
  },
  pinFlip: {
    most: 2,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.6, 0.25, TONES.steel, { from: 0.25, param: 0.12, alpha: 0.65 });
      fx.burst(CHIPS, 6, x, 0.5, z, 2.8, 3);
    },
  },
  pinLit: {
    play(fx, x, z, half) {
      fx.mark(MARK.rays, x, z, half * 2, 0.9, TONES.holy, { alpha: 0.4 });
      fx.rise(GLITTER, 14, x, z, half, 2, 0.3);
    },
  },
  pinJackpot: {
    play(fx, x, z, half) {
      fx.mark(MARK.shock, x, z, half * 5, 0.7, TONES.holy, { from: 0.1, param: 0.06, alpha: 0.85 });
      fx.mark(MARK.rays, x, z, half * 3.4, 1.1, TONES.holy, { alpha: 0.4 });
      fx.burst(GLITTER, 26, x, 1.4, z, 4.6, 5.4);
      fx.rise(GLITTER, 26, x, z, half * 1.6, 3, 0.5);
    },
  },
  pinDrain: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.8, 0.4, TONES.arcane, { from: 0.9, param: 0.14, alpha: 0.6 });
      fx.burst(WISPS, 8, x, 0.4, z, 2, 1.6);
    },
  },
  riftBlow: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.4, 0.4, TONES.arcane, { from: 0.15, param: 0.16 });
      fx.mark(MARK.cracks, x, z, 1.9, 0.9, TONES.arcane);
      fx.burst(EMBER, 8, x, 0.6, z, 3, 2);
    },
  },
};
