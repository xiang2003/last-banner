import { Banners } from "../game/Banners";
import { describe, expect, it } from "vitest";
import { createBossBrain, type BossContext } from "../game/enemies/bosses";
import { Eruptions } from "../game/Eruptions";
import { Hazards } from "../game/Hazards";
import { Pillars } from "../game/Pillars";
import { Pools } from "../game/Pools";
import { makeHero, makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyId } from "./enemies";
import { BOSS_SUMMONS, stageEnemies, type ScriptedId } from "./stageEnemies";
import { STAGES, STAGE_IDS } from "./stages";

/** Every enemy type a boss brings onto the field over a long fight in which it slowly loses HP. */
function calledIn(boss: ScriptedId, seconds: number): Set<EnemyId> {
  const { swarm, time } = makeSwarm();
  const hazards = new Hazards();
  const hero = makeHero();
  hero.immortal = true;
  // (Also of a battlefield that is still to come.)
  const stage = Object.values(STAGES).find((s) => s.events.some((e) => e.enemy === boss))!;
  const eruptions = new Eruptions();
  eruptions.use(stage.eruptions);
  const pools = new Pools();
  pools.use(stage.pools);
  const pillars = new Pillars();
  pillars.use(stage.pillars);
  const uid = swarm.uid[swarm.spawnAt(4, 0, 1000, ENEMY_INDEX[boss])];
  const brain = createBossBrain(boss, uid)!;
  const rng = seededRng(5);
  const seen = new Set<EnemyId>();
  const dt = 1 / 20;
  for (let t = 0; t < seconds; t += dt) {
    time.value += dt;
    const i = swarm.indexOf(uid);
    if (i < 0 || !swarm.isAlive(i)) break;
    const ctx: BossContext = {
      swarm,
      hazards,
      eruptions,
      pools,
      pillars,
      banners: new Banners(),
      rng,
      dt,
      now: time.value,
      hx: 0,
      hz: 0,
      baseHp: 10,
    };
    brain.update(ctx, i);
    if (!swarm.invulnerable[i]) swarm.hp[i] = Math.min(swarm.hp[i], 1000 * (1 - (0.95 * t) / seconds));
    swarm.update(dt, 0, 0, 0.5, 0.25);
    hazards.update(dt, time.value, hero, undefined, true);
    for (let j = swarm.count - 1; j >= 0; j--) {
      if (swarm.uid[j] === uid || !swarm.isAlive(j)) continue;
      seen.add(ENEMY_IDS[swarm.kind[j]]);
      swarm.damage(j, 1e9, 0, 0);
    }
  }
  return seen;
}

describe("stageEnemies", () => {
  it.each(Object.keys(BOSS_SUMMONS) as ScriptedId[])("%s calls exactly whom BOSS_SUMMONS says", (boss) => {
    expect([...calledIn(boss, 120)].toSorted()).toEqual([...BOSS_SUMMONS[boss]].toSorted());
  });

  it("covers every wave, event and summon of a stage, earliest first", () => {
    for (const id of STAGE_IDS) {
      const ids = stageEnemies(id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const wave of STAGES[id].waves)
        expect(ids).toEqual(expect.arrayContaining(Object.keys(wave.weights)));
      for (const event of STAGES[id].events) expect(ids).toContain(event.enemy);
      const summoned = ids.flatMap((e) => ("summons" in ENEMIES[e] ? [ENEMIES[e].summons as EnemyId] : []));
      expect(ids).toEqual(expect.arrayContaining(summoned));
      expect(Object.keys(STAGES[id].waves[0].weights)).toContain(ids[0]);
    }
    // The herald of heaven calls apprentices, the necromancer skeletons.
    expect(stageEnemies("heaven")).toContain("angelApprentice");
    expect(stageEnemies("graveyard")).toContain("skeleton");
  });

  it("loads only a part of all enemies for a normal run", () => {
    for (const id of STAGE_IDS) expect(stageEnemies(id).length).toBeLessThan(ENEMY_IDS.length / 2);
  });

  it("adds the bosses of the stages won, and whom they call, in endless mode", () => {
    const ids = stageEnemies("graveyard", true, ["graveyard", "abyss"]);
    expect(ids).toEqual(expect.arrayContaining(["ashDuke", "abyssExecutioner", "imp"]));
    expect(ids).not.toContain("archangel");
    expect(stageEnemies("graveyard", false, ["abyss"])).not.toContain("ashDuke");
  });
});
