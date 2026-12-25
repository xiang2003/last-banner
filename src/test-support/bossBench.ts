import { ENEMY_INDEX, type EnemyId } from "../content/enemies";
import { CueLog } from "../game/cues";
import { createBossBrain, type BossBrain, type BossContext } from "../game/enemies/bosses";
import { Hazards } from "../game/Hazards";
import { seededRng } from "../util/rng";
import { makeHero, makeSwarm } from "./fixtures";

/** One boss, a hero and an empty field: for tests that look at what a brain lays down. */
export function bossBench<B extends BossBrain>(id: EnemyId, { x = 6, z = 0, hp = 1000, seed = 5 } = {}) {
  const { swarm, time } = makeSwarm();
  const hazards = new Hazards();
  const cues = new CueLog();
  hazards.cues = cues;
  const hero = makeHero();
  hero.regen = 0;
  const uid = swarm.uid[swarm.spawnAt(x, z, hp, ENEMY_INDEX[id])];
  const brain = createBossBrain(id, uid) as B;
  const said: string[] = [];
  const ctx: BossContext = {
    swarm,
    hazards,
    rng: seededRng(seed),
    dt: 0,
    now: 0,
    hx: 0,
    hz: 0,
    baseHp: 10,
    announce: (text) => said.push(text),
  };
  const dt = 1 / 60;
  /** The boss's place in the swarm (−1: gone). */
  const at = () => swarm.indexOf(uid);
  /** What the hero lost in the last `step`. */
  let lost = 0;
  /** One step, in which the hero walks (vx, vz) metres a second. */
  const step = (vx = 0, vz = 0) => {
    time.value += dt;
    hero.position.x += vx * dt;
    hero.position.z += vz * dt;
    const i = at();
    if (i >= 0 && swarm.isAlive(i)) {
      Object.assign(ctx, { dt, now: time.value, hx: hero.position.x, hz: hero.position.z });
      hazards.actor = uid;
      brain.update(ctx, i);
      hazards.actor = 0;
    }
    swarm.update(dt, hero.position.x, hero.position.z, 0.5, 0.25);
    const before = hero.hp;
    hazards.update(dt, time.value, hero, undefined, true);
    lost = before - hero.hp;
  };
  /** Steps until `done` (at most `most` seconds). True when it came to that. */
  const until = (done: () => boolean, most = 20): boolean => {
    for (let t = 0; t < most; t += dt) {
      if (done()) return true;
      step();
    }
    return done();
  };
  return { swarm, hazards, cues, hero, brain, ctx, said, time, dt, at, step, until, lost: () => lost };
}
