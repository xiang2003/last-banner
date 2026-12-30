import { ART_IDS, CARD_IDS, TRICKS } from "../content/throne";
import type { ThroneCue } from "../game/throne/throneCues";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, type Tone } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** The moments of 換你當魔王; spread into SPECTACLES. What lies there for long is ThroneView's. */

/** Earth thrown up, and the violet light that comes out with it. */
const CLOD = sparkLook({
  shape: SPARK.chip,
  color: 0x6a5468,
  endColor: 0x2a1c30,
  life: 0.65,
  size: 0.2,
  endSize: 0.12,
  gravity: 14,
  spin: 3,
  solid: true,
});
const WISP = sparkLook({
  shape: SPARK.flame,
  color: 0xe8c0ff,
  endColor: 0x6a24c8,
  life: 0.7,
  size: 0.3,
  endSize: 0.08,
  gravity: -2.6,
  drag: 1.6,
});
const MOTE = sparkLook({
  color: 0xf0d8ff,
  endColor: 0x8a3cf0,
  life: 0.6,
  size: 0.16,
  endSize: 0.04,
  drag: 2.4,
});
/** (Crimson is the enemy's own warning: what he loses runs violet into the vessel.) */
const DROP = sparkLook({ color: 0xffa8d8, endColor: 0x8a3cc8, life: 0.6, size: 0.15, gravity: 12 });
const TOOTH = sparkLook({
  shape: SPARK.chip,
  color: 0xfff6e0,
  endColor: 0xc8a888,
  life: 0.55,
  size: 0.2,
  endSize: 0.12,
  gravity: 12,
  spin: 4,
  solid: true,
});
const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xa090a8,
  endColor: 0x483c54,
  life: 0.7,
  size: 0.3,
  endSize: 0.7,
  drag: 2.4,
  solid: true,
});
const STAR = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: TONES.shadow.bright,
  life: 0.7,
  size: 0.3,
  endSize: 0.1,
  drag: 2,
});
const RAY = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: TONES.holy.base,
  life: 1.1,
  size: 0.32,
  endSize: 0.1,
  drag: 1.4,
});

const FLAME = sparkLook({
  shape: SPARK.flame,
  color: 0xfff2b4,
  endColor: 0xff5a1a,
  life: 0.6,
  size: 0.42,
  endSize: 0.1,
  gravity: -2.4,
  drag: 1.4,
});
const BUBBLE = sparkLook({
  color: 0xe0ff9a,
  endColor: 0x58b82a,
  life: 0.9,
  size: 0.14,
  endSize: 0.3,
  gravity: -0.6,
  drag: 2,
});
const GLINT = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: TONES.frost.base,
  life: 0.7,
  size: 0.26,
  endSize: 0.08,
  gravity: -0.4,
  drag: 2,
});
const BRIAR: Tone = { deep: 0x24380f, base: 0x5c8a28, bright: 0x9cc850, hot: 0xe0f0a0 };
const LEAF = sparkLook({
  shape: SPARK.petal,
  color: 0xb8e070,
  endColor: 0x5a8a34,
  life: 1,
  size: 0.24,
  endSize: 0.12,
  gravity: 3,
  drag: 1.6,
  spin: 2,
  solid: true,
});

/** Whose coming shakes the ground more than a band's. */
const GREAT: ReadonlySet<number> = new Set([CARD_IDS.indexOf("giant"), CARD_IDS.indexOf("captain")]);

const bite = (fx: Effects, x: number, z: number, reach: number) => {
  fx.mark(MARK.shock, x, z, reach * 1.7, 0.3, TONES.murk, { from: 0.9, param: 0.14, follow: true });
  fx.rim(TOOTH, 12, x, z, reach * 1.2, -5, 3.4);
  fx.burst(DROP, 10, x, 0.8, z, 3, 3.4);
};

export const THRONE_SPECTACLES: Record<ThroneCue, Spectacle> = {
  thronePool: {
    most: 6,
    play(fx, x, z, r) {
      const reach = Math.max(1, r);
      fx.mark(MARK.shock, x, z, reach * 1.25, 0.35, TONES.shadow, { from: 1.1, param: 0.1, alpha: 0.7 });
      fx.rim(MOTE, 10, x, z, reach * 1.5, -reach * 1.8, 0.6, 1.4);
      fx.rise(WISP, 7, x, z, reach * 0.8, 1.2, 0.6);
    },
  },
  throneLeap: {
    most: 5,
    play(fx, x, z, r, value) {
      const reach = Math.max(1, r);
      const great = GREAT.has(value);
      fx.burst(CLOD, great ? 26 : 14, x, 0.2, z, 2 + reach, great ? 7 : 5);
      fx.rise(WISP, great ? 18 : 9, x, z, reach * 0.9, 2.6, 0.2);
      fx.mark(MARK.shock, x, z, reach + 1, 0.4, TONES.shadow, { from: 0.3, param: 0.14, alpha: 0.8 });
      if (!great) return;
      fx.mark(MARK.cracks, x, z, 2.6, 1.4, TONES.shadow, { alpha: 0.9 });
      fx.rim(DUST, 18, x, z, 0.8, 4.4, 1.2);
    },
  },
  throneWatch: {
    play(fx, x, z) {
      for (let k = 0; k < 2; k++)
        fx.mark(MARK.shock, x, z, 11, 1, TONES.shadow, {
          from: 0.1,
          param: 0.05,
          alpha: 0.55 - k * 0.2,
          delay: k * 0.22,
        });
    },
  },
  throneEdict: {
    play(fx, x, z) {
      fx.mark(MARK.rune, x, z, 5.5, 1.3, TONES.arcane, { from: 0.5, param: 0.8, alpha: 0.7 });
      fx.mark(MARK.shock, x, z, 12, 0.8, TONES.arcane, { from: 0.1, param: 0.06, alpha: 0.6 });
      fx.rim(WISP, 26, x, z, 5.5, 0.6, 3, 1.2);
    },
  },
  throneDig: {
    play(fx, x, z, r) {
      fx.burst(CLOD, 9, x, 0.15, z, 2.2, 3.6);
      fx.rim(DUST, 7, x, z, Math.max(0.6, r) * 0.7, 1, 0.6);
    },
  },
  throneSnare: {
    play(fx, x, z, r) {
      bite(fx, x, z, Math.max(0.8, r));
      fx.mark(MARK.web, x, z, 1.7, 2, TONES.murk, { from: 0.6, alpha: 0.8 });
    },
  },
  throneBait: {
    play(fx, x, z) {
      fx.mark(MARK.glow, x, z, 1.4, 0.6, TONES.holy, { alpha: 0.6 });
      fx.burst(STAR, 6, x, 0.6, z, 1.4, 2.4);
    },
  },
  throneBite: {
    play(fx, x, z) {
      bite(fx, x, z, 1.2);
      fx.mark(MARK.flash, x, z, 1.3, 0.3, TONES.murk, { alpha: 0.8 });
      fx.rim(DUST, 10, x, z, 0.5, 2.6, 1.4);
    },
  },
  throneDrum: {
    play(fx, x, z) {
      for (let k = 0; k < 4; k++)
        fx.mark(MARK.shock, x, z, 4 + k * 2.6, 0.5, TONES.fire, {
          from: 0.3,
          param: 0.09,
          alpha: 0.7 - k * 0.12,
          delay: k * 0.17,
        });
    },
  },
  throneSeal: {
    play(fx, x, z, _r, value) {
      const long = Math.max(1, value);
      fx.mark(MARK.glyph, x, z, 1.8, 0.8, TONES.arcane, { from: 1.8, alpha: 0.95, follow: true });
      fx.mark(MARK.rune, x, z, 1.5, long, TONES.arcane, { from: 0.8, param: -1.4, alpha: 0.6, follow: true });
      fx.rim(MOTE, 16, x, z, 2.6, -4.4, 1.4, 3);
    },
  },
  throneUnseal: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2.2, 0.35, TONES.steel, { from: 0.4, param: 0.12, follow: true });
      fx.burst(STAR, 8, x, 1, z, 2.6, 2.6);
    },
  },
  throneArt: {
    most: 3,
    play(fx, x, z, r, value) {
      const reach = Math.max(1, r);
      fx.mark(MARK.rune, x, z, reach, 0.9, TONES.shadow, { from: 0.5, param: 2, alpha: 0.85 });
      fx.rim(WISP, 10, x, z, reach, -1.6, 2.2, 1.2);
      // 開墳 shows nothing else of its own.
      if (value === ART_IDS.indexOf("graves"))
        fx.mark(MARK.shock, x, z, 7, 0.7, TONES.venom, { from: 0.1, param: 0.08, alpha: 0.7 });
    },
  },
  throneFire: {
    play(fx, x, z, length, heading) {
      const { burns, width } = TRICKS.fissure;
      const [c, s] = [Math.cos(heading), Math.sin(heading)];
      fx.rift(x, z, x + c * length, z + s * length, TONES.fire, width * 0.5, burns);
      // (It runs along the crack.)
      for (let d = 0.9; d < length; d += 1.8) {
        const [px, pz] = [x + c * d, z + s * d];
        fx.mark(MARK.fire, px, pz, width * 1.1, burns, TONES.fire, { alpha: 0.7, delay: d * 0.02 });
        fx.rise(FLAME, 7, px, pz, width * 0.9, 1.8, burns - 0.5);
      }
    },
  },
  throneMire: {
    play(fx, x, z, r, seconds) {
      const long = Math.max(1, seconds);
      fx.mark(MARK.bog, x, z, Math.max(1, r), long, TONES.venom, { alpha: 0.75 });
      fx.rise(BUBBLE, 34, x, z, Math.max(1, r) * 0.9, 1, long - 0.9);
    },
  },
  throneThorns: {
    play(fx, x, z, r, gap) {
      // (The brambles themselves are ThroneView's; this is their shooting up.)
      const { inner, half } = TRICKS.thorns;
      const outer = Math.max(inner + 0.6, r);
      const open = Math.PI * 2 - half * 2;
      const n = 26;
      for (let k = 0; k <= n; k++) {
        const a = gap + half + (open * k) / n;
        const at = k % 2 === 0 ? inner + 0.3 : outer - 0.3;
        const lean = a + (k % 4 < 2 ? 1.4 : -1.4);
        fx.spike(
          x + Math.cos(a) * at,
          z + Math.sin(a) * at,
          1.5,
          lean,
          BRIAR,
          0.7,
          false,
          (k % 5) * 0.03,
          0.5,
        );
      }
      fx.rim(LEAF, 26, x, z, (inner + outer) / 2, 1.6, 3, 0.4);
      fx.rim(DUST, 14, x, z, outer, 0.8, 0.8);
    },
  },
  throneIce: {
    play(fx, x, z, r, seconds) {
      const [reach, long] = [Math.max(1, r), Math.max(1, seconds)];
      fx.mark(MARK.frost, x, z, reach, long, TONES.frost, { alpha: 0.8 });
      fx.rise(GLINT, 16, x, z, reach * 0.9, 0.5, long - 0.7);
    },
  },
  throneRise: {
    most: 14,
    play(fx, x, z) {
      fx.burst(CLOD, 5, x, 0.1, z, 1.4, 3.4);
      fx.mark(MARK.glow, x, z, 0.9, 0.5, TONES.venom, { alpha: 0.7 });
    },
  },
  throneBurst: {
    most: 6,
    play(fx, x, z, r) {
      fx.mark(MARK.swirl, x, z, Math.max(0.6, r), 0.5, TONES.surge, { from: 0.4, param: 3, alpha: 0.7 });
    },
  },
  throneMaster: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.shadow, 0.9, 1);
      fx.mark(MARK.cracks, x, z, 3.6, 2, TONES.shadow, { alpha: 0.95 });
      for (let k = 0; k < 3; k++)
        fx.mark(MARK.shock, x, z, 4 + k * 2.4, 0.7, TONES.shadow, {
          from: 0.1,
          param: 0.1,
          alpha: 0.8 - k * 0.2,
          delay: k * 0.14,
        });
      fx.burst(CLOD, 30, x, 0.3, z, 5, 8);
      fx.rise(WISP, 26, x, z, 2, 4, 0.6);
    },
  },
  throneLeaves: {
    play(fx, x, z) {
      fx.mark(MARK.swirl, x, z, 2.4, 0.8, TONES.shadow, { from: 1, param: 3, alpha: 0.9 });
      fx.spiral(MOTE, 24, x, z, 2.2, 0.3, 5, 2.4, 0.3, 0.6);
    },
  },
  throneBlood: {
    // (It is told at the vessel as well: a few drops here are enough.)
    most: 2,
    play(fx, x, z) {
      fx.burst(DROP, 9, x, 1, z, 3, 3.6);
      fx.burst(MOTE, 5, x, 1.1, z, 1.6, 3);
    },
  },
  throneWon: {
    play(fx, x, z) {
      for (let k = 0; k < 3; k++)
        fx.mark(MARK.shock, x, z, 5 + k * 3.4, 1.1, TONES.shadow, {
          from: 0.05,
          param: 0.08,
          alpha: 0.85 - k * 0.2,
          delay: k * 0.2,
        });
      fx.mark(MARK.rune, x, z, 4, 2.4, TONES.arcane, { from: 0.3, param: 0.5, alpha: 0.8 });
      fx.rise(WISP, 40, x, z, 3.6, 3.4, 1.4);
    },
  },
  throneDawn: {
    play(fx, x, z) {
      fx.mark(MARK.rays, x, z, 6, 2, TONES.holy, { alpha: 0.7 });
      fx.mark(MARK.shock, x, z, 13, 1.4, TONES.holy, { from: 0.05, param: 0.05, alpha: 0.6 });
      fx.rise(RAY, 34, x, z, 5, 2.4, 1.4);
    },
  },
};
