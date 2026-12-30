import { ELDER_TREANT_LIGHT } from "../content/lands/forest/bosses";
import { MOUNTAIN_BRUTE_LIGHT } from "../content/lands/frost/bosses";
import { MOUNT_IDS, type MountId } from "../content/mounts";
import type { MountCue } from "../game/mounts/mountCues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf, type Tone } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/**
 * What 坐騎 look like as they happen; spread into SPECTACLES. The giant itself is MountView's. It is
 * always in the middle of the picture, so what comes with every stride is dust and a few sparks at its
 * feet, and only its coming and its end are more.
 */
const { cos, sin } = Math;

const TONE: Readonly<Record<MountId, Tone>> = {
  boneGolem: toneOf(0xe8d8a0),
  magmaColossus: TONES.fire,
  swampBulwark: TONES.wind,
  marbleColossus: TONES.holy,
  armoredGiant: TONES.earth,
  elderTreant: toneOf(ELDER_TREANT_LIGHT),
  mountainBrute: toneOf(MOUNTAIN_BRUTE_LIGHT),
};
const toneFor = (k: number): Tone => TONE[MOUNT_IDS[k] ?? "boneGolem"];

const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xb4a48c,
  endColor: 0x655c58,
  life: 0.55,
  size: 0.36,
  endSize: 0.75,
  gravity: -0.5,
  drag: 3.2,
  solid: true,
});
const STONE = sparkLook({
  shape: SPARK.chip,
  color: 0xc8b896,
  endColor: 0x6a5a48,
  life: 0.8,
  size: 0.3,
  endSize: 0.16,
  gravity: 17,
  drag: 0.4,
  spin: 2.4,
  solid: true,
});
const BONE = sparkLook({
  shape: SPARK.chip,
  color: 0xfff6d8,
  endColor: 0xe0c890,
  life: 0.42,
  size: 0.24,
  endSize: 0.16,
  gravity: 9,
  spin: 3,
  solid: true,
});
const STAR = sparkLook({
  shape: SPARK.star,
  color: 0xffffff,
  endColor: 0xffc84a,
  life: 0.8,
  size: 0.5,
  endSize: 0.12,
  drag: 1.6,
  gravity: 4,
});
const MOTE = sparkLook({
  color: 0xffffff,
  endColor: 0xffd070,
  life: 0.9,
  size: 0.16,
  endSize: 0.05,
  drag: 1,
});
const SPLINTER = sparkLook({
  shape: SPARK.streak,
  color: 0xfff2c0,
  endColor: 0xff9a30,
  life: 0.3,
  size: 0.12,
  endSize: 0.04,
  gravity: 9,
  drag: 2,
});

export const MOUNT_SPECTACLES: Partial<Record<MountCue, Spectacle>> = {
  // The crowd is thrown off it, and light gathers where it goes down.
  mountKneel: {
    play(fx, x, z, _r, whose) {
      const tone = toneFor(whose);
      fx.mark(MARK.shock, x, z, 3.4, 0.6, TONES.holy, { from: 0.12, param: 0.07 });
      fx.mark(MARK.glow, x, z, 2, 1.6, tone, { alpha: 0.6 });
      fx.rim(DUST, 12, x, z, 1.1, 3.5, 0.7);
      fx.spiral(MOTE, 18, x, z, 2.6, 0.9, 4, 2.2, 0.2, 0.7);
      fx.burst(STAR, 8, x, 2, z, 3, 4, 0.35);
    },
  },
  mountGone: {
    play(fx, x, z) {
      fx.rim(DUST, 12, x, z, 1, 1.6, 0.6);
      fx.burst(STONE, 10, x, 0.8, z, 2, 3);
    },
  },
  // Its roar goes out from the hero it is coming for, and leaves a light on the ground to run to.
  steedCall: {
    play(fx, x, z, size, value) {
      const tone = toneFor(value);
      for (let k = 0; k < 2; k++)
        fx.mark(MARK.shock, x, z, size, 0.6, tone, { from: 0.1, param: 0.14, delay: k * 0.16 });
      fx.mark(MARK.rune, x, z, 2.1, 1.2, TONES.holy, { param: 1.4 });
      fx.burst(STAR, 10, x, 0.6, z, 5, 5);
    },
  },
  mountUp: {
    play(fx, x, z, r, whose) {
      const tone = toneFor(whose);
      fx.mark(MARK.shock, x, z, r, 0.5, TONES.holy, { from: 0.1, param: 0.08 });
      fx.mark(MARK.shock, x, z, r * 1.35, 0.75, tone, { from: 0.1, param: 0.05, delay: 0.08 });
      fx.mark(MARK.rays, x, z, 2.2, 0.55, TONES.holy, { param: 1.4, alpha: 0.5 });
      fx.pillar(x, z, tone, 0.35, 0.55, 9, { alpha: 0.45 });
      fx.rim(DUST, 12, x, z, 1.2, 5, 0.9);
      fx.burst(STAR, 14, x, 2.4, z, 6, 5);
    },
  },
  // Three or four a second: a puff to either side; 開路 shows how wide it sweeps.
  mountStep: {
    play(fx, x, z, r, heading) {
      const [c, s] = [cos(heading), sin(heading)];
      for (const side of [-0.6, 0.6])
        fx.fan(DUST, 2, x - s * side, 0.15, z + c * side, heading + Math.PI, 0.9, 2.6, 0.8);
      if (r < 2) return;
      fx.slash(x, z, heading, 0.95, r, 0.12, TONES.wind, 0.2, { y: 0.5, alpha: 0.4 });
      fx.fan(DUST, 3, x + c * r * 0.8, 0.2, z + s * r * 0.8, heading, 0.9, 4, 1.4);
    },
  },
  mountRam: {
    play(fx, x, z, _r, whose) {
      fx.mark(MARK.shock, x, z, 1.7, 0.3, toneFor(whose), { from: 0.15, param: 0.14 });
      fx.burst(SPLINTER, 12, x, 1.2, z, 7, 5);
      fx.burst(STONE, 5, x, 1, z, 3, 5);
    },
  },
  mountBones: {
    play(fx, x, z, far, heading) {
      const speed = Math.max(2, far) / BONE.life;
      for (const off of [-0.25, 0.05, 0.3])
        fx.spark(BONE, x, 0.5, z, cos(heading + off) * speed, 4.6 + 2 * off, sin(heading + off) * speed);
    },
  },
  mountQuake: {
    play(fx, x, z, r, who) {
      const tone = toneFor(who);
      fx.mark(MARK.shock, x, z, r, 0.4, tone, { from: 0.15, param: 0.08 });
      fx.mark(MARK.cracks, x, z, r * 0.6, 0.8, tone, { alpha: 0.6 });
      fx.rim(STONE, 8, x, z, r * 0.4, 3.5, 5);
      fx.rim(DUST, 8, x, z, r * 0.6, 3, 0.8);
    },
  },
  mountCharge: {
    play(fx, x, z, _r, heading) {
      fx.mark(MARK.shock, x, z, 2.4, 0.35, TONES.fire, { from: 0.2, param: 0.1 });
      fx.fan(SPLINTER, 14, x, 1, z, heading + Math.PI, 0.8, 8, 3);
    },
  },
  mountRush: {
    play(fx, x, z, near, heading) {
      const [c, s] = [cos(heading), sin(heading)];
      fx.slash(x, z, heading, 0.8, 1.9, 0.1, TONES.fire, 0.18, { y: 1.2, alpha: 0.3 + 0.3 * near });
      fx.fan(SPLINTER, 5, x - c * 0.8, 0.6, z - s * 0.8, heading + Math.PI, 0.6, 7, 1.6);
    },
  },
  mountFall: {
    play(fx, x, z, r, whose) {
      const tone = toneFor(whose);
      fx.mark(MARK.shock, x, z, r, 0.55, TONES.holy, { from: 0.08, param: 0.07 });
      fx.mark(MARK.shock, x, z, r * 0.65, 0.45, tone, { from: 0.08, param: 0.12 });
      fx.mark(MARK.cracks, x, z, r * 0.6, 1.4, tone, { alpha: 0.8 });
      fx.burst(STONE, 26, x, 1.6, z, 6, 7);
      fx.rim(DUST, 14, x, z, 1.4, 5, 1);
      fx.burst(STAR, 12, x, 2, z, 5, 6);
    },
  },
};
