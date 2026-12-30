import { GRADES } from "../content/throne";
import { HERO_IDS, type HeroId } from "../content/heroes";
import { STAGE_IDS, type StageId } from "../content/stages";
import type { RunReport } from "../game/Session";
import type { ThroneRecord } from "../game/throne/Throne";

/** The best one has done against a hero: the highest 來頭 he had (its place in GRADES) and how fast he fell then (s). */
export interface ThroneBest {
  grade: number;
  seconds: number;
}

/** 換你當魔王 as the save keeps it. */
export interface ThroneBook {
  runs: number;
  wins: number;
  /** Heroes brought down, each at his best. */
  best: Partial<Record<HeroId, ThroneBest>>;
  /** What was picked last: how far the hero has come, and the land (null: the last one won). */
  grade: number;
  land: StageId | null;
  /** The day 戰功 was earned here last, and the grades it was earned with that day. */
  day: string;
  paid: number[];
}

export const newThrone = (): ThroneBook => ({
  runs: 0,
  wins: 0,
  best: {},
  grade: 0,
  land: null,
  day: "",
  paid: [],
});

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
const recordOf = (v: unknown) => ((typeof v === "object" && v) || {}) as Record<string, unknown>;
const gradeOf = (v: unknown): number => Math.min(GRADES.length - 1, count(v));

/** Any stored value made into a valid book (a save from before there was a throne: an empty one). */
export function readThrone(data: unknown): ThroneBook {
  const book = recordOf(data);
  const runs = count(book.runs);
  const best: ThroneBook["best"] = {};
  for (const [id, stored] of Object.entries(recordOf(book.best))) {
    const hero = HERO_IDS.find((known) => known === id);
    const { grade, seconds } = recordOf(stored);
    if (hero && count(seconds) > 0) best[hero] = { grade: gradeOf(grade), seconds: count(seconds) };
  }
  const paid = Array.isArray(book.paid) ? book.paid : [];
  return {
    runs,
    wins: Math.min(runs, count(book.wins)),
    best,
    grade: gradeOf(book.grade),
    land: STAGE_IDS.find((id) => id === book.land) ?? null,
    day: typeof book.day === "string" ? book.day.slice(0, 10) : "",
    paid: GRADES.flatMap((_, k) => (paid.includes(k) ? [k] : [])),
  };
}

/** How a night on the throne went, next to what had been done before it. */
export interface ThroneOutcome {
  night: ThroneRecord;
  /** The best against this hero before (null: he was never brought down). */
  before: ThroneBest | null;
  /** 戰功 it brings (0: none, or it has been earned today already). */
  merit: number;
  /** It would have brought some, but not a second time on one day. */
  paid: boolean;
}

/** Whether `a` is better than `b`: against somebody who had come farther, or faster. */
const betters = (a: ThroneBest, b: ThroneBest | null) =>
  b === null || a.grade > b.grade || (a.grade === b.grade && a.seconds < b.seconds);

/** Book a run that was one (undefined: it was not); `day`: today. */
export function bookThrone(
  book: ThroneBook,
  { throne: night, hero }: RunReport,
  day: string,
): ThroneOutcome | undefined {
  if (!night) return undefined;
  const before = book.best[hero] ?? null;
  book.runs++;
  if (!night.felled) return { night, before, merit: 0, paid: false };
  book.wins++;
  const now = { grade: night.grade, seconds: Math.max(1, Math.round(night.seconds)) };
  if (betters(now, before)) book.best[hero] = now;
  if (book.day !== day) {
    book.day = day;
    book.paid = [];
  }
  const paid = book.paid.includes(night.grade);
  if (!paid) book.paid.push(night.grade);
  return { night, before, merit: paid ? 0 : GRADES[night.grade].merit, paid };
}
