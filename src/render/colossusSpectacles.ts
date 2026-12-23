import { BLOWS, COLOSSUS_IDS } from "../content/colossi";
import type { ColossusCue } from "../game/colossus/colossusCues";
import { COLOSSUS_LOOKS } from "./colossusLooks";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf, type Tone } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/**
 * What 萬軍化身 looks like as it happens; spread into SPECTACLES. The giant itself is ColossusView's.
 * Where it strikes is shown by thin rings, edges and thrown sparks: the field stays in sight.
 */
const { cos, sin } = Math;

/** The light the giant of faction `k` (its place in COLOSSUS_IDS) is made of. */
const lightOf = (k: number): Tone => toneOf(COLOSSUS_LOOKS[COLOSSUS_IDS[k | 0] ?? "kingdom"].light);

const MOTE = sparkLook({
  color: 0xffffff,
  endColor: 0xffd070,
  life: 0.7,
  size: 0.16,
  endSize: 0.05,
  drag: 1,
});
const STAR = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: 0xffc84a,
  life: 0.7,
  size: 0.5,
  endSize: 0.12,
  drag: 1.6,
  gravity: 5,
});
const GLINT = sparkLook({
  shape: SPARK.streak,
  color: 0xffffff,
  endColor: 0xffdc90,
  life: 0.32,
  size: 0.12,
  endSize: 0.04,
  gravity: 9,
  drag: 2,
});
const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xb4a48c,
  endColor: 0x655c58,
  life: 0.6,
  size: 0.4,
  endSize: 0.8,
  gravity: -0.5,
  drag: 3.2,
  solid: true,
});
const CHIP = sparkLook({
  shape: SPARK.chip,
  color: 0x9a8468,
  endColor: 0x5a4a3c,
  life: 0.7,
  size: 0.26,
  endSize: 0.15,
  gravity: 17,
  drag: 0.4,
  spin: 2.4,
  solid: true,
});
const LEAF = sparkLook({
  color: 0xc8ff9a,
  endColor: 0x3c9c50,
  life: 0.9,
  size: 0.17,
  endSize: 0.08,
  drag: 1.2,
});
const FLAME = sparkLook({
  shape: SPARK.ball,
  color: 0xffc24a,
  endColor: 0xe0601c,
  life: 0.42,
  size: 0.5,
  endSize: 0.15,
  drag: 1.4,
  solid: true,
});
const EMBER = sparkLook({
  color: 0xffe080,
  endColor: 0xe0601c,
  life: 0.7,
  size: 0.14,
  endSize: 0.05,
  drag: 1.2,
});

/** Ground that has been struck at its real size: split, ringed, and thrown up. */
function crash(fx: Effects, x: number, z: number, r: number, tone: Tone): void {
  fx.mark(MARK.cracks, x, z, r, 1.3, tone, { alpha: 0.9 });
  fx.mark(MARK.shock, x, z, r, 0.4, tone, { from: 0.2, param: 0.1 });
  fx.rim(CHIP, 12, x, z, r * 0.5, 4, 6);
  fx.rim(DUST, 8, x, z, r * 0.7, 2.5, 0.8);
}

export const COLOSSUS_SPECTACLES: Partial<Record<ColossusCue, Spectacle>> = {
  colossusCall: {
    play(fx, x, z, _r, whose) {
      fx.mark(MARK.rune, x, z, 2.2, 0.9, lightOf(whose), { param: 3, alpha: 0.7 });
      fx.spiral(MOTE, 18, x, z, 3.6, 0.5, 5, 2.5, 0.2, 0.4);
    },
  },
  colossusStreak: {
    play(fx, x, z, far, heading) {
      const [c, s] = [cos(heading), sin(heading)];
      fx.thrust(x, z, x + c * far, z + s * far, TONES.holy, 0.14, 0.38);
      fx.burst(STAR, 4, x, 0.9, z, 2, 4);
      const speed = far / 0.35;
      for (let k = 0; k < 3; k++) fx.spark(MOTE, x, 0.9, z, c * speed, 4, s * speed, 0.05 * k);
    },
  },
  colossusRise: {
    play(fx, x, z, r, whose) {
      const tone = lightOf(whose);
      fx.mark(MARK.shock, x, z, r, 0.6, TONES.holy, { from: 0.1, param: 0.06 });
      fx.mark(MARK.shock, x, z, r * 1.3, 0.85, tone, { from: 0.1, param: 0.05, delay: 0.1 });
      fx.mark(MARK.cracks, x, z, 1.9, 1.6, tone);
      fx.pillar(x, z, tone, 0.45, 0.7, 11, { alpha: 0.6 });
      fx.rim(CHIP, 14, x, z, 1, 5, 6);
      fx.rim(DUST, 12, x, z, 1.4, 4, 0.8);
      fx.spiral(MOTE, 22, x, z, 1.8, 1, 5, 4.5, 0.2, 0.5);
    },
  },
  colossusFall: {
    play(fx, x, z, r, whose) {
      const tone = lightOf(whose);
      fx.mark(MARK.shock, x, z, r, 0.6, TONES.holy, { from: 0.08, param: 0.06 });
      fx.mark(MARK.shock, x, z, r * 0.6, 0.45, tone, { from: 0.08, param: 0.1 });
      fx.burst(STAR, 20, x, 3, z, 7, 7);
      fx.burst(MOTE, 24, x, 2.4, z, 5, 5);
      fx.rise(MOTE, 12, x, z, 1.4, 4, 0.4);
    },
  },
  // It comes every other second: an edge of light and a little dust.
  colossusSweep: {
    play(fx, x, z, r, heading) {
      const back = heading > Math.PI;
      fx.slash(x, z, heading, back ? -BLOWS.sweep.half : BLOWS.sweep.half, r, 0.2, TONES.holy, 0.24, {
        y: 1.1,
        alpha: 0.55,
      });
      fx.fan(GLINT, 6, x + cos(heading) * r * 0.7, 0.7, z + sin(heading) * r * 0.7, heading, 1.1, 5, 2.5);
      fx.fan(DUST, 4, x + cos(heading) * r * 0.5, 0.2, z + sin(heading) * r * 0.5, heading, 1.2, 4, 0.6);
    },
  },
  colossusSword: {
    play(fx, x, z, far, heading) {
      const [c, s] = [cos(heading), sin(heading)];
      const { half } = BLOWS.kingdom;
      fx.flyingSlash(x, z, heading, half, 36, far, TONES.holy);
      fx.thrust(x, z, x + c * far, z + s * far, TONES.holy, 0.4, 0.4);
      for (const side of [-half, half]) {
        const [ox, oz] = [x - s * side, z + c * side];
        fx.thrust(ox, oz, ox + c * far, oz + s * far, TONES.holy, 0.07, 0.55);
      }
      for (let d = 1.5; d < far; d += 1.6) fx.burst(GLINT, 3, x + c * d, 0.4, z + s * d, 2.6, 5, d * 0.02);
    },
  },
  colossusSpin: {
    play(fx, x, z, r, seconds) {
      const tone = lightOf(COLOSSUS_IDS.indexOf("horde"));
      const cuts = 5;
      for (let k = 0; k < cuts; k++)
        fx.slash(x, z, k * 2.3, 1.5, r, 0.16, tone, 0.26, {
          y: 0.9,
          alpha: 0.6,
          delay: (k * seconds) / cuts,
        });
      fx.mark(MARK.swirl, x, z, r, seconds, tone, { param: 5, alpha: 0.35 });
      fx.rim(DUST, 12, x, z, r * 0.8, -1.5, 0.8, 7);
      fx.rim(GLINT, 14, x, z, r * 0.9, 1.5, 2.5, 9, seconds * 0.8);
    },
  },
  colossusHammer: {
    play(fx, x, z, r) {
      crash(fx, x, z, r, TONES.earth);
      fx.burst(EMBER, 14, x, 0.4, z, 5, 7);
    },
  },
  colossusRing: {
    play(fx, x, z, far, seconds) {
      fx.mark(MARK.shock, x, z, far, seconds, TONES.earth, { from: 0.03, param: 0.09 });
      fx.rim(DUST, 10, x, z, 0.8, far / seconds / 1.6, 0.8);
    },
  },
  colossusRoots: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.cracks, x, z, r, seconds, TONES.venom, { alpha: 0.55 });
      fx.mark(MARK.shock, x, z, r, 0.5, TONES.wind, { from: 0.1, param: 0.06 });
      for (let k = 0; k < 14; k++) {
        const a = k * 2.4;
        const d = r * (0.3 + 0.65 * ((k * 0.618) % 1));
        fx.burst(LEAF, 3, x + cos(a) * d, 0.3, z + sin(a) * d, 1.4, 4, d * 0.03);
      }
    },
  },
  colossusBreath: {
    play(fx, x, z, far, heading) {
      const { half } = BLOWS.demon;
      const [ox, oz] = [x + cos(heading), z + sin(heading)];
      fx.fan(FLAME, 26, ox, 1.6, oz, heading, half * 0.9, far * 2.3, 0.4);
      fx.fan(EMBER, 26, ox, 1.6, oz, heading, half, far * 1.9, 2);
      fx.mark(MARK.shock, x, z, 1.8, 0.35, TONES.fire, { from: 0.2, param: 0.12 });
    },
  },
  colossusEmber: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.fire, x, z, r * 1.08, seconds, TONES.fire, { alpha: 0.6 });
    },
  },
  colossusLeap: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.8, 0.35, TONES.holy, { from: 0.3, param: 0.1 });
      fx.rim(DUST, 10, x, z, 0.8, 4, 1);
    },
  },
  colossusLanding: {
    play(fx, x, z, r) {
      crash(fx, x, z, r, TONES.holy);
      fx.mark(MARK.rays, x, z, r * 0.8, 0.45, TONES.holy, { param: 1, alpha: 0.6 });
      fx.burst(EMBER, 14, x, 0.4, z, 5, 7);
    },
  },
  colossusPillar: {
    play(fx, x, z, r) {
      fx.pillar(x, z, TONES.holy, 0.32, 0.5, 10, { alpha: 0.8 });
      fx.mark(MARK.shock, x, z, r, 0.4, TONES.holy, { from: 0.15, param: 0.1 });
      fx.burst(STAR, 6, x, 0.5, z, 3, 5);
    },
  },
};
