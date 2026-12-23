import { HERO_IDS } from "../content/heroes";
import { BANNER_CLOTH } from "../content/legacy";
import type { CueName } from "../game/cues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What 殘旗遺志 looks like as it happens; spread into SPECTACLES. The banner itself is LegacyView's. */

/** The cold of the fallen: paler and greyer than frost, so it is not taken for ice. */
const SHADE = toneOf(0x5f8fc4);
const WISP = sparkLook({
  shape: SPARK.puff,
  color: 0x9cc4ec,
  endColor: 0x2c4468,
  life: 0.9,
  size: 0.3,
  endSize: 0.75,
  gravity: -1.2,
  drag: 1.6,
});
const MOTE = sparkLook({ color: 0xe4f2ff, endColor: 0x6f9cd0, life: 0.8, size: 0.13, endSize: 0.04 });
const EARTH = sparkLook({
  shape: SPARK.chip,
  color: 0x7c7468,
  endColor: 0x443e3a,
  life: 0.6,
  size: 0.2,
  endSize: 0.12,
  gravity: 16,
  drag: 0.4,
  solid: true,
});
const EMBER = sparkLook({
  color: 0xfff0b0,
  endColor: 0xf59a2c,
  life: 1.1,
  size: 0.16,
  endSize: 0.05,
  gravity: -1.6,
  drag: 1,
});
const STAR = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: 0xffc84a,
  life: 0.8,
  size: 0.5,
  endSize: 0.12,
  drag: 1.6,
  gravity: 5,
});

export const LEGACY_SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  legacyWake: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r * 2.4, 0.9, SHADE, { from: 0.15, param: 0.07 });
      fx.mark(MARK.swirl, x, z, r, 1.3, SHADE, { param: -1.2, alpha: 0.6 });
      fx.rim(WISP, 16, x, z, r, 1.2, 1.6);
      fx.spiral(MOTE, 20, x, z, r, 0.4, 3, 2.4, 0.1, 0.6);
    },
  },
  shadeRise: {
    most: 12,
    play(fx, x, z) {
      fx.pillar(x, z, SHADE, 0.35, 0.8, 3.2, { alpha: 0.5 });
      fx.mark(MARK.cracks, x, z, 0.9, 1.2, SHADE);
      fx.burst(EARTH, 5, x, 0.1, z, 2.2, 4.5);
      fx.rise(WISP, 4, x, z, 0.4, 1.5, 0.3);
    },
  },
  legacyRaised: {
    play(fx, x, z, r, hero) {
      const cloth = toneOf(BANNER_CLOTH[HERO_IDS[hero] ?? "commander"]);
      fx.pillar(x, z, TONES.holy, 0.5, 1.3, 12, { alpha: 0.75 });
      fx.mark(MARK.shock, x, z, r, 0.7, TONES.holy, { from: 0.08, param: 0.08 });
      fx.mark(MARK.shock, x, z, r * 1.25, 1, cloth, { from: 0.08, param: 0.06, delay: 0.14 });
      fx.mark(MARK.rune, x, z, 2.2, 1.6, TONES.holy, { param: 0.9, alpha: 0.8 });
      fx.burst(STAR, 22, x, 2, z, 8, 7);
      fx.spiral(EMBER, 26, x, z, 2.4, 0.4, 4, 3, 0.2, 0.8);
      fx.rim(EARTH, 14, x, z, 1, 5, 4);
    },
  },
};
