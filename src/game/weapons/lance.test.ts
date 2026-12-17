import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { EVOLUTIONS } from "../../content/evolutions";
import { WEAPONS } from "../../content/upgrades";
import { makeSwarm } from "../../test-support/fixtures";
import type { EnemySwarm } from "../EnemySwarm";
import { CrossLances, DragonLance, LanceFlurry } from "./evolved/lance";
import { BreakerLance } from "./Lance";
import type { CombatContext, Weapon } from "./Weapon";

const STEP = 1 / 60;
const HP = 1e5;

/** Enemies (crowd, or the given kind) at fixed spots, standing still when hit. */
function arena(spots: [number, number][], kind: number = ENEMY_INDEX.skeleton) {
  const { swarm, time } = makeSwarm({ knockback: 0 });
  for (const [x, z] of spots) swarm.spawnAt(x, z, HP, kind);
  swarm.update(0, 0, 0, 0.5, 0.25);
  return { swarm, time };
}

/** Run `w` for `seconds` with the hero at (0, 0). */
function run(w: Weapon, a: { swarm: EnemySwarm; time: { value: number } }, seconds: number, extraShots = 0) {
  const ctx: CombatContext = {
    swarm: a.swarm,
    heroX: 0,
    heroZ: 0,
    now: 0,
    areaMul: 1,
    cooldownMul: 1,
    extraShots,
  };
  for (let t = 0; t < seconds; t += STEP) {
    ctx.now += STEP;
    a.time.value = ctx.now;
    w.update(STEP, ctx);
    a.swarm.update(0, 0, 0, 0.5, 0.25);
  }
}

const taken = (swarm: EnemySwarm, i: number) => HP - swarm.hp[i];

describe("破陣長槍", () => {
  it("runs a whole line through at once, and nothing beside it", () => {
    const a = arena([
      [2, 0],
      [4, 0],
      [5.5, 0],
      [3, 3],
    ]);
    const lance = new BreakerLance();
    run(lance, a, 0.5);
    const { damage } = WEAPONS.lance.levels[0];
    expect([0, 1, 2].map((i) => taken(a.swarm, i))).toEqual([damage, damage, damage]);
    expect(taken(a.swarm, 3)).toBe(0);
    expect(lance.lances.thrusts).toBe(1);
  });

  it("goes for an elite first, and hits it twice as hard", () => {
    const a = arena([
      [3, 0],
      [3.5, 0.5],
      [3.5, -0.5],
    ]);
    const elite = a.swarm.spawnAt(0, -4, HP, ENEMY_INDEX.boneGolem);
    a.swarm.update(0, 0, 0, 0.5, 0.25);
    run(new BreakerLance(), a, 0.5);
    const { damage, eliteMul } = WEAPONS.lance.levels[0];
    expect(taken(a.swarm, elite)).toBe(damage * eliteMul);
    expect(taken(a.swarm, 0)).toBe(0);
  });

  it("thrusts more lances from Lv 3, and one more for each extra shot (多重施放)", () => {
    const spots: [number, number][] = [[3, 0]];
    const three = new BreakerLance();
    three.level = 3;
    run(three, arena(spots), 0.5);
    expect(three.lances.thrusts).toBe(2);
    const more = new BreakerLance();
    more.level = 3;
    run(more, arena(spots), 0.5, 1);
    expect(more.lances.thrusts).toBe(3);
  });

  it("waits while nobody is in reach", () => {
    const lance = new BreakerLance();
    run(lance, arena([[20, 0]]), 3);
    expect(lance.lances.thrusts).toBe(0);
  });
});

describe("破陣長槍's evolved forms", () => {
  it("龍槍 reaches twice as far, four times as hard on elites", () => {
    const a = arena([[12, 0]], ENEMY_INDEX.boneGolem);
    run(new DragonLance(), a, 0.5);
    const s = EVOLUTIONS.lance.dragonLance.stats;
    expect(taken(a.swarm, 0)).toBe(s.damage * s.eliteMul);
  });

  it("連環槍 thrusts four times in a quick row", () => {
    const w = new LanceFlurry();
    const a = arena([[3, 0]]);
    run(w, a, 1);
    const s = EVOLUTIONS.lance.lanceFlurry.stats;
    expect(w.lances.thrusts).toBe(s.count * (1 + s.repeat));
    expect(taken(a.swarm, 0)).toBeGreaterThanOrEqual(s.damage * (1 + s.repeat));
  });

  it("十字槍陣 strikes all four sides at once", () => {
    const a = arena([
      [3, 0],
      [-3, 0],
      [0, 3],
      [0, -3],
    ]);
    run(new CrossLances(), a, 0.5);
    for (let i = 0; i < 4; i++) expect(taken(a.swarm, i)).toBe(EVOLUTIONS.lance.crossLances.stats.damage);
  });
});
