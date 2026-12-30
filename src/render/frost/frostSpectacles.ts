import type { FrostLandCue } from "../../game/frost/frostCues";
import type { Effects } from "../Effects";
import type { Spectacle } from "../spectacles";
import { MARK } from "../vfx/Marks";
import { TONES, toneOf } from "../vfx/palette";
import { SPARK, sparkLook } from "../vfx/Sparks";

/** The moments of 霜嶺雪原 on the field; spread into SPECTACLES. */

const EMBER = sparkLook({ color: 0xffe0a0, endColor: TONES.fire.base, life: 1.2, size: 0.16, gravity: -2.2 });
const TONGUE = sparkLook({
  shape: SPARK.flame,
  color: 0xffe08a,
  endColor: TONES.fire.base,
  life: 0.5,
  size: 0.55,
  endSize: 0.2,
  gravity: -5,
});
const SMOKE = sparkLook({
  shape: SPARK.puff,
  color: 0x9a96a0,
  endColor: 0x605e6a,
  life: 1.3,
  size: 0.22,
  endSize: 0.7,
  gravity: -1.4,
  drag: 1.4,
  solid: true,
});
/** Snow lifted off the ground by the wind: low, thin, gone at once. */
const DRIFT = sparkLook({
  shape: SPARK.streak,
  color: 0xf4faff,
  endColor: 0xc4d6ec,
  life: 0.7,
  size: 0.1,
  endSize: 0.05,
  drag: 0.8,
});
const POWDER = sparkLook({
  shape: SPARK.puff,
  color: 0xeef5fd,
  endColor: 0xb8cbe2,
  life: 0.8,
  size: 0.2,
  endSize: 0.55,
  gravity: 0.6,
  drag: 1.8,
  solid: true,
});
const FLAKE = sparkLook({
  shape: SPARK.snow,
  color: 0xffffff,
  endColor: 0xa8d4f4,
  life: 1,
  size: 0.24,
  endSize: 0.1,
  gravity: 1.2,
  drag: 1.6,
});
const SPLINTER = sparkLook({
  shape: SPARK.chip,
  color: 0xdcf2ff,
  endColor: 0x7fb0d8,
  life: 0.5,
  size: 0.13,
  endSize: 0.06,
  gravity: 10,
  spin: 3,
  solid: true,
});
const WARM = toneOf(0xffa84c);
const PALE = toneOf(0xcfe6fa);
const TAU = Math.PI * 2;
const { cos, sin, random } = Math;

/**
 * The wind goes over the ground: `count` wisps of snow, none of them nearer to the hero than `clear` metres,
 * so that whoever stands round him stays in sight.
 */
function wisps(fx: Effects, x: number, z: number, wind: number, count: number, clear: number, speed: number) {
  for (let k = 0; k < count; k++) {
    const a = ((k + random()) / count) * TAU;
    const r = clear + random() * 7;
    const at = [x + cos(a) * r, z + sin(a) * r * 0.8] as const;
    const pace = speed * (0.7 + 0.6 * random());
    const delay = random() * 0.8;
    fx.spark(DRIFT, at[0], 0.12, at[1], cos(wind) * pace, 0.3, sin(wind) * pace, delay);
    if (k % 3 === 0)
      fx.spark(POWDER, at[0], 0.1, at[1], cos(wind) * pace * 0.6, 0.4, sin(wind) * pace * 0.6, delay);
  }
}

export const FROST_LAND_SPECTACLES: Record<FrostLandCue, Spectacle> = {
  fireLit: {
    play(fx, x, z, warm) {
      // The warmth runs out over the snow, just as far as it will reach.
      fx.mark(MARK.shock, x, z, warm, 0.8, WARM, { from: 0.08, param: 0.12, alpha: 0.6 });
      fx.burst(TONGUE, 6, x, 1, z, 0.8, 1.6);
      fx.burst(EMBER, 16, x, 1.1, z, 1.6, 3.4);
      fx.rim(POWDER, 8, x, z, 0.8, 1.6, 0.8);
    },
  },
  fireOut: {
    play(fx, x, z) {
      fx.burst(SMOKE, 5, x, 1, z, 0.4, 1.2);
      fx.burst(EMBER, 4, x, 0.9, z, 0.8, 1.2);
    },
  },
  blizzardComing: {
    play(fx, x, z, _size, wind) {
      wisps(fx, x, z, wind, 16, 4.5, 8);
    },
  },
  blizzardBegin: {
    play(fx, x, z, _size, wind) {
      wisps(fx, x, z, wind, 26, 4, 12);
    },
  },
  blizzardEnd: {
    play(fx, x, z) {
      // What was in the air comes down.
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * TAU + random();
        const r = 2.5 + random() * 7;
        fx.spark(FLAKE, x + cos(a) * r, 1.6 + random(), z + sin(a) * r, 0, -0.6, 0, random() * 0.7);
      }
    },
  },
  gust: {
    play(fx, x, z, _size, wind) {
      wisps(fx, x, z, wind, 14, 4, 13);
    },
    every: 0.5,
  },
  heroCold: {
    play(fx, x, z) {
      fx.mark(MARK.frost, x, z, 1.15, 0.7, TONES.frost, { alpha: 0.4 });
      fx.burst(FLAKE, 3, x, 0.7, z, 1, 0.9);
    },
    every: 0.4,
  },
  iceSlip: {
    play(fx, x, z) {
      fx.burst(SPLINTER, 4, x, 0.12, z, 2.6, 1.6);
      fx.mark(MARK.shock, x, z, 0.9, 0.3, PALE, { from: 0.2, param: 0.2, alpha: 0.5 });
    },
    most: 4,
  },
  emberBurn: {
    play(fx, x, z, radius) {
      fx.mark(MARK.shock, x, z, radius, 0.5, WARM, { from: 0.35, param: 0.14, alpha: 0.4 });
      fx.rise(EMBER, 5, x, z, radius * 0.8, 1.2, 0.4);
    },
  },
};
