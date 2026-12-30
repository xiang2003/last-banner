import { EVOLUTIONS } from "../content/evolutions";
import { FLICK, INK } from "../game/weapons/Brush";
import type { InkCue } from "../game/weapons/inkCues";
import type { Spectacle } from "./spectacles";
import { INK_WIDE, MARK } from "./vfx/Marks";
import type { Tone } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/**
 * What 潑墨揮毫 looks like; spread into SPECTACLES. The ink itself is dark and lies under everything else; only its
 * edge, its rim and its drops catch the light, so it hides nobody.
 */
const { cos, sin, random } = Math;

/** Ink: nearly black with a blue in it, and the pale light on it when wet. */
const INK_TONE: Tone = { deep: 0x10152e, base: 0x4356b0, bright: 0xb4c2ff, hot: 0xffffff };
/** The edge that runs along the stroke: gold leaf. */
const LEAF: Tone = { deep: 0x8a6420, base: 0xf2c060, bright: 0xffeab0, hot: 0xffffff };

const DROP = sparkLook({
  shape: SPARK.chip,
  color: 0x2a3672,
  endColor: 0x10152e,
  life: 0.5,
  size: 0.2,
  endSize: 0.08,
  gravity: 13,
  solid: true,
  spin: 1,
});
const GLINT = sparkLook({
  shape: SPARK.streak,
  color: INK_TONE.hot,
  endColor: INK_TONE.base,
  life: 0.36,
  size: 0.13,
  endSize: 0.05,
  gravity: 9,
  drag: 1.5,
});
const LEAFLET = sparkLook({
  shape: SPARK.star,
  color: LEAF.hot,
  endColor: LEAF.base,
  life: 0.3,
  size: 0.42,
  endSize: 0.12,
});

const POND = EVOLUTIONS.brush.inkLake.stats.lasts;
/** Seconds a splash stays that is only a splash. */
const SPLASH = 1.3;

export const BRUSH_SPECTACLES: Record<InkCue, Spectacle> = {
  inkLaid: {
    play(fx, x, z, half, way) {
      fx.mark(MARK.ink, x, z, half / INK_WIDE, INK.lasts, INK_TONE, { turn: way });
    },
  },
  inkEdge: {
    play(fx, x, z, half, way) {
      const long = half / INK_WIDE;
      fx.mark(MARK.edge, x, z, long, 0.26, LEAF, { turn: way, param: Math.min(1, 0.27 / long) });
      if (random() < 0.35) fx.fan(DROP, 1, x, 0.2, z, way + (random() < 0.5 ? 1.4 : -1.4), 0.5, 3.4, 3.6);
      if (random() < 0.2) fx.spark(LEAFLET, x, 0.5, z, 0, 0.8, 0);
    },
  },
  inkFlick: {
    play(fx, x, z, far, way) {
      const [tx, tz] = [x + cos(way) * far, z + sin(way) * far];
      fx.thrust(x, z, tx, tz, INK_TONE, FLICK.half, 0.34);
      fx.flyingSlash(x, z, way, 0.9, 30, far, LEAF);
      fx.fan(DROP, 10, x, 0.5, z, way, 0.35, far * 1.4, 3.4);
      fx.fan(GLINT, 6, x, 0.6, z, way, 0.25, far * 1.6, 2.4);
    },
  },
  // Ink thrown over the ground, its drops flung out beyond.
  inkSplash: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 1.25, 0.4, INK_TONE, { from: 0.35, param: 0.16 });
      fx.rim(DROP, 26, x, z, r * 0.7, 2.6 + r * 0.8, 6.5);
      fx.rim(GLINT, 14, x, z, r * 0.8, 3.4 + r * 0.8, 5.5);
    },
  },
  inkBlot: {
    play(fx, x, z, r, delay) {
      fx.mark(MARK.blot, x, z, r, SPLASH, INK_TONE, { param: 0, delay });
    },
  },
  inkPond: {
    play(fx, x, z, r, delay) {
      fx.mark(MARK.blot, x, z, r, POND, INK_TONE, { param: 1, delay });
    },
  },
  // A dry hair of the brush, split at its end.
  inkHair: {
    most: 12,
    play(fx, x, z, far, way) {
      const [c, s] = [cos(way), sin(way)];
      fx.thrust(x + c * 0.4, z + s * 0.4, x + c * far, z + s * far, INK_TONE, 0.3, 0.24);
      const a = way + 0.16;
      fx.thrust(x + c * 0.5, z + s * 0.5, x + cos(a) * far * 0.8, z + sin(a) * far * 0.8, LEAF, 0.12, 0.2);
    },
  },
  dragonRise: {
    play(fx, x, z, r, way) {
      fx.mark(MARK.shock, x, z, r * 1.5, 0.45, INK_TONE, { from: 0.15, param: 0.2 });
      fx.mark(MARK.swirl, x, z, r * 1.3, 0.7, INK_TONE, { param: -1.6 });
      fx.burst(DROP, 14, x, 0.3, z, 4.4, 7);
      fx.fan(GLINT, 10, x, 0.6, z, way, 0.7, 7, 5);
    },
  },
  dragonSinks: {
    play(fx, x, z, r) {
      fx.mark(MARK.blot, x, z, r, 1.1, INK_TONE, { param: 0 });
      fx.burst(DROP, 16, x, 0.4, z, 4, 6.5);
      fx.burst(LEAFLET, 5, x, 0.9, z, 2.4, 2.6);
    },
  },
  dragonBite: {
    most: 3,
    play(fx, x, z) {
      fx.burst(DROP, 4, x, 0.7, z, 3, 3.6);
      fx.spark(LEAFLET, x, 0.9, z, 0, 0.6, 0);
    },
  },
};
