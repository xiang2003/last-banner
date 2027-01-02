import { SPOTS, type SpotId } from "./campGround";
import type { EnemyId } from "./enemies";
import type { HeroId } from "./heroes";
import type { StageId } from "./stages";
import { HOSTS, type RoleId } from "./throne";

/**
 * 夜襲營地: one night those who were beaten come to the camp. Everybody who lives there has a place to keep, the
 * heroes round the fire fight as well, and as long as the fire burns at daybreak the night is won. Every number of
 * it lives here. Places are metres from the fire, as everywhere in the camp.
 */
export const RAID_NAME = "夜襲營地";

export const RAID = {
  /** So many battlefields won before they find the camp. */
  opensAfter: 2,
  /** 五更: so many watches, each so long, and nobody comes in the first seconds of one (s). */
  watches: 5,
  watch: 52,
  hush: 3.5,
  /** So long before they come one sees where (s). */
  warns: 1.8,
  /** When their master has fallen the others are at a loss so long (s), and only so many more come. */
  broken: { lost: 6, comes: 0.45 },
  /** So many of them at once. */
  most: 150,
  /** The life of a common enemy in each watch (everybody else's goes by it). */
  life: [14, 25, 40, 57, 75],
  /** They go for whoever of ours is this near, before the place they were sent to; who shoots sees farther (m). */
  sees: 2.4,
  aims: 6.5,
  /** What one of them is worth: so much more than on a battlefield. */
  xp: 1.1,
  /** Nobody of ours goes farther than this from the fire (m, to the sides and toward the viewer). */
  bounds: { x: 8.6, z: 9.6 },
  fire: {
    life: 2600,
    body: 1,
    /** So near it one gets well again: this share of one's life a second. */
    warm: 3.4,
    mends: 0.03,
    /** Whatever mends a place mends the fire by this share of that. */
    mended: 0.5,
    /** A hero who falls is carried to it: that costs this much of it, and gives back this much of their life. */
    carries: 0.15,
    back: 0.6,
    safe: 3,
    shove: 4.5,
  },
  post: {
    life: 650,
    /** So near is its help when the night begins (0–1). */
    ready: 0.4,
    /** With the hero this near (m) its help comes so much sooner. */
    beside: 2.4,
    haste: 3,
    /** At every watch the craftsman puts one place up again, as far as this. */
    rises: 0.5,
    /** What the help of a place that has come far is worth (by how far: 1–3). */
    grown: [1, 1.25, 1.5],
  },
  guard: {
    life: 260,
    speed: 4.4,
    body: 0.36,
    /** No more than so many strike one of them at the same time. */
    attackers: 4,
    /** So long down, and how well they get up again. */
    down: 13,
    up: 0.7,
    /** They look again for where they are needed, this often (s). */
    thinks: 0.7,
    /** An enemy this near a place threatens it (m). */
    near: 4.2,
    /** …and a guard who keeps it goes this far from it. */
    strays: 4.6,
    /** What one guard is worth among so many of them: alone 1, nine together about two and a half times that. */
    worth: (many: number): number => 1.4 / (many + 1.6),
    /** Out of the fight their life comes back, this share a second. */
    mends: 0.04,
  },
} as const;

/** How hard the night is. */
export interface RaidGrade {
  name: string;
  text: string;
  hp: number;
  hurt: number;
  /** So many more of them come. */
  crowd: number;
  /** 戰功 for a night on which no place falls. */
  merit: number;
}

export const RAID_GRADES: readonly RaidGrade[] = [
  { name: "尋常的夜", text: "來的人不多，守得住就好", hp: 0.95, hurt: 0.9, crowd: 0.92, merit: 25 },
  { name: "無月的夜", text: "來得更多，也更兇", hp: 1.5, hurt: 1.25, crowd: 1.15, merit: 40 },
  { name: "群魔之夜", text: "他們全都來了", hp: 2.15, hurt: 1.5, crowd: 1.25, merit: 70 },
];

/** Everybody who may come in a night. */
export const comersOf = ({ lands }: RaidCard): EnemyId[] => [
  ...new Set(lands.flatMap((land) => [...Object.values(HOSTS[land].roles), HOSTS[land].master])),
];

/** What a night is set up with. */
export interface RaidCard {
  grade: number;
  /** Whose people come: in the first two watches, in the next two, and in the last one with their master. */
  lands: readonly [StageId, StageId, StageId];
  /** The heroes round the fire. */
  guards: readonly HeroId[];
  /** The places of the camp there are by now, and how far each has come (1–3). */
  posts: Readonly<Partial<Record<PostId, number>>>;
}

export type PostId = Extract<
  SpotId,
  "armory" | "smithy" | "stable" | "unlocks" | "codex" | "records" | "den" | "banner"
>;

/** edge: everybody hits harder; mend; quake, bolts, volley, dice: it strikes; drum: they are slowed; bless: it heals. */
export type HelpId = "edge" | "mend" | "quake" | "drum" | "bolts" | "volley" | "dice" | "bless";

export interface PostDef {
  /** What it is called, whoever keeps it, and what they do. */
  place: string;
  name: string;
  help: HelpId;
  does: string;
  text: string;
  every: number;
  /** How far it reaches (m), how wide it strikes, and what it is worth (in lives of a common enemy, or as a share). */
  reach: number;
  wide: number;
  worth: number;
  /** How long it lasts, or holds them (s). */
  lasts: number;
}

export const POSTS: Readonly<Record<PostId, PostDef>> = {
  records: {
    place: "旗台",
    name: "弓手",
    help: "volley",
    does: "箭雨",
    text: "朝敵人最多的地方放一陣箭雨",
    every: 11,
    reach: 12,
    wide: 2.3,
    worth: 1.1,
    lasts: 1.2,
  },
  armory: {
    place: "軍帳",
    name: "軍備官",
    help: "edge",
    does: "磨刀",
    text: "你和所有英雄的傷害提高三成",
    every: 20,
    reach: 0,
    wide: 0,
    worth: 0.3,
    lasts: 8,
  },
  stable: {
    place: "獸欄",
    name: "馴獸師",
    help: "quake",
    does: "巨獸踏地",
    text: "震倒四周的敵人",
    every: 15,
    reach: 9,
    wide: 3.1,
    worth: 0.9,
    lasts: 2,
  },
  smithy: {
    place: "工坊",
    name: "工匠",
    help: "mend",
    does: "修補",
    text: "修好最殘破的兩處；每一更再扶起一處",
    every: 13,
    reach: 0,
    wide: 0,
    worth: 0.18,
    lasts: 0,
  },
  unlocks: {
    place: "鼓台",
    name: "鼓手",
    help: "drum",
    does: "戰鼓",
    text: "整座營地的敵人都慢下來",
    every: 18,
    reach: 16,
    wide: 0,
    worth: 0,
    lasts: 5,
  },
  codex: {
    place: "書案",
    name: "法師",
    help: "bolts",
    does: "落雷",
    text: "落雷打在最近的七名敵人身上",
    every: 12,
    reach: 10,
    wide: 0,
    worth: 1,
    lasts: 0,
  },
  den: {
    place: "賭坊",
    name: "鴉面人",
    help: "dice",
    does: "擲骰",
    text: "擲一顆大骰子，點數越大越痛",
    every: 14,
    reach: 11,
    wide: 2.6,
    worth: 0.42,
    lasts: 0,
  },
  banner: {
    place: "旗架",
    name: "旗匠",
    help: "bless",
    does: "祈福",
    text: "你、英雄與士兵都回復生命",
    every: 17,
    reach: 20,
    wide: 0,
    worth: 0.22,
    lasts: 0,
  },
};

export const POST_IDS = Object.keys(POSTS) as PostId[];
/** What a hero round the fire is called in the damage table (a place and a hero are both a `banner`). */
export const guardBooked = (id: HeroId): string => `guard:${id}`;
export const postAt = (id: PostId): { x: number; z: number; body: number } => SPOTS[id];

/** Ways in: from outside the wall to where they are then. Through the gate one walks; over the wall one jumps. */
export const WAYS_IN = {
  gate: { from: { x: 0, z: -14.5 }, to: { x: 0, z: -9.4 }, over: false },
  west: { from: { x: -14.4, z: 3.4 }, to: { x: -10.3, z: 3.9 }, over: true },
  northwest: { from: { x: -4.4, z: -13.2 }, to: { x: -4.9, z: -9.5 }, over: true },
  northeast: { from: { x: 13.6, z: -6.6 }, to: { x: 9.7, z: -5.7 }, over: true },
  southeast: { from: { x: 13.4, z: 6.8 }, to: { x: 9.8, z: 6.1 }, over: true },
  south: { from: { x: 0.5, z: 13.6 }, to: { x: 0.3, z: 10.1 }, over: true },
  southwest: { from: { x: -4.6, z: 13 }, to: { x: -4.3, z: 9.6 }, over: true },
} as const;
export type WayIn = keyof typeof WAYS_IN;
export const WAY_IDS = Object.keys(WAYS_IN) as WayIn[];

/**
 * One watch: so many assaults, each from so many ways at once with so many in each band; who is in them, and the
 * great ones who come at a share of it.
 */
export interface WatchDef {
  assaults: number;
  ways: number;
  size: number;
  roles: Readonly<Partial<Record<RoleId, number>>>;
  great: readonly { at: number; who: RoleId | "master" }[];
}

export const WATCHES: readonly WatchDef[] = [
  { assaults: 9, ways: 1, size: 12, roles: { mob: 1 }, great: [] },
  {
    assaults: 6,
    ways: 2,
    size: 14,
    roles: { mob: 0.7, line: 0.15, archers: 0.15 },
    great: [{ at: 0.6, who: "giant" }],
  },
  {
    assaults: 7,
    ways: 2,
    size: 17,
    roles: { mob: 0.5, line: 0.25, archers: 0.15, riders: 0.1 },
    great: [{ at: 0.45, who: "giant" }],
  },
  {
    assaults: 5,
    ways: 3,
    size: 18,
    roles: { mob: 0.45, line: 0.25, archers: 0.12, riders: 0.12, adept: 0.06 },
    great: [{ at: 0.3, who: "captain" }],
  },
  {
    assaults: 6,
    ways: 3,
    size: 17,
    roles: { mob: 0.45, line: 0.25, archers: 0.12, riders: 0.12, adept: 0.06 },
    great: [
      { at: 0.16, who: "master" },
      { at: 0.55, who: "giant" },
    ],
  },
];

/** 一更 to 五更, as they are called out. */
export const WATCH_NAMES = ["一更", "二更", "三更", "四更", "五更"] as const;
/** What is said along with it, if anything. */
export const WATCH_CALLS: readonly string[] = ["守住營火，直到天亮", "", "", "", "他們的頭目要來了"];
