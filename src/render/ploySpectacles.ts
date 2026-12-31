import { BAG_IDS, type BagId } from "../content/ploys";
import type { PloyCue } from "../game/ploys/ployCues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, type Tone } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** The moments of 三十六計 on the field; spread into SPECTACLES. Who and what stands there is PloyView's. */

/** Ink in water: the strategist's own colour. */
const INK = TONES.shadow;
/** What comes out of each bag. */
const BAG_TONES: Readonly<Record<BagId, Tone>> = {
  flee: TONES.wind,
  king: TONES.holy,
  rise: TONES.heal,
  douse: TONES.frost,
};

const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xd8c4a0,
  endColor: 0x8a7658,
  life: 0.5,
  size: 0.3,
  endSize: 0.6,
  drag: 3,
  solid: true,
});
const SMOKE = sparkLook({
  shape: SPARK.puff,
  color: 0xc8c4d8,
  endColor: 0x5a5470,
  life: 0.45,
  size: 0.35,
  endSize: 0.7,
  drag: 4,
  solid: true,
});
const SPLINTER = sparkLook({
  color: 0xc89858,
  endColor: 0x5a3a20,
  life: 0.5,
  size: 0.17,
  gravity: 14,
  solid: true,
});
const BLADE = sparkLook({
  shape: SPARK.petal,
  color: 0xb4e07a,
  endColor: 0x4a8a3a,
  life: 0.5,
  size: 0.24,
  gravity: 7,
  drag: 2,
});
const STEEL = sparkLook({ color: 0xf4f8ff, endColor: TONES.steel.base, life: 0.3, size: 0.18, drag: 2 });
const EMBER = sparkLook({ color: 0xffe0a0, endColor: TONES.fire.base, life: 0.7, size: 0.2, gravity: -2 });
const GOLD = sparkLook({
  shape: SPARK.star,
  color: 0xfffbe0,
  endColor: TONES.holy.base,
  life: 0.7,
  size: 0.5,
  endSize: 0.1,
});
const NOTE = sparkLook({
  shape: SPARK.star,
  color: 0xe8f4ff,
  endColor: TONES.steel.base,
  life: 1.1,
  size: 0.35,
  endSize: 0.1,
});

export const PLOY_SPECTACLES: Record<PloyCue, Spectacle> = {
  ployGrass: {
    play(fx, x, z, _size, way) {
      fx.mark(MARK.ripple, x, z, 0.95, 0.55, TONES.wind, { param: 2, alpha: 0.75 });
      // The blades part to both sides of whatever is on its way.
      for (const side of [-1, 1]) {
        const a = way + side * 1.2;
        fx.spark(BLADE, x, 0.15, z, Math.cos(a) * 2.2, 2.4, Math.sin(a) * 2.2);
      }
    },
  },
  ployCrack: {
    play(fx, x, z) {
      fx.mark(MARK.cracks, x, z, 0.8, 4.5, TONES.earth, { alpha: 0.9 });
      fx.burst(DUST, 3, x, 0.2, z, 1.6, 1.8);
    },
  },
  ployHole: {
    play(fx, x, z, near) {
      fx.mark(MARK.cracks, x, z, near, 0.9, TONES.earth, { alpha: 1 });
      fx.mark(MARK.shock, x, z, near, 0.34, TONES.holy, { from: 0.75, param: 0.1, alpha: 0.9 });
      fx.burst(DUST, 5, x, 0.2, z, 2, 2.6);
    },
  },
  ployClash: {
    most: 3,
    play(fx, x, z) {
      fx.mark(MARK.glow, x, z, 0.55, 0.14, TONES.steel, { alpha: 0.8 });
      fx.burst(STEEL, 5, x, 1, z, 4, 2);
    },
  },
  ployComing: {
    play(fx, x, z) {
      // A drop of ink.
      fx.mark(MARK.ripple, x, z, 3.4, 2, INK, { follow: true, param: 3, alpha: 0.55 });
      fx.mark(MARK.swirl, x, z, 2.4, 1.6, INK, { follow: true, param: 0.4, alpha: 0.4 });
    },
  },
  ploySeen: {
    play(fx, x, z) {
      fx.mark(MARK.rays, x, z, 3.4, 0.9, TONES.holy, { follow: true, alpha: 0.7 });
      fx.mark(MARK.shock, x, z, 5, 0.6, TONES.holy, { from: 0.1, param: 0.08, alpha: 0.7 });
      fx.rise(GOLD, 14, x, z, 1.6, 2.4, 0.4, true);
    },
  },
  ployFell: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 4, 0.7, INK, { from: 0.1, param: 0.1, alpha: 0.7 });
      fx.mark(MARK.swirl, x, z, 2.6, 1, INK, { follow: true, param: -0.6, alpha: 0.5 });
    },
  },
  ployTrap: {
    play(fx, x, z) {
      fx.mark(MARK.cross, x, z, 2, 0.3, TONES.steel, { turn: Math.PI / 4, param: 0.09 });
      fx.burst(STEEL, 12, x, 0.9, z, 6, 3);
    },
  },

  ployDrums: {
    play(fx, x, z, size) {
      for (let k = 0; k < 4; k++)
        fx.mark(MARK.shock, x, z, size, 0.5, TONES.earth, {
          from: 0.3,
          param: 0.06,
          alpha: 0.5,
          delay: k * 0.38,
        });
      fx.rim(DUST, 18, x, z, size * 0.6, 1.4, 1);
    },
  },
  ployBirds: {
    play(fx, x, z) {
      fx.rim(DUST, 8, x, z, 0.8, 1.6, 1.6);
    },
  },
  ployRide: {
    play(fx, x, z, size) {
      fx.rim(DUST, 26, x, z, size * 0.5, 3, 1.4);
    },
  },
  ployBite: {
    play(fx, x, z) {
      fx.burst(SPLINTER, 14, x, 0.6, z, 5, 5);
      fx.mark(MARK.shock, x, z, 1.8, 0.35, TONES.venom, { from: 0.2, param: 0.16 });
    },
  },
  ploySplit: {
    play(fx, x, z) {
      fx.burst(SMOKE, 7, x, 0.7, z, 2.2, 1);
    },
  },
  ployBurst: {
    play(fx, x, z, size) {
      fx.mark(MARK.flash, x, z, size * 0.8, 0.35, TONES.wind, { from: 0.3 });
      fx.mark(MARK.shock, x, z, size, 0.45, TONES.wind, { from: 0.15, param: 0.12 });
      fx.burst(SMOKE, 14, x, 0.7, z, 5, 2);
    },
  },
  ployShields: {
    play(fx, x, z, size) {
      fx.rim(DUST, 34, x, z, size, -1, 1);
      fx.mark(MARK.shock, x, z, size, 0.7, TONES.steel, { from: 0.85, param: 0.05, alpha: 0.6 });
    },
  },
  ploySpears: {
    play(fx, x, z, size) {
      fx.rim(STEEL, 26, x, z, size, -9, 0.6);
      fx.mark(MARK.rays, x, z, size, 0.35, TONES.steel, { alpha: 0.8 });
    },
  },
  ployLute: {
    play(fx, x, z) {
      for (let k = 0; k < 3; k++)
        fx.mark(MARK.shock, x, z, 7, 1.6, TONES.steel, {
          from: 0.1,
          param: 0.03,
          alpha: 0.4,
          delay: k * 0.7,
        });
      fx.rise(NOTE, 8, x, z, 1.4, 1.6, 2);
    },
  },
  ployChain: {
    play(fx, x, z) {
      fx.burst(STEEL, 14, x, 0.8, z, 7, 2);
    },
  },
  ployBlaze: {
    play(fx, x, z, size) {
      fx.mark(MARK.flash, x, z, 2.6, 0.45, TONES.fire, { from: 0.3 });
      fx.mark(MARK.scorch, x, z, Math.min(3, size), 2.4, TONES.fire);
      fx.burst(EMBER, 18, x, 0.6, z, 6, 5);
    },
  },

  bagWon: {
    play(fx, x, z) {
      fx.spiral(GOLD, 12, x, z, 2.2, 0.3, 1.6, 1.8, 0.2, 0.7, true);
    },
  },
  bagOpen: {
    play(fx, x, z, size, index) {
      const id = BAG_IDS[Math.round(index) % BAG_IDS.length];
      const light = BAG_TONES[id];
      fx.mark(MARK.rune, x, z, 2.8, 1.4, light, { follow: true, param: 1.4, alpha: 0.7, from: 0.3 });
      fx.mark(MARK.shock, x, z, id === "douse" ? size : 4, 0.6, light, { from: 0.1, param: 0.1 });
      if (id === "douse") fx.mark(MARK.frost, x, z, size * 0.9, 1.6, light, { alpha: 0.7 });
      fx.rise(GOLD, 12, x, z, 1.4, 2.2, 0.4, true);
    },
  },
  bagLeap: {
    play(fx, x, z, _size, heading) {
      fx.fan(DUST, 14, x, 0.3, z, heading + Math.PI, 0.7, 5, 1.6);
      fx.mark(MARK.shock, x, z, 2.4, 0.4, TONES.wind, { from: 0.2, param: 0.14 });
    },
  },
};
