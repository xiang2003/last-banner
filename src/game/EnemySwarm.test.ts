import { describe, expect, it } from "vitest";
import { SWARM_OPTIONS, makeSwarm, place } from "../test-support/fixtures";
import type { EnemySwarm } from "./EnemySwarm";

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
    const keepOut = HERO_R + SWARM_OPTIONS.radius;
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
        if (Math.hypot(swarm.x[i] - swarm.x[j], swarm.z[i] - swarm.z[j]) < SWARM_OPTIONS.radius) tooClose++;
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
