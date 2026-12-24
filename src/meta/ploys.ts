import { BAG_IDS, PLOY_IDS, type BagId, type PloyId } from "../content/ploys";
import type { RunReport } from "../game/Session";

/** How often a stratagem was played against the player, and how often seen through. */
export interface PloyTally {
  times: number;
  seen: number;
}

/** 三十六計 as the save keeps them. */
export interface PloyBook {
  played: Partial<Record<PloyId, PloyTally>>;
  /** 錦囊 opened at least once. */
  bags: BagId[];
}

export const newPloys = (): PloyBook => ({ played: {}, bags: [] });

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
const fields = (v: unknown) => ((typeof v === "object" && v) || {}) as Record<string, unknown>;

/** Any stored value made into a valid book (a save from before the strategist: an empty one). */
export function readPloys(data: unknown): PloyBook {
  const book = newPloys();
  const { played, bags } = fields(data);
  for (const id of PLOY_IDS) {
    const { times, seen } = fields(fields(played)[id]);
    if (count(times) > 0)
      book.played[id] = { times: count(times), seen: Math.min(count(times), count(seen)) };
  }
  if (Array.isArray(bags)) book.bags = BAG_IDS.filter((id) => bags.includes(id));
  return book;
}

/** Book what the strategist did in a run, and the bags that opened. */
export function bookPloys(book: PloyBook, { ploys = [], bags = [] }: RunReport): void {
  for (const { id, outcome } of ploys) {
    const { times, seen } = book.played[id] ?? { times: 0, seen: 0 };
    book.played[id] = { times: times + 1, seen: seen + Number(outcome === "seen") };
  }
  book.bags = BAG_IDS.filter((id) => book.bags.includes(id) || bags.includes(id));
}
