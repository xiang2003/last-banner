import { MARCH } from "../content/march";
import type { RunReport } from "../game/Session";

/** 遠征 as the save keeps it. */
export interface MarchBook {
  /** So many set out, so many came to the end, and the most stops one of them left behind. */
  runs: number;
  wins: number;
  best: number;
  /** Stops left behind on all of them together. */
  walked: number;
  /** It was picked last time (the stage select screen starts on it). */
  picked: boolean;
}

export const newMarches = (): MarchBook => ({ runs: 0, wins: 0, best: 0, walked: 0, picked: false });

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

/** Any stored value made into a valid book (a save from before there were marches: an empty one). */
export function readMarches(data: unknown): MarchBook {
  const book = ((typeof data === "object" && data) || {}) as Record<string, unknown>;
  const runs = count(book.runs);
  return {
    runs,
    wins: Math.min(runs, count(book.wins)),
    best: Math.min(MARCH.stops + 1, count(book.best)),
    walked: count(book.walked),
    picked: book.picked === true,
  };
}

/** How a march went, next to the best before it. */
export interface MarchOutcome {
  stops: number;
  best: number;
  won: boolean;
}

/** Book a run that was one (undefined: it was not). */
export function bookMarch(book: MarchBook, { march, won }: RunReport): MarchOutcome | undefined {
  if (!march) return undefined;
  const { best } = book;
  book.runs++;
  if (won) book.wins++;
  book.best = Math.max(best, march.stops);
  book.walked += march.stops;
  return { stops: march.stops, best, won };
}
