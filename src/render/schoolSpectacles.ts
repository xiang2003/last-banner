import type { CueName } from "../game/cues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What the schools look like as they happen; spread into SPECTACLES. What stays is SchoolView's. */

const BONE = toneOf(0xe4d6b0);
const ALE = { deep: 0x8a4c0c, base: 0xf0a020, bright: 0xffcc50, hot: 0xfff4cc };

const LIGHT = sparkLook({
  shape: SPARK.star,
  color: 0xfffbe0,
  endColor: 0xffc850,
  life: 0.6,
  size: 0.26,
  endSize: 0.06,
  gravity: -1.2,
  drag: 1.8,
});
const GLINT = sparkLook({
  shape: SPARK.streak,
  color: 0xffffff,
  endColor: 0x66d8ff,
  life: 0.3,
  size: 0.2,
  endSize: 0.04,
  drag: 3,
});
const PETAL = sparkLook({
  shape: SPARK.petal,
  color: 0xffd8ec,
  endColor: 0xe85a9c,
  life: 0.8,
  size: 0.24,
  endSize: 0.1,
  gravity: 2.6,
  drag: 2.2,
});
const EMBER = sparkLook({
  shape: SPARK.streak,
  color: 0xfff0b0,
  endColor: 0xff5a18,
  life: 0.42,
  size: 0.18,
  endSize: 0.04,
  gravity: 9,
  drag: 1.6,
});
const EARTH = sparkLook({
  shape: SPARK.puff,
  color: 0x9a8468,
  endColor: 0x5c5048,
  life: 0.5,
  size: 0.24,
  endSize: 0.5,
  gravity: 3,
  drag: 2.6,
  solid: true,
});

const FOAM = sparkLook({
  shape: SPARK.puff,
  color: 0xfffaea,
  endColor: 0xe8d4a0,
  life: 0.55,
  size: 0.22,
  endSize: 0.06,
  gravity: 7,
  drag: 1.8,
});
const DROP = sparkLook({
  shape: SPARK.streak,
  color: 0xffe6a0,
  endColor: 0xe08a1c,
  life: 0.5,
  size: 0.17,
  endSize: 0.05,
  gravity: 10,
  drag: 1.4,
});
const CHIP = sparkLook({
  shape: SPARK.streak,
  color: 0xfffbee,
  endColor: 0xb8a47c,
  life: 0.45,
  size: 0.2,
  endSize: 0.07,
  gravity: 9,
  drag: 1.8,
});
const DREAM = sparkLook({
  shape: SPARK.star,
  color: 0xe8f0ff,
  endColor: 0x7aa0ff,
  life: 0.4,
  size: 0.2,
  endSize: 0.05,
  gravity: -0.8,
  drag: 2.4,
});

const GORE = sparkLook({
  shape: SPARK.streak,
  color: TONES.blood.bright,
  endColor: TONES.blood.deep,
  life: 0.42,
  size: 0.19,
  endSize: 0.05,
  gravity: 9,
  drag: 1.8,
});
const THREAD = sparkLook({
  shape: SPARK.streak,
  color: 0xe0ffb0,
  endColor: 0x4c8c30,
  life: 0.6,
  size: 0.2,
  endSize: 0.05,
  gravity: 3,
  drag: 2,
});
const HEAL = sparkLook({
  shape: SPARK.star,
  color: 0xe0ffe8,
  endColor: 0x46dc86,
  life: 0.8,
  size: 0.24,
  endSize: 0.06,
  gravity: -1.4,
  drag: 1.8,
});
const GLOOM = sparkLook({
  shape: SPARK.petal,
  color: 0xb890ff,
  endColor: 0x2c1060,
  life: 0.6,
  size: 0.24,
  endSize: 0.08,
  gravity: 1.2,
  drag: 2.4,
});
const NOTE = sparkLook({
  shape: SPARK.star,
  color: 0xd8ffee,
  endColor: 0x40d49c,
  life: 0.6,
  size: 0.24,
  endSize: 0.08,
  gravity: -1.6,
  drag: 1.6,
});

export const SCHOOL_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  guardSteps: {
    most: 2,
    play(fx, x, z, far, way) {
      // A shield of light on the side he comes from, and the way he has thrown himself.
      const [hx, hz] = [x + Math.cos(way) * far, z + Math.sin(way) * far];
      fx.thrust(x, z, hx, hz, TONES.holy, 0.2, 0.22);
      fx.slash(hx, hz, way + Math.PI, 0.85, 1.25, 0.42, TONES.holy, 0.3);
      fx.burst(GLINT, 5, (x + hx) / 2, 0.9, (z + hz) / 2, 3, 1.8);
    },
  },
  oathGround: {
    play(fx, x, z, r) {
      fx.mark(MARK.flash, x, z, r * 1.3, 0.4, TONES.holy, { from: 0.3 });
      fx.rise(LIGHT, 10, x, z, r, 1.8);
    },
  },
  swordReady: {
    play(fx, x, z, _size, notches) {
      fx.burst(GLINT, 3 + notches, x, 0.9, z, 2.2, 1.4);
    },
  },
  swordDrawn: {
    play(fx, x, z, far, way) {
      const [dx, dz] = [Math.cos(way), Math.sin(way)];
      fx.thrust(x - dx * 0.5, z - dz * 0.5, x + dx * (far + 1), z + dz * (far + 1), TONES.frost, 0.55, 0.34);
      fx.thrust(x, z, x + dx * far, z + dz * far, TONES.wind, 1.3, 0.2);
      for (let m = 1; m < far; m += 1.6) fx.burst(GLINT, 2, x + dx * m, 0.7, z + dz * m, 3.4, 1.6);
    },
  },
  swordSheathed: {
    play(fx, x, z, notches, cut) {
      fx.mark(MARK.shock, x, z, 1.2 + notches * 0.5, 0.3, TONES.frost, { from: 0.3 });
      if (cut > 0) fx.burst(GLINT, 4 + notches * 3, x, 0.9, z, 4.5, 2.4);
    },
  },
  aleBarrel: {
    play(fx, x, z) {
      fx.pillar(x, z, ALE, 0.3, 0.55, 7);
      fx.mark(MARK.ripple, x, z, 1.7, 0.6, ALE, { alpha: 0.7 });
      fx.burst(EARTH, 5, x, 0.1, z, 2.2, 1.4);
    },
  },
  aleDrunk: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.5, ALE, { from: 0.15, param: 0.24 });
      fx.mark(MARK.glow, x, z, r * 0.6, 0.6, ALE, { alpha: 0.5 });
      fx.burst(FOAM, 16, x, 1, z, 3.4, 5);
      fx.burst(DROP, 14, x, 0.9, z, 4.6, 5.4);
    },
  },
  aleLash: {
    play(fx, x, z, r) {
      for (const k of [0, 1])
        fx.slash(x, z, k * Math.PI + r, 1.45, r * 0.82, r * 0.34, ALE, 0.28, { delay: k * 0.05 });
      fx.mark(MARK.shock, x, z, r, 0.28, ALE, { from: 0.3, param: 0.2 });
      fx.burst(FOAM, 8, x, 0.8, z, r * 1.8, 2.6);
      fx.burst(DROP, 7, x, 0.7, z, r * 2.2, 3);
    },
  },
  flagPlanted: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.3, 0.3, TONES.holy, { from: 0.2 });
      fx.burst(EARTH, 4, x, 0.1, z, 1.8, 1.6);
      fx.burst(LIGHT, 3, x, 1.6, z, 1.6, 1.2);
    },
  },
  flagsClosed: {
    play(fx, x, z, wide) {
      fx.mark(MARK.shock, x, z, wide, 0.55, TONES.holy, { from: 0.1, param: 0.12 });
      fx.mark(MARK.rays, x, z, wide * 0.8, 0.5, TONES.holy, { alpha: 0.35 });
      fx.rise(LIGHT, 18, x, z, wide * 0.9, 2.4);
    },
  },
  boneJoins: {
    play(fx, x, z) {
      fx.spiral(CHIP, 6, x, z, 2.2, 0.9, 0.5, 0.6, 0.3, 0.02);
    },
  },
  plateBurst: {
    most: 2,
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.32, BONE, { from: 0.25, param: 0.2 });
      fx.mark(MARK.flash, x, z, r * 0.55, 0.25, BONE, { from: 0.4, alpha: 0.7 });
      fx.burst(CHIP, 18, x, 0.8, z, r * 2, 3.4);
    },
  },
  boneSpear: {
    most: 8,
    play(fx, x, z, far, way) {
      const [dx, dz] = [Math.cos(way), Math.sin(way)];
      fx.thrust(x + dx * 0.8, z + dz * 0.8, x + dx * far, z + dz * far, BONE, 0.42, 0.3);
      for (let m = 2; m < far; m += 2.6) fx.burst(CHIP, 2, x + dx * m, 0.6, z + dz * m, 2.2, 1.4);
    },
  },
  cardThrown: {
    most: 6,
    play(fx, x, z, far, way) {
      fx.thrust(x, z, x + Math.cos(way) * far, z + Math.sin(way) * far, TONES.murk, 0.13, 0.3);
    },
  },
  dreamBreaks: {
    most: 6,
    play(fx, x, z) {
      fx.burst(DREAM, 4, x, 1.1, z, 2.6, 1.6);
      fx.mark(MARK.shock, x, z, 0.9, 0.22, TONES.comet, { from: 0.3 });
    },
  },
  petalsFull: {
    play(fx, x, z, r) {
      fx.spiral(PETAL, 16, x, z, r * 0.4, r * 1.2, 1.1, 2.6, 0.15, 0.12);
    },
  },
  petalsScatter: {
    play(fx, x, z, r, lost) {
      fx.burst(PETAL, lost * 4, x, 0.8, z, r * 2.4, 1.8);
      fx.mark(MARK.glow, x, z, r, 0.3, TONES.rose, { alpha: 0.3 });
    },
  },
  mineLaid: {
    play(fx, x, z) {
      fx.burst(EARTH, 3, x, 0.1, z, 1.2, 1);
    },
  },
  mineBlast: {
    most: 5,
    play(fx, x, z, r, link) {
      fx.mark(MARK.flash, x, z, r, 0.3, TONES.fire, { from: 0.35 });
      fx.mark(MARK.shock, x, z, r * (1.1 + 0.06 * link), 0.32, TONES.fire, { from: 0.35, param: 0.2 });
      fx.mark(MARK.scorch, x, z, r * 0.6, 1.4, TONES.fire);
      fx.burst(EMBER, 7, x, 0.3, z, r * 2.8, 4.5);
      fx.burst(EARTH, 4, x, 0.2, z, r * 1.8, 4.5);
    },
  },
  wedgeCharges: {
    play(fx, x, z, far, way) {
      const [dx, dz] = [Math.cos(way), Math.sin(way)];
      fx.mark(MARK.shock, x + dx * far * 0.5, z + dz * far * 0.5, 3.4, 0.45, TONES.holy, { from: 0.2 });
      for (const side of [-1, 1])
        fx.thrust(
          x - dz * side * 2.4,
          z + dx * side * 2.4,
          x + dx * (far + 1.4),
          z + dz * (far + 1.4),
          TONES.holy,
          0.4,
          0.4,
        );
      fx.burst(EARTH, 10, x, 0.1, z, 3, 2.2);
    },
  },
  wedgeRams: {
    most: 5,
    play(fx, x, z, _size, way) {
      const [dx, dz] = [Math.cos(way), Math.sin(way)];
      fx.thrust(x - dx * 0.9, z - dz * 0.9, x + dx * 1.3, z + dz * 1.3, TONES.holy, 0.3, 0.2);
      fx.burst(EMBER, 4, x, 0.8, z, 4.4, 2.6);
      fx.burst(EARTH, 2, x, 0.1, z, 2.4, 1.6);
    },
  },
  painShines: {
    play(fx, x, z, r, hit) {
      fx.mark(MARK.shock, x, z, r, 0.5, TONES.holy, { from: 0.12, param: 0.24 });
      fx.mark(MARK.rays, x, z, r * 0.92, 0.45, TONES.holy, { alpha: 0.5 });
      fx.mark(MARK.cross, x, z, r * 0.7, 0.4, TONES.blood, { alpha: 0.6, param: 0.1 });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.2;
        const [dx, dz] = [Math.cos(a), Math.sin(a)];
        fx.thrust(x + dx, z + dz, x + dx * r, z + dz * r, TONES.holy, 0.26, 0.3);
      }
      fx.burst(LIGHT, 14, x, 0.8, z, r * 1.5, 3);
      // (What it has brought him comes up round him.)
      if (hit > 0) fx.rise(LIGHT, Math.min(16, 4 + hit), x, z, 1.1, 2.6);
    },
  },
  bloodBoils: {
    play(fx, x, z, _size, depth) {
      fx.mark(MARK.shock, x, z, 1.4 + 0.6 * depth, 0.4, TONES.blood, { from: 0.2 });
      fx.burst(GORE, 6 + depth * 5, x, 0.9, z, 4, 3.4);
    },
  },
  bloodCuts: {
    play(fx, x, z, r, way) {
      fx.slash(x, z, way, 1.35, r * 0.82, r * 0.36, TONES.blood, 0.26);
      fx.slash(x, z, way, 1, r * 0.62, r * 0.2, TONES.blood, 0.2, { delay: 0.04 });
      fx.burst(GORE, 5, x + Math.cos(way) * r * 0.6, 0.8, z + Math.sin(way) * r * 0.6, 3.6, 2.4);
    },
  },
  ingotFalls: {
    play(fx, x, z) {
      fx.burst(EMBER, 5, x, 0.3, z, 1.8, 3);
      fx.mark(MARK.glow, x, z, 0.9, 0.4, TONES.fire, { alpha: 0.5 });
    },
  },
  ingotTaken: {
    play(fx, x, z) {
      fx.burst(EMBER, 6, x, 1.1, z, 2.4, 2.4);
    },
  },
  anvilStands: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.fire, 0.4, 0.6, 7);
      fx.mark(MARK.shock, x, z, 2, 0.4, TONES.earth, { from: 0.2 });
      fx.burst(EARTH, 9, x, 0.1, z, 3, 2.4);
    },
  },
  anvilRings: {
    play(fx, x, z, r, left) {
      fx.mark(MARK.shock, x, z, r, 0.32, TONES.fire, { from: 0.15, param: 0.18 });
      fx.mark(MARK.flash, x, z, 1.1, 0.2, TONES.fire, { from: 0.4 });
      fx.burst(EMBER, 14, x, 0.9, z, r * 1.7, 5);
      if (left > 0) return;
      // The last one: the work is done.
      fx.mark(MARK.rays, x, z, r * 1.1, 0.5, TONES.fire, { alpha: 0.6 });
      fx.burst(EMBER, 18, x, 1, z, r * 2.2, 7);
    },
  },
  swordFalls: {
    play(fx, x, z, r, n) {
      fx.sword(x, z, 3 + 0.22 * Math.min(12, n), TONES.holy, 0.75);
      fx.pillar(x, z, TONES.holy, 0.5 + 0.05 * n, 0.4, 12);
      fx.mark(MARK.shock, x, z, r * 1.15, 0.45, TONES.holy, { from: 0.15, delay: 0.06 });
      fx.mark(MARK.rays, x, z, r, 0.5, TONES.holy, { alpha: 0.55, delay: 0.06 });
      fx.mark(MARK.cracks, x, z, r * 0.8, 1.1, TONES.holy);
      fx.burst(LIGHT, 12 + n, x, 0.6, z, r * 2, 4);
      fx.burst(EARTH, 8, x, 0.1, z, r * 1.4, 3.6);
    },
  },
  stitchedRises: {
    play(fx, x, z, r) {
      fx.mark(MARK.cracks, x, z, r, 1.2, TONES.venom);
      fx.mark(MARK.swirl, x, z, r * 1.1, 0.8, TONES.venom, { param: 1.4 });
      fx.burst(EARTH, 12, x, 0.1, z, 3.4, 4);
      fx.rise(THREAD, 10, x, z, r * 0.8, 2.4);
    },
  },
  stitchedGrows: {
    every: 0.25,
    play(fx, x, z, size) {
      fx.spiral(THREAD, 8, x, z, 0.8 + size, size * 0.5, size, 0.7, 0.5, 0.03);
    },
  },
  stitchedStrikes: {
    play(fx, x, z, r, way) {
      fx.slash(x - Math.cos(way) * 0.6, z - Math.sin(way) * 0.6, way, 1.3, r, r * 0.42, TONES.venom, 0.26);
      fx.mark(MARK.cracks, x, z, r * 0.7, 0.7, TONES.venom);
      fx.burst(EARTH, 7, x, 0.1, z, r * 1.8, 3);
    },
  },
  stitchedBursts: {
    play(fx, x, z, r) {
      fx.mark(MARK.flash, x, z, r, 0.4, TONES.venom, { from: 0.3 });
      fx.mark(MARK.shock, x, z, r * 1.2, 0.45, TONES.venom, { from: 0.2, param: 0.22 });
      fx.mark(MARK.bog, x, z, r * 0.7, 1.4, TONES.venom);
      fx.burst(THREAD, 18, x, 1, z, r * 2, 5);
      fx.burst(CHIP, 16, x, 1, z, r * 2.2, 6);
    },
  },
  wheelStops: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 3, 0.35, TONES.holy, { from: 0.7, param: 0.1 });
    },
  },
  wheelJoker: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.2, 0.4, TONES.murk, { from: 0.3 });
      fx.burst(GORE, 9, x, 0.9, z, 3.4, 3);
    },
  },
  wheelBlades: {
    play(fx, x, z, r) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const [dx, dz] = [Math.cos(a), Math.sin(a)];
        fx.thrust(x + dx * 0.9, z + dz * 0.9, x + dx * r, z + dz * r, TONES.steel, 0.22, 0.32);
      }
      fx.mark(MARK.shock, x, z, r, 0.35, TONES.steel, { from: 0.2, param: 0.12 });
      fx.burst(GLINT, 12, x, 0.9, z, r * 1.6, 2);
    },
  },
  wheelFrost: {
    play(fx, x, z, r) {
      fx.mark(MARK.frost, x, z, r, 1.6, TONES.frost);
      fx.mark(MARK.shock, x, z, r, 0.45, TONES.frost, { from: 0.15 });
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4;
        const d = r * (0.35 + 0.6 * ((k * 0.37) % 1));
        fx.spike(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.9, a, TONES.frost, 1.1);
      }
    },
  },
  wheelHeart: {
    play(fx, x, z, r) {
      fx.mark(MARK.glow, x, z, r, 0.7, TONES.heal, { alpha: 0.6 });
      fx.rise(HEAL, 14, x, z, r * 0.8, 2.6);
    },
  },
  wheelCoin: {
    most: 6,
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.25, TONES.holy, { from: 0.3 });
      fx.burst(EMBER, 6, x, 0.3, z, 3.4, 3.6);
    },
  },
  shadeCuts: {
    most: 2,
    play(fx, x, z, r) {
      const a = (x * 1.7 + z * 2.3) % Math.PI;
      for (const k of [0, 1])
        fx.slash(x, z, a + k * Math.PI, 1.4, r * 0.8, r * 0.3, TONES.shadow, 0.28, { delay: k * 0.05 });
      fx.burst(GLOOM, 6, x, 0.8, z, r * 1.8, 1.8);
    },
  },
  shadeMeets: {
    play(fx, x, z, r) {
      for (const k of [0, 1, 2])
        fx.slash(x, z, (k / 3) * Math.PI * 2, 1.2, r * 0.8, r * 0.3, k % 2 ? TONES.shadow : TONES.rose, 0.4, {
          delay: k * 0.05,
        });
      fx.mark(MARK.shock, x, z, r, 0.45, TONES.rose, { from: 0.15 });
      fx.mark(MARK.swirl, x, z, r * 0.9, 0.6, TONES.shadow, { param: -1.2 });
      fx.burst(PETAL, 14, x, 0.9, z, r * 1.8, 2.6);
      fx.burst(GLOOM, 12, x, 0.9, z, r * 1.6, 2.4);
    },
  },
  bombTied: {
    play(fx, x, z) {
      fx.burst(EARTH, 6, x, 0.1, z, 2, 1.8);
    },
  },
  bombLit: {
    play(fx, x, z, r) {
      fx.mark(MARK.target, x, z, r * 0.5, 0.6, TONES.fire, { alpha: 0.6 });
      fx.burst(EMBER, 10, x, 1.6, z, 2.6, 4);
    },
  },
  bombCrushes: {
    most: 4,
    play(fx, x, z, r, way) {
      fx.burst(EARTH, 5, x, 0.1, z, 3, 2.4);
      fx.burst(EMBER, 3, x, 0.5, z, 3.4, 2);
      fx.mark(MARK.shock, x + Math.cos(way) * 0.3, z + Math.sin(way) * 0.3, 0.7 + r, 0.22, TONES.earth, {
        from: 0.3,
      });
    },
  },
  bombBlast: {
    play(fx, x, z, r) {
      fx.mark(MARK.flash, x, z, r, 0.42, TONES.fire, { from: 0.3 });
      fx.mark(MARK.shock, x, z, r * 1.2, 0.5, TONES.fire, { from: 0.2, param: 0.22 });
      fx.mark(MARK.cracks, x, z, r * 0.8, 1.6, TONES.fire);
      fx.mark(MARK.scorch, x, z, r * 0.7, 2.4, TONES.fire);
      fx.burst(EMBER, 30, x, 0.4, z, r * 2.6, 8);
      fx.burst(EARTH, 16, x, 0.2, z, r * 1.8, 7);
    },
  },
  anthemCalls: {
    most: 12,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 0.9, 0.3, TONES.wind, { from: 0.3 });
      fx.burst(NOTE, 2, x, 1.5, z, 0.9, 1.8);
    },
  },
};
