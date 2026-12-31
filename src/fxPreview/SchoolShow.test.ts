import { expect, it } from "vitest";
import { BALANCE, enemyHpAt } from "../content/balance";
import { SCHOOL_IDS, SCHOOLS } from "../content/schools";
import { CueLog } from "../game/cues";
import { SCHOOL_RESPONSES } from "../feel/schoolResponses";
import { makeArmy, makeGameSwarm, makeHero } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { SchoolShow } from "./SchoolShow";
import { schoolShow } from "./shows";

const DT = 1 / 30;

/** What a school's card has announced after so many seconds, staged as fxPreview/Arena does. */
function heard(id: (typeof SCHOOL_IDS)[number], seconds: number): Set<string> {
  const { crowd, tough = 1 } = schoolShow(id);
  const rng = seededRng(4);
  const { swarm, time } = makeGameSwarm(rng);
  const hero = makeHero();
  const cues = new CueLog();
  const hp = enemyHpAt(420);
  const show = new SchoolShow(id, {
    hero,
    swarm,
    army: makeArmy(),
    cues,
    baseHp: () => hp,
    now: () => time.value,
  });
  swarm.onDeath = (x, z, _kind, i) => show.fell(x, z, i);
  const names = new Set<string>();
  const nearest = new Int32Array(1);
  for (let t = 0; t < seconds; t += DT) {
    const a = (t * hero.speed) / 4;
    const move = show.steer({ x: Math.cos(a), z: Math.sin(a) });
    hero.update(DT, move, t);
    const { x, z } = hero.position;
    const way = rng() * Math.PI * 2;
    if (swarm.alive < crowd) swarm.spawnAt(x + Math.cos(way) * 6, z + Math.sin(way) * 6, hp * tough, 0, x, z);
    time.value += DT;
    swarm.update(DT, x, z, BALANCE.hero.radius, BALANCE.enemy.contactReach);
    if (rng() < 0.05) show.cast();
    // (Somebody has to do the killing: his weapon is not on this stage.)
    if (rng() < 0.2 && swarm.nearestAlive(x, z, 1, 5, nearest) > 0)
      swarm.damage(nearest[0], hp * tough, x, z);
    show.update(DT, move);
    for (const { name } of cues.list) names.add(name);
  }
  return names;
}

it("has every school's card show what that school does, before long", () => {
  const own = new Set(Object.keys(SCHOOL_RESPONSES));
  for (const id of SCHOOL_IDS) {
    // (Whose doings are the army's or the harp's own needs those on the stage, too.)
    if (id === "guards" || id === "requiem" || id === "anthem") continue;
    const seen = [...heard(id, 12)].filter((name) => own.has(name));
    expect([SCHOOLS[id].name, seen.length > 0]).toEqual([SCHOOLS[id].name, true]);
  }
});
