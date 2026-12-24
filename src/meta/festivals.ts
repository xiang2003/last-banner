import { FESTIVAL_IDS, type FestivalId } from "../content/festivals";

/** 時節 as a save keeps them. */
export interface Festivals {
  /** Kept in the camp at least once. */
  seen: FestivalId[];
  /** The first day of the one whose gift was taken last: once every time it comes round. */
  gifts: Partial<Record<FestivalId, string>>;
  /** Whose dress the camp keeps on ordinary days (null: none). */
  dress: FestivalId | null;
}

export const newFestivals = (): Festivals => ({ seen: [], gifts: {}, dress: null });

const DAY = /^\d{4}-\d\d-\d\d$/;

/** Reads any stored value into a valid one: whatever is malformed or unknown is left out. */
export function readFestivals(raw: unknown): Festivals {
  const festivals = newFestivals();
  if (typeof raw !== "object" || raw === null) return festivals;
  const { seen, gifts, dress } = raw as Partial<Record<keyof Festivals, unknown>>;
  if (Array.isArray(seen)) festivals.seen = FESTIVAL_IDS.filter((id) => seen.includes(id));
  if (typeof gifts === "object" && gifts !== null)
    for (const id of FESTIVAL_IDS) {
      const day = (gifts as Record<string, unknown>)[id];
      if (typeof day === "string" && DAY.test(day)) festivals.gifts[id] = day;
    }
  festivals.dress = festivals.seen.find((id) => id === dress) ?? null;
  return festivals;
}
