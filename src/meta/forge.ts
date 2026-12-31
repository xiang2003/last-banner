import { BASE_FACTIONS, type FactionId } from "../content/army";
import { openedFactions } from "../content/armory";
import { linesOf, readAffix, rollAffix, rollAffixes, type Affix } from "../content/affixes";
import {
  FORGE,
  FORGE_TOP,
  GEAR_IDS,
  GEAR_SLOTS,
  MASTER_IRON,
  floorYield,
  gearDef,
  salvageOf,
  type GearSlot,
  type Quality,
  type WornGear,
} from "../content/gear";
import { ARENA } from "../content/arena";
import { MARCH } from "../content/march";
import { spoilsOf } from "../content/rivals";
import type { RunReport } from "../game/Session";
import type { StageId } from "../content/stages";
import { deriveSeed, seededRng, type Rng } from "../util/rng";

/** A piece in the camp, by the number it was made under. */
export interface GearPiece extends WornGear {
  no: number;
  affixes: readonly Affix[];
}

/** 營地工匠 as a save keeps him: his level, the materials, and the pieces he and the tower have given. */
export interface Forge {
  level: number;
  iron: number;
  core: number;
  pieces: GearPiece[];
  /** The number of the piece worn in each slot. */
  worn: Partial<Record<GearSlot, number>>;
  /** Pieces ever received: the next one's number is one more. */
  made: number;
}

export const newForge = (): Forge => ({ level: 1, iron: 0, core: 0, pieces: [], worn: {}, made: 0 });

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

/** The factions a line can be about: those whose soldiers a camp that has won `cleared` can recruit. */
export const openFactions = (cleared: readonly StageId[]): ReadonlySet<FactionId> =>
  new Set([...BASE_FACTIONS, ...openedFactions(cleared)]);

/**
 * The lines of piece `no`. One from before there were any, or one that does not read, is drawn from the
 * piece's number: the same every time until the save is written again.
 */
function readAffixes(raw: unknown, no: number, quality: Quality, factions: ReadonlySet<FactionId>): Affix[] {
  const kept = Array.isArray(raw) ? raw : [];
  const rng = seededRng(deriveSeed(no, "affixes"));
  const out: Affix[] = [];
  for (let line = 0; line < linesOf(quality); line++)
    out.push(readAffix(kept[line], line, quality) ?? rollAffix(line, quality, rng, factions, out));
  return out;
}

/** Reads any stored value into a valid forge: whatever is malformed or unknown is left out. */
export function readForge(raw: unknown, cleared: readonly StageId[] = []): Forge {
  const forge = newForge();
  if (typeof raw !== "object" || raw === null) return forge;
  const data = raw as Partial<Record<keyof Forge, unknown>>;
  forge.level = Math.min(Math.max(count(data.level), 1), FORGE_TOP);
  forge.iron = count(data.iron);
  forge.core = count(data.core);
  const pieces = Array.isArray(data.pieces) ? (data.pieces as Partial<GearPiece>[]) : [];
  const factions = openFactions(cleared);
  // (What is worn takes no room.)
  for (const piece of pieces.slice(0, FORGE.room + GEAR_SLOTS.length)) {
    const no = count(piece?.no);
    if (no === 0 || !GEAR_IDS.includes(piece.id!) || forge.pieces.some((p) => p.no === no)) continue;
    const quality = Math.min(count(piece.quality), 3) as Quality;
    const affixes = readAffixes(piece.affixes, no, quality, factions);
    forge.pieces.push({ no, id: piece.id!, quality, affixes });
  }
  forge.made = Math.max(count(data.made), ...forge.pieces.map((p) => p.no));
  const worn = (typeof data.worn === "object" && data.worn) as Record<string, unknown> | false;
  for (const slot of worn ? GEAR_SLOTS : []) {
    const piece = pieceOf(forge, count((worn as Record<string, unknown>)[slot]));
    if (piece && gearDef(piece.id).slot === slot) forge.worn[slot] = piece.no;
  }
  return forge;
}

export function pieceOf(forge: Forge, no: number | undefined): GearPiece | undefined {
  return no === undefined ? undefined : forge.pieces.find((p) => p.no === no);
}

/** What the hero sets out with, a slot after the other. */
export function wornPieces(forge: Forge): GearPiece[] {
  return GEAR_SLOTS.flatMap((slot) => pieceOf(forge, forge.worn[slot]) ?? []);
}

/** The pieces that lie in the store: all that are not worn. */
export function storedPieces(forge: Forge): GearPiece[] {
  const worn = Object.values(forge.worn);
  return forge.pieces.filter((p) => !worn.includes(p.no));
}

/** Put a piece away. Without room for it, it is taken apart at once (null). */
export function keepPiece(forge: Forge, { id, quality, affixes = [] }: WornGear): GearPiece | null {
  if (storedPieces(forge).length >= FORGE.room) {
    const { iron, core } = salvageOf({ id, quality });
    forge.iron += iron;
    forge.core += core;
    return null;
  }
  const piece = { no: ++forge.made, id, quality, affixes };
  forge.pieces.push(piece);
  return piece;
}

/** What a run brought back for the craftsman. */
export interface Loot {
  iron: number;
  core: number;
  pieces: WornGear[];
}

/** The master of the battlefield yields a little 天鐵, and so does every round in the ring; a floor of 通天塔 far more. */
export function lootOf(report: RunReport, rng: Rng, factions?: ReadonlySet<FactionId>): Loot {
  const anyPiece = (quality: Quality): WornGear => ({
    id: GEAR_IDS[Math.floor(rng() * GEAR_IDS.length)],
    quality,
    affixes: rollAffixes(quality, rng, factions),
  });
  const loot: Loot = { iron: 0, core: 0, pieces: [] };
  const { arena } = report;
  if (arena) loot.iron += ARENA.iron * arena.rounds + (report.won ? ARENA.leafIron * arena.vows.length : 0);
  else if (report.won || report.fieldTaken) loot.iron += MASTER_IRON[report.stage] + report.rank;
  if (report.march) loot.iron += MARCH.iron * report.march.stops + (report.march.iron ?? 0);
  for (let n = 1; n <= (report.tower?.cleared ?? 0); n++) {
    const { iron, core, quality } = floorYield(n);
    loot.iron += iron;
    loot.core += core;
    if (quality !== null) loot.pieces.push(anyPiece(quality));
  }
  const { found, beaten } = report.rival ?? {};
  if (found && beaten) {
    const { iron, quality } = spoilsOf(found.level);
    loot.iron += iron;
    loot.pieces.push(anyPiece(quality));
  }
  return loot;
}
