import { NO_BOOSTS } from "../content/armory";
import type { HeroId } from "../content/heroes";
import { POST_IDS, type PostId, type RaidCard } from "../content/raid";
import type { Place } from "../game/raid/Place";
import type { Raid } from "../game/raid/Raid";
import { PLAIN_RUN } from "../game/Session";
import { DT, makeRun, STILL, type Run } from "./towerRun";

/** Runs for the tests of 夜襲營地: a night that has just begun, and the few steps every one of them needs. */
export interface RaidRun extends Run {
  raid: Raid;
}

export const EVERYWHERE = Object.fromEntries(POST_IDS.map((id) => [id, 1])) as Record<PostId, number>;

export function byTheFire(card: Partial<RaidCard> = {}, hero: HeroId = "commander", seed = 3): RaidRun {
  const run = makeRun("graveyard", false, seed);
  run.session.restart(NO_BOOSTS, hero, "graveyard", false, {
    ...PLAIN_RUN,
    raid: { grade: 0, lands: ["graveyard", "abyss", "citadel"], guards: [], posts: EVERYWHERE, ...card },
    seed: seed * 7919,
  });
  return { ...run, raid: run.session.raid };
}

/** Let `seconds` of the night pass, every card answered with the first one; `meanwhile`: before each step. */
export function wait(run: RaidRun, seconds: number, meanwhile?: () => void): void {
  const { session } = run;
  for (let t = 0; t < seconds;) {
    if (session.state === "levelup") session.choose(0);
    else if (session.state !== "playing") return;
    else {
      meanwhile?.();
      session.update(DT, STILL);
      t += DT;
    }
  }
}

export const placeOf = ({ raid }: RaidRun, id: PostId): Place => raid.posts[POST_IDS.indexOf(id)];

/** Whoever is there falls at once. */
export function sweepTheCamp({ swarm }: RaidRun): void {
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i)) continue;
    swarm.invulnerable[i] = swarm.undying[i] = 0;
    swarm.damage(i, swarm.maxHp[i] * 1000, 0, 0);
  }
}
