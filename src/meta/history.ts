import { inWords } from "../content/chronicle";
import { ENEMIES, ENEMY_IDS, type EnemyId } from "../content/enemies";
import { HERO_IDS, type HeroId } from "../content/heroes";
import { STAGE_IDS, type StageId } from "../content/stages";
import type { RunReport } from "../game/Session";
import type { Store } from "./Progress";

/**
 * 戰史: a line for every run that was fought, for the wall in the camp. It is kept beside the save and not in
 * it: should it be lost, or be too much for the browser, nothing else is.
 */

const WAYS = ["field", "endless", "daily", "march", "arena", "throne", "tale", "sand", "raid"] as const;
/** How a run was fought. */
export type Way = (typeof WAYS)[number];
const FATES = ["won", "lost", "home"] as const;
/** How it ended: it was won, the hero fell, or they walked away. */
export type Fate = (typeof FATES)[number];

export interface Line {
  /** When it was over (ms since 1970). */
  at: number;
  way: Way;
  fate: Fate;
  /** Who fought (from the throne: whom one fought against). */
  hero: HeroId;
  stage: StageId;
  /** The banner rank it was fought at. */
  rank: number;
  seconds: number;
  level: number;
  kills: number;
  merit: number;
  /** Who struck the hero down (null: nobody, or nobody knows). */
  slayer: EnemyId | null;
}

const KEY = "last-banner-history";
const VERSION = 1;
/** So many lines are kept; the oldest fade. */
export const KEPT = 400;

const HEROES: ReadonlySet<unknown> = new Set(HERO_IDS);
const LANDS: ReadonlySet<unknown> = new Set(STAGE_IDS);
const ENEMY_NAMES: ReadonlySet<unknown> = new Set(ENEMY_IDS);

const pack = (l: Line) => [
  l.at,
  WAYS.indexOf(l.way),
  FATES.indexOf(l.fate),
  l.hero,
  l.stage,
  l.rank,
  Math.round(l.seconds),
  l.level,
  l.kills,
  l.merit,
  l.slayer ?? 0,
];

/** A line as it was written; null if it makes no sense. */
function unpack(raw: unknown): Line | null {
  if (!Array.isArray(raw)) return null;
  const [at, way, fate, hero, stage, rank, seconds, level, kills, merit, slayer] = raw as unknown[];
  const counts = [at, way, fate, rank, seconds, level, kills, merit];
  if (!counts.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0)) return null;
  if (!HEROES.has(hero) || !LANDS.has(stage)) return null;
  const known = { way: WAYS[way as number], fate: FATES[fate as number] };
  if (!known.way || !known.fate) return null;
  const who = ENEMY_NAMES.has(slayer) ? slayer : null;
  return { at, ...known, hero, stage, rank, seconds, level, kills, merit, slayer: who } as Line;
}

function wayOf({ throne, arena, march, daily, endless, tale, sand, raid }: RunReport): Way {
  if (throne) return "throne";
  if (sand) return "sand";
  if (raid) return "raid";
  if (tale) return "tale";
  if (arena) return "arena";
  if (march) return "march";
  if (daily !== null) return "daily";
  return endless ? "endless" : "field";
}

/** What is written of a run that has brought `merit`. */
export function lineOf(report: RunReport, merit: number, at: number): Line {
  const { hero, stage, rank, seconds, level, kills, won, retreated, fieldTaken, endless } = report;
  // (An endless run is never won, but its battlefield can be.)
  const taken = won || (endless && fieldTaken === true);
  const fell = !taken && !retreated;
  const slayer = fell ? (report.rival?.slayer?.enemy ?? null) : null;
  const fate: Fate = taken ? "won" : fell ? "lost" : "home";
  return { at, way: wayOf(report), fate, hero, stage, rank, seconds, level, kills, merit, slayer };
}

export class History {
  /** The oldest first. */
  readonly lines: Line[] = [];
  /** Runs that are not on the wall: from before there was one, or faded. */
  early: number;

  /** `fought`: runs there have been so far, for a wall nothing is written on yet. */
  constructor(
    private store: Store | undefined,
    fought = 0,
  ) {
    this.early = fought;
    try {
      const book = JSON.parse(store?.getItem(KEY) ?? "null") as Record<string, unknown> | null;
      if (typeof book?.v !== "number") return;
      // (Written by a newer version: it is left alone.)
      if (book.v > VERSION) this.store = undefined;
      if (Array.isArray(book.runs)) this.lines.push(...book.runs.map(unpack).filter((l) => l !== null));
      if (typeof book.early === "number" && book.early >= 0) this.early = Math.floor(book.early);
    } catch {
      // Unreadable: the wall is bare.
    }
  }

  /** A run is over and has brought `merit`. */
  book(report: RunReport, merit: number, at = Date.now()): void {
    const { lines } = this;
    lines.push(lineOf(report, merit, at));
    this.early += lines.splice(0, Math.max(0, lines.length - KEPT)).length;
    try {
      this.store?.setItem(KEY, JSON.stringify({ v: VERSION, early: this.early, runs: lines.map(pack) }));
    } catch {
      // No room for it: it holds until the page is closed.
    }
  }
}

/** What the lines tell together: who went out, and before whom they fell; whoever did most often first. */
export function tally(lines: readonly Line[]): {
  heroes: { id: HeroId; runs: number; won: number }[];
  slayers: { id: EnemyId; times: number }[];
} {
  const heroes = new Map<HeroId, { id: HeroId; runs: number; won: number }>();
  const slayers = new Map<EnemyId, { id: EnemyId; times: number }>();
  for (const { way, hero: id, fate, slayer } of lines) {
    // (From the throne one fights against them.)
    if (way !== "throne") {
      const of = heroes.get(id) ?? { id, runs: 0, won: 0 };
      of.runs++;
      if (fate === "won") of.won++;
      heroes.set(id, of);
    }
    if (!slayer) continue;
    const by = slayers.get(slayer) ?? { id: slayer, times: 0 };
    by.times++;
    slayers.set(slayer, by);
  }
  return {
    heroes: [...heroes.values()].toSorted((a, b) => b.runs - a.runs || b.won - a.won),
    slayers: [...slayers.values()].toSorted((a, b) => b.times - a.times),
  };
}

/** The whole war in a sentence or two. */
export function epic(lines: readonly Line[]): string {
  if (lines.length === 0) return "";
  const won = lines.filter(({ fate }) => fate === "won").length;
  const [worst] = tally(lines).slayers;
  const longest = Math.max(...lines.map(({ seconds }) => seconds));
  const minutes = Math.floor(longest / 60);
  return [
    `${inWords(lines.length)}戰，${won > 0 ? `${inWords(won)}勝` : "還沒有勝過"}。`,
    worst && worst.times > 1 ? `最常倒在${ENEMIES[worst.id].name}面前。` : "",
    minutes > 0 ? `最長的一仗打了${inWords(minutes)}分鐘。` : "",
  ].join("");
}
