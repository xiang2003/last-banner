import type { WayCue } from "../game/army/ways/wayCues";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf, type Tone } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/**
 * What the soldiers with a way of their own look like as they fight; spread into SPECTACLES. The enemy
 * fields the same riders: theirs is sap green and snow, ours the wind's green, bone and gold.
 */
const { cos, sin, max, PI } = Math;
/** The golden angle: turns of it never line up. */
const GOLDEN = 2.399963;

const BONE = toneOf(0xffe2ac);
const SHADE = toneOf(0xd8fff2);
const AMBER = toneOf(0xffa040);
const SOIL = toneOf(0x9a7448);
const GEM = toneOf(0x5ee8ff);

const LEAF = sparkLook({
  shape: SPARK.petal,
  color: 0xd8ffc0,
  endColor: 0x4cc088,
  life: 1,
  size: 0.26,
  endSize: 0.16,
  gravity: 1.6,
  drag: 2,
  spin: 3,
});
const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xb49a78,
  endColor: 0x5e5248,
  life: 0.6,
  size: 0.36,
  endSize: 0.74,
  gravity: -0.4,
  drag: 3,
  solid: true,
});
const CLOD = sparkLook({
  shape: SPARK.chip,
  color: 0x9a7448,
  endColor: 0x4e3a28,
  life: 0.75,
  size: 0.24,
  endSize: 0.14,
  gravity: 15,
  drag: 0.4,
  spin: 2.4,
  solid: true,
});
const STAR = sparkLook({
  shape: SPARK.star,
  color: 0xfff6d8,
  endColor: 0xffc850,
  life: 0.55,
  size: 0.42,
  endSize: 0.12,
  drag: 1.6,
});
const NOTE = sparkLook({
  shape: SPARK.star,
  color: 0xfff6d0,
  endColor: 0xf0b848,
  life: 0.7,
  size: 0.22,
  endSize: 0.06,
  gravity: -1.2,
  drag: 2,
});
const BREATH = sparkLook({
  shape: SPARK.streak,
  color: 0xf0fff8,
  endColor: 0x7ce0b4,
  life: 0.34,
  size: 0.13,
  endSize: 0.03,
  gravity: 0,
  drag: 2,
});
const MOTE = sparkLook({
  color: 0xffffff,
  endColor: 0x9cf0d8,
  life: 0.7,
  size: 0.17,
  endSize: 0.05,
  gravity: -1.4,
  drag: 1,
});
const SHARD = sparkLook({
  shape: SPARK.chip,
  color: 0xd8fbff,
  endColor: 0x3cc0f0,
  life: 0.9,
  size: 0.3,
  endSize: 0.16,
  gravity: 13,
  drag: 0.4,
  spin: 2.8,
});

/** Four hooves, or a whole boar, come down: a front as wide as it hits, and earth thrown up all round. */
function lands(fx: Effects, x: number, z: number, r: number, tone: Tone, clods: number): void {
  fx.mark(MARK.shock, x, z, r, 0.4, tone, { from: 0.2, param: 0.14 });
  fx.mark(MARK.cracks, x, z, r * 0.85, 0.9, SOIL, { alpha: 0.7 });
  fx.rim(DUST, 5 + r * 3, x, z, r * 0.4, r * 1.7, 0.9);
  fx.burst(CLOD, clods, x, 0.3, z, 2.6, 4.4);
}

/** Stones that stand up out of the ground in a ring. */
function stones(fx: Effects, x: number, z: number, r: number, count: number, tone: Tone, life: number): void {
  for (let k = 0; k < count; k++) {
    const a = (k / count) * PI * 2 + x;
    fx.spike(x + cos(a) * r, z + sin(a) * r, 0.34 + 0.12 * (k % 3), a, tone, life, true, (k % 3) * 0.03, 0.4);
  }
}

export const WAY_SPECTACLES: Record<WayCue, Spectacle> = {
  // The faster he goes, the more the wind has of it.
  stagGallops: {
    most: 3,
    play(fx, x, z, share, way) {
      fx.fan(DUST, 1, x, 0.12, z, way + PI, 0.6, 1.8, 0.7);
      fx.fan(LEAF, 1, x, 0.3, z, way + PI, 0.8, 2, 1.4);
      if (share > 0.55) fx.fan(BREATH, 2, x, 0.9, z, way + PI, 0.3, 4.5, 0.1);
    },
  },
  stagBounds: {
    most: 2,
    play(fx, x, z, _air, way) {
      fx.rim(DUST, 7, x, z, 0.4, 2.4, 0.8);
      fx.fan(CLOD, 4, x, 0.2, z, way + PI, 0.8, 3, 3);
      fx.fan(LEAF, 6, x, 0.6, z, way, 0.6, 3.4, 2.6);
    },
  },
  stagLands: {
    most: 2,
    play(fx, x, z, r) {
      lands(fx, x, z, r, TONES.wind, 6);
      fx.slash(x, z, x, PI, r, 0.3, TONES.wind, 0.32, { y: 0.25, alpha: 0.8 });
      fx.burst(LEAF, 12, x, 0.6, z, 3.4, 3);
    },
  },
  stagShade: {
    most: 2,
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.45, SHADE, { from: 0.15, param: 0.12 });
      fx.slash(x, z, x + PI, -PI, r, 0.26, SHADE, 0.36, { y: 0.5, alpha: 0.8 });
      fx.rise(MOTE, 12, x, z, r * 0.8, 2.6, 0.2);
    },
  },
  tuskPaws: {
    most: 2,
    play(fx, x, z, _size, way) {
      fx.fan(DUST, 3, x, 0.15, z, way + PI, 0.5, 2.8, 1.4);
      fx.fan(CLOD, 2, x, 0.15, z, way + PI, 0.5, 3.2, 2.4);
    },
  },
  tuskRuns: {
    most: 2,
    play(fx, x, z, _far, way) {
      fx.mark(MARK.shock, x, z, 1.5, 0.35, AMBER, { from: 0.2, param: 0.14 });
      fx.fan(DUST, 7, x, 0.2, z, way + PI, 0.8, 3.8, 1.8);
      fx.fan(CLOD, 5, x, 0.2, z, way + PI, 0.8, 3.8, 3.4);
    },
  },
  // Its tusks go before it like a wave, and the earth lies open behind.
  tuskFurrow: {
    most: 4,
    play(fx, x, z, _size, way) {
      fx.mark(MARK.scorch, x, z, 0.62, 1.8, SOIL, { alpha: 0.55 });
      fx.slash(x, z, way, 0.95, 1.15, 0.3, AMBER, 0.16, { y: 0.45, alpha: 0.75 });
      for (const side of [-1, 1]) fx.fan(CLOD, 1, x, 0.2, z, way + side * 1.7, 0.4, 3.2, 3);
      fx.fan(DUST, 1, x, 0.2, z, way + PI, 1, 1.6, 0.8);
    },
  },
  tuskSkids: {
    most: 2,
    play(fx, x, z, _size, way) {
      fx.fan(DUST, 6, x, 0.15, z, way, 0.7, 3, 0.9);
      fx.fan(CLOD, 5, x, 0.15, z, way, 0.8, 3.4, 2.6);
    },
  },
  hornHop: {
    most: 3,
    play(fx, x, z, _air, way) {
      fx.fan(DUST, 3, x, 0.15, z, way + PI, 0.7, 2.4, 1);
      fx.fan(CLOD, 2, x, 0.15, z, way + PI, 0.8, 2.4, 2.6);
    },
  },
  // Horns first: one sees stars.
  hornButt: {
    most: 3,
    play(fx, x, z, big, way) {
      fx.thrust(x - cos(way) * (big + 0.8), z - sin(way) * (big + 0.8), x, z, BONE, 0.3, 0.2);
      fx.mark(MARK.shock, x, z, big + 0.9, 0.3, BONE, { from: 0.3, param: 0.2 });
      fx.burst(STAR, 4, x, 1.2, z, 3, 1.8);
      fx.spiral(STAR, 3, x, z, 0.5, 0.65, 5, 0.2, 1.7, 0.2);
    },
  },
  shaftDown: {
    most: 3,
    play(fx, x, z) {
      fx.burst(DUST, 6, x, 0.3, z, 1.8, 1.6);
      fx.burst(CLOD, 7, x, 0.3, z, 2.2, 4);
      fx.mark(MARK.scorch, x, z, 0.75, 1.6, SOIL, { alpha: 0.7 });
    },
  },
  // Stone after stone stands up over him.
  shaftGoes: {
    most: 4,
    play(fx, x, z, _size, way) {
      fx.mark(MARK.scorch, x, z, 0.5, 1.2, SOIL, { alpha: 0.5 });
      fx.spike(x, z, 0.42, way, SOIL, 0.4, true, 0, 0.5);
      fx.fan(CLOD, 1, x, 0.3, z, way + PI, 1.2, 1.6, 2.6);
      fx.fan(DUST, 1, x, 0.3, z, way + PI, 1, 1.2, 0.8);
    },
  },
  shaftUp: {
    most: 2,
    play(fx, x, z, r) {
      lands(fx, x, z, r, TONES.earth, 12);
      stones(fx, x, z, r * 0.62, 7, SOIL, 0.55);
    },
  },
  shaftVein: {
    most: 2,
    play(fx, x, z, r) {
      lands(fx, x, z, r, GEM, 12);
      stones(fx, x, z, r * 0.62, 9, GEM, 0.9);
      fx.burst(SHARD, 14, x, 0.5, z, 3, 5.4);
      fx.pillar(x, z, GEM, 0.42, 0.6, 5);
    },
  },
  furySlam: {
    most: 2,
    play(fx, x, z, r) {
      lands(fx, x, z, r, AMBER, 9);
      fx.mark(MARK.shock, x, z, r * 0.7, 0.3, AMBER, { from: 0.1, param: 0.2, delay: 0.08 });
      stones(fx, x, z, r * 0.8, 8, AMBER, 0.45);
    },
  },
  furyThrown: {
    most: 4,
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.28, AMBER, { from: 0.3, param: 0.2 });
      fx.rim(DUST, 4, x, z, 0.3, 1.6, 0.8);
    },
  },
  // An antler stands where the two are held.
  antlerPins: {
    most: 3,
    play(fx, x, z, far, way) {
      const [c, s] = [cos(way), sin(way)];
      fx.thrust(x - c * (far + 1), z - s * (far + 1), x + c * 0.4, z + s * 0.4, BONE, 0.24, 0.26);
      for (const [side, long] of [
        [-0.7, 0.62],
        [0, 0.8],
        [0.7, 0.62],
      ])
        fx.spike(x - c * 0.35, z - s * 0.35, long, way + side, BONE, 1, false, 0, 0.5);
      fx.burst(CLOD, 3, x, 0.5, z, 2, 2.4);
    },
  },
  antlerBranches: {
    most: 2,
    play(fx, x, z, _far, way) {
      for (let k = -2; k <= 2; k++) {
        const a = way + k * 0.475;
        fx.thrust(x, z, x + cos(a) * 1.5, z + sin(a) * 1.5, BONE, 0.16, 0.22);
      }
      fx.burst(STAR, 3, x, 0.9, z, 2, 1);
    },
  },
  // A crescent of wind the whole length of it, with petals and a few notes in its wake.
  windMelody: {
    most: 3,
    play(fx, x, z, far, way) {
      fx.flyingSlash(x + cos(way) * 0.5, z + sin(way) * 0.5, way, 1.1, 15, far, TONES.wind);
      fx.fan(LEAF, 7, x, 0.7, z, way, 0.28, far * 1.3, 0.5);
      fx.fan(BREATH, 6, x, 0.6, z, way, 0.2, far * 1.9, 0.1);
      fx.rise(NOTE, 2, x, z, 0.5, 1.3);
    },
  },
  windChorus: {
    most: 2,
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.55, TONES.holy, { from: 0.15, param: 0.05, alpha: 0.35 });
      fx.rise(NOTE, 5, x, z, r * 0.7, 1.4, 0.4);
    },
  },
  windTurns: {
    most: 1,
    play(fx, x, z, r) {
      fx.mark(MARK.swirl, x, z, r, 0.6, TONES.wind, { param: -1.2, alpha: 0.4 });
      fx.spiral(LEAF, 12, x, z, 0.6, r * 0.8, 3, 0.8, 0.5, 0.2);
    },
  },
  leavesHung: {
    most: 3,
    play(fx, x, z) {
      fx.mark(MARK.glow, x, z, 1.1, 0.6, TONES.heal, { alpha: 0.5 });
      fx.spiral(LEAF, 8, x, z, 1.9, 0.6, 3.2, 1, 0.3, 0.3);
    },
  },
  leafDarts: {
    most: 4,
    play(fx, x, z, far, way) {
      const [tx, tz] = [x + cos(way) * far, z + sin(way) * far];
      fx.thrust(x, z, tx, tz, TONES.heal, 0.13, 0.24);
      fx.burst(LEAF, 3, tx, 0.9, tz, 2.2, 1.6);
    },
  },
  leafSprout: {
    most: 3,
    play(fx, x, z) {
      fx.mark(MARK.glow, x, z, 1, 0.9, TONES.heal, { alpha: 0.6 });
      for (let k = 0; k < 3; k++)
        fx.spike(x, z, 0.3 + 0.1 * k, k * GOLDEN, TONES.heal, max(0.8, 1.4 - 0.2 * k), true, k * 0.08, 0.7);
      fx.rise(LEAF, 5, x, z, 0.5, 1.4);
    },
  },
};
