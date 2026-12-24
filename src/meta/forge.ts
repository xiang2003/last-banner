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
import { spoilsOf } from "../content/rivals";
import type { RunReport } from "../game/Session";
import type { Rng } from "../util/rng";

/** A piece in the camp, by the number it was made under. */
export interface GearPiece extends WornGear {
  no: number;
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

/** Reads any stored value into a valid forge: whatever is malformed or unknown is left out. */
export function readForge(raw: unknown): Forge {
  const forge = newForge();
  if (typeof raw !== "object" || raw === null) return forge;
  const data = raw as Partial<Record<keyof Forge, unknown>>;
  forge.level = Math.min(Math.max(count(data.level), 1), FORGE_TOP);
  forge.iron = count(data.iron);
  forge.core = count(data.core);
  const pieces = Array.isArray(data.pieces) ? (data.pieces as Partial<GearPiece>[]) : [];
  // (What is worn takes no room.)
  for (const piece of pieces.slice(0, FORGE.room + GEAR_SLOTS.length)) {
    const no = count(piece?.no);
    if (no === 0 || !GEAR_IDS.includes(piece.id!) || forge.pieces.some((p) => p.no === no)) continue;
    forge.pieces.push({ no, id: piece.id!, quality: Math.min(count(piece.quality), 3) as Quality });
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
export function keepPiece(forge: Forge, { id, quality }: WornGear): GearPiece | null {
  if (storedPieces(forge).length >= FORGE.room) {
    const { iron, core } = salvageOf({ id, quality });
    forge.iron += iron;
    forge.core += core;
    return null;
  }
  const piece = { no: ++forge.made, id, quality };
  forge.pieces.push(piece);
  return piece;
}

/** What a run brought back for the craftsman. */
export interface Loot {
  iron: number;
  core: number;
  pieces: WornGear[];
}

/** The master of the battlefield yields a little 天鐵; every floor of 通天塔 cleared far more. */
export function lootOf(report: RunReport, rng: Rng): Loot {
  const anyPiece = (quality: Quality): WornGear => ({
    id: GEAR_IDS[Math.floor(rng() * GEAR_IDS.length)],
    quality,
  });
  const loot: Loot = { iron: 0, core: 0, pieces: [] };
  if (report.won || report.fieldTaken) loot.iron += MASTER_IRON[report.stage] + report.rank;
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
