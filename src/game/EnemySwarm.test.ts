import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { placeholderSkeletonWarrior } from "../assets/placeholderUnit";
import { bakeVat } from "../render/vat";
import { EnemySwarm, type SwarmOptions } from "./EnemySwarm";

const OPTS: SwarmOptions = {
  capacity: 300,
  radius: 0.42,
  speedMin: 2,
  speedMax: 2,
  spawnRadiusMin: 10,
  spawnRadiusMax: 12,
  despawnRadius: 40,
  clipSpeed: 1.8,
  teamHue: 355,
};

function makeSwarm(): EnemySwarm {
  const unit = placeholderSkeletonWarrior();
  const walk = THREE.AnimationClip.findByName(unit.animations, "Walk")!;
  const vat = bakeVat(unit.scene, [walk], 15);
  return new EnemySwarm(vat, "Walk", { value: 0 }, OPTS);
}

function step(swarm: EnemySwarm, seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 60) swarm.update(1 / 60, 0, 0, 0.5);
}

describe("EnemySwarm", () => {
  it("spawns on the ring around the given centre", () => {
    const swarm = makeSwarm();
    swarm.setCount(50, 3, -2);
    for (let i = 0; i < swarm.count; i++) {
      const d = Math.hypot(swarm.x[i] - 3, swarm.z[i] + 2);
      expect(d).toBeGreaterThanOrEqual(OPTS.spawnRadiusMin - 1e-4);
      expect(d).toBeLessThanOrEqual(OPTS.spawnRadiusMax + 1e-4);
    }
  });

  it("closes in on the hero", () => {
    const swarm = makeSwarm();
    swarm.setCount(20, 0, 0);
    step(swarm, 2);
    for (let i = 0; i < swarm.count; i++) expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeLessThan(9);
  });

  it("never stands inside the hero", () => {
    const swarm = makeSwarm();
    swarm.setCount(200, 0, 0);
    step(swarm, 8);
    const keepOut = 0.5 + OPTS.radius;
    for (let i = 0; i < swarm.count; i++) {
      expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeGreaterThanOrEqual(keepOut - 1e-3);
    }
  });

  it("keeps a crowd from collapsing onto one point", () => {
    const swarm = makeSwarm();
    swarm.setCount(200, 0, 0);
    step(swarm, 8);
    let tooClose = 0;
    for (let i = 0; i < swarm.count; i++) {
      for (let j = i + 1; j < swarm.count; j++) {
        if (Math.hypot(swarm.x[i] - swarm.x[j], swarm.z[i] - swarm.z[j]) < OPTS.radius) tooClose++;
      }
    }
    // Soft separation allows some squeezing under pressure, but not a pile-up.
    expect(tooClose).toBeLessThan(swarm.count * 0.1);
  });

  it("clamps the population to its capacity", () => {
    const swarm = makeSwarm();
    swarm.setCount(10_000, 0, 0);
    expect(swarm.count).toBe(OPTS.capacity);
    expect(swarm.mesh.count).toBe(OPTS.capacity);
    swarm.setCount(-5, 0, 0);
    expect(swarm.count).toBe(0);
  });
});
