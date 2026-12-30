import { FUSIONS } from "../content/fusions";
import { KEG } from "../content/sapper";
import type { CueName } from "../game/cues";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What 連環引信 and 震天雷 look like as they happen; spread into SPECTACLES. The kegs themselves are KegView's. */

const TAU = Math.PI * 2;
const { cos, sin, max, min, random } = Math;

const EARTH = sparkLook({
  shape: SPARK.chip,
  color: 0x8e6a44,
  endColor: 0x4a382a,
  life: 0.85,
  size: 0.27,
  endSize: 0.15,
  gravity: 18,
  drag: 0.3,
  spin: 2.6,
  solid: true,
});
/** What is left of the barrel. */
const STAVE = sparkLook({
  shape: SPARK.chip,
  color: 0xd09a58,
  endColor: 0x7a4c24,
  life: 1,
  size: 0.32,
  endSize: 0.22,
  gravity: 14,
  drag: 0.6,
  spin: 4.5,
  solid: true,
});
const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xb4a48c,
  endColor: 0x6e645c,
  life: 0.5,
  size: 0.28,
  endSize: 0.62,
  gravity: -0.5,
  drag: 3.2,
  solid: true,
});
/** A mushroom of smoke: the stem climbs, and the cap rolls outward over it and stops there. */
const STEM = sparkLook({
  shape: SPARK.puff,
  color: 0x86705e,
  endColor: 0x3a343c,
  life: 0.6,
  size: 0.3,
  endSize: 0.5,
  gravity: -1.5,
  drag: 1.8,
  solid: true,
});
const CAP = sparkLook({
  shape: SPARK.puff,
  color: 0x94785e,
  endColor: 0x38323a,
  life: 0.8,
  size: 0.36,
  endSize: 0.7,
  gravity: -0.9,
  drag: 4.4,
  solid: true,
});
const FIRE = sparkLook({
  shape: SPARK.ball,
  color: 0xffc050,
  endColor: 0xe0581c,
  life: 0.36,
  size: 0.55,
  endSize: 0.14,
  gravity: -1,
  drag: 3,
  solid: true,
});
const HEART = sparkLook({
  shape: SPARK.star,
  color: 0xfff2b4,
  endColor: 0xff9a30,
  life: 0.18,
  size: 1.9,
  endSize: 0.6,
  vary: 0.1,
});
const EMBER = sparkLook({
  color: 0xffe080,
  endColor: 0xd8481c,
  life: 0.8,
  size: 0.12,
  endSize: 0.05,
  gravity: 6,
  drag: 1.2,
});
const RISING = sparkLook({
  color: 0xffe08a,
  endColor: 0xd86a1c,
  life: 1.1,
  size: 0.12,
  endSize: 0.05,
  gravity: -1.6,
  drag: 0.7,
});
/** The spark that runs along the ground, and what it throws up. */
const RUNNER = sparkLook({
  shape: SPARK.star,
  color: 0xfffbe0,
  endColor: 0xffa63c,
  life: 0.13,
  size: 0.75,
  endSize: 0.2,
  vary: 0.2,
});
const SPLUTTER = sparkLook({
  shape: SPARK.streak,
  color: 0xfff0b0,
  endColor: 0xff7a20,
  life: 0.3,
  size: 0.09,
  endSize: 0.03,
  gravity: 8,
  drag: 1.4,
});
const GLINT = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: 0xffc850,
  life: 0.16,
  size: 1,
  endSize: 0.3,
  vary: 0.1,
});
const WET = sparkLook({
  shape: SPARK.puff,
  color: 0xc8c0b8,
  endColor: 0x6c6870,
  life: 0.8,
  size: 0.24,
  endSize: 0.55,
  gravity: -1.8,
  drag: 1.6,
  solid: true,
});

/** 震天雷's iron, white hot where it breaks. */
const IRON = sparkLook({
  shape: SPARK.streak,
  color: 0xfffaf0,
  endColor: 0xe89a4c,
  life: 0.34,
  size: 0.15,
  endSize: 0.06,
  drag: 1.5,
  gravity: 5,
});
const SHARD = sparkLook({
  shape: SPARK.chip,
  color: 0xc8d2e4,
  endColor: 0x4e586c,
  life: 0.7,
  size: 0.26,
  endSize: 0.16,
  gravity: 13,
  drag: 0.8,
  spin: 5,
  solid: true,
});

/** Every so many metres the spark is drawn once more on its way. */
const STEP = 0.32;

/**
 * One goes off, the `link`th of its chain: a ring on the ground, a crown of earth, staves and a small mushroom of
 * smoke. All of it is low or gone at once; what grows from link to link is mostly on the ground.
 */
function goesOff(fx: Effects, x: number, z: number, r: number, link: number): void {
  const more = min(KEG.link.most, max(0, link - 1)) / KEG.link.most;
  const { fire, earth } = TONES;
  fx.mark(MARK.glow, x, z, r * (1.7 + 0.5 * more), 0.4, fire, { alpha: 0.8 });
  fx.mark(MARK.flash, x, z, r, 0.42, fire, { from: 0.35 });
  fx.mark(MARK.shock, x, z, r * (1.15 + 0.3 * more), 0.4 + 0.12 * more, fire, { from: 0.35, param: 0.18 });
  fx.mark(MARK.shock, x, z, r * (1.3 + 0.5 * more), 0.55, earth, { from: 0.2, param: 0.1, delay: 0.06 });
  fx.mark(MARK.scorch, x, z, r * (0.72 + 0.12 * more), 2.6, fire);
  if (link >= 3) fx.mark(MARK.cracks, x, z, r * (0.8 + 0.35 * more), 1.7, fire);
  if (link >= 5) fx.mark(MARK.rays, x, z, r * 1.5, 0.32, fire, { alpha: 0.7 });
  fx.spark(HEART, x, 0.6, z, 0, 0, 0);
  crown(fx, x, z, r * 0.42, 5 + 4 * more, 0.5 + 0.45 * more);
  fx.burst(EARTH, 7 + 7 * more, x, 0.3, z, r * 1.7, 8 + 3 * more);
  fx.burst(STAVE, 5, x, 0.6, z, r * 1.9, 7);
  fx.burst(FIRE, 4 + 3 * more, x, 0.4, z, r * 1.7, 2.6);
  fx.burst(EMBER, 7 + 6 * more, x, 0.4, z, r * 2.3, 5.5);
  const high = 0.95 + 0.45 * more;
  fx.rise(STEM, 3, x, z, 0.16, 2.8 + more, 0.1);
  fx.burst(CAP, 5 + 2 * more, x, high, z, 2.3 + more, 1, 0.12);
}

/** Earth breaks up round (x, z), leaning outward. */
function crown(fx: Effects, x: number, z: number, r: number, count: number, height: number): void {
  const n = Math.round(count);
  const turn = random() * TAU;
  for (let k = 0; k < n; k++) {
    const a = turn + ((k + random() * 0.5) / n) * TAU;
    const h = height * (0.7 + random() * 0.6);
    fx.spike(x + cos(a) * r, z + sin(a) * r, h, a, TONES.earth, 0.34 + random() * 0.16, true, 0, 0.75);
  }
}

export const KEG_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  // (It comes down after its hop.)
  kegDrop: {
    play(fx, x, z, wide) {
      const w = max(0.3, wide);
      fx.mark(MARK.shock, x, z, w * 2.6, 0.28, TONES.earth, { from: 0.3, param: 0.2, delay: KEG.hop });
      fx.burst(DUST, 4, x, 0.12, z, w * 5, 0.6, KEG.hop);
    },
  },
  kegKick: {
    play(fx, x, z, wide, way) {
      const w = max(0.3, wide);
      const [bx, bz] = [x - cos(way) * w, z - sin(way) * w];
      fx.spark(GLINT, bx, 0.35, bz, 0, 0, 0);
      fx.mark(MARK.shock, bx, bz, w * 2.4, 0.26, TONES.earth, { from: 0.25, param: 0.24 });
      fx.fan(DUST, 5, bx, 0.15, bz, way + Math.PI, 0.7, 2.6, 0.8);
      fx.fan(EARTH, 4, bx, 0.15, bz, way, 0.6, 4, 3.4);
    },
  },
  kegKnock: {
    play(fx, x, z, wide, way) {
      const w = max(0.3, wide);
      fx.spark(GLINT, x - cos(way) * w, 0.4, z - sin(way) * w, 0, 0, 0);
      fx.fan(STAVE, 2, x, 0.4, z, way, 1, 3, 3);
    },
  },
  kegLit: {
    play(fx, x, z, wide, seconds) {
      fx.mark(MARK.glow, x, z, max(0.3, wide) * 3, seconds + 0.08, TONES.fire, { alpha: 0.55 });
      fx.burst(SPLUTTER, 4, x, 0.95, z, 2, 2.4);
    },
  },
  // It runs as fast as the rules let it, so that it gets there when the next one goes off.
  kegSpark: {
    play(fx, x, z, far, way) {
      const [c, s] = [cos(way), sin(way)];
      for (let d = STEP; d < far; d += STEP) {
        const at = KEG.spark.wait + d / KEG.spark.speed;
        fx.spark(RUNNER, x + c * d, 0.14, z + s * d, 0, 0, 0, at);
        const side = (random() - 0.5) * 3.4;
        fx.spark(SPLUTTER, x + c * d, 0.12, z + s * d, -s * side, 1.6 + random(), c * side, at);
      }
    },
  },
  kegBlast: {
    play: (fx, x, z, r, link) => goesOff(fx, x, z, r || KEG.blast, link),
  },
  kegBomblet: {
    play(fx, x, z, reach) {
      const r = reach || KEG.bomblets.blast;
      fx.mark(MARK.flash, x, z, r, 0.32, TONES.fire, { from: 0.35 });
      fx.mark(MARK.shock, x, z, r * 1.2, 0.3, TONES.fire, { from: 0.35, param: 0.2 });
      fx.mark(MARK.scorch, x, z, r * 0.6, 1.4, TONES.fire);
      fx.burst(EMBER, 5, x, 0.3, z, r * 2.6, 4);
      fx.burst(EARTH, 3, x, 0.2, z, r * 1.8, 5);
      fx.burst(CAP, 2, x, 0.4, z, 1.2, 1.4, 0.05);
    },
  },
  kegFizzle: {
    play(fx, x, z) {
      fx.burst(WET, 5, x, 0.6, z, 1, 1.2);
      fx.burst(STAVE, 3, x, 0.4, z, 2, 2.6);
    },
  },
  kegThrow: {
    play(fx, x, z, _far, way) {
      fx.fan(DUST, 3, x, 0.15, z, way + Math.PI, 0.8, 1.8, 0.6);
    },
  },
  // Lighter than a keg's, for it comes three to five times in a row: the ground lit, iron, little smoke.
  shellBlast: {
    play(fx, x, z, reach, time) {
      const { fire, earth } = TONES;
      const r = reach || FUSIONS.thunderShell.stats.radius;
      const more = min(4, max(0, time - 1)) / 4;
      fx.mark(MARK.glow, x, z, r * 1.6, 0.36, fire, { alpha: 0.65 + 0.2 * more });
      fx.mark(MARK.flash, x, z, r * 0.9, 0.36, fire, { from: 0.35 });
      fx.mark(MARK.shock, x, z, r * 1.12, 0.36 + 0.08 * more, fire, { from: 0.35, param: 0.17 });
      fx.mark(MARK.scorch, x, z, r * 0.6, 1.8, fire);
      if (time >= 3) fx.mark(MARK.cracks, x, z, r * 0.85, 1.2, fire);
      crown(fx, x, z, r * 0.4, 4 + 3 * more, 0.42 + 0.3 * more);
      fx.burst(IRON, 6 + 5 * more, x, 0.5, z, r * 3.6, 3.4);
      fx.burst(FIRE, 3 + 2 * more, x, 0.4, z, r * 1.6, 2.2);
      fx.burst(CAP, 3, x, 0.7, z, 2, 1.1, 0.1);
      fx.mark(MARK.shock, x, z, r * 1.3, 0.45, earth, { from: 0.25, param: 0.08, delay: 0.05 });
    },
  },
  shellBreak: {
    play(fx, x, z, reach) {
      const r = reach || FUSIONS.thunderShell.stats.radius * 2;
      // The iron itself: it flies as far as it cuts, and rings where it lands.
      fx.mark(MARK.rays, x, z, r * 0.95, 0.3, TONES.holy, { param: 0.8, alpha: 0.6 });
      fx.mark(MARK.shock, x, z, r, 0.34, TONES.steel, { from: 0.2, param: 0.07 });
      fx.rim(IRON, 26, x, z, r * 0.3, r * 4, 1.5);
      fx.rim(SHARD, 13, x, z, r * 0.3, r * 1.9, 4);
    },
  },
  // The last of them has died away: how long it was shows once more, in light on the ground.
  kegChain: {
    play(fx, x, z, _size, links) {
      const more = min(1, links / KEG.feat);
      const r = 2.4 + 2.6 * more;
      fx.mark(MARK.ripple, x, z, r, 0.9, TONES.holy, {
        param: min(6, Math.round(links)),
        alpha: 0.35 + 0.4 * more,
      });
      fx.rise(RISING, 5 + 10 * more, x, z, r * 0.7, 2.2, 0.4);
      if (links < KEG.feat) return;
      fx.mark(MARK.shock, x, z, r * 1.5, 0.8, TONES.holy, { from: 0.15, param: 0.08 });
      fx.mark(MARK.rays, x, z, r * 1.3, 0.7, TONES.holy, { alpha: 0.6 });
      fx.rim(RISING, 26, x, z, r, 1.2, 4.5);
    },
  },
};
