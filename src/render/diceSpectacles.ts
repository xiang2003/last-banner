import type { CueName } from "../game/cues";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, type Tone } from "./vfx/palette";
import { SPARK, sparkLook, type SparkLook } from "./vfx/Sparks";

/** What the gambler's dice look like as they come down; spread into SPECTACLES. */

const { cos, sin, random } = Math;
const TAU = Math.PI * 2;

/** What a 1 gets: hardly any light at all. */
const DUD: Tone = { deep: 0x3c3a34, base: 0x8c8470, bright: 0xc8bfa4, hot: 0xfff8e0 };
const JADE = TONES.wind;
const GOLD = TONES.holy;

const chip = (tone: Tone): SparkLook =>
  sparkLook({
    shape: SPARK.streak,
    color: tone.hot,
    endColor: tone.base,
    life: 0.4,
    size: 0.12,
    endSize: 0.04,
    gravity: 11,
    drag: 1.5,
  });
const CHIPS = { dud: chip(DUD), jade: chip(JADE), gold: chip(GOLD) };
/** Gold pieces, tumbling. */
const COIN = sparkLook({
  shape: SPARK.star,
  color: 0xfff6c8,
  endColor: 0xf5b62c,
  life: 0.95,
  size: 0.34,
  endSize: 0.2,
  gravity: 15,
  drag: 0.6,
});
const GLEAM = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: GOLD.base,
  life: 0.45,
  size: 1.1,
  endSize: 0.3,
});
const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xb4a48c,
  endColor: 0x655c58,
  life: 0.55,
  size: 0.42,
  endSize: 0.9,
  gravity: -0.5,
  drag: 3.2,
});

/** Coins coming down all about (x, z), up to `reach` away. */
function shower(fx: Effects, x: number, z: number, reach: number, count: number): void {
  for (let k = 0; k < count; k++) {
    const a = random() * TAU;
    const d = Math.sqrt(random()) * reach;
    fx.spark(COIN, x + cos(a) * d, 5 + random() * 2, z + sin(a) * d, 0, -3, 0, random() * 0.6);
  }
}

export const DICE_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  // The number it shows, as large as its blast; the more pips, the brighter.
  diceLand: {
    most: 5,
    play(fx, x, z, r, pips) {
      const tone = pips === 6 ? GOLD : pips === 1 ? DUD : JADE;
      fx.mark(MARK.pips, x, z, r, 0.65, tone, { param: pips });
      fx.mark(MARK.shock, x, z, r, 0.36, tone, { from: 0.3, param: 0.1 + 0.025 * pips });
      fx.burst(
        pips === 6 ? CHIPS.gold : pips === 1 ? CHIPS.dud : CHIPS.jade,
        1 + 2 * pips,
        x,
        0.4,
        z,
        2 + r * 1.6,
        4 + pips,
      );
      if (pips < 4) return;
      fx.mark(MARK.glow, x, z, r * 1.5, 0.35, tone);
      if (pips < 6) return;
      fx.mark(MARK.rays, x, z, r * 1.3, 0.4, GOLD);
      fx.pillar(x, z, GOLD, 0.6, 0.45, 5);
    },
  },
  diceSix: {
    play(fx, x, z) {
      fx.spark(GLEAM, x, 1, z, 0, 0, 0);
      fx.burst(COIN, 5, x, 0.6, z, 4, 8);
    },
  },
  diceTriple: {
    play(fx, x, z, reach, pips) {
      fx.mark(MARK.pips, x, z, reach * 0.78, 1.15, GOLD, { param: pips });
      fx.mark(MARK.shock, x, z, reach, 0.75, GOLD, { from: 0.08, param: 0.18 });
      fx.mark(MARK.shock, x, z, reach * 0.86, 0.75, JADE, { from: 0.05, param: 0.1, delay: 0.14 });
      fx.mark(MARK.rays, x, z, reach * 0.9, 0.55, GOLD, { param: 0.8 });
      fx.mark(MARK.glow, x, z, reach * 1.2, 0.7, GOLD);
      fx.pillar(x, z, GOLD, 1.5, 0.8, 9);
      fx.spark(GLEAM, x, 1.4, z, 0, 0, 0);
      fx.burst(COIN, 26, x, 0.8, z, reach * 0.9, 13);
      fx.burst(CHIPS.jade, 14, x, 0.5, z, reach * 1.6, 8);
    },
  },
  diceRoll: {
    play(fx, x, z, half, heading) {
      fx.mark(MARK.cracks, x, z, half * 0.95, 0.9, TONES.earth);
      fx.mark(MARK.shock, x, z, half * 1.1, 0.28, JADE, { from: 0.45, param: 0.16 });
      fx.fan(DUST, 5, x, 0.2, z, heading + Math.PI, 0.9, 3.4, 1.6);
    },
  },
  colossalDie: {
    play(fx, x, z, r) {
      fx.mark(MARK.cracks, x, z, r * 1.15, 2, TONES.earth);
      fx.mark(MARK.shock, x, z, r * 1.35, 0.5, JADE, { from: 0.2, param: 0.2, delay: 0.05 });
      fx.rim(DUST, 14, x, z, r * 0.6, r * 1.3, 1.1);
    },
  },
  gamble: {
    play(fx, x, z, _size, pips) {
      const tone = pips === 6 ? GOLD : pips === 1 ? DUD : JADE;
      fx.mark(MARK.pips, x, z, 2.2, 1.1, tone, { param: pips, follow: true });
      if (pips === 1) return;
      fx.mark(MARK.shock, x, z, 1.4 + pips * 0.3, 0.5, tone, { from: 0.2, param: 0.2, follow: true });
      fx.burst(pips === 6 ? COIN : CHIPS.jade, 3 * pips, x, 0.8, z, 5, 9);
    },
  },
  windfall: {
    play(fx, x, z, reach) {
      fx.mark(MARK.shock, x, z, reach, 0.8, GOLD, { from: 0.08, param: 0.16 });
      fx.mark(MARK.shock, x, z, reach * 0.8, 0.8, JADE, { from: 0.05, param: 0.1, delay: 0.16 });
      fx.mark(MARK.rune, x, z, reach * 0.55, 0.9, GOLD, { param: 1.4, alpha: 0.7 });
      fx.mark(MARK.glow, x, z, reach * 1.1, 0.8, GOLD);
      fx.rim(CHIPS.gold, 22, x, z, reach * 0.3, reach * 1.2, 6);
      shower(fx, x, z, reach * 0.8, 34);
    },
  },
};
