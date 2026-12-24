import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../../content/enemies";
import { FUSIONS } from "../../../content/fusions";
import { makeSwarm } from "../../../test-support/fixtures";
import { CueLog } from "../../cues";
import type { EnemySwarm } from "../../EnemySwarm";
import type { CombatContext, Weapon } from "../Weapon";
import { AbyssRift } from "./AbyssRift";
import { BloodTornado } from "./BloodTornado";
import { Constellation } from "./Constellation";
import { Frostfire } from "./Frostfire";
import { GemStorm } from "./GemStorm";
import { HungrySerpent } from "./HungrySerpent";
import { PhoenixTrail } from "./PhoenixTrail";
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

/** Weak enemies all round the hero, a few metres off. */
const meal = (n: number, hp = 10) =>
  arena(
    Array.from({ length: n }, (_, k): [number, number] => {
      const a = k * 2.4;
      return [Math.cos(a) * (3 + (k % 5)), Math.sin(a) * (3 + (k % 5))];
    }),
    hp,
  );
/** The widest gap between two of its links. */
const widest = (w: HungrySerpent) => {
  let gap = 0;
  for (let k = 1; k < w.length; k++)
    gap = Math.max(gap, Math.hypot(w.x[k] - w.x[k - 1], w.z[k] - w.z[k - 1]));
  return gap;
};

describe("貪食冥蛇", () => {
  const { young, most, meals, perShot } = FUSIONS.hungrySerpent.stats;

  it("comes out of the ground young, hunts by itself and never comes apart", () => {
    const swarm = arena([[8, 0]], 1e6);
    const w = new HungrySerpent();
    const duel = new Duel(w, swarm).run(0.4);
    expect(w.length).toBe(0);
    let gap = 0;
    duel.run(3, () => {
      gap = Math.max(gap, widest(w));
      return [0, 0];
    });
    expect(duel.cues.count("serpentRise")).toBe(1);
    expect(w.length).toBeGreaterThanOrEqual(young);
    expect(Math.hypot(w.x[0] - 8, w.z[0])).toBeLessThan(3);
    expect(lost(swarm, 0, 1e6)).toBeGreaterThan(0);
    expect(gap).toBeLessThanOrEqual(FUSIONS.hungrySerpent.stats.gap + 1e-4);
  });

  it("snaps up the few there are one after the other, wherever they stand", () => {
    const ring = Array.from({ length: 10 }, (_, k): [number, number] => {
      const a = (k / 10) * Math.PI * 2;
      return [Math.cos(a) * 7, Math.sin(a) * 7];
    });
    const swarm = arena(ring, 1);
    new Duel(new HungrySerpent(), swarm).run(12);
    expect(swarm.alive).toBe(0);
  });

  it("goes through a crowd in long passes, from one side of the hero to the other", () => {
    const crowd = Array.from({ length: 120 }, (_, k): [number, number] => {
      const a = k * 2.4;
      const r = 2 + (k / 120) * 6;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
    const w = new HungrySerpent();
    const sides: number[] = [];
    new Duel(w, arena(crowd, 1e6)).run(1).run(10, () => {
      const r = Math.hypot(w.x[0], w.z[0]);
      const side = Math.round((Math.atan2(w.z[0], w.x[0]) / Math.PI) * 2);
      if (r > 3 && sides.at(-1) !== side) sides.push(side);
      return [0, 0];
    });
    // Not round and round in one place: it keeps coming out on another side.
    expect(new Set(sides.map((side) => (side + 4) % 4)).size).toBeGreaterThan(2);
    expect(sides.length).toBeGreaterThan(5);
  });

  it("grows a link with every few it has eaten", () => {
    const swarm = meal(12);
    const w = new HungrySerpent();
    new Duel(w, swarm).run(8);
    const eaten = 12 - swarm.alive;
    expect(eaten).toBeGreaterThan(meals);
    expect(w.length).toBe(young + Math.floor(eaten / meals));
  });

  it("sheds at its longest, from the tail to the neck, and starts over", () => {
    const w = new HungrySerpent();
    const swarm = meal((most - young + 4) * meals);
    const lengths: number[] = [];
    const duel = new Duel(w, swarm).run(40, () => {
      lengths.push(w.length);
      return [0, 0];
    });
    expect(Math.max(...lengths)).toBe(most);
    expect(duel.cues.count("serpentShed")).toBe(1);
    expect(duel.cues.count("serpentBurst")).toBe(most - young);
    expect(w.sheds).toBe(false);
    expect(w.length).toBeLessThan(most);
    w.clear(duel.ctx);
    expect(w.length).toBe(0);
  });

  it("coils round a boss, tearing pieces out of it to grow on", () => {
    const boss = arena([[6, 0]], 1e9, ENEMY_INDEX.deathKnight);
    const w = new HungrySerpent();
    const near: number[] = [];
    const duel = new Duel(w, boss).run(4).run(4, () => {
      near.push(Math.hypot(w.x[0] - 6, w.z[0]));
      return [0, 0];
    });
    expect(Math.max(...near)).toBeLessThan(3);
    expect(Math.min(...near)).toBeGreaterThan(0.3);
    expect([boss.x[0], boss.z[0]]).toEqual([6, 0]);
    expect(duel.cues.count("serpentBite")).toBeGreaterThan(5);
    expect(w.length).toBeGreaterThan(young);
  });

  it("can grow longer with every extra shot", () => {
    const w = new HungrySerpent();
    const { ctx } = new Duel(w, arena([]));
    expect(w.most(ctx)).toBe(most);
    expect(w.most({ ...ctx, extraShots: 2 })).toBe(most + 2 * perShot);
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
    expect(duel.cues.count("stillNova")).toBe(every);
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
    const novas = duel.cues.count("stillNova") - every;
    const { damage } = FUSIONS.stillTime.stats;
    // The nova that stopped time counts as well.
    const again = (500 + (novas + 1) * damage) * echo + burst;
    expect(before - swarm.hp[0]).toBeCloseTo(500 + novas * damage + again, 0);
  });
});

/** Walking in a circle of radius `r`, and up and down a line. */
const round =
  (r: number) =>
  (t: number): [number, number] => [Math.cos(t * 2) * r, Math.sin(t * 2) * r];
const pace = (t: number): [number, number] => [Math.sin(t) * 5, 0];

describe("鳳凰行跡", () => {
  const { loopDamage, birdDamage } = FUSIONS.phoenixTrail.stats;

  it("blows up what a loop of footprints encloses and sends the phoenix into the crowd", () => {
    // In the middle, out of reach of the fire itself; two together outside; and one alone.
    const swarm = arena([
      [0, 0],
      [9, 0],
      [9.5, 0.5],
      [0, 9],
    ]);
    const duel = new Duel(new PhoenixTrail(), swarm);
    duel.run(4, round(4), () => duel.cues.count("phoenixLoop") > 0);
    expect([0, 1, 2, 3].map((i) => lost(swarm, i))).toEqual([loopDamage, 0, 0, 0]);
    duel.run(1);
    expect([1, 2, 3].map((i) => lost(swarm, i))).toEqual([birdDamage, birdDamage, 0]);
  });

  it("takes no turning on the spot or walking up and down for a loop", () => {
    const swarm = arena([[0, 5]]);
    expect(new Duel(new PhoenixTrail(), swarm).run(8, pace).cues.count("phoenixLoop")).toBe(0);
    expect(new Duel(new PhoenixTrail(), swarm).run(5, round(0.8)).cues.count("phoenixLoop")).toBe(0);
  });
});

/** What the enemy far out loses to a few bolts with these gems about. */
function struck(gems: [number, number][]) {
  const swarm = arena(
    [
      [3, 0],
      [12, 0],
    ],
    1e6,
  );
  const x = Float32Array.from(gems, ([gx]) => gx);
  const z = Float32Array.from(gems, ([, gz]) => gz);
  const duel = new Duel(new GemStorm(), swarm, { gems: { x, z, count: gems.length } }).run(0.6);
  return { far: lost(swarm, 1, 1e6), cues: duel.cues };
}

describe("晶石雷網", () => {
  it("runs along the gems to enemies it could not reach without them", () => {
    expect(struck([]).far).toBe(0);
    const { far, cues } = struck([
      [5, 0],
      [10, 0],
      [14, 0],
    ]);
    expect(far).toBe(FUSIONS.gemStorm.stats.damage);
    expect(cues.list.find((c) => c.name === "gemThunder")?.value).toBe(3);
  });
});

describe("冰火輪迴", () => {
  it("shatters the frozen in a chain that runs on past the fire", () => {
    // A row away from the hero, each within the shards' reach of the last; and one just out of it.
    const row = Array.from({ length: 5 }, (_, k): [number, number] => [3 + k * 1.7, 0]);
    const swarm = arena([...row, [3 + 4 * 1.7 + 4, 0]], 1e6);
    const w = new Frostfire();
    new Duel(w, swarm).run(2.4);
    expect(w.shattered).toBe(5);
    for (let i = 0; i < 5; i++) expect(lost(swarm, i, 1e6)).toBeGreaterThan(0);
    expect(lost(swarm, 5, 1e6)).toBe(0);
  });

  it("hits a chilled boss harder with the fire", () => {
    const { heat, shock, damage } = FUSIONS.frostfire.stats;
    const swarm = arena([[3, 0]], 1e6, ENEMY_INDEX.deathKnight);
    new Duel(new Frostfire(), swarm).run(2.4);
    expect(lost(swarm, 0, 1e6)).toBe(damage + FUSIONS.frostfire.stats.count * heat * shock);
  });
});

describe("星座審判", () => {
  it("lights stars round a boss until the figure closes and judges what it holds", () => {
    const { damage, judgement, eliteMul, figure } = FUSIONS.constellation.stats;
    const swarm = arena([[4, 0]], 1e6, ENEMY_INDEX.deathKnight);
    const w = new Constellation();
    const duel = new Duel(w, swarm);
    duel.run(8, undefined, () => duel.cues.count("starJudgement") > 0);
    expect(duel.cues.count("starFall")).toBe(figure);
    const hits = duel.cues.count("arcaneHit");
    expect(lost(swarm, 0, 1e6)).toBeCloseTo(hits * damage + judgement * eliteMul, 0);
    expect(w.stars).toBe(0);
  });
});

it("a cleared skill starts over with nothing left on the field", () => {
  const swarm = arena(
    [
      [3, 0],
      [4, 1],
      [5, -1],
    ],
    1e6,
  );
  for (const w of [
    new BloodTornado(),
    new PilgrimLight(),
    new Constellation(),
    new AbyssRift(),
    new ThousandBlades(),
  ]) {
    const duel = new Duel(w, swarm).run(3);
    w.clear(duel.ctx);
    expect([w.fusion, w.count]).toEqual([w.fusion, 0]);
  }
});
