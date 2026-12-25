import { readyIds } from "./coming";
import { ENEMIES, type EnemyId } from "./enemies";
import type { PixelArt } from "./icons";
import { BLADE_DANCER_CREED, BLADE_DANCER_GENERAL, BLADE_DANCER_MOVE } from "./lands/forest/bosses";
import {
  DEMOLITION_MASTER_CREED,
  DEMOLITION_MASTER_GENERAL,
  DEMOLITION_MASTER_MOVE,
} from "./lands/frost/bosses";
import { STORY_ARRIVALS } from "./stages";

/**
 * 降將: a stage's beaten mini-boss goes down on one knee and offers a choice: his treasure, or
 * himself. Whoever takes him into service has him at their side for the last battle, against the lord he
 * served until then. What he does is in game/generals, how it looks in render/GeneralView.
 */
export type GeneralId =
  | "deathKnight"
  | "abyssExecutioner"
  | "featheredChief"
  | "avenger"
  | "ogreMercenary"
  | "bladeDancer"
  | "demolitionMaster";

export const GENERAL = {
  /** Seconds he takes to go down on his knee, and then waits for an answer. */
  kneels: 0.9,
  waits: 18,
  /** Stand this near to him (m) for so long (s), and he is yours. */
  reach: 1.7,
  pledge: 1,
  /** His treasure lies this far to one side of him (m): taking it is the other answer. */
  aside: 3.3,
  /** The crowd keeps back from him while he waits: how far (m), how hard at first, how fast later (m/s). */
  awe: { radius: 4.2, shove: 8, drives: 7 },
  /** Seconds he takes to get up again. */
  rises: 0.6,
  /** He walks this much faster than the hero, and never goes farther from them than this (m). */
  pace: 1.3,
  leash: 6.5,
  /** Where he waits for work: this far behind the hero, and this far to the side (m). */
  behind: 0.9,
  aside2: 1.7,
  /** He looks for somebody to strike this far from the hero (m). */
  sight: 8.5,
  body: 0.8,
  /** Seconds from one blow to the next, from the swing to where it lands; every so many a great one. */
  every: 1.35,
  windup: 0.34,
  great: 4,
  /** What a blow of share 1 takes off, in what a common enemy has; elites and bosses take `big` of it. */
  damage: 1.25,
  big: 1.5,
  /** Against the lord he served: 宿怨. */
  grudge: 1.25,
  /** The sweep: how far (m), half of its arc (radians), and the push. */
  sweep: { reach: 2.7, half: 1.15, shove: 6 },
  /**
   * What he can take. His armour takes `off` from every blow, but at least this share of one comes through:
   * the stabs of the crowd hardly scratch him, his lord's blows do. Of the crowd's touch, `press` a second.
   */
  health: 520,
  armour: { off: 6.5, least: 0.15 },
  press: 0.35,
  regen: 5,
  /** Beaten down, he gets up again after so many seconds, longer every time, with this share of it. */
  down: { first: 12, more: 6, most: 60, share: 0.4 },
  /** Everyone taken into service before makes the next this much stronger, up to so many of them. */
  promoted: 0.25,
  ranks: 5,
} as const;

/**
 * 叫陣: a mini-boss of another battlefield calls the hero out, minutes before the field's own one comes.
 * The crowd makes a ring and watches; beaten in it, in time, he kneels like the others.
 */
export const DUEL = {
  /** When he comes (s into the run), how long ahead he is heard, and after when he no longer comes. */
  at: 200,
  lead: 4,
  latest: 300,
  /** Seconds to beat him in, and how wide the ring is (m). */
  seconds: 45,
  radius: 7,
  /** He steps in this far from the hero (m), who has the middle. */
  from: 4.8,
  /** This share of the HP `hpMul` would give him at that time, and of what his attacks do. */
  hp: 0.45,
  might: 0.65,
  /** Beaten in the ring, he leaves the hero this share of their max HP: the winner takes heart. */
  heal: 0.3,
  /** Outside the ring for so long (s), the hero has walked away; this much over the line is still in (m). */
  out: 3,
  edge: 0.5,
  /** The crowd is driven back this fast (m/s), and one of them cheers this often (s). */
  drives: 11,
  cheers: 0.3,
  /** Fewer come while the ring is closed; when it opens they are thrown back (m, push, seconds rooted). */
  crowd: 0.4,
  opens: { reach: 4, shove: 12, root: 0.7 },
} as const;

/** What their great moves do; shares are of `GENERAL.damage`. */
export const MOVES = {
  /** 幽冥衝鋒: rides so far (m) in so many seconds; the rift behind him bursts a moment later. */
  deathKnight: { damage: 1.5, far: 6.5, half: 1.25, air: 0.24, shove: 5, bursts: 0.5, rift: 1.4, root: 0.5 },
  /** 斷頭斬: leaps on the strongest in sight; more for whom the axe meets. */
  abyssExecutioner: {
    damage: 1.4,
    head: 3.2,
    sight: 8,
    air: 0.42,
    radius: 2.9,
    shove: 8,
    fire: 2.1,
    seconds: 3,
  },
  /** 羽刃迴旋: a ring of blades flies out, and back. */
  featheredChief: { damage: 1.05, far: 5.2, runs: 0.42, shove: 4, back: 1.05 },
  /** 天罰之劍: so many swords, one this often (s), on the strongest in sight. */
  avenger: { damage: 1.7, swords: 5, every: 0.11, sight: 9.5, radius: 1.5, shove: 3 },
  /** 三連踏: three stamps, each wider than the last. */
  ogreMercenary: {
    damage: 0.95,
    radii: [2.7, 3.8, 5.1],
    at: [0, 0.34, 0.74],
    roots: [0.4, 0.5, 0.9],
    shove: 5,
  },
  /** 五芒星舞: a star danced through the thick of them, line by line. */
  bladeDancer: BLADE_DANCER_MOVE,
  /** 連環炸藥: so many charges, one this often (s), into the thick of them. */
  demolitionMaster: DEMOLITION_MASTER_MOVE,
} as const;

/** What each of them brings besides his arm. */
export const CREEDS = {
  /** 亡者聽令: the fallen of the army are back this much sooner. */
  deathKnight: { recall: 0.7 },
  /** 處刑: whoever is near him with no more HP than this is put to death (never a boss). */
  abyssExecutioner: { below: 0.14, radius: 3.6, every: 0.2 },
  /** 羽毒: whoever he strikes takes more from everybody for so long (s). */
  featheredChief: { seconds: 3 },
  /** 以牙還牙: a hero who is hurt is avenged at once, this often at most (s). */
  avenger: { every: 2.5, radius: 3.6, damage: 1.2, shove: 8 },
  /** 戰利品: so much more experience from whoever he beats. */
  ogreMercenary: { loot: 0.6 },
  /** 不停的舞: her blows follow each other in this share of the time. */
  bladeDancer: BLADE_DANCER_CREED,
  /** 引信未熄: whoever he fells goes off a moment later. */
  demolitionMaster: DEMOLITION_MASTER_CREED,
} as const;

export interface GeneralDef {
  /** His great move. */
  move: string;
  moveText: string;
  /** What he brings besides. */
  creed: string;
  text: string;
  /** Whom he served, and what he has to say to him now. */
  lord: EnemyId;
  line: string;
}

export const GENERALS: Readonly<Record<GeneralId, GeneralDef>> = {
  deathKnight: {
    move: "幽冥衝鋒",
    moveText: "化作寒光衝過敵群，身後的裂縫隨即爆開",
    creed: "亡者聽令",
    text: "倒下的士兵提早三成歸隊",
    lord: "lichKing",
    line: "我的劍，不再為你揮動。",
  },
  abyssExecutioner: {
    move: "斷頭斬",
    moveText: "躍向最強的敵人一斧劈下，地面燃燒",
    creed: "處刑",
    text: "身邊快倒下的敵人直接處決",
    lord: "ashDuke",
    line: "這一次，輪到你低頭。",
  },
  featheredChief: {
    move: "羽刃迴旋",
    moveText: "一圈羽刃飛出去，再飛回來",
    creed: "羽毒",
    text: "他打中的敵人受到更多傷害",
    lord: "sunPriestess",
    line: "部族不再獻祭。",
  },
  avenger: {
    move: "天罰之劍",
    moveText: "五把光劍落在最強的敵人身上",
    creed: "以牙還牙",
    text: "英雄受傷時，他立刻以光還擊",
    lord: "archangel",
    line: "審判過我的人，也該受審判。",
  },
  ogreMercenary: {
    move: "三連踏",
    moveText: "連踏三步，一步比一步重，震住敵人",
    creed: "戰利品",
    text: "他擊倒的敵人給更多經驗",
    lord: "archmage",
    line: "他們付得比你多。",
  },
  bladeDancer: BLADE_DANCER_GENERAL,
  demolitionMaster: DEMOLITION_MASTER_GENERAL,
};

export const GENERAL_IDS: readonly GeneralId[] = readyIds("generals", GENERALS);
/** Those of the story's battlefields: on these, only they call the hero out. */
export const STORY_GENERALS: readonly GeneralId[] = GENERAL_IDS.filter((id) => STORY_ARRIVALS.has(id));

export const isGeneral = (id: EnemyId): id is GeneralId => id in GENERALS;

export const generalName = (id: GeneralId): string => ENEMIES[id].name;

/** A white flag: a general who waits off screen, and everything else about 降將. */
export const WHITE_FLAG: PixelArt = {
  rows: [
    ".kk..........",
    ".kbkkkk......",
    ".kbwwwwkkkk..",
    ".kbwwwwwwwwk.",
    ".kbwwwswwwwk.",
    ".kbwwwwwwwk..",
    ".kbwswwwwwwk.",
    ".kbwwwwwswwk.",
    ".kbkkkwwwwk..",
    ".kbk..kkkk...",
    ".kbk.........",
    ".kbk.........",
    ".kkk.........",
  ],
  palette: { k: 0x1a1420, b: 0xa06a34, w: 0xf6f2e6, s: 0xb8bccc },
};
