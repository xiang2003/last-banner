import { ARENA, VOW_IDS, type Champion, type VowId } from "../content/arena";
import { HERO_IDS, type HeroId } from "../content/heroes";
import { WEAPONS, type WeaponId } from "../content/upgrades";
import type { RunReport } from "../game/Session";

/** The best a hero has done in the ring. */
export interface ArenaBest {
  /** The most rounds won, the fastest way through all of them (s; 0: not yet), and the most leaves that way. */
  rounds: number;
  seconds: number;
  leaves: number;
}

/** 鏡中擂台 as the save keeps it. */
export interface ArenaBook {
  runs: number;
  wins: number;
  best: Partial<Record<HeroId, ArenaBest>>;
  /** 自縛: what was taken on last time, and every vow that has been kept to the end once. */
  vows: VowId[];
  kept: VowId[];
  /** Who won last: he waits in the last round. */
  champion: Champion | null;
}

export const newArena = (): ArenaBook => ({
  runs: 0,
  wins: 0,
  best: {},
  vows: [],
  kept: [],
  champion: null,
});

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
const recordOf = (v: unknown) => ((typeof v === "object" && v) || {}) as Record<string, unknown>;
const among = <T extends string>(v: unknown, known: readonly T[]): T[] =>
  known.filter((id) => Array.isArray(v) && v.includes(id));

/** A champion as stored, if there can be such a one. */
function readChampion(data: unknown): Champion | null {
  const { hero, arms, held } = recordOf(data);
  const known = HERO_IDS.find((id) => id === hero);
  if (!known || !Array.isArray(arms)) return null;
  const carried = [...new Set(arms)].filter((id): id is WeaponId => typeof id === "string" && id in WEAPONS);
  return carried.length > 0 ? { hero: known, arms: carried.slice(0, 6), held: count(held) } : null;
}

/** Any stored value made into a valid book (a save from before there was a ring: an empty one). */
export function readArena(data: unknown): ArenaBook {
  const book = recordOf(data);
  const runs = count(book.runs);
  const best: ArenaBook["best"] = {};
  for (const [id, stored] of Object.entries(recordOf(book.best))) {
    const hero = HERO_IDS.find((known) => known === id);
    if (!hero) continue;
    const { rounds, seconds, leaves } = recordOf(stored);
    best[hero] = {
      rounds: Math.min(ARENA.rounds, count(rounds)),
      seconds: count(seconds),
      leaves: Math.min(VOW_IDS.length, count(leaves)),
    };
  }
  return {
    runs,
    wins: Math.min(runs, count(book.wins)),
    best,
    vows: among(book.vows, VOW_IDS),
    kept: among(book.kept, VOW_IDS),
    champion: readChampion(book.champion),
  };
}

/** How a run in the ring went, next to what had been done before it. */
export interface ArenaOutcome {
  rounds: number;
  won: boolean;
  /** 桂葉 won by it. */
  leaves: number;
  /** The hero's best before (null: never been there). */
  before: ArenaBest | null;
  /** Whom it beat, or fell to, in the last round (null: it did not come so far, or it was the hero's own reflection). */
  champion: Champion | null;
  challenged: boolean;
}

/** Book a run that was one (undefined: it was not). */
export function bookArena(book: ArenaBook, { arena, won, hero }: RunReport): ArenaOutcome | undefined {
  if (!arena) return undefined;
  const { rounds, challenged, arms } = arena;
  const { champion } = book;
  const before = book.best[hero] ?? null;
  const leaves = won ? arena.vows.length : 0;
  const seconds = Math.max(1, Math.round(arena.seconds));
  book.runs++;
  const was = before ?? { rounds: 0, seconds: 0, leaves: 0 };
  book.best[hero] = {
    rounds: Math.max(was.rounds, rounds),
    seconds: won && (was.seconds === 0 || seconds < was.seconds) ? seconds : was.seconds,
    leaves: Math.max(was.leaves, leaves),
  };
  if (won) {
    book.wins++;
    book.kept = VOW_IDS.filter((id) => book.kept.includes(id) || arena.vows.includes(id));
    book.champion = { hero, arms: [...arms], held: 0 };
  } else if (challenged && champion) book.champion = { ...champion, held: champion.held + 1 };
  return { rounds, won, leaves, before, champion, challenged };
}
