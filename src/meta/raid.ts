import { HERO_IDS, heroDef, type HeroId } from "../content/heroes";
import { RAID, RAID_GRADES, type RaidCard } from "../content/raid";
import { UNLOCK_IDS } from "../content/armory";
import { campOf } from "../game/camp/growth";
import type { RaidRecord } from "../game/raid/Raid";
import type { RunReport } from "../game/Session";
import type { Rng } from "../util/rng";
import type { SaveData } from "./Progress";
import { drawLands } from "./sand";

/** 夜襲營地 as the save keeps it. */
export interface RaidBook {
  runs: number;
  wins: number;
  /** How often the fire burned at daybreak at each grade, and the most stars (`starsOf`) it was worth. */
  won: number[];
  best: number[];
  /** The grade picked last. */
  grade: number;
  /** The day 戰功 was earned here last, and the stars it was earned for that day, by grade. */
  day: string;
  paid: number[];
}

const none = () => RAID_GRADES.map(() => 0);

export const newRaid = (): RaidBook => ({
  runs: 0,
  wins: 0,
  won: none(),
  best: none(),
  grade: 0,
  day: "",
  paid: none(),
});

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
/** One number for each grade, none of them above `most`. */
const listOf = (v: unknown, most = Infinity): number[] => {
  const list: unknown[] = Array.isArray(v) ? v : [];
  return RAID_GRADES.map((_, k) => Math.min(most, count(list[k])));
};
/** The most stars there are. */
export const STARS = 3;

/** Any stored value made into a valid book (a save from before they found the camp: an empty one). */
export function readRaid(data: unknown): RaidBook {
  const book = ((typeof data === "object" && data) || {}) as Record<string, unknown>;
  const won = listOf(book.won);
  const wins = won.reduce((sum, n) => sum + n, 0);
  const read: RaidBook = {
    runs: Math.max(wins, count(book.runs)),
    wins,
    won,
    // (Whoever has won has a star, and nobody else.)
    best: listOf(book.best, STARS).map((stars, k) => (won[k] > 0 ? Math.max(1, stars) : 0)),
    grade: 0,
    day: typeof book.day === "string" ? book.day.slice(0, 10) : "",
    paid: listOf(book.paid, STARS),
  };
  read.grade = Math.min(nightsOpen(read) - 1, count(book.grade));
  return read;
}

/** So many of the grades may be picked: the next one once the one before it has been won. */
export function nightsOpen({ won }: Pick<RaidBook, "won">): number {
  let open = 1;
  while (open < won.length && won[open - 1] > 0) open++;
  return open;
}

/** The fire burned at daybreak: a star; half of the places still stood: two; all of them: three. */
export function starsOf({ won, stood, posts }: Pick<RaidRecord, "won" | "stood" | "posts">): number {
  if (!won) return 0;
  return stood.length >= posts ? STARS : stood.length * 2 >= posts ? 2 : 1;
}

/** What so many stars are worth (戰功). */
export const nightWorth = (grade: number, stars: number): number =>
  Math.round(RAID_GRADES[grade].merit * [0, 0.5, 0.75, 1][stars]);

/** How far something has come that is there in steps: 1, 2 or 3. */
const level = (n: number, second: number, third: number): number => (n >= third ? 3 : n >= second ? 2 : 1);

/** How far every place of the camp has come, by what the player has made of it. */
export function postsOf(save: SaveData): RaidCard["posts"] {
  const camp = campOf(save);
  const { banner, own } = save.heraldry;
  return {
    records: level(camp.flags.length, 4, 6),
    armory: level(camp.rack, 3, 5),
    stable: level(camp.giants.length, 2, 5),
    smithy: level(camp.forge, 2, 3),
    unlocks: level(save.unlocked.length / UNLOCK_IDS.length, 1 / 3, 2 / 3),
    codex: level(camp.books, 3, 5),
    // (Before the masked man comes his place is empty.)
    ...(camp.den > 0 && { den: level(camp.den, 2, 3) }),
    banner: level(Object.keys(own).length + (banner ? 1 : 0), 1, 3),
  };
}

/** The night as it will be: whose people come, and who of the camp is there. */
export function layCard(save: SaveData, hero: HeroId, rng: Rng): RaidCard {
  const joined = HERO_IDS.filter((id) => {
    const { unlock } = heroDef(id);
    return !unlock || save.unlocked.includes(unlock);
  });
  return {
    grade: save.raid.grade,
    lands: drawLands(save.cleared, rng),
    guards: joined.filter((id) => id !== hero),
    posts: postsOf(save),
  };
}

/** Whether they have found the camp. */
export const campFound = ({ cleared }: Pick<SaveData, "cleared">): boolean =>
  cleared.length >= RAID.opensAfter;

/** How a night went, next to what had been done before it. */
export interface RaidOutcome {
  night: RaidRecord;
  stars: number;
  /** The most stars there had been at this grade. */
  before: number;
  /** A grade that can be picked from now on, if it is this night that has opened it. */
  opens: number | null;
  /** 戰功 it brings (0: none, or as much has been earned today already). */
  merit: number;
  /** It would have brought some, but not a second time on one day. */
  paid: boolean;
}

/** Book a run that was one (undefined: it was not); `day`: today. */
export function bookRaid(
  book: RaidBook,
  { raid: night }: Pick<RunReport, "raid">,
  day: string,
): RaidOutcome | undefined {
  if (!night) return undefined;
  const { grade, won } = night;
  const stars = starsOf(night);
  const open = nightsOpen(book);
  const before = book.best[grade];
  book.runs++;
  if (won) {
    book.wins++;
    book.won[grade]++;
    book.best[grade] = Math.max(before, stars);
  }
  if (book.day !== day) {
    book.day = day;
    book.paid = none();
  }
  const had = book.paid[grade];
  const merit = Math.max(0, nightWorth(grade, stars) - nightWorth(grade, had));
  book.paid[grade] = Math.max(had, stars);
  const opened = nightsOpen(book);
  return {
    night,
    stars,
    before,
    opens: opened > open ? opened - 1 : null,
    merit,
    paid: merit === 0 && stars > 0 && had > 0,
  };
}
