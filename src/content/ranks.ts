import { NO_CURSES, type CurseEffects } from "./endless";

/** What a stage's rank does to the run, on top of the stage itself. */
export interface RankEffects extends CurseEffects {
  /** Every blow and burn on the hero. */
  hurtMul: number;
}

interface Rank {
  name: string;
  /** What this rank adds to the ones below it. */
  text: string;
  effect: Partial<RankEffects>;
}

/**
 * Banner ranks (戰旗階級): harder replays of a stage already won. Each rank keeps everything the
 * ranks below it do and adds one thing; winning one opens the next on that stage. They hold in endless
 * mode too, under its curses: there the fall of the stage's master passes the rank.
 */
export const RANKS: readonly Rank[] = [
  { name: "一階", text: "英雄受到的傷害 +15%", effect: { hurtMul: 1.15 } },
  { name: "二階", text: "敵人生命 +15%", effect: { hpMul: 1.15 } },
  { name: "三階", text: "敵人移動 +6%、湧出 +10%", effect: { speedMul: 1.06, rateMul: 1.1 } },
  { name: "四階", text: "英雄受到的治療與回復 −30%", effect: { healMul: 0.7 } },
  { name: "五階", text: "受到的傷害再 +35%、敵人生命再 +15%", effect: { hurtMul: 1.35, hpMul: 1.15 } },
];

export const MAX_RANK = RANKS.length;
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
  return total;
}
