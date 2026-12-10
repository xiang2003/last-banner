import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { EVOLUTIONS } from "../../content/evolutions";
import { WEAPONS } from "../../content/upgrades";
import { makeSwarm } from "../../test-support/fixtures";
import type { EnemySwarm } from "../EnemySwarm";
import { Firestorm, MeteorStep, Scorched } from "./evolved/trail";
import { Corrosion, Miasma, Plague } from "./evolved/poison";
import { FlameTrail } from "./FlameTrail";
import { PoisonFlask } from "./PoisonFlask";
import type { CombatContext, Weapon } from "./Weapon";
import { GroundZones } from "./zones";

const STEP = 1 / 60;

interface Arena {
  swarm: EnemySwarm;
  time: { value: number };
}

/** Still enemies (no knock-back) at fixed spots, the query grid built. */
function arena(spots: [number, number][], hp = 1000, kinds: number[] = []): Arena {
  const { swarm, time } = makeSwarm({ knockback: 0 });
  spots.forEach(([x, z], k) => swarm.spawnAt(x, z, hp, kinds[k] ?? 0));
  settle(swarm);
  return { swarm, time };
}

function settle(swarm: EnemySwarm): void {
  swarm.update(0, 0, 0, 0.5, 0.25);
}

/**
 * Run weapon `w` for `seconds`. The hero stands at `from`, or walks from it at `speed` m/s along
 * +x. Returns the context, for a later run to carry on from.
 */
function run(
  w: Weapon,
  { swarm, time }: Arena,
  seconds: number,
  opts: { from?: [number, number]; speed?: number; ctx?: CombatContext } = {},
): CombatContext {
  const [x0, z0] = opts.from ?? [0, 0];
  const ctx: CombatContext = opts.ctx ?? {
    swarm,
    heroX: x0,
    heroZ: z0,
    now: 0,
    areaMul: 1,
    cooldownMul: 1,
  };
  for (let t = 0; t < seconds; t += STEP) {
    ctx.now += STEP;
    time.value = ctx.now;
    ctx.heroX += (opts.speed ?? 0) * STEP;
    w.update(STEP, ctx);
    settle(swarm);
  }
  return ctx;
}

const lost = (swarm: EnemySwarm, i: number, hp = 1000): number => hp - swarm.hp[i];

describe("GroundZones", () => {
  it("hits an enemy once per tick, however many zones it stands in", () => {
    const { swarm } = arena([[0, 0]]);
    const zones = new GroundZones(4);
    zones.add(0, 0, 1, 10);
    zones.add(0.5, 0, 1, 10);
    let hits = 0;
    zones.forEachInside(swarm, () => hits++);
    expect(hits).toBe(1);
  });

  it("makes room by ending the zone nearest its end, unless told not to", () => {
    const zones = new GroundZones(2);
    zones.add(0, 0, 1, 5);
    zones.add(1, 0, 1, 3);
    expect(zones.add(2, 0, 1, 9, false)).toBe(false);
    zones.add(2, 0, 1, 9);
    expect([...zones.until]).toEqual([5, 9]);
    zones.expire(6);
    expect(zones.count).toBe(1);
  });
});

describe("毒霧瓶", () => {
  const stats = WEAPONS.poison.levels[0];

  it("throws a flask at the nearest enemy; its cloud hurts what stays inside, not what stands outside", () => {
    const a = arena([
      [4, 0],
      [4 + stats.radius + 1, 0],
    ]);
    const w = new PoisonFlask();
    run(w, a, 3);
    expect(lost(a.swarm, 0)).toBeGreaterThanOrEqual(stats.damage * 2);
    expect(lost(a.swarm, 0) % stats.damage).toBe(0);
    expect(lost(a.swarm, 1)).toBe(0);
  });
});

describe("毒霧瓶 and the big ones", () => {
  it("saves its first flask for an elite or boss in range, past the crowd", () => {
    const a = arena(
      [
        [3, 0],
        [8, 0],
      ],
      1000,
      [0, ENEMY_INDEX.boneGolem],
    );
    run(new PoisonFlask(), a, 3);
    expect(lost(a.swarm, 1)).toBeGreaterThan(0);
    expect(lost(a.swarm, 0)).toBe(0);
  });
});

describe("烈焰足跡", () => {
  const stats = WEAPONS.trail.levels[0];

  it("burns the ground the hero walks over, and nothing off the path", () => {
    const a = arena([
      [3, 0],
      [3, 3],
    ]);
    run(new FlameTrail(), a, 1.6, { speed: 4 });
    expect(lost(a.swarm, 0)).toBeGreaterThanOrEqual(stats.damage * 2);
    expect(lost(a.swarm, 1)).toBe(0);
  });

  it("catches under an elite or boss nearby, even one that never walks the trail", () => {
    const a = arena([[6, 0]], 1000, [ENEMY_INDEX.boneGolem]);
    run(new FlameTrail(), a, 1);
    expect(lost(a.swarm, 0)).toBeGreaterThan(0);
  });

  it("still burns at the hero's feet when standing still", () => {
    const a = arena([[0.5, 0]]);
    run(new FlameTrail(), a, 2);
    expect(lost(a.swarm, 0)).toBeGreaterThanOrEqual(stats.damage * 3);
  });
});

describe("毒霧瓶 forms", () => {
  it("瘟疫: each enemy dying in a cloud leaves a new cloud where it fell", () => {
    const spots: [number, number][] = [
      [5, 0],
      [5.5, 0.5],
      [5.5, -0.5],
      [4.5, 0.5],
      [4.5, -0.5],
    ];
    const plague = new Plague();
    run(plague, arena(spots, 10), 1.6);
    const base = new PoisonFlask();
    base.level = 5;
    run(base, arena(spots, 10), 1.6);
    expect(base.clouds.zones.count).toBe(3);
    expect(plague.clouds.zones.count).toBe(3 + spots.length);
  });

  it("腐蝕: enemies in a cloud take more from every hit", () => {
    const a = arena([[4, 0]]);
    const ctx = run(new Corrosion(), a, 1.6);
    const before = a.swarm.hp[0];
    a.time.value = ctx.now;
    a.swarm.damage(0, 100, 0, 0);
    expect(before - a.swarm.hp[0]).toBeCloseTo(125);
  });

  it("毒沼: a wide, lasting cloud that slows whatever is inside", () => {
    const s = EVOLUTIONS.poison.miasma.stats;
    const a = arena([[4, 0]]);
    const w = new Miasma();
    const ctx = run(w, a, 1.6);
    expect(a.swarm.isChilled(0)).toBe(true);
    run(w, a, s.duration - 2, { ctx });
    expect(w.clouds.zones.count).toBeGreaterThan(0);
  });
});

describe("烈焰足跡 forms", () => {
  it("火龍捲: a pillar of fire bursts where enemies stand on the trail", () => {
    const s = EVOLUTIONS.trail.firestorm.stats;
    const a = arena([[0.5, 0]]);
    run(new Firestorm(), a, 0.6);
    expect(lost(a.swarm, 0)).toBeGreaterThanOrEqual(s.pillarDamage);
  });

  it("焦土: wider fire than the base weapon's last level", () => {
    const base = WEAPONS.trail.levels[4];
    const s = EVOLUTIONS.trail.scorched.stats;
    const between = (base.radius + s.radius) / 2;
    const a = arena([[0, between]]);
    run(new Scorched(), a, 1);
    expect(lost(a.swarm, 0)).toBeGreaterThan(0);
    const b = arena([[0, between]]);
    const trail = new FlameTrail();
    trail.level = 5;
    run(trail, b, 1);
    expect(lost(b.swarm, 0)).toBe(0);
  });

  it("流星步: walking far enough calls a meteor down on the nearest enemy", () => {
    const s = EVOLUTIONS.trail.meteorStep.stats;
    const a = arena([[12, 3]]);
    const w = new MeteorStep();
    const ctx = run(w, a, (s.every + 0.5) / 5, { speed: 5 });
    expect(w.pending).toBe(1);
    run(w, a, s.delay + 0.1, { ctx });
    expect(lost(a.swarm, 0)).toBe(s.meteorDamage);
  });
});
