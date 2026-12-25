/**
 * What is in the tables already but not ready to be met. The lists players are shown (STAGE_IDS, HERO_IDS…)
 * leave these out, and with them the select screens, the shop, the deeds, the codex and the gallery; the
 * tables keep them, so that they can be worked on and tested. Take a line out once its thing is done.
 */
export const COMING: Readonly<Record<string, ReadonlySet<string>>> = {
  stages: new Set(["frost"]),
  heroes: new Set(["sapper", "harpist"]),
  generals: new Set(["demolitionMaster"]),
  mounts: new Set(["mountainBrute"]),
  emblems: new Set(["snow", "harp", "bomb"]),
  achievements: new Set(["guestHeroes"]),
};

/** The names in `table` that are ready to be met, in its order. `kind`: which of the above it is. */
export function readyIds<K extends string>(
  kind: keyof typeof COMING,
  table: Readonly<Record<K, unknown>>,
): K[] {
  return (Object.keys(table) as K[]).filter((id) => !COMING[kind].has(id));
}
