import { readyIds } from "./coming";
import { ENEMIES, type EnemyId } from "./enemies";
import type { PixelArt } from "./icons";
import { ELDER_TREANT_MOUNT, ELDER_TREANT_STRIDE } from "./lands/forest/bosses";
import { MOUNTAIN_BRUTE_MOUNT, MOUNTAIN_BRUTE_STRIDE } from "./lands/frost/bosses";
import { STORY_ARRIVALS } from "./stages";

/**
 * 坐騎 (mounts): the giants that charge the hero, one on each battlefield. One that has been beaten
 * goes down on its knees instead of dying, and whoever walks up to it rides it: it takes every blow in the
 * hero's place and tramples whatever the hero runs over, until its strength is spent. The rules are in
 * game/mounts, the looks in render/MountView; the numbers are here.
 */
export type MountId = Extract<
  EnemyId,
  | "boneGolem"
  | "magmaColossus"
  | "swampBulwark"
  | "marbleColossus"
  | "armoredGiant"
  | "elderTreant"
  | "mountainBrute"
>;

export const MOUNT = {
  /** Going down takes it so long (s): nobody gets on before. */
  kneels: 0.9,
  /** It waits on its knees for so long (s); coming this near mounts it (m). */
  waits: 14,
  reach: 1.7,
  /**
   * As it goes down it throws the crowd so far off (m, m/s); whoever comes that near again stands rooted
   * with awe (s, looked after this often): there is a way in.
   */
  awe: { radius: 3.2, shove: 9, root: 0.4, every: 0.25 },
  /** The chest it carried lies this far from it (m). */
  chestAside: 2.2,
  /** After a ride no other kneels for so long (s). */
  rest: 40,
  /** A ride lasts this long (s) if nothing touches it… */
  seconds: 13,
  /** …a blow worth the hero's whole HP takes this share of its strength… */
  blow: 0.3,
  /** …and felling another giant from its back gives it back so much. */
  again: 0.5,
  /** How much faster than on foot. */
  pace: 1.35,
  /** Its body keeps the crowd this far off (m). */
  radius: 0.95,
  /** The soldiers run at least so far from the hero on it (m). */
  room: 2.5,
  /**
   * While it is ridden the crowd comes this many times as fast, and from ahead (at most so far to a side,
   * radians): there is always somebody to run down. They come before their time, so that afterwards this
   * share of the crowd stays away until it is made up for.
   */
  rush: { rate: 2, half: 1, after: 0.5 },
  /** Under this speed it stands (m/s); a stride is this long (m). */
  still: 1,
  stride: 1.9,
  /** Mounting it, and its last breath, throw the crowd back: how far (m), how hard (m/s). */
  up: { radius: 3.4, shove: 9 },
  fall: { radius: 5, damage: 2.6, shove: 12, safe: 1.2 },
} as const;

/**
 * What running somebody over does. Damage is in what a common enemy has in HP at that minute; the same
 * one is hit again after `every` seconds, an elite or a boss (`big` times as hard) after `bigEvery`.
 */
export const TRAMPLE = {
  damage: 1.15,
  reach: 1.55,
  shove: 8,
  every: 0.5,
  big: 3,
  bigEvery: 0.9,
} as const;

/** What each of them does besides. */
export const STRIDES = {
  /** 拾骨: strength back for everyone it tramples to death. */
  boneGolem: { perKill: 0.0035 },
  /** 焦土: every stride leaves burning ground (HP per second, in common enemies' worth). */
  magmaColossus: { radius: 1.35, seconds: 3, burn: 0.55 },
  /** 開路: its shield is that much wider, and throws whoever it meets farther to the side. */
  swampBulwark: { reach: 2.3, shove: 13 },
  /** 震地: a stamp this often (s) while it runs. */
  marbleColossus: { every: 1.1, radius: 4.3, damage: 0.5, root: 0.7, shove: 3 },
  /** 衝鋒: running straight for `build` seconds adds so much speed and force; a half turn costs `turn`. */
  armoredGiant: { build: 1.8, pace: 0.45, damage: 1.4, turn: 1.3 },
  /** 纏根: this often (s) while it runs, roots hold the crowd round it. */
  elderTreant: ELDER_TREANT_STRIDE,
  /** 蠻力: it tramples so many times as hard, and throws them farther. */
  mountainBrute: MOUNTAIN_BRUTE_STRIDE,
} as const;

export interface MountDef {
  /** What it is good for, in a word and a line. */
  trait: string;
  text: string;
}

export const MOUNTS: Readonly<Record<MountId, MountDef>> = {
  boneGolem: { trait: "拾骨", text: "踩倒的敵人化為牠的骨頭，踩越多騎越久" },
  magmaColossus: { trait: "焦土", text: "跑過的地面留下火焰" },
  swampBulwark: { trait: "開路", text: "盾牌又寬又重，把兩旁的敵人一起撞開" },
  marbleColossus: { trait: "震地", text: "跑動時不斷踏出震波，震住周圍的敵人" },
  armoredGiant: { trait: "衝鋒", text: "跑直線會越跑越快、越撞越重" },
  elderTreant: ELDER_TREANT_MOUNT,
  mountainBrute: MOUNTAIN_BRUTE_MOUNT,
};

/** A horseshoe: a giant that waits off screen, and everything else about 坐騎. */
export const HORSESHOE: PixelArt = {
  rows: [
    "...kkkkkkk...",
    "..kwggggggk..",
    ".kwggggggggk.",
    "kwggdkkkdgggk",
    "kgdgk...kgdgk",
    "kgggk...kgggk",
    "kgdgk...kgdgk",
    "kgggk...kgggk",
    "kgdgk...kgdgk",
    ".kggk...kggk.",
    ".kddgk.kgddk.",
    ".kkkkk.kkkkk.",
  ],
  palette: { k: 0x2a1600, g: 0xffc84a, w: 0xfff3a8, d: 0xb06a14 },
};

export const MOUNT_IDS: readonly MountId[] = readyIds("mounts", MOUNTS);
/** Those of the story's battlefields. */
export const STORY_MOUNTS: readonly MountId[] = MOUNT_IDS.filter((id) => STORY_ARRIVALS.has(id));

export const isMount = (id: EnemyId): id is MountId => id in MOUNTS;

export const mountName = (id: MountId): string => ENEMIES[id].name;
