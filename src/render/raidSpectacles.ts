import { POST_IDS, postAt, RAID, type HelpId, POSTS } from "../content/raid";
import type { RaidCue } from "../game/raid/raidCues";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { HOSTILE_FX } from "./teamColor";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** The moments of 夜襲營地; spread into SPECTACLES. What lies there for long is RaidView's. */

const HOSTILE = toneOf(HOSTILE_FX);
/** War drums, and the camp's own fire: amber. */
const AMBER = toneOf(0xff9a3c);
const TAU = Math.PI * 2;

const EMBER = sparkLook({
  color: 0xffe080,
  endColor: 0xd8481c,
  life: 1,
  size: 0.15,
  endSize: 0.05,
  gravity: -1.4,
  drag: 0.9,
});
const FLAME = sparkLook({
  shape: SPARK.flame,
  color: 0xffc04c,
  endColor: 0xd8481c,
  life: 0.7,
  size: 0.7,
  endSize: 0.2,
  gravity: -2.4,
  drag: 1,
});
const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xa89880,
  endColor: 0x5c524c,
  life: 0.7,
  size: 0.42,
  endSize: 0.9,
  gravity: -0.4,
  drag: 3,
  solid: true,
});
const SMOKE = sparkLook({
  shape: SPARK.puff,
  color: 0x6a5a5c,
  endColor: 0x2c2832,
  life: 1.5,
  size: 0.55,
  endSize: 1.25,
  gravity: -2.1,
  drag: 1.8,
  solid: true,
});
const PLANK = sparkLook({
  shape: SPARK.chip,
  color: 0xa07a4c,
  endColor: 0x5a4028,
  life: 0.9,
  size: 0.3,
  endSize: 0.18,
  gravity: 15,
  spin: 2.6,
  solid: true,
});
const STONE = sparkLook({
  shape: SPARK.chip,
  color: 0x9a8468,
  endColor: 0x5a4a3c,
  life: 0.7,
  size: 0.26,
  endSize: 0.15,
  gravity: 16,
  spin: 2.4,
  solid: true,
});
const ARROW = sparkLook({
  shape: SPARK.streak,
  color: 0xfff6d8,
  endColor: 0xd8a860,
  life: 0.24,
  size: 0.15,
  endSize: 0.12,
});
const STEEL = sparkLook({
  shape: SPARK.streak,
  color: 0xffffff,
  endColor: 0x8aa4d8,
  life: 0.4,
  size: 0.12,
  endSize: 0.04,
  gravity: 8,
  drag: 2,
});
const STAR = sparkLook({
  shape: SPARK.star,
  color: 0xfffbe0,
  endColor: TONES.holy.base,
  life: 0.9,
  size: 0.42,
  endSize: 0.1,
  gravity: -0.5,
});
const LEAF = sparkLook({
  shape: SPARK.star,
  color: 0xe8ffe8,
  endColor: TONES.heal.base,
  life: 0.9,
  size: 0.3,
  endSize: 0.08,
  gravity: -1,
});
const VOLT = sparkLook({
  shape: SPARK.streak,
  color: 0xffffff,
  endColor: 0x4e9cff,
  life: 0.35,
  size: 0.11,
  endSize: 0.04,
  gravity: 6,
  drag: 3,
});

/** Arrows out of the sky, over as long as the rain lasts. */
function volley(fx: Effects, x: number, z: number, wide: number): void {
  const lasts = POSTS.records.lasts;
  fx.mark(MARK.target, x, z, wide, lasts + 0.35, TONES.holy, { alpha: 0.55 });
  for (let k = 0; k < 26; k++) {
    const a = Math.random() * TAU;
    const r = Math.sqrt(Math.random()) * wide;
    const at = 0.25 + (k / 26) * lasts;
    const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    // (Down from the left, as they come from the gate.)
    fx.spark(ARROW, px - 0.5, 4.6, pz, 2, -18, 0, at);
    if (k % 3 === 0) fx.burst(DUST, 1, px, 0.1, pz, 0.8, 0.5, at + 0.24);
  }
}

/** The giants in the pen stamp, and the ground there breaks open. */
function quake(fx: Effects, x: number, z: number, wide: number): void {
  const at = 0.4;
  fx.mark(MARK.target, x, z, wide, at, TONES.earth, { alpha: 0.6 });
  fx.mark(MARK.cracks, x, z, wide, 1.8, TONES.earth, { delay: at, alpha: 0.95 });
  fx.mark(MARK.shock, x, z, wide * 1.15, 0.5, TONES.earth, { from: 0.15, param: 0.14, delay: at });
  fx.burst(STONE, 14, x, 0.15, z, 3.8, 6, at);
  fx.burst(DUST, 9, x, 0.2, z, 3.6, 1, at);
}

function bolt(fx: Effects, x: number, z: number): void {
  const { x: sx, z: sz } = postAt("codex");
  fx.bolt(x + (sx - x) * 0.12, 7.5, z + (sz - z) * 0.12, x, 0.2, z, TONES.storm, 0.15, 0.3);
  fx.mark(MARK.web, x, z, 0.95, 0.4, TONES.storm, { alpha: 0.9 });
  fx.mark(MARK.glow, x, z, 1.4, 0.3, TONES.storm, { alpha: 0.5 });
  fx.burst(VOLT, 5, x, 0.4, z, 3.2, 3.4);
}

function repaired(fx: Effects, x: number, z: number, wide: number): void {
  fx.mark(MARK.ripple, x, z, wide, 0.8, TONES.holy, { param: 2, alpha: 0.8 });
  fx.burst(STEEL, 8, x, 0.9, z, 2.4, 3.6);
  fx.rise(STAR, 7, x, z, wide * 0.6, 1.7, 0.3);
}

/** Whoever keeps a place has done what they can: what there is to see of it where they stand. */
const HELPS: Record<HelpId, (fx: Effects, x: number, z: number) => void> = {
  volley: (fx, x, z) => {
    for (let k = 0; k < 9; k++) fx.spark(ARROW, x + (k % 3) * 0.16 - 0.16, 1.2, z, 2.5, 15, -2, k * 0.035);
  },
  edge: (fx, x, z) => {
    fx.mark(MARK.cross, x, z, 1.7, 0.5, TONES.steel, { param: 0.1, turn: 0.78 });
    fx.burst(STEEL, 12, x, 1, z, 3.4, 4);
    fx.mark(MARK.rays, 0, 0, 1.9, 1.1, TONES.holy, { follow: true, alpha: 0.7 });
  },
  quake: (fx, x, z) => {
    fx.mark(MARK.shock, x, z, 2.2, 0.45, TONES.earth, { from: 0.2, param: 0.14, alpha: 0.8 });
    fx.burst(DUST, 5, x, 0.2, z, 2.4, 0.9);
  },
  mend: (fx, x, z) => {
    fx.burst(STEEL, 9, x, 0.9, z, 2.6, 3.8);
  },
  drum: (fx, x, z) => {
    for (const at of [0, 0.26])
      fx.mark(MARK.shock, x, z, 13, 1, AMBER, { from: 0.03, param: 0.03, alpha: 0.6, delay: at });
    fx.mark(MARK.ripple, x, z, 2.4, 0.9, AMBER, { param: 3, alpha: 0.9 });
  },
  bolts: (fx, x, z) => {
    fx.mark(MARK.rune, x, z, 1.5, 0.8, TONES.storm, { param: 1.4, alpha: 0.9 });
    fx.rise(VOLT, 8, x, z, 0.8, 4, 0.2);
  },
  dice: (fx, x, z) => {
    fx.burst(STAR, 8, x, 1.5, z, 2.4, 3.4);
  },
  bless: (fx, x, z) => {
    fx.mark(MARK.rune, x, z, 1.8, 1.2, TONES.heal, { param: 0.8, alpha: 0.8 });
    fx.mark(MARK.swirl, 0, 0, 1.5, 1.2, TONES.heal, { follow: true, param: 0.7, alpha: 0.8 });
    fx.rise(LEAF, 14, x, z, 1.4, 1.8, 0.5);
  },
};

/** …and what there is where it strikes. (The die is a spectacle of its own.) */
const STRIKES: Partial<Record<HelpId, (fx: Effects, x: number, z: number, wide: number) => void>> = {
  volley,
  quake,
  bolts: bolt,
  mend: repaired,
};

const helpOf = (which: number): HelpId => POSTS[POST_IDS[Math.floor(which) % POST_IDS.length]].help;

export const RAID_SPECTACLES: Record<RaidCue, Spectacle> = {
  raidWatch: {
    play(fx, x, z) {
      for (let k = 0; k < 2; k++)
        fx.mark(MARK.shock, x, z, 9, 1.1, AMBER, { from: 0.05, param: 0.05, alpha: 0.6, delay: k * 0.24 });
      fx.rise(EMBER, 24, x, z, 1, 3.6, 0.8);
    },
  },
  raidSign: {
    play(fx, x, z) {
      fx.mark(MARK.target, x, z, 2.1, RAID.warns + 0.3, HOSTILE, { alpha: 0.75 });
    },
  },
  raidBand: {
    play(fx, x, z) {
      fx.burst(DUST, 9, x, 0.2, z, 2.6, 1.2);
    },
  },
  raidHelp: {
    play(fx, x, z, _size, which) {
      HELPS[helpOf(which)](fx, x, z);
    },
  },
  raidStrike: {
    play(fx, x, z, size, which) {
      STRIKES[helpOf(which)]?.(fx, x, z, size);
    },
  },
  raidFalls: {
    play(fx, x, z) {
      fx.mark(MARK.flash, x, z, 1.9, 0.5, TONES.fire, { from: 0.3 });
      fx.mark(MARK.shock, x, z, 3, 0.6, TONES.fire, { from: 0.2, param: 0.12, alpha: 0.8 });
      fx.burst(PLANK, 12, x, 0.8, z, 3.4, 6);
      fx.burst(FLAME, 10, x, 0.4, z, 2, 2.6);
      fx.burst(SMOKE, 7, x, 0.5, z, 1.4, 1.6);
      fx.rise(EMBER, 16, x, z, 1, 3.4, 0.7);
    },
  },
  raidRises: {
    play(fx, x, z) {
      fx.mark(MARK.rays, x, z, 2.3, 1, TONES.holy, { alpha: 0.75 });
      repaired(fx, x, z, 1.7);
      fx.burst(DUST, 7, x, 0.2, z, 2.2, 0.9);
    },
  },
  raidArt: {
    play(fx, x, z) {
      fx.mark(MARK.rays, x, z, 1.5, 0.5, TONES.holy, { alpha: 0.7 });
      fx.burst(STAR, 6, x, 1.5, z, 1.8, 2.6);
    },
  },
  raidDown: {
    play(fx, x, z) {
      fx.burst(STEEL, 9, x, 0.9, z, 3, 3);
      fx.burst(DUST, 5, x, 0.15, z, 1.8, 0.6);
    },
  },
  raidUp: {
    play(fx, x, z) {
      fx.mark(MARK.ripple, x, z, 1.4, 0.8, TONES.heal, { param: 2, alpha: 0.8 });
      fx.rise(LEAF, 9, x, z, 0.7, 2, 0.3);
    },
  },
  raidBroken: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 14, 1.2, TONES.holy, { from: 0.05, param: 0.04, alpha: 0.75 });
      fx.mark(MARK.rays, x, z, 4.4, 1.3, TONES.holy, { alpha: 0.6 });
      fx.rise(STAR, 26, x, z, 3, 2.8, 0.6);
    },
  },
  raidCarried: {
    play(fx, x, z, size) {
      // From where they fell, a trail of sparks to the fire; and the fire flares up round them.
      const far = Math.hypot(x, z);
      const n = Math.max(3, Math.round(far * 2.4));
      for (let k = 0; k <= n; k++)
        fx.burst(EMBER, 2, x * (1 - k / n), 0.7, z * (1 - k / n), 0.5, 1.6, (k / n) * 0.35);
      fx.mark(MARK.shock, 0, 0, size + 1, 0.7, AMBER, { from: 0.2, param: 0.1, alpha: 0.85, delay: 0.3 });
      fx.mark(MARK.glow, 0, 0, size + 1.6, 0.9, AMBER, { alpha: 0.5, delay: 0.3 });
      fx.burst(FLAME, 12, 0, 0.5, 0, 2.6, 3.6, 0.3);
    },
  },
  raidOut: {
    play(fx, x, z) {
      fx.mark(MARK.scorch, x, z, 2.2, 6, TONES.fire, { alpha: 0.8 });
      fx.burst(SMOKE, 18, x, 0.5, z, 2, 2.4);
      for (let k = 0; k < 3; k++) fx.burst(SMOKE, 7, x, 0.7, z, 1, 2.6, 0.4 + k * 0.45);
      fx.burst(EMBER, 16, x, 0.4, z, 3, 2.4);
    },
  },
  raidDawn: {
    play(fx, x, z) {
      fx.mark(MARK.rays, x, z, 6, 2, TONES.holy, { alpha: 0.7 });
      fx.mark(MARK.shock, x, z, 13, 1.4, TONES.holy, { from: 0.05, param: 0.05, alpha: 0.6 });
      fx.rise(STAR, 34, x, z, 5, 2.4, 1.4);
      fx.rise(EMBER, 20, x, z, 1.2, 4, 1);
    },
  },
};
