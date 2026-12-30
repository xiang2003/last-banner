import type { FactionId } from "../content/army";
import { DOLL_IDS, type DollId } from "../content/claw";
import { rollAffixes } from "../content/affixes";
import {
  chestQuality,
  DEN,
  DEN_TOP,
  inMaterials,
  PRIZES,
  TABLES,
  type Prize,
  type TableId,
} from "../content/den";
import { GEAR_IDS, type WornGear } from "../content/gear";
import type { Rng } from "../util/rng";

/** Strokes of luck a round may have brought, which the book counts. */
export interface Luck {
  /** 豹子 that came as they were called. */
  triples: number;
  /** How often the gate of 小鋼珠 opened. */
  gates: number;
  /** Runners nobody else would have backed, and who won. */
  outsiders: number;
  /** How often the claw brought more than one doll. */
  pairs: number;
  /** Bells of 推金山 that were shoved over the edge. */
  rains: number;
}

/** 賭坊 as a save keeps it. */
export interface DenBook extends Luck {
  /** How many of its tables are up. */
  level: number;
  /** What the chest holds, and what is left over of wins in material (both in 戰功). */
  chest: number;
  change: number;
  /** What was asked for last, and the stake. */
  prize: Prize;
  stake: number;
  /** How often one sat down at each table, and how often one got up with more. */
  played: Partial<Record<TableId, number>>;
  wins: number;
  /** Everything staked and won so far, and the greatest single win. */
  staked: number;
  won: number;
  best: number;
  /** The day the house's own round was last taken (YYYY-MM-DD). */
  treated: string;
  /** Everybody whose doll stands on the shelf. */
  dolls: DollId[];
}

export const newDen = (): DenBook => ({
  level: 1,
  chest: 0,
  change: 0,
  prize: "merit",
  stake: DEN.stakes[0],
  played: {},
  wins: 0,
  staked: 0,
  won: 0,
  best: 0,
  treated: "",
  triples: 0,
  gates: 0,
  outsiders: 0,
  pairs: 0,
  rains: 0,
  dolls: [],
});

const COUNTS = [
  "chest",
  "change",
  "wins",
  "staked",
  "won",
  "best",
  "triples",
  "gates",
  "outsiders",
  "pairs",
  "rains",
] as const;

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

/** Reads any stored value into a valid book: whatever is malformed or unknown is left out. */
export function readDen(raw: unknown): DenBook {
  const book = newDen();
  if (typeof raw !== "object" || raw === null) return book;
  const data = raw as Partial<Record<keyof DenBook, unknown>>;
  for (const key of COUNTS) book[key] = count(data[key]);
  book.change = Math.min(book.change, DEN.iron - 1);
  book.level = Math.min(Math.max(count(data.level), 1), DEN_TOP);
  if ((PRIZES as readonly unknown[]).includes(data.prize)) book.prize = data.prize as Prize;
  if ((DEN.stakes as readonly unknown[]).includes(data.stake)) book.stake = data.stake as number;
  if (typeof data.treated === "string") book.treated = data.treated.slice(0, 10);
  const { dolls } = data;
  if (Array.isArray(dolls)) book.dolls = DOLL_IDS.filter((id) => dolls.includes(id));
  const played = (data.played ?? {}) as Partial<Record<TableId, unknown>>;
  for (const id of TABLES) {
    const n = count(played[id]);
    if (n > 0) book.played[id] = n;
  }
  return book;
}

/** Somebody sits down at `table` with this stake. */
export function bookStake(book: DenBook, table: TableId, stake: number, prize: Prize): void {
  book.played[table] = (book.played[table] ?? 0) + 1;
  book.staked += stake;
  book.stake = stake;
  book.prize = prize;
}

/** What a win came to. */
export interface Payout {
  merit: number;
  iron: number;
  core: number;
  /** What went into the chest. */
  chest: number;
}

/** A round is over that was worth `worth` (戰功) for `stake`: what it is paid in. */
export function bookWin(
  book: DenBook,
  prize: Prize,
  stake: number,
  worth: number,
  luck: Partial<Luck> = {},
): Payout {
  book.won += worth;
  if (worth > stake) {
    book.wins++;
    book.best = Math.max(book.best, worth);
  }
  book.triples += luck.triples ?? 0;
  book.gates += luck.gates ?? 0;
  book.outsiders += luck.outsiders ?? 0;
  book.pairs += luck.pairs ?? 0;
  book.rains += luck.rains ?? 0;
  const paid: Payout = { merit: 0, iron: 0, core: 0, chest: 0 };
  if (prize === "merit") paid.merit = worth;
  else if (prize === "gear") book.chest += paid.chest = worth;
  else {
    // (Whatever is less than one 天鐵 is kept for the next time.)
    const { iron, core, left } = inMaterials(worth + book.change);
    paid.iron = iron;
    paid.core = core;
    book.change = left;
  }
  return paid;
}

/** Open the chest: any piece, as good as what it holds; the rest stays in. Null: too little is in it. */
export function unpack(book: DenBook, rng: Rng, factions: ReadonlySet<FactionId>): WornGear | null {
  const quality = chestQuality(book.chest);
  if (quality === null) return null;
  book.chest -= DEN.chest[quality];
  return {
    id: GEAR_IDS[Math.floor(rng() * GEAR_IDS.length)],
    quality,
    affixes: rollAffixes(quality, rng, factions),
  };
}
