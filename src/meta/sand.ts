import { HERO_IDS, type HeroId } from "../content/heroes";
import { SAND, SAND_GRADES, type SandCard } from "../content/sand";
import { STAGE_IDS, type StageId } from "../content/stages";
import type { SandRecord } from "../game/sand/SandTable";
import type { RunReport } from "../game/Session";
import { shuffled, type Rng } from "../util/rng";

/** 沙盤推演 as the save keeps it. */
export interface SandBook {
  runs: number;
  wins: number;
  /** How often a table of each grade was won. */
  won: number[];
  /** The most formations each hero has broken at a table of each grade. */
  far: Partial<Record<HeroId, number[]>>;
  /** The grade picked last. */
  grade: number;
  /** The day 戰功 was earned here last, and the formations it was earned for that day, by grade. */
  day: string;
  paid: number[];
}

const none = () => SAND_GRADES.map(() => 0);

export const newSand = (): SandBook => ({
  runs: 0,
  wins: 0,
  won: none(),
  far: {},
  grade: 0,
  day: "",
  paid: none(),
});

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
const recordOf = (v: unknown) => ((typeof v === "object" && v) || {}) as Record<string, unknown>;
/** One number for each grade, none of them above `most`. */
const listOf = (v: unknown, most = Infinity): number[] => {
  const list: unknown[] = Array.isArray(v) ? v : [];
  return SAND_GRADES.map((_, k) => Math.min(most, count(list[k])));
};

/** Any stored value made into a valid book (a save from before there was a table: an empty one). */
export function readSand(data: unknown): SandBook {
  const book = recordOf(data);
  const won = listOf(book.won);
  const wins = won.reduce((sum, n) => sum + n, 0);
  const far: SandBook["far"] = {};
  for (const [id, stored] of Object.entries(recordOf(book.far))) {
    const hero = HERO_IDS.find((known) => known === id);
    const list = listOf(stored, SAND.waves);
    if (hero && list.some((n) => n > 0)) far[hero] = list;
  }
  const read: SandBook = {
    runs: Math.max(wins, count(book.runs)),
    wins,
    won,
    far,
    grade: 0,
    day: typeof book.day === "string" ? book.day.slice(0, 10) : "",
    paid: listOf(book.paid, SAND.waves),
  };
  read.grade = Math.min(gradesOpen(read) - 1, count(book.grade));
  return read;
}

/** So many of the grades may be picked: the next one once the one before it has been won. */
export function gradesOpen({ won }: Pick<SandBook, "won">): number {
  let open = 1;
  while (open < won.length && won[open - 1] > 0) open++;
  return open;
}

/** Whose people will stand on the table: lands one has won, each of them once as long as there are enough. */
export function drawLands(cleared: readonly StageId[], rng: Rng): SandCard["lands"] {
  const known = cleared.length > 0 ? cleared : [STAGE_IDS[0]];
  const drawn = shuffled(known, rng);
  const at = (k: number) => drawn[k % drawn.length];
  return [at(0), at(1), at(2)];
}

/** How a table went, next to what had been done before it. */
export interface SandOutcome {
  table: SandRecord;
  won: boolean;
  /** The most formations this hero had broken at such a table before. */
  before: number;
  /** A grade that can be picked from now on, if it is this table that has opened it. */
  opens: number | null;
  /** 戰功 it brings (0: none, or as much has been earned today already). */
  merit: number;
  /** It would have brought some, but not a second time on one day. */
  paid: boolean;
}

/** What `broken` formations of a table are worth: half of it goes by them, half for all ten. */
export function worthOf(grade: number, broken: number): number {
  const { merit } = SAND_GRADES[grade];
  const all = broken >= SAND.waves ? merit / 2 : 0;
  return Math.round((merit / 2) * (broken / SAND.waves) + all);
}

/** Book a run that was one (undefined: it was not); `day`: today. */
export function bookSand(
  book: SandBook,
  { sand: table, hero }: RunReport,
  day: string,
): SandOutcome | undefined {
  if (!table) return undefined;
  const { grade, broken } = table;
  const won = broken >= SAND.waves;
  const open = gradesOpen(book);
  book.runs++;
  if (won) {
    book.wins++;
    book.won[grade]++;
  }
  const before = book.far[hero]?.[grade] ?? 0;
  if (broken > before) {
    const far = book.far[hero] ?? none();
    far[grade] = broken;
    book.far[hero] = far;
  }
  if (book.day !== day) {
    book.day = day;
    book.paid = none();
  }
  const had = book.paid[grade];
  const merit = Math.max(0, worthOf(grade, broken) - worthOf(grade, had));
  book.paid[grade] = Math.max(had, broken);
  const opened = gradesOpen(book);
  const opens = opened > open ? opened - 1 : null;
  return { table, won, before, opens, merit, paid: merit === 0 && had > 0 };
}
