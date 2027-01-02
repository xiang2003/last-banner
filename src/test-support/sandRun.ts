import type { HeroId } from "../content/heroes";
import { tableBoosts, type SandCard } from "../content/sand";
import { STAGE_IDS } from "../content/stages";
import type { SandTable } from "../game/sand/SandTable";
import { PLAIN_RUN } from "../game/Session";
import { DT, makeRun, STILL, type Run } from "./towerRun";

/** Runs for the tests of 沙盤推演: a table that has just been set up, and the few steps every one of them needs. */
export interface SandRun extends Run {
  sand: SandTable;
}

export function atTable(card: Partial<SandCard> = {}, hero: HeroId = "commander", seed = 3): SandRun {
  const run = makeRun("graveyard", false, seed);
  run.session.restart(tableBoosts(STAGE_IDS), hero, "graveyard", false, {
    ...PLAIN_RUN,
    sand: { grade: 0, lands: ["graveyard", "abyss", "citadel"], ...card },
    seed: seed * 7919,
  });
  return { ...run, sand: run.session.sand };
}

/** Let `seconds` of a fight pass. */
export function wait(run: SandRun, seconds: number): void {
  for (let t = 0; t < seconds && run.session.state === "playing"; t += DT) run.session.update(DT, STILL);
}

/** Everybody of theirs falls at once, and time goes on until the next formation is there (or it is all over). */
export function sweepTheTable(run: SandRun): void {
  const { swarm, session } = run;
  for (let t = 0; t < 30 && session.state === "playing"; t += DT) {
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      swarm.invulnerable[i] = swarm.undying[i] = 0;
      swarm.damage(i, swarm.maxHp[i] * 1000, 0, 0);
    }
    session.update(DT, STILL);
  }
}
