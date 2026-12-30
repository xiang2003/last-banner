import type { EnemyId } from "./enemies";

/**
 * 群魔賽跑: five of those the player has met run against one another down the track beside the tent. Each has
 * a pace and one habit of their own; how a race goes is in game/den/race.ts. Metres and seconds.
 */
export const RACE = {
  runners: 5,
  length: 38,
  /** How far apart the lanes are (m). */
  lane: 1.15,
  /** How much one is better or worse on the day than usual (the share of their pace, at most). */
  form: 0.03,
  /** How far off that they may turn out to be, which nobody can see (the share of their pace, at most). */
  luck: 0.17,
  /** From this many shares above or below their usual pace on, it can be seen on them before the start. */
  shows: 0.013,
  /** How much the pace goes up and down on the way. */
  wavers: 0.13,
  /** From here on (share of the way) the last stretch begins. */
  stretch: 0.66,
  /** Whoever a bone is thrown to gnaws it as they run: so many times as fast for so long. */
  bone: { seconds: 1, mul: 0.86 },
  /** What the house keeps of every bet, and the lowest and highest odds it gives. */
  edge: 0.08,
  odds: { from: 1.3, to: 25 },
} as const;

export type HabitId =
  | "steady"
  | "dash"
  | "dig"
  | "blink"
  | "soar"
  | "boom"
  | "shove"
  | "wail"
  | "hex"
  | "crumble"
  | "nap"
  | "late"
  | "flee";

export interface Habit {
  name: string;
  text: string;
  /** It happens about once in so many seconds (0: it is no single thing). */
  every: number;
  /** To themselves: they stand still for so long, … */
  stops?: number;
  /** …run so many times as fast for so long, … */
  runs?: { seconds: number; mul: number };
  /** …or are so many metres further within so many seconds. */
  leaps?: { seconds: number; metres: number };
  /** Nobody can do anything to them meanwhile (steady: ever). */
  safe?: true;
  /** To others: those beside them, everybody ahead, or whoever leads. */
  others?: { who: "beside" | "ahead" | "leader"; stops?: number; slows?: { seconds: number; mul: number } };
}

export const HABITS: Readonly<Record<HabitId, Habit>> = {
  steady: { name: "穩如山", text: "一步一步走，誰也絆不倒", every: 0, safe: true },
  dash: { name: "衝刺", text: "不時猛衝一段", every: 5, runs: { seconds: 1.2, mul: 1.7 } },
  dig: {
    name: "鑽地",
    text: "鑽進土裡，從前面冒出來",
    every: 6,
    leaps: { seconds: 0.9, metres: 3 },
    safe: true,
  },
  blink: { name: "隱身", text: "眨個眼就到了前面", every: 6, leaps: { seconds: 0.3, metres: 1.5 } },
  soar: { name: "騰空", text: "飛起來跑一段", every: 7, runs: { seconds: 1.6, mul: 1.6 }, safe: true },
  boom: {
    name: "自爆",
    text: "把自己炸到前面，旁邊的人倒楣",
    every: 7,
    leaps: { seconds: 0.35, metres: 1.8 },
    others: { who: "beside", stops: 0.7 },
  },
  shove: { name: "撞人", text: "把旁邊的人撞倒", every: 5, others: { who: "beside", stops: 0.9 } },
  wail: {
    name: "哭嚎",
    text: "哭得前面的人跑不動",
    every: 6,
    others: { who: "ahead", slows: { seconds: 1.2, mul: 0.6 } },
  },
  hex: { name: "下咒", text: "誰領先就咒誰", every: 7, others: { who: "leader", stops: 1.1 } },
  crumble: { name: "散架", text: "跑得快，但會散成一地骨頭", every: 6, stops: 1.1 },
  nap: { name: "打瞌睡", text: "腳程第一，跑到一半會睡著", every: 7, stops: 1.6 },
  late: { name: "後勁", text: "前面慢慢跑，最後一段發力", every: 0 },
  flee: { name: "逃命", text: "落後越多跑得越快", every: 0 },
};

/** What 後勁 and 逃命 come to: so many times as fast on the last stretch, and per metre behind the first. */
export const LATE = 1.3;
export const FLEE = { perMetre: 0.055, most: 0.34 } as const;

export interface Racer {
  id: EnemyId;
  /** m/s on an ordinary day. */
  pace: number;
  habit: HabitId;
  /** How big they run (1: as on the battlefield); the giants would not fit into a lane. */
  size?: number;
}

export const RACERS: readonly Racer[] = [
  { id: "skeleton", pace: 3.3, habit: "crumble" },
  { id: "gravedigger", pace: 2.75, habit: "dig" },
  { id: "mourner", pace: 2.68, habit: "wail" },
  { id: "boneRider", pace: 2.47, habit: "dash", size: 0.85 },
  { id: "boneGolem", pace: 2.71, habit: "shove", size: 0.72 },
  { id: "necromancer", pace: 2.71, habit: "hex" },
  { id: "deathKnight", pace: 2.62, habit: "late", size: 0.78 },
  { id: "imp", pace: 2.65, habit: "boom", size: 1.1 },
  { id: "nightmareRider", pace: 2.51, habit: "dash", size: 0.85 },
  { id: "magmaColossus", pace: 2.7, habit: "steady", size: 0.7 },
  { id: "reedGatherer", pace: 3.33, habit: "nap", size: 1.1 },
  { id: "chameleonShaman", pace: 2.72, habit: "blink" },
  { id: "runnerRider", pace: 2.45, habit: "dash", size: 0.85 },
  { id: "swampBulwark", pace: 2.73, habit: "steady", size: 0.72 },
  { id: "pegasusKnight", pace: 2.54, habit: "soar", size: 0.8 },
  { id: "marbleColossus", pace: 2.71, habit: "steady", size: 0.7 },
  { id: "peasant", pace: 2.71, habit: "flee", size: 1.1 },
  { id: "royalKnight", pace: 2.62, habit: "late", size: 0.85 },
  { id: "armoredGiant", pace: 2.75, habit: "shove", size: 0.72 },
  { id: "ogreMercenary", pace: 3.38, habit: "nap", size: 0.72 },
  { id: "stagRider", pace: 2.48, habit: "dash", size: 0.85 },
  { id: "leafSeer", pace: 2.72, habit: "blink" },
  { id: "dwarfMiner", pace: 2.72, habit: "dig" },
  { id: "boarRider", pace: 2.75, habit: "shove", size: 0.85 },
  { id: "ramRider", pace: 2.66, habit: "boom", size: 0.85 },
];
