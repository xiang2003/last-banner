import registry from "./units.json";

/**
 * Units the game uses. `units.json` is the single list: scripts/sync-units.mjs copies exactly these
 * files from the pack, and the game loads them by id. Add a unit there first.
 */
export type UnitId = keyof typeof registry;

export interface UnitEntry {
  /** File name inside the pack's `glb/` folder and in public/units. */
  file: string;
  role: "hero" | "enemy" | "ally";
}

export const UNITS: Record<UnitId, UnitEntry> = registry as Record<UnitId, UnitEntry>;

export const HERO_UNIT: UnitId = "lord-commander";
export const STAGE1_ENEMY: UnitId = "skeleton-warrior";
