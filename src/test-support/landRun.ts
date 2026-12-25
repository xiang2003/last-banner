import { ENEMIES, ENEMY_INDEX, type EnemyDef, type EnemyId } from "../content/enemies";
import { STAGES, type StageId } from "../content/stages";
import { makeRun, slay, wait, type Run } from "./towerRun";

/** Checks that every later battlefield (content/lands) goes through. */

/** Everybody its waves and events bring. */
export function comersOf(land: StageId): string[] {
  const { waves, events } = STAGES[land];
  return [...new Set([...waves.flatMap((w) => Object.keys(w.weights)), ...events.map((ev) => ev.enemy)])];
}

/** Those among them whom nobody has defined. */
export const strangers = (land: StageId): string[] => comersOf(land).filter((id) => !(id in ENEMIES));

/** Those whose bodies would not fit between the others (the swarm's grid holds up to 0.95 m). */
export const tooWide = (land: StageId): string[] =>
  comersOf(land).filter((id) => (ENEMIES[id as EnemyId] as EnemyDef).radius > 0.95);

/** The first of its kind on the field, or −1. */
export const find = ({ swarm }: Run, id: EnemyId): number => {
  for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i) && swarm.kind[i] === ENEMY_INDEX[id]) return i;
  return -1;
};

/**
 * A run on `land` from `seconds` before `id` arrives until `after` seconds later: what `id` has said or done
 * by then is in the run's cues.
 */
export function meet(land: StageId, id: EnemyId, after: number, seed = 5): Run {
  const run = makeRun(land, false, seed);
  run.session.elapsed = STAGES[land].events.find((ev) => ev.enemy === id)!.at - 1;
  wait(run, 1 + after);
  return run;
}

/** `id` falls at once. */
export function fell(run: Run, id: EnemyId): void {
  const i = find(run, id);
  if (i >= 0) slay(run, run.swarm.uid[i]);
}
