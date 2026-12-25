import { endlessPlan } from "./endless";
import { ENEMIES, type EnemyDef, type EnemyId } from "./enemies";
import { FOREST_SUMMONS } from "./lands/forest/bosses";
import { FROST_SUMMONS } from "./lands/frost/bosses";
import { STAGES, type StageId } from "./stages";

/** Enemies moved by a boss controller. (The hero's reflection has none: an omen moves it.) */
export type ScriptedId = Exclude<
  {
    [K in EnemyId]: (typeof ENEMIES)[K] extends { behavior: "scripted" } ? K : never;
  }[EnemyId],
  "reflection"
>;

/**
 * Who each boss calls to its side (game/enemies/bosses.ts). A battlefield loads only its own
 * enemies' models, so a boss that summons must name them here; a new boss without an entry does
 * not compile.
 */
export const BOSS_SUMMONS: Readonly<Record<ScriptedId, readonly EnemyId[]>> = {
  deathKnight: ["skeleton"],
  lichKing: ["necromancer"],
  abyssExecutioner: ["imp"],
  ashDuke: ["imp"],
  featheredChief: ["scaleWarrior"],
  sunPriestess: ["blowgunHunter"],
  avenger: [],
  archangel: ["pegasusKnight", "angelApprentice"],
  ogreMercenary: ["halberdier", "peasant"],
  archmage: ["royalKnight", "halberdier"],
  ...FOREST_SUMMONS,
  ...FROST_SUMMONS,
};

/** Who `id` can bring onto the field besides itself. */
function calledBy(id: EnemyId): readonly EnemyId[] {
  const def: EnemyDef = ENEMIES[id];
  if (def.behavior === "scripted") return BOSS_SUMMONS[id as ScriptedId];
  // Summoners raise skeletons unless they say otherwise (game/enemies/EnemyAI.ts).
  if (def.behavior === "summoner" || def.summons) return [(def.summons ?? "skeleton") as EnemyId];
  return [];
}

/** `ids`, and whoever those can call, and those again. */
export function withCalled(ids: readonly EnemyId[]): EnemyId[] {
  // A set grows while it is walked, so whoever is called is asked in turn whom it calls.
  const out = new Set(ids);
  for (const id of out) for (const called of calledBy(id)) out.add(called);
  return [...out];
}

/**
 * Every enemy a run on `stage` can meet: its waves and events, in endless mode the bosses of the
 * other stages won, and whoever those summon. The earliest arrivals come first.
 */
export function stageEnemies(stage: StageId, endless = false, cleared: readonly StageId[] = []): EnemyId[] {
  const { waves, events } = STAGES[stage];
  const arrivals = [
    ...waves.map((w) => ({ at: w.from, ids: Object.keys(w.weights) as EnemyId[] })),
    ...events.map((e) => ({ at: e.at, ids: [e.enemy] })),
  ].toSorted((a, b) => a.at - b.at);
  const plan = endless ? endlessPlan(stage, cleared) : null;
  return withCalled([...arrivals.flatMap((a) => a.ids), ...(plan?.elites ?? []), ...(plan?.bosses ?? [])]);
}
