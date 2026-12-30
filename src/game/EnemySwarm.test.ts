import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ENEMIES, ENEMY_INDEX } from "../content/enemies";
import { ENEMY_RADIUS, SWARM_OPTIONS, makeSwarm, place } from "../test-support/fixtures";
import { EXPOSE_MUL, MODE, type EnemySwarm } from "./EnemySwarm";

const HERO_R = 0.5;
const REACH = 0.25;

function step(swarm: EnemySwarm, time: { value: number }, seconds: number, hx = 0, hz = 0): void {
  for (let t = 0; t < seconds; t += 1 / 60) {
    time.value += 1 / 60;
    swarm.update(1 / 60, hx, hz, HERO_R, REACH);
  }
}

function spawnMany(swarm: EnemySwarm, n: number, hp = 10): void {
  for (let k = 0; k < n; k++) swarm.spawn(0, 0, hp);
}

describe("EnemySwarm movement", () => {
  it("spawns on the ring around the given centre", () => {
    const { swarm } = makeSwarm();
    for (let k = 0; k < 50; k++) swarm.spawn(3, -2, 10);
    for (let i = 0; i < swarm.count; i++) {
      const d = Math.hypot(swarm.x[i] - 3, swarm.z[i] + 2);
      expect(d).toBeGreaterThanOrEqual(SWARM_OPTIONS.spawnRadiusMin - 1e-4);
      expect(d).toBeLessThanOrEqual(SWARM_OPTIONS.spawnRadiusMax + 1e-4);
    }
  });

  it("closes in on the hero", () => {
    const { swarm, time } = makeSwarm();
    spawnMany(swarm, 20);
    step(swarm, time, 2);
    for (let i = 0; i < swarm.count; i++) expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeLessThan(9);
  });

  it("never stands inside the hero, and reports who touches", () => {
    const { swarm, time } = makeSwarm();
    spawnMany(swarm, 200);
    step(swarm, time, 8);
    const keepOut = HERO_R + ENEMY_RADIUS;
    for (let i = 0; i < swarm.count; i++) {
      expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeGreaterThanOrEqual(keepOut - 1e-3);
    }
    expect(swarm.update(1 / 60, 0, 0, HERO_R, REACH)).toBeGreaterThan(0);
  });

  it("keeps a crowd from collapsing onto one point", () => {
    const { swarm, time } = makeSwarm();
    spawnMany(swarm, 200);
    step(swarm, time, 8);
    let tooClose = 0;
    for (let i = 0; i < swarm.count; i++) {
      for (let j = i + 1; j < swarm.count; j++) {
        if (Math.hypot(swarm.x[i] - swarm.x[j], swarm.z[i] - swarm.z[j]) < ENEMY_RADIUS) tooClose++;
      }
    }
    // Soft separation allows some squeezing under pressure, but not a pile-up.
    expect(tooClose).toBeLessThan(swarm.count * 0.1);
  });

  it("refuses to spawn past capacity", () => {
    const { swarm } = makeSwarm({ capacity: 5 });
    spawnMany(swarm, 10);
    expect(swarm.count).toBe(5);
    expect(swarm.spawn(0, 0, 1)).toBe(-1);
  });
});

describe("EnemySwarm combat", () => {
  it("survives a hit smaller than its HP and is knocked away from the attacker", () => {
    const { swarm, time } = makeSwarm();
    swarm.spawn(0, 0, 10);
    place(swarm, 0, 3, 0);
    expect(swarm.damage(0, 4, 0, 0)).toBe(false);
    expect(swarm.hp[0]).toBe(6);
    // Hero straight "north" of the enemy, so any sideways (+x) motion comes from the knock-back.
    time.value += 1 / 60;
    swarm.update(1 / 60, 3, -20, HERO_R, REACH);
    expect(swarm.x[0]).toBeGreaterThan(3);
  });

  it("dies once, reports the death, and stops being a target", () => {
    const { swarm } = makeSwarm();
    const deaths: [number, number][] = [];
    swarm.onDeath = (x, z) => deaths.push([x, z]);
    swarm.spawn(0, 0, 5);
    place(swarm, 0, 2, 1);
    expect(swarm.damage(0, 5, 0, 0)).toBe(true);
    expect(swarm.damage(0, 5, 0, 0)).toBe(false);
    expect(deaths).toEqual([[2, 1]]);
    expect(swarm.alive).toBe(0);
    expect(swarm.anyAliveInRadius(2, 1, 1)).toBe(false);
  });

  it("removes corpses after their time, keeping the others intact", () => {
    const { swarm, time } = makeSwarm();
    spawnMany(swarm, 3, 10);
    swarm.hp[2] = 77;
    swarm.damage(0, 99, 0, 0);
    expect(swarm.count).toBe(3);
    step(swarm, time, SWARM_OPTIONS.corpseTime + 0.1);
    expect(swarm.count).toBe(2);
    expect(swarm.alive).toBe(2);
    // The survivor that was last moved into the freed slot and kept its own state.
    expect([swarm.hp[0], swarm.hp[1]].toSorted((a, b) => a - b)).toEqual([10, 77]);
  });

  it("finds enemies in a radius, each once, and lets the callback kill them", () => {
    const { swarm } = makeSwarm();
    spawnMany(swarm, 4, 1);
    place(swarm, 0, 0.5, 0);
    place(swarm, 1, -1, 1);
    place(swarm, 2, 2.9, 0);
    place(swarm, 3, 8, 8);
    // A zero-length step rebuilds the query grid; the hero is out of reach but inside despawn range.
    swarm.update(0, 0, 30, HERO_R, REACH);
    const seen: number[] = [];
    swarm.forEachAliveInRadius(0, 0, 3, (i) => {
      seen.push(i);
      swarm.damage(i, 10, 0, 0);
    });
    expect(seen.toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
    expect(swarm.alive).toBe(1);
  });

  it("goes on where it was when a callback sets off another search", () => {
    const { swarm } = makeSwarm();
    spawnMany(swarm, 6);
    for (const i of [0, 1, 2]) place(swarm, i, i * 0.6, 0);
    for (const i of [3, 4, 5]) place(swarm, i, i * 0.6, 12);
    swarm.update(0, 0, 30, HERO_R, REACH);
    const near: number[] = [];
    const far: number[] = [];
    swarm.forEachAliveInRadius(0, 0, 3, (i) => {
      // (One falls to his knees, say, and whoever stands about him is thrown back.)
      if (near.length === 0) swarm.forEachAliveInRadius(2, 12, 3, (j) => far.push(j));
      near.push(i);
    });
    expect(near.toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
    expect(far.toSorted((a, b) => a - b)).toEqual([3, 4, 5]);
  });

  it("lists the nearest living enemies first", () => {
    const { swarm } = makeSwarm();
    spawnMany(swarm, 4);
    place(swarm, 0, 5, 0);
    place(swarm, 1, 1, 0);
    place(swarm, 2, 3, 0);
    place(swarm, 3, 20, 0);
    const out = new Int32Array(4);
    expect(swarm.nearestAlive(0, 0, 4, 10, out)).toBe(3);
    expect(Array.from(out.slice(0, 3))).toEqual([1, 2, 0]);
    expect(swarm.nearestAlive(0, 0, 2, 10, out)).toBe(2);
    expect(Array.from(out.slice(0, 2))).toEqual([1, 2]);
  });
});

describe("EnemySwarm kinds", () => {
  it("gives each kind its own body and contact damage", () => {
    const { swarm, time } = makeSwarm();
    const golem = ENEMY_INDEX.boneGolem;
    const i = swarm.spawnAt(2, 0, 100, golem);
    expect(swarm.kind[i]).toBe(golem);
    // The golem is wider than a skeleton, so the hero's keep-out ring is wider for it.
    step(swarm, time, 3);
    expect(Math.hypot(swarm.x[0], swarm.z[0])).toBeGreaterThanOrEqual(
      HERO_R + ENEMIES.boneGolem.radius - 1e-3,
    );
    expect(swarm.update(1 / 60, 0, 0, HERO_R, REACH)).toBe(ENEMIES.boneGolem.contactDamage);
  });

  it("sends nothing to the graphics card for a kind nobody of whom is there, and little for the others", () => {
    const { swarm, time } = makeSwarm();
    const drawn = () =>
      (swarm.group.children as THREE.InstancedMesh[]).filter((mesh) => mesh.instanceMatrix.version > 0);
    swarm.update(1 / 60, 0, 0, HERO_R, REACH);
    expect(drawn()).toEqual([]);
    swarm.spawnAt(9, 0, 50, 0);
    swarm.spawnAt(-9, 0, 50, 0);
    step(swarm, time, 0.1);
    expect(drawn().map((mesh) => mesh.instanceMatrix.updateRanges)).toEqual([[{ start: 0, count: 32 }]]);
  });

  it("keeps uids stable while indices shift", () => {
    const { swarm, time } = makeSwarm();
    spawnMany(swarm, 3);
    const lastUid = swarm.uid[2];
    swarm.damage(0, 99, 0, 0);
    step(swarm, time, SWARM_OPTIONS.corpseTime + 0.1);
    expect(swarm.indexOf(lastUid)).toBe(0);
    expect(swarm.indexOf(9999)).toBe(-1);
  });

  it("ignores damage while invulnerable, and skips it as a target", () => {
    const { swarm } = makeSwarm();
    const i = swarm.spawnAt(1, 0, 50, 0);
    swarm.invulnerable[i] = 1;
    expect(swarm.damage(i, 100, 0, 0)).toBe(false);
    expect(swarm.hp[i]).toBe(50);
    expect(swarm.nearestAlive(0, 0, 4, 10, new Int32Array(4))).toBe(0);
  });

  it("raises raisable corpses, not elites", () => {
    const { swarm } = makeSwarm();
    const a = swarm.spawnAt(1, 0, 5, 0);
    const b = swarm.spawnAt(-1, 0, 5, ENEMY_INDEX.boneGolem);
    swarm.damage(a, 10, 0, 0);
    swarm.damage(b, 10, 0, 0);
    expect(swarm.alive).toBe(0);
    expect(swarm.raise(0, 0, 3, 5, 20)).toBe(1);
    expect(swarm.isAlive(a)).toBe(true);
    expect(swarm.hp[a]).toBe(20);
    expect(swarm.isAlive(b)).toBe(false);
  });

  it("crumbles the common crowd without death callbacks, sparing elites and bosses", () => {
    const { swarm } = makeSwarm();
    let deaths = 0;
    swarm.onDeath = () => deaths++;
    swarm.spawnAt(1, 0, 10, 0);
    swarm.spawnAt(2, 0, 10, ENEMY_INDEX.boneArcher);
    const golem = swarm.spawnAt(-1, 0, 10, ENEMY_INDEX.boneGolem);
    const lich = swarm.spawnAt(-2, 0, 10, ENEMY_INDEX.lichKing);
    expect(swarm.crumble()).toBe(2);
    expect(swarm.alive).toBe(2);
    expect(deaths).toBe(0);
    expect(swarm.isAlive(golem) && swarm.isAlive(lich)).toBe(true);
  });

  it("draws crowd kinds in their own meshes and leaves skinned kinds to the models", () => {
    const { swarm } = makeSwarm();
    swarm.spawn(0, 0, 10, 0);
    swarm.spawn(0, 0, 10, 0);
    swarm.spawn(0, 0, 10, ENEMY_INDEX.boneArcher);
    swarm.spawn(0, 0, 10, ENEMY_INDEX.lichKing);
    swarm.update(0, 0, 0, HERO_R, REACH);
    const counts = swarm.group.children.map((m) => (m as THREE.InstancedMesh).count);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(3);
    expect(counts).toContain(2);
  });

  it("dashes along its goal direction much faster than it walks", () => {
    const { swarm, time } = makeSwarm();
    const i = swarm.spawnAt(0, 10, 10, 0);
    swarm.mode[i] = MODE.dash;
    swarm.goalX[i] = 1;
    swarm.goalZ[i] = 0;
    swarm.goalSpeed[i] = 10;
    step(swarm, time, 0.5, 0, -20);
    expect(swarm.x[i]).toBeGreaterThan(3.5);
  });
});

describe("EnemySwarm statuses", () => {
  const eliteKind = Object.values(ENEMIES).findIndex((d) => "elite" in d && d.elite);

  it("a root holds the crowd in place but not elites", () => {
    const { swarm, time } = makeSwarm();
    const crowd = swarm.spawn(0, 0, 10);
    const elite = swarm.spawn(0, 0, 10, eliteKind);
    place(swarm, crowd, 6, 0);
    place(swarm, elite, -6, 0);
    swarm.root(crowd, 5);
    swarm.root(elite, 5);
    step(swarm, time, 1);
    expect(swarm.isRooted(crowd)).toBe(true);
    expect(swarm.x[crowd]).toBeCloseTo(6, 1);
    expect(swarm.isRooted(elite)).toBe(false);
    expect(swarm.x[elite]).toBeGreaterThan(-5.5);
  });

  it("an exposed enemy takes more damage from every hit", () => {
    const { swarm } = makeSwarm({ knockback: 0 });
    const i = swarm.spawn(0, 0, 100);
    swarm.expose(i, 5);
    swarm.damage(i, 10, 0, 0);
    expect(swarm.hp[i]).toBeCloseTo(100 - 10 * EXPOSE_MUL);
  });

  it("a body that is flung flies on through the air, and comes down again; the living are not", () => {
    const { swarm, time } = makeSwarm();
    const [lies, flies, lives] = [0, 3, -3].map((z) => {
      const i = swarm.spawn(0, 0, 10);
      place(swarm, i, 4, z);
      return i;
    });
    const height = (i: number) => swarm.sinkOffset(i, time.value);
    swarm.damage(lies, 99, 0, 0);
    swarm.damage(flies, 99, 0, 3);
    swarm.fling(flies, 0.5);
    swarm.fling(lives, 0.5);
    step(swarm, time, 0.25);
    expect(height(flies)).toBeGreaterThan(0.3);
    expect(height(lies)).toBe(0);
    expect(height(lives)).toBe(0);
    step(swarm, time, 0.35);
    expect(height(flies)).toBeLessThanOrEqual(0);
    expect(swarm.x[flies]).toBeGreaterThan(swarm.x[lies] + 0.5);
  });

  it("a shove pushes an enemy away from where it came from", () => {
    const { swarm, time } = makeSwarm({ knockback: 0 });
    const i = swarm.spawn(0, 0, 100);
    place(swarm, i, 8, 0);
    swarm.root(i, 10);
    swarm.shove(i, 7, 0, 6);
    step(swarm, time, 0.3);
    expect(swarm.x[i]).toBeGreaterThan(8.3);
  });
});

/** How far a shove of 8 m/s moves a rooted enemy that was shoved `times` before, `rest` seconds ago. */
function moved(times: number, rest: number): number {
  const { swarm, time } = makeSwarm({ knockback: 0 });
  const i = swarm.spawn(0, 0, 100);
  swarm.root(i, 100);
  place(swarm, i, 6, 0);
  for (let k = 0; k < times; k++) swarm.shove(i, 0, 0, 8);
  step(swarm, time, 1);
  time.value += rest;
  const from = swarm.x[i];
  swarm.shove(i, 0, 0, 8);
  step(swarm, time, 1);
  return swarm.x[i] - from;
}

describe("pushing", () => {
  it("moves an enemy less every time, until it has had a rest: nobody is held off for good", () => {
    const once = moved(0, 0);
    expect(once).toBeGreaterThan(0.8);
    expect(moved(3, 0)).toBeLessThan(once * 0.75);
    expect(moved(3, 3)).toBeCloseTo(once, 1);
  });
});

describe("bosses", () => {
  it("do not budge from a shove, but are slowed by it for a moment", () => {
    const { swarm, time } = makeSwarm({ knockback: 4 });
    const boss = swarm.spawnAt(6, 0, 1e6, ENEMY_INDEX.deathKnight);
    // An ordinary hit: no push, no slow (or every hit would hold a boss at a crawl).
    swarm.damage(boss, 1, 0, 0);
    expect(swarm.isStaggered(boss)).toBe(false);

    const walked = (shove: boolean) => {
      const { swarm: s, time: t } = makeSwarm({ knockback: 4 });
      const b = s.spawnAt(6, 0, 1e6, ENEMY_INDEX.deathKnight);
      if (shove) s.shove(b, 0, 0, 6);
      expect(s.x[b]).toBe(6);
      step(s, t, 0.4);
      return 6 - s.x[b];
    };
    expect(walked(true)).toBeGreaterThan(0);
    expect(walked(true)).toBeLessThan(walked(false) * 0.85);

    // A weapon's extra push (a shield, an axe, 餘波) counts as a shove; it wears off.
    swarm.extraKnockback = 3;
    swarm.damage(boss, 1, 0, 0);
    swarm.extraKnockback = 0;
    expect(swarm.isStaggered(boss)).toBe(true);
    step(swarm, time, 0.6);
    expect(swarm.isStaggered(boss)).toBe(false);
  });

  it("only bosses stagger: the crowd and elites are pushed as before", () => {
    const { swarm } = makeSwarm({ knockback: 4 });
    const grunt = swarm.spawnAt(3, 0, 100, 0);
    const golem = swarm.spawnAt(-3, 0, 100, ENEMY_INDEX.boneGolem);
    swarm.shove(grunt, 0, 0, 6);
    swarm.shove(golem, 0, 0, 6);
    expect(swarm.isStaggered(grunt)).toBe(false);
    expect(swarm.isStaggered(golem)).toBe(false);
    expect(ENEMIES.deathKnight.boss && ENEMIES.lichKing.boss).toBe(true);
  });
});
