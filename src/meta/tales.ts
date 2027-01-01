import { HERO_IDS, type HeroId } from "../content/heroes";
import { TALE, TALES } from "../content/tales";
import type { RunReport } from "../game/Session";
import type { TaleRecord } from "../game/tale/Tale";

/** The best one has done in a story: its medals, and what was counted then. */
export interface TaleBest {
  medals: number;
  score: number;
}

/** 英雄外傳 as the save keeps it: how many were begun, and the best of every story that was brought to its end. */
export interface TaleBook {
  runs: number;
  best: Partial<Record<HeroId, TaleBest>>;
}

export const newTales = (): TaleBook => ({ runs: 0, best: {} });

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
const recordOf = (v: unknown) => ((typeof v === "object" && v) || {}) as Record<string, unknown>;

/** Any stored value made into a valid book (a save from before there were stories: an empty one). */
export function readTales(data: unknown): TaleBook {
  const book = recordOf(data);
  const stored = recordOf(book.best);
  const best: TaleBook["best"] = {};
  for (const id of HERO_IDS) {
    const { medals, score } = recordOf(stored[id]);
    if (count(medals) > 0)
      best[id] = { medals: Math.min(TALE.merit.length, count(medals)), score: count(score) };
  }
  return { runs: Math.max(count(book.runs), Object.keys(best).length), best };
}

/** How a story went, next to what had been done before it. */
export interface TaleOutcome {
  tale: TaleRecord;
  /** The best before (null: it had never been brought to its end). */
  before: TaleBest | null;
  /** 戰功 it brings. */
  merit: number;
}

/** Whether a score is better than another one in the story of `id`. */
export const outdoes = (id: HeroId, a: number, b: number): boolean => (TALES[id].fewer ? a < b : a > b);

/** Book a run that was one (undefined: it was not). */
export function bookTale(book: TaleBook, { tale }: RunReport): TaleOutcome | undefined {
  if (!tale) return undefined;
  book.runs++;
  const before = book.best[tale.id] ?? null;
  if (!tale.won) return { tale, before, merit: 0 };
  const had = before?.medals ?? 0;
  const fresh = TALE.merit.slice(had, tale.medals).reduce((sum, merit) => sum + merit, 0);
  const better = !before || outdoes(tale.id, tale.score, before.score);
  book.best[tale.id] = {
    medals: Math.max(had, tale.medals),
    score: better ? tale.score : before.score,
  };
  return { tale, before, merit: fresh > 0 ? fresh : TALE.again };
}
