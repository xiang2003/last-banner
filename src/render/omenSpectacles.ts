import { OMEN_IDS, type OmenId } from "../content/omens";
import type { OmenCue } from "../game/omens/omenCues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, type Tone } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** The moments of 天降異象 on the field; spread into SPECTACLES. The world's look is OmenView's. */

const { random } = Math;
const TAU = Math.PI * 2;

/** Each omen's own light. */
const OMEN_TONES: Readonly<Record<OmenId, Tone>> = {
  mountain: TONES.earth,
  gravity: TONES.arcane,
  ghosts: TONES.wind,
  eclipse: TONES.holy,
  gold: TONES.holy,
  giants: TONES.rose,
  twins: TONES.rose,
  silence: TONES.steel,
  meteors: TONES.fire,
  mirror: TONES.steel,
  echo: TONES.wind,
  statues: TONES.holy,
  lava: TONES.fire,
  ball: TONES.earth,
  dominoes: TONES.steel,
  yinyang: TONES.holy,
  bubbles: TONES.frost,
};

/** The light of the omen at `index` in OMEN_IDS. */
const toneAt = (index: number) => OMEN_TONES[OMEN_IDS[Math.round(index) % OMEN_IDS.length]];

const RUBBLE = sparkLook({
  color: 0xc8b088,
  endColor: 0x6a5638,
  life: 0.55,
  size: 0.17,
  gravity: 14,
  solid: true,
});
/** Bits of bone off a tile. */
const CHIPS = sparkLook({
  shape: SPARK.chip,
  color: 0xf0e8d0,
  endColor: 0x9a8e74,
  life: 0.55,
  size: 0.2,
  gravity: 13,
  solid: true,
});
/** Shreds of light. */
const TEAR = sparkLook({
  shape: SPARK.streak,
  color: 0xf4fffc,
  endColor: 0x6ad0c8,
  life: 0.32,
  size: 0.34,
  drag: 3,
});
const FOAM = sparkLook({
  shape: SPARK.bubble,
  color: 0xe8fcff,
  endColor: 0x9cc8ff,
  life: 0.6,
  size: 0.26,
  endSize: 0.12,
  gravity: 2.5,
  drag: 2,
});
const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xd8c4a0,
  endColor: 0x8a7658,
  life: 0.45,
  size: 0.3,
  endSize: 0.55,
  drag: 3,
  solid: true,
});
const GLITTER = sparkLook({
  shape: SPARK.star,
  color: 0xfffbe0,
  endColor: TONES.holy.base,
  life: 0.6,
  size: 0.5,
  endSize: 0.1,
});
const COIN = sparkLook({
  color: 0xffe98a,
  endColor: 0xc8861e,
  life: 0.7,
  size: 0.16,
  gravity: 11,
  solid: true,
});
const SOUL = sparkLook({
  color: 0xd8fff4,
  endColor: TONES.wind.base,
  life: 0.6,
  size: 0.18,
  endSize: 0.05,
  gravity: -2,
});
const SHADE = sparkLook({
  color: TONES.shadow.bright,
  endColor: TONES.shadow.base,
  life: 0.7,
  size: 0.22,
  endSize: 0.05,
  gravity: -2,
});
const ALARM = sparkLook({ shape: SPARK.star, color: 0xffe9b0, endColor: 0xff9a2a, life: 0.4, size: 0.8 });
const TORN = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: TONES.rose.base,
  life: 0.4,
  size: 0.8,
  endSize: 0.2,
});
const DREAM = sparkLook({
  color: 0xffe0f4,
  endColor: TONES.rose.base,
  life: 0.9,
  size: 0.18,
  endSize: 0.05,
  gravity: -2,
});
const SHARD = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: 0x7ea6d8,
  life: 0.7,
  size: 0.42,
  endSize: 0.12,
  gravity: 7,
});
const GUST = sparkLook({
  color: 0xffffff,
  endColor: TONES.steel.base,
  life: 0.25,
  size: 0.13,
  endSize: 0.04,
});

const EMBER = sparkLook({
  color: 0xffd070,
  endColor: 0xd87a28,
  life: 0.6,
  size: 0.17,
  endSize: 0.05,
  gravity: -3,
});
const CINDER = sparkLook({
  color: 0xffb040,
  endColor: 0x6a4a34,
  life: 0.6,
  size: 0.16,
  gravity: 11,
  solid: true,
});
const STARS = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: 0xffc85a,
  life: 0.35,
  size: 0.5,
  endSize: 0.15,
  drag: 3,
});

/** The heavens' golden lightning, straight down on whoever moved. */
function verdict(fx: Parameters<Spectacle["play"]>[0], x: number, z: number, r: number): void {
  const lean = (random() - 0.5) * 1.6;
  fx.bolt(x + lean, 12, z - 1, x, 0.1, z, TONES.holy, 0.2, 0.24);
  fx.bolt(x + lean, 12, z - 1, x, 0.1, z, TONES.holy, 0.07, 0.36);
  fx.mark(MARK.glow, x, z, r * 1.8, 0.28, TONES.holy);
  fx.mark(MARK.shock, x, z, r * 1.2, 0.3, TONES.holy, { from: 0.25, param: 0.2 });
  fx.mark(MARK.scorch, x, z, r * 0.7, 1.2, TONES.holy);
  fx.burst(STARS, 4, x, 0.4, z, 5, 4);
}

export const OMEN_SPECTACLES: Record<OmenCue, Spectacle> = {
  omenComing: {
    play(fx, x, z, _size, index) {
      const tone = toneAt(index);
      fx.mark(MARK.rune, x, z, 3, 2.8, tone, { follow: true, param: 0.7, alpha: 0.5, from: 0.4 });
      fx.pillar(x, z, tone, 0.18, 1.4, 12, { follow: true, alpha: 0.45 });
      fx.spiral(GLITTER, 14, x, z, 3, 0.6, 2.4, 1.6, 0.2, 2, true);
    },
  },
  omenBegin: {
    play(fx, x, z, _size, index) {
      const tone = toneAt(index);
      // Two thin fronts out to the screen's edge: the change runs over the field.
      fx.mark(MARK.shock, x, z, 13, 1.1, tone, { from: 0.04, param: 0.05, alpha: 0.8 });
      fx.mark(MARK.shock, x, z, 13, 1.3, tone, { from: 0.04, param: 0.03, alpha: 0.5, delay: 0.18 });
    },
  },
  omenEnd: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 11, 0.9, TONES.steel, { from: 0.05, param: 0.03, alpha: 0.6 });
      fx.rise(GLITTER, 8, x, z, 1.6, 1.4, 0.3, true);
    },
  },

  omenQuake: {
    play(fx, x, z, r, might) {
      fx.mark(MARK.cracks, x, z, r * 1.05, 1.1, TONES.earth);
      fx.mark(MARK.shock, x, z, r * 1.1, 0.5, TONES.earth, { from: 0.1, param: 0.14 });
      fx.rim(RUBBLE, 10 + 16 * might, x, z, r * 0.45, r * 1.4, 6);
      const stones = Math.round(5 + 7 * might);
      for (let k = 0; k < stones; k++) {
        const a = ((k + random() * 0.6) / stones) * TAU;
        const d = r * (0.62 + random() * 0.3);
        fx.spike(
          x + Math.cos(a) * d,
          z + Math.sin(a) * d,
          0.5 + 0.6 * might * random(),
          a,
          TONES.earth,
          0.8,
          true,
          0.03 + 0.05 * random(),
        );
      }
    },
  },
  omenFall: {
    most: 8,
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.3, TONES.arcane, { from: 0.2, param: 0.2, alpha: 0.8 });
      fx.burst(DUST, 3, x, 0.15, z, 1.8, 0.6);
      fx.burst(RUBBLE, 3, x, 0.2, z, 2.4, 4);
    },
  },
  omenGhost: {
    most: 8,
    play(fx, x, z, _size, foe) {
      fx.rise(foe > 0 ? SHADE : SOUL, 5, x, z, 0.4, 1.6, 0.15);
    },
  },
  omenSeen: {
    most: 6,
    play(fx, x, z) {
      fx.spark(ALARM, x, 2, z, 0, 0.8, 0);
    },
  },
  omenEaten: {
    most: 6,
    play(fx, x, z) {
      fx.burst(COIN, 4, x, 0.5, z, 1.6, 4);
      fx.spark(GLITTER, x, 1.6, z, 0, 0.8, 0);
    },
  },
  omenTreasure: {
    most: 6,
    play(fx, x, z, r, n) {
      fx.mark(MARK.shock, x, z, r, 0.4, TONES.holy, { from: 0.2, param: 0.16 });
      fx.burst(COIN, 4 + n * 2, x, 0.6, z, 2 + r, 6);
      fx.burst(GLITTER, 2 + r * 2, x, 0.9, z, 1 + r, 3);
    },
  },
  omenGiant: {
    play(fx, x, z) {
      fx.mark(MARK.rune, x, z, 1.7, 1.3, TONES.rose, { param: 2, from: 0.3, alpha: 0.9 });
      fx.spiral(DREAM, 16, x, z, 1.6, 0.4, 5, 2.4, 0.2, 0.7);
    },
  },
  omenStep: {
    most: 6,
    play(fx, x, z, r) {
      fx.mark(MARK.cracks, x, z, r * 0.95, 0.7, TONES.earth, { alpha: 0.8 });
      fx.mark(MARK.shock, x, z, r, 0.32, TONES.rose, { from: 0.25, param: 0.16 });
      fx.rim(DUST, 7, x, z, r * 0.6, r * 1.1, 0.7);
      fx.burst(RUBBLE, 5, x, 0.2, z, 3, 5);
    },
  },
  omenAlone: {
    most: 6,
    play(fx, x, z) {
      fx.spark(TORN, x, 1.7, z, 0, 0.7, 0);
    },
  },
  omenGlass: {
    play(fx, x, z) {
      fx.spark(ALARM, x, 2.1, z, 0, 0.6, 0);
      fx.mark(MARK.shock, x, z, 1.1, 0.3, TONES.steel, { from: 0.3, param: 0.14, alpha: 0.7 });
    },
  },
  omenShatter: {
    play(fx, x, z, r, line) {
      // The whole mirror goes, from where it stood outward.
      for (let k = -14; k <= 14; k++) {
        const at = x + k * 0.7 + random() * 0.4;
        fx.spark(SHARD, at, 0.2, line, (random() - 0.5) * 2, 2 + random() * 4, (random() - 0.5) * 3);
      }
      fx.mark(MARK.shock, x, z, r, 0.55, TONES.steel, { from: 0.08, param: 0.12 });
      fx.mark(MARK.cracks, x, z, r * 0.7, 1.2, TONES.steel, { alpha: 0.9 });
      fx.burst(SHARD, 26, x, 1.1, z, 8, 5);
      fx.rim(SHARD, 18, x, z, 0.8, r * 1.5, 3);
      fx.pillar(x, z, TONES.steel, 0.7, 0.5, 6, { alpha: 0.7 });
    },
  },
  omenRise: {
    most: 8,
    play(fx, x, z) {
      fx.rise(SOUL, 4, x, z, 0.4, 1.8, 0.12);
    },
  },
  omenCount: {
    play(fx, x, z, _size, n) {
      const options = { from: 0.55, param: 0.07, alpha: 0.45 + 0.2 * n, follow: true };
      fx.mark(MARK.shock, x, z, 2.2 + n * 0.8, 0.36, TONES.holy, options);
    },
  },
  omenLook: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 10, 0.55, TONES.holy, { from: 0.05, param: 0.04 });
      fx.mark(MARK.glow, x, z, 7, 0.45, TONES.holy, { alpha: 0.5 });
      fx.rim(GLITTER, 18, x, z, 2.4, 6, 2);
    },
  },
  omenJudged: { most: 10, play: (fx, x, z, r) => verdict(fx, x, z, r) },
  omenCaught: {
    play(fx, x, z, r) {
      verdict(fx, x, z, r);
      fx.mark(MARK.web, x, z, 2, 0.5, TONES.holy);
      fx.burst(STARS, 10, x, 1, z, 6, 4);
    },
  },
  omenIsle: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.25, 0.45, TONES.earth, { from: 0.4, param: 0.12 });
      fx.rim(CINDER, 9, x, z, r * 0.8, r * 1.3, 5);
      fx.rim(DUST, 7, x, z, r * 0.6, r * 1.1, 0.8);
    },
  },
  omenSink: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.4, TONES.fire, { from: 0.9, param: 0.1, alpha: 0.7 });
      fx.rim(EMBER, 10, x, z, r * 0.4, r, 2.4);
    },
  },
  omenSear: {
    most: 8,
    play(fx, x, z, hero) {
      fx.rise(EMBER, hero > 0 ? 8 : 3, x, z, 0.35, 2.4, 0.12);
    },
  },
  omenBall: {
    play(fx, x, z, r) {
      fx.mark(MARK.cracks, x, z, r * 1.1, 1.1, TONES.earth);
      fx.mark(MARK.shock, x, z, r * 1.4, 0.4, TONES.earth, { from: 0.15, param: 0.16 });
      fx.rim(DUST, 12, x, z, r * 0.6, r * 1.5, 0.9);
      fx.rim(RUBBLE, 12, x, z, r * 0.5, r * 1.3, 6);
    },
  },
  omenKick: {
    play(fx, x, z, foe, heading) {
      const tone = foe > 0 ? TONES.steel : TONES.holy;
      fx.mark(MARK.shock, x, z, 1.7, 0.26, tone, { from: 0.3, param: 0.2 });
      fx.burst(STARS, 7, x, 0.6, z, 5, 3);
      // Dust flies back from where the boot dug in.
      for (let k = 0; k < 6; k++) {
        const a = heading + Math.PI + (random() - 0.5) * 1.3;
        const v = 2.5 + random() * 3;
        fx.spark(DUST, x, 0.2, z, Math.sin(a) * v, 0.8, Math.cos(a) * v);
      }
    },
  },
  omenBounce: {
    most: 3,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.3, 0.25, TONES.holy, { from: 0.35, param: 0.18, alpha: 0.8 });
      fx.burst(STARS, 4, x, 0.6, z, 4, 2);
    },
  },
  omenRoll: {
    play(fx, x, z, force, heading) {
      fx.mark(MARK.glow, x, z, 0.5 + 0.6 * force, 0.26, TONES.holy, { alpha: 0.35 + 0.35 * force });
      const side = (random() - 0.5) * 0.7;
      const v = -2.5 * force;
      const [s, c] = [Math.sin(heading), Math.cos(heading)];
      fx.spark(GUST, x + c * side, 0.3 + random() * 0.6, z - s * side, s * v, 0.3, c * v);
    },
  },
  omenBowl: {
    most: 6,
    play(fx, x, z, force) {
      fx.mark(MARK.shock, x, z, 0.6 + 0.5 * force, 0.2, TONES.holy, { from: 0.3, param: 0.2 });
      fx.burst(STARS, 2 + 3 * force, x, 0.8, z, 4, 3);
    },
  },
  omenTile: {
    most: 5,
    play(fx, x, z, _size, place) {
      // The further the row, the wider the slab's thud and the more of it chips off.
      const far = Math.min(1, place / 12);
      fx.mark(MARK.shock, x, z, 0.7 + 0.7 * far, 0.24, far < 1 ? TONES.steel : TONES.holy, {
        from: 0.35,
        param: 0.18,
        alpha: 0.5 + 0.4 * far,
      });
      fx.burst(DUST, 3, x, 0.2, z, 2.4, 0.9);
      fx.burst(CHIPS, 2 + 4 * far, x, 0.7, z, 3.6, 3.2);
    },
  },
  omenHalf: {
    play(fx, x, z, eye, dark) {
      const tone = eye > 0 ? TONES.heal : dark > 0 ? TONES.comet : TONES.holy;
      fx.mark(MARK.shock, x, z, 1.7, 0.4, tone, { from: 0.35, param: 0.14, alpha: 0.9 });
      fx.rim(
        sparkLook({ shape: SPARK.dot, color: tone.bright, life: 0.5, size: 0.14 }),
        10,
        x,
        z,
        0.8,
        1.4,
        1.2,
      );
    },
  },
  omenTorn: {
    most: 6,
    play(fx, x, z, _size, sign) {
      const tone = sign > 0 ? TONES.holy : TONES.comet;
      fx.mark(MARK.glow, x, z, 0.8, 0.22, tone, { alpha: 0.7 });
      // Torn in two: one half up, one half down the line.
      const a = random() * TAU;
      for (const way of [0, Math.PI])
        for (let k = 0; k < 4; k++) {
          const v = 2 + k * 1.3;
          fx.spark(TEAR, x, 0.7, z, Math.cos(a + way) * v, 1.2, Math.sin(a + way) * v);
        }
    },
  },
  omenBubble: {
    most: 5,
    play(fx, x, z, wide) {
      fx.mark(MARK.shock, x, z, wide, 0.25, TONES.frost, { from: 0.5, param: 0.12, alpha: 0.6 });
      fx.rim(FOAM, 6, x, z, wide * 0.8, 0.8, 1.4);
    },
  },
  omenPop: {
    most: 5,
    play(fx, x, z, wide, ours) {
      const tone = ours > 0 ? TONES.frost : TONES.murk;
      fx.mark(MARK.shock, x, z, wide * (ours > 0 ? 1.9 : 1.3), 0.28, tone, { from: 0.45, param: 0.14 });
      fx.burst(FOAM, ours > 0 ? 12 : 6, x, 1.1, z, 4.4, 2.4);
    },
  },
  omenRam: {
    every: 0.08,
    play(fx, x, z, r, n) {
      fx.mark(MARK.shock, x, z, r + 0.5, 0.24, TONES.steel, { from: 0.4, param: 0.16, alpha: 0.8 });
      fx.rim(GUST, 4 + Math.min(8, n * 2), x, z, r * 0.7, 5, 1.6);
    },
  },
};
