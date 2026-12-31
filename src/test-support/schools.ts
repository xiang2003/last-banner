import { NO_BOOSTS } from "../content/armory";
import { ENEMY_INDEX, type EnemyId } from "../content/enemies";
import type { HeroId } from "../content/heroes";
import { SCHOOLS, type SchoolId } from "../content/schools";
import { CueLog } from "../game/cues";
import { PLAIN_RUN, Session, type RunMode } from "../game/Session";
import { seededRng } from "../util/rng";
import { makeArmy, makeGems, makeHero, makeSwarm, place } from "./fixtures";

export const DT = 1 / 60;

/** A run on an empty field: nobody comes, and the hero's own weapons stay quiet. */
export function field(school: SchoolId | undefined, hero?: HeroId, mode: Partial<RunMode> = {}) {
  const { swarm, time } = makeSwarm({ capacity: 400, knockback: 0 });
  const cues = new CueLog();
  const leader = makeHero();
  const gems = makeGems();
  gems.drop = () => undefined;
  const session = new Session({ hero: leader, army: makeArmy(), swarm, gems, time, cues, rng: seededRng(3) });
  const who = hero ?? (school ? SCHOOLS[school].hero : "commander");
  session.restart(NO_BOOSTS, who, "graveyard", false, { ...PLAIN_RUN, school, ...mode });
  session["director"].update = () => undefined;
  session["weapons"].clear();
  return { session, swarm, hero: leader, cues };
}
export type Field = ReturnType<typeof field>;

/** Walk toward (x, z) for so long; (0, 0) stands. */
export function go({ session, hero }: Field, x: number, z: number, seconds: number): void {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    hero.hp = hero.maxHp;
    session.update(DT, { x, z });
  }
}

/** An enemy that stays where it is put. */
export function enemy({ swarm }: Field, x: number, z: number, kind: EnemyId = "skeleton"): number {
  const i = swarm.spawnAt(x, z, 1e6, ENEMY_INDEX[kind]);
  place(swarm, i, x, z);
  swarm.root(i, 1e9);
  return i;
}
