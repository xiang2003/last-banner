import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../../content/enemies";
import { FUSIONS } from "../../../content/fusions";
import { makeSwarm } from "../../../test-support/fixtures";
import { CueLog } from "../../cues";
import type { EnemySwarm } from "../../EnemySwarm";
import type { CombatContext, Weapon } from "../Weapon";
import { AbyssRift } from "./AbyssRift";
import { BloodTornado } from "./BloodTornado";
import { PilgrimLight } from "./PilgrimLight";
import { StillTime } from "./StillTime";
import { ThousandBlades } from "./ThousandBlades";

const STEP = 1 / 60;

/** A swarm with still enemies at fixed spots (crowd kind unless given), its query grid built. */
function arena(spots: [number, number][], hp = 1000, kind = 0): EnemySwarm {
  const { swarm } = makeSwarm({ knockback: 0 });
  for (const [x, z] of spots) swarm.spawnAt(x, z, hp, kind);
  settle(swarm);
  return swarm;
}

/** Rebuild the query grid without moving anyone. */
function settle(swarm: EnemySwarm): void {
  swarm.update(0, 0, 0, 0.5, 0.25);
}

/** Runs one weapon by hand, the hero where `path` says (at the origin without one). */
class Duel {
  readonly cues = new CueLog();
  healed = 0;
  readonly ctx: CombatContext;

  constructor(
    readonly weapon: Weapon,
    readonly swarm: EnemySwarm,
    extra: Partial<CombatContext> = {},
  ) {
    this.ctx = {
      swarm,
      cues: this.cues,
      heroX: 0,
      heroZ: 0,
      now: 0,
      areaMul: 1,
      cooldownMul: 1,
      heal: (amount) => {
        this.healed += amount;
      },
      ...extra,
    };
  }

  run(seconds: number, path?: (t: number) => [number, number], until?: () => boolean): this {
    for (let t = 0; t < seconds; t += STEP) {
      if (until?.()) break;
      if (path) [this.ctx.heroX, this.ctx.heroZ] = path(t);
      this.ctx.now += STEP;
      this.weapon.update(STEP, this.ctx);
      settle(this.swarm);
    }
    return this;
  }
}

const lost = (swarm: EnemySwarm, i: number, hp = 1000): number => hp - swarm.hp[i];

describe("噬血龍捲", () => {
  it("sends a tornado into the crowd that drags enemies along, but no boss", () => {
    const swarm = arena(
      [
        [8, 0],
        [8, 1.5],
        [9, -1],
      ],
      1e6,
    );
    const w = new BloodTornado();
    const duel = new Duel(w, swarm).run(3.2, undefined, () => w.count > 0);
    expect(duel.cues.count("tornadoRise")).toBe(1);
    const before = Math.hypot(swarm.x[1] - swarm.x[2], swarm.z[1] - swarm.z[2]);
    duel.run(3);
    // It left the hero (whose own slash does not reach this far) and pulled them together.
    expect(Math.hypot(w.x[0], w.z[0])).toBeGreaterThan(6);
    expect(lost(swarm, 0, 1e6)).toBeGreaterThan(0);
    expect(Math.hypot(swarm.x[1] - swarm.x[2], swarm.z[1] - swarm.z[2])).toBeLessThan(before * 0.6);
    const boss = arena([[6, 0]], 1e6, ENEMY_INDEX.deathKnight);
    new Duel(new BloodTornado(), boss).run(4);
    expect([boss.x[0], boss.z[0]]).toEqual([6, 0]);
    expect(lost(boss, 0, 1e6)).toBeGreaterThan(0);
  });

  it("grows with every kill and gives life back when it dies down", () => {
    const spots = Array.from({ length: 40 }, (_, k): [number, number] => [7 + (k % 8) * 0.4, (k >> 3) * 0.4]);
    const w = new BloodTornado();
    const duel = new Duel(w, arena(spots, 30));
    duel.run(4);
    expect(w.kills[0]).toBeGreaterThan(5);
    expect(w.size(0)).toBeGreaterThan(1.1);
    expect(duel.healed).toBe(0);
    duel.run(FUSIONS.bloodTornado.stats.life);
    expect(duel.cues.count("tornadoEnd")).toBeGreaterThan(0);
    expect(duel.healed).toBeGreaterThan(0);
    w.clear(duel.ctx);
    expect(w.count).toBe(0);
  });
});

describe("深淵地裂", () => {
  it("opens along the hero's way, ahead and behind, swallows the weak and only burns the strong", () => {
    // On the line (walking along +x), ahead and behind; the last one stands beside it.
    const swarm = arena(
      [
        [6.5, 0],
        [-6.5, 0],
        [0, 6.5],
      ],
      300,
    );
    swarm.hp[1] = 90;
    const boss = swarm.spawnAt(-5, 0, 1e5, ENEMY_INDEX.deathKnight);
    swarm.hp[boss] = 1000;
    settle(swarm);
    const w = new AbyssRift();
    new Duel(w, swarm).run(1.6, (t) => [t * 1.5 - 1, 0]);
    expect(w.swallowed).toBe(1);
    expect(swarm.isAlive(1)).toBe(false);
    expect(lost(swarm, 0, 300)).toBeGreaterThan(0);
    expect(swarm.isAlive(0)).toBe(true);
    expect(swarm.isAlive(boss)).toBe(true);
    expect(lost(swarm, 2, 300)).toBe(0);
  });
});

/** 千刃歸巢 with every blow a critical one. */
function crits(swarm: EnemySwarm) {
  swarm.critChance = 1;
  swarm.critMul = 2;
  swarm.critRng = () => 0;
  return new ThousandBlades();
}

describe("千刃歸巢", () => {
  it("leaves a blade per critical slash behind the enemy, and none without", () => {
    const swarm = arena([[2, 0]], 1e6);
    const dull = new ThousandBlades();
    new Duel(dull, swarm).run(2);
    expect(dull.count).toBe(0);
    const w = crits(swarm);
    const duel = new Duel(w, swarm).run(1);
    expect(w.hanging).toBe(duel.cues.count("galeSlash"));
    expect(duel.cues.list.filter((c) => c.name === "bladeHang").every((c) => c.x > 4)).toBe(true);
  });

  it("calls ten home at once, through everyone between them and the hero", () => {
    const swarm = arena([[2.5, 0]], 1e6);
    const w = crits(swarm);
    const { stats } = FUSIONS.thousandBlades;
    const duel = new Duel(w, swarm);
    const { cues } = duel;
    duel.run(6, undefined, () => cues.count("bladesHome") > 0);
    expect(duel.ctx.now).toBeLessThan(stats.patience);
    expect(cues.list.find((c) => c.name === "bladesHome")?.value).toBe(stats.blades);
    const before = swarm.hp[0];
    swarm.critChance = 0;
    duel.run(0.4);
    expect(cues.count("bladeHome")).toBeGreaterThanOrEqual(stats.blades);
    expect(before - swarm.hp[0]).toBeGreaterThanOrEqual(stats.blades * stats.homeDamage);
    expect(w.count).toBe(0);
  });
});

describe("巡行聖光", () => {
  it("keeps its pillars, which walk after an enemy that walks away", () => {
    const swarm = arena([[4, 0]], 1e6);
    const w = new PilgrimLight();
    const duel = new Duel(w, swarm).run(1.6);
    expect(w.count).toBeGreaterThan(0);
    swarm.x[0] = 9;
    settle(swarm);
    duel.run(3);
    expect(Math.hypot(w.x[0] - 9, w.z[0])).toBeLessThan(FUSIONS.pilgrimLight.stats.radius);
    const hp = swarm.hp[0];
    duel.run(0.5);
    expect(swarm.hp[0]).toBeLessThan(hp);
    expect(duel.healed).toBe(0);
  });

  it("heals the hero who stands in the light, no faster in two than in one", () => {
    const { life, heal } = FUSIONS.pilgrimLight.stats;
    const duel = new Duel(new PilgrimLight(), arena([[0.5, 0]], 1e6)).run(life);
    expect(duel.healed).toBeGreaterThan(heal * (life - 2));
    expect(duel.healed).toBeLessThanOrEqual(heal * life);
  });
});

describe("時停霜域", () => {
  const { every, stillRadius, still, burst, echo } = FUSIONS.stillTime.stats;

  it("stops the crowd and the shots around every fourth nova, not a boss", () => {
    const swarm = arena(
      [
        [3, 0],
        [stillRadius + 2, 0],
      ],
      1e6,
    );
    const boss = swarm.spawnAt(-3, 0, 1e6, ENEMY_INDEX.deathKnight);
    settle(swarm);
    const asked: number[] = [];
    const takeShots = (x: number, z: number, r: number, fn?: (...at: number[]) => void) => {
      asked.push(r);
      fn?.(x + 1, z, 1, 0);
      return 1;
    };
    const w = new StillTime();
    const duel = new Duel(w, swarm, { hazards: { takeShots } }).run(20, undefined, () => w.until > 0);
    expect(duel.cues.count("frostNova")).toBe(every);
    expect([swarm.isRooted(0), swarm.isRooted(1), swarm.isRooted(boss)]).toEqual([true, false, false]);
    expect(swarm.isChilled(boss)).toBe(true);
    expect(asked).toEqual([]);
    duel.run(0.1);
    expect(asked[0]).toBe(stillRadius);
    expect(duel.cues.count("shotFrozen")).toBeGreaterThan(0);
  });

  it("pays the life lost meanwhile out once more, whoever took it", () => {
    const swarm = arena([[3, 0]], 1e6);
    const w = new StillTime();
    const duel = new Duel(w, swarm).run(20, undefined, () => w.until > 0);
    const before = swarm.hp[0];
    // A soldier's blow, not the hero's.
    swarm.damage(0, 500, 0, 0);
    duel.run(still + 1, undefined, () => w.until === 0);
    const novas = duel.cues.count("frostNova") - every;
    const { damage } = FUSIONS.stillTime.stats;
    // The nova that stopped time counts as well.
    const again = (500 + (novas + 1) * damage) * echo + burst;
    expect(before - swarm.hp[0]).toBeCloseTo(500 + novas * damage + again, 0);
  });
});
