import type { ScenerySet } from "./scenery";
import type { StageLook } from "./stages";

/**
 * 異界裂縫 (rifts): once a run the air tears open beside the hero. Whoever steps through is in another
 * world for half a minute, alone and without a weapon, where the rules are turned round; the
 * battlefield stands still meanwhile. What goes on there is in game/rift, how it looks in
 * render/RiftView.
 */
export type RiftId = "lilliput" | "hunt" | "dream";

export const RIFT = {
  /** When it tears open (s), give or take `jitter`; in endless mode again after so long. */
  at: 385,
  jitter: 10,
  every: 300,
  /** It waits for a quiet moment, but not longer than this (s), and never opens so near to a boss. */
  patience: 40,
  clear: 30,
  /** How long it stands open (s), how far from the hero (m), and how near one is drawn in (m). */
  waits: 25,
  away: 5.4,
  mouth: 1.2,
  /** Seconds in there, and the first of them, when nothing counts yet. */
  seconds: 26,
  overture: 1.3,
  /** The middle of the other world (m): so far off that nothing of the battlefield is in sight. */
  place: { x: 6000, z: 0 },
  /** The hero's body in there: nobody holds it up. */
  body: 0.3,
  /** Back on the field: whoever is this near is thrown off (m, m/s). */
  room: 7,
  push: 13,
  /** Won there: gems (so many, and so many more a star, each worth so many common ones). */
  gems: 8,
  gemsPerStar: 6,
  gemWorth: 3,
} as const;

export interface RiftDef {
  name: string;
  /** What to do there, in a line. */
  goal: string;
  /** What is counted: 「踩扁 123」. */
  counts: string;
  /** So many of them for each of the three stars. */
  marks: readonly [number, number, number];
  look: StageLook;
  scenery: ScenerySet;
}

const range = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}_${i + 1}`);
const ROCKS = [...range("Rock", 7), ...range("Rock_Moss", 7)];

export const RIFTS: Readonly<Record<RiftId, RiftDef>> = {
  lilliput: {
    name: "小人國",
    goal: "這裡的你是巨人！跑起來，把他們踩扁",
    counts: "踩扁",
    marks: [90, 150, 210],
    look: {
      sky: 0x9ad4ea,
      ambient: [0xf2fbff, 0x6f9a50],
      sun: 0xfff0c4,
      floor: ["#6fae48", "#66a341", "#79b852", "#5d973b", "#84c25c"],
      specks: ["#f7e27a", "#f4f4f4"],
      stones: { color: 0xb8bca8, shape: "slab" },
    },
    // To the tiny ones, bushes are woods.
    scenery: {
      kinds: [
        {
          models: ["Bush_1", "Bush_2"],
          density: 34,
          height: [0.4, 0.85],
          spacing: 0.6,
          tint: [0.8, 1.35, 0.55],
          clump: { size: [3, 9], radius: 2 },
        },
        { models: ROCKS, density: 16, height: [0.12, 0.35], spacing: 0.5, tilt: 0.25 },
        {
          models: ["Grass", "Grass_2", "Grass_Short"],
          density: 120,
          height: [0.1, 0.24],
          spacing: 0,
          tint: [1.5, 2.4, 0.9],
          clump: { size: [4, 9], radius: 1.4 },
        },
      ],
      grade: { desaturate: 0.1, tint: [1, 1.1, 0.85] },
      clearRadius: 1.5,
    },
  },
  hunt: {
    name: "倒轉獵場",
    goal: "這裡的怪物怕你！追上去，碰到就抓住",
    counts: "抓到",
    marks: [8, 15, 22],
    look: {
      sky: 0xe09a4c,
      ambient: [0xffd9a0, 0x6a3f24],
      sun: 0xffb45a,
      floor: ["#8a6a34", "#7e602e", "#96753c", "#735528", "#a28047"],
      specks: ["#e2c05c", "#5f4420"],
      stones: { color: 0x9a7a52, shape: "slab" },
    },
    scenery: {
      kinds: [
        {
          models: [...range("CommonTree_Dead", 5), ...range("BirchTree_Dead", 5)],
          density: 3,
          height: [3, 4.6],
          spacing: 6,
          tint: [1.3, 1, 0.7],
        },
        { models: ROCKS, density: 9, height: [0.4, 1], spacing: 1.4, tilt: 0.3 },
        {
          models: ["Grass", "Grass_2"],
          density: 260,
          height: [0.45, 1],
          spacing: 0,
          tint: [5.4, 3.4, 0.8],
          clump: { size: [6, 14], radius: 2 },
        },
      ],
      grade: { desaturate: 0.3, tint: [1.25, 1, 0.66] },
      clearRadius: 4,
    },
  },
  dream: {
    name: "王的夢境",
    goal: "他在夢裡醒著！別被碰到，偷走他的心火",
    counts: "心火",
    marks: [4, 8, 12],
    look: {
      sky: 0x0a0618,
      ambient: [0x9484d0, 0x2a2050],
      sun: 0xb8a8ff,
      floor: ["#1f1936", "#1b162f", "#262040", "#171228", "#2d264c"],
      specks: ["#54448c", "#352a5c"],
      stones: { color: 0x2c2446, shape: "shard" },
    },
    scenery: {
      kinds: [
        {
          models: [...range("Willow_Dead", 5), ...range("DeadTree", 10)],
          density: 9,
          height: [3.4, 6],
          spacing: 4,
        },
        { models: range("Rock", 7), density: 10, height: [0.6, 1.5], spacing: 1.6, tilt: 0.6 },
      ],
      grade: { desaturate: 0.95, tint: [0.62, 0.5, 1.3] },
      clearRadius: 5,
    },
  },
};

export const RIFT_IDS = Object.keys(RIFTS) as RiftId[];

/** 小人國: the enemies of the hour, at a fraction of their size. */
export const LILLIPUT = {
  size: 0.4,
  /** They stand closer together than the big ones, by this much, and walk so much slower. */
  girth: 0.52,
  pace: 0.7,
  /** So many of them, this near and this far (m); whoever is left behind by more than `lost` is gone. */
  crowd: 270,
  near: 5,
  far: 14,
  lost: 18,
  /** Most who come up out of the ground in one step. */
  most: 14,
  /** Nearer than this they run from the hero. */
  panic: 3.4,
  /** The hero's feet: a step every so far (m), and what is flat after it (m). */
  stride: 0.9,
  foot: 1.3,
} as const;

/** 倒轉獵場: they run. */
export const HUNT = {
  /** Herds of so many, so many herds at a time, this near and this far (m). */
  herd: 5,
  herds: 6,
  near: 6,
  far: 11,
  lost: 21,
  /** They take fright this near to the hero (m), run so fast (m/s), so long (s), and then stop for breath. */
  sees: 7.5,
  speed: 4.1,
  breath: 2.6,
  rest: 1.3,
  winded: 0.25,
  /** The hero's hands (m). */
  reach: 1.35,
  /** Every so often one of gold: faster, and worth so many. */
  goldEvery: 6.5,
  gold: 4,
  goldSpeed: 4.7,
  goldSize: 1.35,
} as const;

/** 王的夢境: the battlefield's own master, whom nothing can hurt here. */
export const DREAM = {
  /** Where he stands at first (m), how fast he walks (m/s), and how much faster for every flame stolen. */
  off: 9.5,
  walk: 4.2,
  anger: 0.05,
  /** He strikes whoever is this near (m), for this share of the hero's life, and then stands still (s). */
  reach: 1.9,
  blow: 0.15,
  stands: 1.8,
  /** So many blows, and one is awake. */
  wakes: 3,
  /** 心火: so many at a time, this near and this far from the hero (m), and not nearer to him than `shy`. */
  flames: 3,
  near: 5,
  far: 10,
  shy: 5,
  hands: 1.2,
  lost: 17,
  /** Every so often he steps out of the dark ahead of the hero: seconds between, warning, how far, how wide (m). */
  leap: 6.2,
  warn: 1.2,
  ahead: 4.6,
  wide: 2.3,
  /** What every stolen flame takes off his life when he comes at last, and at most. */
  weakens: 0.02,
  most: 0.2,
} as const;
