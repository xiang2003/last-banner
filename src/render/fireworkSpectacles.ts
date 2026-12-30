import { GLYPHS } from "../content/glyphs";
import { EVOLUTIONS } from "../content/evolutions";
import { MUM, SKY_COLORS, STAR, WILLOW } from "../game/weapons/Fireworks";
import { starTurn, type SkyCue } from "../game/weapons/skyCues";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf, type Tone } from "./vfx/palette";
import { SPARK, sparkLook, type SparkLook } from "./vfx/Sparks";

/**
 * What 沖天煙火 looks like; spread into SPECTACLES. Flowers of light, every petal in its place, as large as
 * what they hit: no white flash, and gone within half a second.
 */
const { cos, sin, random } = Math;
const TAU = Math.PI * 2;
/** Where a rocket bursts (m up). */
const HIGH = 1.3;

/** A petal that shoots out, slows down and sinks. */
const petal = (tone: Tone): SparkLook =>
  sparkLook({
    shape: SPARK.streak,
    color: tone.bright,
    endColor: tone.base,
    life: 0.6,
    size: 0.24,
    endSize: 0.12,
    gravity: 4,
    drag: 5,
    vary: 0.12,
  });
/** What is left hanging where a petal stopped. */
const twinkle = (tone: Tone): SparkLook =>
  sparkLook({
    shape: SPARK.star,
    color: tone.bright,
    endColor: tone.base,
    life: 0.42,
    size: 0.62,
    endSize: 0.16,
    gravity: 1.5,
  });
/** A willow's branch: slow, long and golden. */
const branch = (tone: Tone): SparkLook =>
  sparkLook({
    shape: SPARK.streak,
    color: tone.bright,
    endColor: tone.deep,
    life: 1.05,
    size: 0.15,
    endSize: 0.06,
    gravity: 7,
    drag: 2.4,
    vary: 0.15,
  });
const ember = (tone: Tone): SparkLook =>
  sparkLook({ color: tone.bright, endColor: tone.deep, life: 0.7, size: 0.14, endSize: 0.05, gravity: -1.4 });

interface Hue {
  tone: Tone;
  petal: SparkLook;
  twinkle: SparkLook;
  branch: SparkLook;
  ember: SparkLook;
}
const inHue = (tone: Tone): Hue => ({
  tone,
  petal: petal(tone),
  twinkle: twinkle(tone),
  branch: branch(tone),
  ember: ember(tone),
});
const HUES: readonly Hue[] = SKY_COLORS.map((color) => inHue(toneOf(color)));
const hueOf = (value: number, next = 0): Hue => HUES[(Math.abs(Math.floor(value)) + next) % HUES.length];
const GOLD = inHue(TONES.holy);
/** 銀花. */
const SILVER = inHue({ deep: 0x4a6a9c, base: 0x9cc4ec, bright: 0xe0f0ff, hot: 0xffffff });
/** The tree's branches: up and over, back to the ground within the circle it burns. */
const BOUGH = sparkLook({
  shape: SPARK.streak,
  color: 0xffffff,
  endColor: SILVER.tone.base,
  life: 1,
  size: 0.2,
  endSize: 0.12,
  gravity: 9,
  drag: 1.6,
  vary: 0.1,
});

/** The ground lit up under a burst, and its edge. */
function lit(fx: Effects, x: number, z: number, r: number, tone: Tone, delay = 0): void {
  fx.mark(MARK.shock, x, z, r, 0.34, tone, { from: 0.3, param: 0.12, alpha: 0.85, delay });
  fx.mark(MARK.glow, x, z, r * 1.35, 0.42, tone, { alpha: 0.8, delay });
}

/** A round flower `r` m wide to every side: an outer ring of petals and a smaller one over it. */
function flower(
  fx: Effects,
  x: number,
  z: number,
  r: number,
  petals: number,
  out: Hue,
  inner: Hue,
  delay = 0,
): void {
  const turn = random() * TAU;
  fx.bloom(out.petal, petals, x, HIGH, z, r, 1.6, turn, delay);
  fx.bloom(inner.petal, Math.round(petals * 0.6), x, HIGH, z, r * 0.58, 4.2, turn + 0.2, delay);
  fx.bloom(out.twinkle, Math.round(petals / 2), x, HIGH * 0.7, z, 0, 0, turn, delay + 0.2, r * 0.94);
}

const TREE = EVOLUTIONS.fireworks.silverTree.stats;
const WRITING = EVOLUTIONS.fireworks.longevity.stats;

export const FIREWORK_SPECTACLES: Record<SkyCue, Spectacle> = {
  rocketUp: {
    most: 3,
    play(fx, x, z, _size, value) {
      fx.burst(hueOf(value).ember, 4, x, 0.9, z, 1.6, 1.2);
    },
  },
  skyPeony: {
    most: 4,
    play(fx, x, z, r, value) {
      const hue = hueOf(value);
      lit(fx, x, z, r, hue.tone);
      flower(fx, x, z, r, 18, hue, hueOf(value, 2));
    },
  },
  // Five streams, a flower between them.
  skyStar: {
    most: 4,
    play(fx, x, z, far, value) {
      const hue = hueOf(value);
      const heart = (far / STAR.far) * STAR.heart;
      lit(fx, x, z, heart * 1.3, hue.tone);
      flower(fx, x, z, heart, 10, hueOf(value, 1), GOLD);
      for (let k = 0; k < STAR.rays; k++) {
        const a = starTurn(value) + (k / STAR.rays) * TAU;
        const [c, s] = [cos(a), sin(a)];
        fx.thrust(x + c * 0.3, z + s * 0.3, x + c * far, z + s * far, hue.tone, STAR.half * 0.62, 0.34);
        fx.fan(hue.petal, 3, x, HIGH * 0.8, z, a, 0.05, far * 5.4, 1.4);
        fx.spark(hue.twinkle, x + c * far, 0.8, z + s * far, 0, 0, 0, 0.12);
      }
    },
  },
  // Long golden branches that hang down and set the ground alight.
  skyWillow: {
    most: 3,
    play(fx, x, z, r) {
      lit(fx, x, z, r / WILLOW.wide, GOLD.tone);
      fx.bloom(GOLD.branch, 14, x, HIGH, z, r, 5.4, random() * TAU);
      fx.bloom(GOLD.branch, 9, x, HIGH, z, r * 0.6, 6.6, random() * TAU);
      // (Embers on burnt ground: flames would hide who stands in them.)
      fx.mark(MARK.scorch, x, z, r * 1.2, WILLOW.seconds, TONES.fire, { alpha: 0.75, delay: 0.2 });
      fx.rise(GOLD.ember, 22, x, z, r * 0.9, 1.5, WILLOW.seconds);
    },
  },
  // One ring, and a second in another colour out of it.
  skyMum: {
    most: 3,
    play(fx, x, z, r, value) {
      const [first, second] = [hueOf(value), hueOf(value, 3)];
      lit(fx, x, z, r, first.tone);
      flower(fx, x, z, r, 14, first, GOLD);
      const far = r * MUM.far;
      fx.mark(MARK.shock, x, z, far, 0.36, second.tone, {
        from: MUM.from / MUM.far,
        param: 0.1,
        delay: MUM.after,
      });
      fx.bloom(second.petal, 24, x, HIGH, z, far, 1.2, random() * TAU, MUM.after);
      fx.bloom(second.twinkle, 12, x, HIGH * 0.6, z, 0, 0, 0, MUM.after + 0.2, far * 0.95);
    },
  },
  skySmall: {
    most: 6,
    play(fx, x, z, r, value) {
      const hue = hueOf(value);
      fx.mark(MARK.shock, x, z, r, 0.26, hue.tone, { from: 0.3, param: 0.16, alpha: 0.8 });
      fx.bloom(hue.petal, 7, x, HIGH * 0.8, z, r, 1.4, random() * TAU);
      fx.spark(hue.twinkle, x, HIGH, z, 0, 0, 0);
    },
  },
  // A fountain of silver: what goes up comes down within the circle that burns.
  treeGrows: {
    most: 3,
    play(fx, x, z, r, value) {
      const hue = hueOf(value);
      fx.mark(MARK.glow, x, z, r * 1.5, TREE.lasts, SILVER.tone, { alpha: 0.7 });
      fx.mark(MARK.ripple, x, z, r, TREE.lasts, SILVER.tone, { param: 2, alpha: 0.6 });
      fx.pillar(x, z, SILVER.tone, 0.22, TREE.lasts, 1.9);
      const beats = 10;
      for (let k = 0; k < beats; k++) {
        const at = (k / beats) * (TREE.lasts - 0.8);
        const outer = k % 2 === 0;
        fx.bloom(BOUGH, outer ? 9 : 6, x, 0.6, z, r * (outer ? 1 : 0.5), outer ? 7.6 : 9.4, k * 0.37, at);
        // (Its blossoms, in the rocket's own colour.)
        fx.bloom(hue.twinkle, 3, x, 2, z, 0, 0, k * 0.9, at + 0.3, r * 0.5);
      }
    },
  },
  treeSpark: {
    most: 4,
    play(fx, x, z, far, heading) {
      const [tx, tz] = [x + cos(heading) * far, z + sin(heading) * far];
      fx.thrust(x, z, tx, tz, SILVER.tone, 0.12, 0.2);
      fx.burst(SILVER.petal, 4, tx, 0.8, tz, 3.4, 2.4);
    },
  },
  // Written with fire that stays.
  skyGlyph: {
    play(fx, x, z, cell, value) {
      const half = (GLYPHS[0].rows.length * cell) / 2;
      fx.mark(MARK.glyph, x, z, half, WRITING.lasts, GOLD.tone, { param: Math.floor(value) % GLYPHS.length });
      fx.mark(MARK.glow, x, z, half * 1.5, 0.9, GOLD.tone, { alpha: 0.7 });
      fx.mark(MARK.shock, x, z, half * 1.35, 0.5, GOLD.tone, { from: 0.2, param: 0.08 });
      fx.bloom(GOLD.petal, 22, x, HIGH, z, half * 1.2, 2.4, 0);
      fx.rise(GOLD.ember, 26, x, z, half * 0.9, 1.4, WRITING.lasts - 0.6);
    },
  },
};
