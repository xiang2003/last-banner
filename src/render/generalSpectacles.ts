import { GENERAL, GENERAL_IDS, MOVES } from "../content/generals";
import type { GeneralCue } from "../game/generals/generalCues";
import { GENERAL_LOOKS } from "./generalLooks";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf, type Tone } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/**
 * What 降將 look like as they act; spread into SPECTACLES. The figures themselves are GeneralView's.
 * Where they strike is shown by thin fronts, edges and what is thrown up: the field stays in sight.
 */
const { cos, sin, PI } = Math;

const TONE = Object.fromEntries(GENERAL_IDS.map((id) => [id, toneOf(GENERAL_LOOKS[id].light)])) as Record<
  (typeof GENERAL_IDS)[number],
  Tone
>;
/** The light of the general whose place in GENERAL_IDS is `k`. */
const lightOf = (k: number): Tone => TONE[GENERAL_IDS[k | 0] ?? "deathKnight"];

const MOTE = sparkLook({
  color: 0xffffff,
  endColor: 0xc8d8ff,
  life: 0.8,
  size: 0.16,
  endSize: 0.05,
  drag: 1,
});
const STAR = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: 0xffe08a,
  life: 0.7,
  size: 0.5,
  endSize: 0.12,
  drag: 1.6,
  gravity: 5,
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
const GLINT = sparkLook({
  shape: SPARK.streak,
  color: 0xffffff,
  endColor: 0xffdc90,
  life: 0.3,
  size: 0.12,
  endSize: 0.04,
  gravity: 9,
  drag: 2,
});
/** The dead knight's fire: cold, and drawn upward. */
const WISP = sparkLook({
  shape: SPARK.flame,
  color: 0xe8fbff,
  endColor: 0x2c78d8,
  life: 0.55,
  size: 0.42,
  endSize: 0.12,
  gravity: -3,
  drag: 2,
});
const EMBER = sparkLook({
  color: 0xffe080,
  endColor: 0xe0601c,
  life: 0.7,
  size: 0.14,
  endSize: 0.05,
  drag: 1.2,
});
const PLUME = sparkLook({
  shape: SPARK.petal,
  color: 0xd8ffe8,
  endColor: 0x3cb478,
  life: 0.7,
  size: 0.32,
  endSize: 0.2,
  drag: 1.4,
  gravity: 1.5,
  spin: 3,
});

/** Along the way from (x, z), `far` metres toward `heading`: `act(x, z, share)` every `every` metres. */
function along(
  x: number,
  z: number,
  far: number,
  heading: number,
  every: number,
  act: (x: number, z: number, k: number) => void,
): void {
  const n = Math.max(1, Math.round(far / every));
  for (let k = 0; k <= n; k++) act(x + (cos(heading) * far * k) / n, z + (sin(heading) * far * k) / n, k);
}

export const GENERAL_SPECTACLES: Partial<Record<GeneralCue, Spectacle>> = {
  // He is beaten, and nothing burns: light goes out from him, and it is quiet around him.
  generalKneel: {
    play(fx, x, z) {
      const white = toneOf(0xdfe6ff);
      const far = GENERAL.awe.radius;
      for (let k = 0; k < 3; k++)
        fx.mark(MARK.shock, x, z, far * (1 + 0.35 * k), 0.75, white, {
          from: 0.06,
          param: 0.06,
          delay: 0.16 * k,
        });
      fx.mark(MARK.rays, x, z, far * 1.1, 0.9, TONES.holy, { param: 0.6, alpha: 0.55 });
      fx.burst(STAR, 16, x, 1.2, z, 9, 7);
      fx.rim(DUST, 14, x, z, 1, 4, 0.8);
      fx.spiral(MOTE, 16, x, z, 2.4, 0.9, 3, 2, 0.2, 0.9);
    },
  },
  generalGone: {
    play(fx, x, z, _r, whose) {
      fx.pillar(x, z, lightOf(whose), 0.3, 0.45, 9, { alpha: 0.5 });
      fx.rise(MOTE, 14, x, z, 0.7, 4, 0.25);
    },
  },
  // 叫陣: his drums (the rings are ChallengeView's), the ring, and its end.
  duelCall: {
    play(fx, x, z, r, whose) {
      fx.mark(MARK.shock, x, z, r, 0.8, lightOf(whose), { from: 0.05, param: 0.05 });
      fx.rim(DUST, 16, x, z, r * 0.9, -2, 0.7);
    },
  },
  duelBegin: {
    play(fx, x, z, r, whose) {
      const tone = lightOf(whose);
      fx.mark(MARK.shock, x, z, r * 1.25, 0.6, tone, { from: 0.1, param: 0.08 });
      fx.mark(MARK.shock, x, z, r * 1.5, 0.8, TONES.holy, { from: 0.2, param: 0.04, delay: 0.08 });
      fx.rim(DUST, 28, x, z, r * 0.6, 9, 1);
      fx.rim(DUST, 20, x, z, r, 3, 0.8);
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * PI * 2;
        const [px, pz] = [x + cos(a) * r, z + sin(a) * r];
        fx.burst(CHIP, 3, px, 0.2, pz, 2.5, 4, 0.35 + k * 0.05);
        fx.pillar(px, pz, tone, 0.14, 0.4, 5, { alpha: 0.5, delay: 0.3 + k * 0.05 });
      }
    },
  },
  duelLeave: {
    play(fx, x, z, _r, whose) {
      const tone = lightOf(whose);
      fx.pillar(x, z, tone, 0.45, 0.5, 9, { alpha: 0.6 });
      fx.mark(MARK.shock, x, z, 2.6, 0.45, tone, { from: 0.15, param: 0.08 });
      fx.rise(MOTE, 18, x, z, 0.9, 5, 0.3);
      fx.rim(DUST, 10, x, z, 0.8, 4, 0.8);
    },
  },
  duelEnd: {
    play(fx, x, z, r, won) {
      const tone = won ? TONES.holy : toneOf(0xb8b0c8);
      fx.mark(MARK.shock, x, z, r * 1.6, 0.55, tone, { from: 0.6, param: 0.08 });
      fx.rim(DUST, 36, x, z, r, 8, 1);
      if (won) fx.rim(STAR, 20, x, z, r, 5, 1.2);
    },
  },
  generalJoin: {
    play(fx, x, z, r, whose) {
      const tone = lightOf(whose);
      fx.mark(MARK.rune, x, z, 2, 0.9, tone, { param: 2.4, alpha: 0.6 });
      fx.mark(MARK.shock, x, z, r, 0.5, TONES.holy, { from: 0.1, param: 0.07 });
      fx.mark(MARK.shock, x, z, r * 1.3, 0.75, tone, { from: 0.1, param: 0.05, delay: 0.08 });
      fx.pillar(x, z, tone, 0.4, 0.6, 10, { alpha: 0.55 });
      fx.rim(DUST, 10, x, z, 1, 4.5, 0.8);
      fx.burst(STAR, 14, x, 2, z, 5, 5);
      fx.spiral(MOTE, 18, x, z, 1.6, 0.8, 5, 4, 0.2, 0.4);
    },
  },
  // It comes every other second: an edge of light and a little dust.
  generalSweep: {
    play(fx, x, z, r, heading) {
      const back = heading > PI;
      const half = back ? -GENERAL.sweep.half : GENERAL.sweep.half;
      fx.slash(x, z, heading, half, r, 0.22, TONES.holy, 0.22, { y: 0.9, alpha: 0.6 });
      fx.fan(GLINT, 5, x + cos(heading) * r * 0.7, 0.7, z + sin(heading) * r * 0.7, heading, 1, 5, 2.5);
      fx.fan(DUST, 3, x + cos(heading) * r * 0.5, 0.2, z + sin(heading) * r * 0.5, heading, 1.1, 3.5, 0.6);
    },
  },
  // 幽冥衝鋒: a lance of cold light; the ground behind it glows, and bursts.
  generalRide: {
    play(fx, x, z, far, heading) {
      const tone = TONE.deathKnight;
      const [c, s] = [cos(heading), sin(heading)];
      const { half, bursts } = MOVES.deathKnight;
      fx.thrust(x, z, x + c * far, z + s * far, tone, 0.45, 0.32);
      fx.rift(x, z, x + c * far, z + s * far, tone, 0.6, bursts + 0.35);
      for (const side of [-half, half]) {
        const [ox, oz] = [x - s * side, z + c * side];
        fx.thrust(ox, oz, ox + c * far, oz + s * far, tone, 0.07, 0.4);
      }
      // His blade, to the one side and the other as he passes, and the air he brings with him.
      for (let k = 1; k <= 3; k++) {
        const at = (far * k) / 3 - 1;
        const way = k % 2 ? 1.25 : -1.25;
        fx.slash(x + c * at, z + s * at, heading, way, 1.9, 0.6, tone, 0.28, { delay: 0.05 * k });
      }
      const [ex, ez] = [x + c * far, z + s * far];
      fx.mark(MARK.shock, ex, ez, 2.3, 0.45, tone, { from: 0.15, param: 0.12, delay: 0.2 });
      fx.burst(WISP, 12, ex, 0.5, ez, 4, 4.5, 0.2);
      along(x, z, far, heading, 0.8, (px, pz, k) => {
        fx.fan(WISP, 2, px, 0.5, pz, heading + PI, 0.8, 2.2, 1.6, k * 0.02);
        fx.fan(DUST, 1, px, 0.2, pz, heading + PI / 2, 0.5, 3, 0.7, k * 0.02);
        fx.fan(DUST, 1, px, 0.2, pz, heading - PI / 2, 0.5, 3, 0.7, k * 0.02);
      });
    },
  },
  generalRift: {
    play(fx, x, z, far, heading) {
      const tone = TONE.deathKnight;
      const [c, s] = [cos(heading), sin(heading)];
      along(x, z, far, heading, 0.75, (px, pz, k) => {
        const side = k % 2 ? 0.45 : -0.45;
        const out = heading + (side > 0 ? PI / 2 : -PI / 2);
        fx.spike(
          px - s * side,
          pz + c * side,
          1.15 + 0.35 * ((k * 0.618) % 1),
          out,
          tone,
          0.55,
          false,
          k * 0.015,
        );
        fx.burst(WISP, 2, px, 0.4, pz, 2, 4, k * 0.015);
      });
      fx.thrust(x, z, x + c * far, z + s * far, tone, 0.3, 0.25);
    },
  },
  // 斷頭斬
  generalLeap: {
    play(fx, x, z, far, heading) {
      fx.rim(DUST, 8, x, z, 0.7, 3.5, 0.9);
      const speed = far / MOVES.abyssExecutioner.air;
      for (let k = 0; k < 6; k++)
        fx.spark(EMBER, x, 1.2, z, cos(heading) * speed, 5 - k * 0.3, sin(heading) * speed, 0.03 * k);
    },
  },
  generalAxe: {
    play(fx, x, z, r) {
      const tone = TONES.fire;
      fx.mark(MARK.cracks, x, z, r, 1.2, tone, { alpha: 0.9 });
      fx.mark(MARK.shock, x, z, r, 0.4, tone, { from: 0.2, param: 0.1 });
      // The axe's own edge, straight down the picture.
      fx.pillar(x, z, tone, 0.22, 0.28, 5.5, { alpha: 0.9 });
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * PI * 2 + 0.3;
        fx.spike(
          x + cos(a) * r * 0.55,
          z + sin(a) * r * 0.55,
          0.8,
          a,
          TONES.earth,
          0.6,
          true,
          0.02 * (k % 3),
          0.7,
        );
      }
      fx.rim(CHIP, 10, x, z, r * 0.4, 4, 6);
      fx.burst(EMBER, 16, x, 0.4, z, 5, 7);
    },
  },
  // 羽刃迴旋: ten blades out, and back into his hand.
  generalFeathers: {
    play(fx, x, z, r, seconds) {
      const tone = TONE.featheredChief;
      const far = Math.max(1, r);
      for (let k = 0; k < 10; k++) fx.flyingSlash(x, z, (k / 10) * PI * 2, 0.62, far / seconds, far, tone);
      fx.mark(MARK.shock, x, z, far, seconds, tone, { from: 0.05, param: 0.04, alpha: 0.6 });
      fx.rim(PLUME, 14, x, z, 0.6, far / seconds / 1.3, 1.2, 3);
    },
  },
  generalReturn: {
    play(fx, x, z, r, seconds) {
      const tone = TONE.featheredChief;
      const far = Math.max(1, r);
      for (let k = 0; k < 10; k++) {
        const a = ((k + 0.5) / 10) * PI * 2;
        fx.flyingSlash(x + cos(a) * far, z + sin(a) * far, a + PI, 0.5, far / seconds, far * 0.9, tone);
      }
      fx.rim(PLUME, 12, x, z, far * 0.95, -far / seconds / 1.2, 1, -3);
    },
  },
  // 天罰之劍
  generalSword: {
    play(fx, x, z, r) {
      const tone = TONE.avenger;
      fx.sword(x, z, 2.7, tone, 0.75);
      fx.pillar(x, z, tone, 0.12, 0.22, 9, { alpha: 0.85 });
      fx.mark(MARK.shock, x, z, r, 0.34, tone, { from: 0.15, param: 0.1 });
      fx.mark(MARK.cross, x, z, r * 0.9, 0.5, tone, { param: 0.07, alpha: 0.8 });
      fx.burst(GLINT, 6, x, 0.3, z, 4, 5);
    },
  },
  // 三連踏: every one is wider, and throws more.
  generalStamp: {
    play(fx, x, z, r, k) {
      const tone = TONES.earth;
      fx.mark(MARK.shock, x, z, r, 0.32 + 0.08 * k, tone, { from: 0.15, param: 0.1 });
      fx.mark(MARK.cracks, x, z, r * (0.5 + 0.15 * k), 0.7 + 0.3 * k, tone, { alpha: 0.55 + 0.15 * k });
      fx.rim(DUST, 8 + 3 * k, x, z, r * 0.5, 3.5 + k, 0.8);
      fx.rim(CHIP, 4 + 5 * k, x, z, r * 0.45, 3 + k, 4 + 1.5 * k);
    },
  },
  // 處刑: a cut across, and it is over.
  generalExecute: {
    play(fx, x, z) {
      const tone = TONES.fire;
      fx.thrust(x - 0.8, z - 0.5, x + 0.8, z + 0.5, tone, 0.12, 0.22);
      fx.thrust(x + 0.8, z - 0.5, x - 0.8, z + 0.5, tone, 0.12, 0.22);
      fx.burst(EMBER, 6, x, 0.9, z, 3, 3);
    },
    most: 3,
  },
  // 以牙還牙: from the hero outward, at once.
  generalAvenge: {
    play(fx, x, z, r) {
      const tone = TONE.avenger;
      fx.mark(MARK.shock, x, z, r, 0.35, tone, { from: 0.15, param: 0.07 });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * PI * 2 + 0.2;
        fx.thrust(x + cos(a) * 0.9, z + sin(a) * 0.9, x + cos(a) * r, z + sin(a) * r, tone, 0.1, 0.26);
      }
    },
  },
  generalDown: {
    play(fx, x, z, _r, whose) {
      fx.mark(MARK.shock, x, z, 1.8, 0.4, lightOf(whose), { from: 0.2, param: 0.08, alpha: 0.7 });
      fx.rim(DUST, 8, x, z, 0.7, 2.5, 0.6);
    },
  },
  generalUp: {
    play(fx, x, z, _r, whose) {
      const tone = lightOf(whose);
      fx.mark(MARK.shock, x, z, 2.6, 0.45, tone, { from: 0.1, param: 0.07 });
      fx.spiral(MOTE, 12, x, z, 1.4, 0.7, 5, 3.4, 0.2, 0.3);
    },
  },
};
