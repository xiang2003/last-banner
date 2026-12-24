import { NO_CURSES, type CurseEffects } from "./endless";

/** What a stage's rank does to the run, on top of the stage itself. */
export interface RankEffects extends CurseEffects {
  /** Every blow and burn on the hero. */
  hurtMul: number;
}

/** What a rank above the fifth does: not a number but a rule (game/BlackBanner). */
export type RankRule = "guards" | "skies" | "restless" | "fury" | "court";

interface Rank {
  name: string;
  /** What this rank adds to the ones below it. */
  text: string;
  effect: Partial<RankEffects>;
  rule?: RankRule;
}

/** The numbers of those rules. */
export const BLACK = {
  /** With every one of them the enemies have so many times the HP, and their blows so many times the force. */
  harder: 1.04,
  /** So many guards, of the toughest kind that comes at the time but `hp` times as hard to kill, so far from
   * the one they guard (m). While one of them is within `reach`, only this share of a blow gets `through`. */
  guards: { count: 4, hp: 4, at: 1.9, reach: 9, through: 0.1 },
  /** When the omens of a run's ten minutes begin (instead of OMEN.at). */
  skies: [75, 150, 225, 315, 385, 525],
  /** Every so often (s) up to `most` of those who fell around the hero (m) stand up once more, as shades: with
   * a share of the HP they would have now, faster, and with nothing left to give. */
  restless: { every: 5, radius: 12, most: 10, hp: 1, speed: 1.3 },
  /** Under this share of their HP they strike and walk faster. */
  fury: { below: 0.6, pace: 1.6, speed: 1.35, ring: 3 },
  /** Those who come back with their master have this share of the HP they would have now. */
  court: { hp: 0.8 },
} as const;

/**
 * Banner ranks (戰旗階級): harder replays of a stage already won. Each rank keeps everything the
 * ranks below it do and adds one thing; winning one opens the next on that stage. They hold in endless
 * mode too, under its curses: there the fall of the stage's master passes the rank.
 */
export const RANKS: readonly Rank[] = [
  { name: "一階", text: "英雄受到的傷害 +25%", effect: { hurtMul: 1.25 } },
  { name: "二階", text: "敵人生命 +15%", effect: { hpMul: 1.15 } },
  { name: "三階", text: "敵人移動 +6%、湧出 +10%", effect: { speedMul: 1.06, rateMul: 1.1 } },
  { name: "四階", text: "英雄受到的治療與回復 −30%", effect: { healMul: 0.7 } },
  { name: "五階", text: "受到的傷害再 +45%、敵人生命再 +15%", effect: { hurtMul: 1.45, hpMul: 1.15 } },
  { name: "六階", text: "精英帶四名護衛，要先打倒護衛", effect: {}, rule: "guards" },
  { name: "七階", text: "天降異象加倍，一局六次", effect: {}, rule: "skies" },
  { name: "八階", text: "倒下的敵人化作亡魂再站起來", effect: {}, rule: "restless" },
  { name: "九階", text: "精英與首領受傷後狂暴", effect: {}, rule: "fury" },
  { name: "十階", text: "首領到場時，精英全部回來助陣", effect: {}, rule: "court" },
];

export const MAX_RANK = RANKS.length;
/** The ranks up to this one change numbers, those above it (黑旗) the rules. */
export const PLAIN_RANKS = 5;

/** How much stronger the enemies are for the black ones among the ranks up to `rank` (1: there are none). */
export function blackShare(rank: number): number {
  return BLACK.harder ** Math.max(0, rank - PLAIN_RANKS);
}

/** The rules that hold at `rank`. */
export function rankRules(rank: number): ReadonlySet<RankRule> {
  return new Set(RANKS.slice(0, rank).flatMap(({ rule }) => (rule ? [rule] : [])));
}

/** Merit bonus per rank, as a share of the run's merit. */
export const RANK_MERIT = 0.2;

/** How a rank reads in a run's summary: "戰旗二階". */
export function rankName(rank: number): string {
  return `戰旗${RANKS[rank - 1].name}`;
}

export const NO_RANK: Readonly<RankEffects> = { ...NO_CURSES, hurtMul: 1 };

/** Everything ranks 1…`rank` do together (0: nothing). */
export function rankEffects(rank: number): RankEffects {
  const total: RankEffects = { ...NO_RANK };
  for (const { effect } of RANKS.slice(0, rank)) {
    for (const key of Object.keys(effect) as (keyof RankEffects)[]) total[key] *= effect[key]!;
  }
  const harder = blackShare(rank);
  total.hpMul *= harder;
  total.hurtMul *= harder;
  return total;
}
