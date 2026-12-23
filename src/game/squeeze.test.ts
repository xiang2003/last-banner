import { describe, expect, it } from "vitest";
import { BALANCE } from "../content/balance";
import { ENEMY_INDEX, type EnemyId } from "../content/enemies";
import { makeSwarm, place } from "../test-support/fixtures";
import { enemyKinds, gameSwarmOptions } from "./enemies/kinds";
import { EnemySwarm, MODE } from "./EnemySwarm";
import { wading } from "./squeeze";

const RADIUS = BALANCE.hero.radius;
const STEP = 1 / 60;
const SPEED = 5;

/** A real field: every kind of enemy, none of them moving by itself. */
function field() {
  const time = { value: 0 };
  const swarm = new EnemySwarm(enemyKinds({}), time, gameSwarmOptions());
  const put = (id: EnemyId, x: number, z: number) => {
    const i = swarm.spawnAt(x, z, 1000, ENEMY_INDEX[id], 0, 0);
    place(swarm, i, x, z);
    swarm.mode[i] = MODE.hold;
    return i;
  };
  const at = { x: 0, z: 0 };
  /** The hero walks east for so many seconds, going back where somebody holds it up. */
  const walk = (seconds: number, weight: 1 | 2 = 1) => {
    for (let t = 0; t < seconds; t += STEP) {
      at.x += SPEED * STEP;
      time.value += STEP;
      swarm.update(STEP, at.x, at.z, RADIUS, 0.25, undefined, weight);
      at.x += swarm.hero.backX;
      at.z += swarm.hero.backZ;
    }
  };
  swarm.update(STEP, 0, 0, RADIUS, 0.25);
  return { swarm, put, at, walk };
}

describe("walking into the crowd", () => {
  it("squeezes whoever is in the way aside, and does not drive them on ahead", () => {
    const { swarm, put, at, walk } = field();
    const i = put("skeleton", 3, 0);
    walk(1.4);
    expect(at.x).toBeGreaterThan(6);
    expect(Math.abs(swarm.x[i] - 3)).toBeLessThan(0.35);
    expect(Math.abs(swarm.z[i])).toBeGreaterThan(0.4);
    expect(Math.abs(swarm.z[i])).toBeLessThan(1.3);
  });

  it("gets through a whole wall of them, which stays where it is", () => {
    const { swarm, put, at, walk } = field();
    const wall: number[] = [];
    for (let row = 0; row < 4; row++)
      for (let k = -5; k <= 5; k++) wall.push(put("skeleton", 3 + row, k * 0.9));
    walk(2);
    expect(at.x).toBeGreaterThan(8);
    const driven = wall.map((i, k) => swarm.x[i] - (3 + Math.floor(k / 11)));
    expect(Math.max(...driven)).toBeLessThan(1);
  });

  it("costs the hero some speed, but never holds it fast", () => {
    expect(wading(0)).toBe(1);
    expect(wading(1)).toBeLessThan(1);
    expect(wading(50)).toBeCloseTo(1 - BALANCE.crowd.most);
  });

  it("does not let anybody in on one that stands", () => {
    const { swarm, time } = makeSwarm();
    for (let k = 0; k < 120; k++) swarm.spawn(0, 0, 10);
    for (let t = 0; t < 8; t += STEP) {
      time.value += STEP;
      swarm.update(STEP, 0, 0, RADIUS, 0.25);
    }
    for (let i = 0; i < swarm.count; i++)
      expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeGreaterThan(RADIUS + 0.35);
  });
});

describe("walking into an elite or a boss", () => {
  it.each(["boneGolem", "lichKing"] as const)("%s stands its ground, and the hero goes round it", (id) => {
    const { swarm, put, at, walk } = field();
    const i = put(id, 3, 0.05);
    walk(0.8);
    expect(swarm.x[i]).toBeCloseTo(3);
    expect(swarm.z[i]).toBeCloseTo(0.05);
    expect(Math.hypot(at.x - 3, at.z)).toBeGreaterThan(RADIUS + swarm.kinds[swarm.kind[i]].radius - 0.1);
    walk(1.2);
    expect(at.x).toBeGreaterThan(4);
  });

  it("a giant pushes past elites, not past bosses", () => {
    const { swarm, put, walk } = field();
    const elite = put("boneGolem", 3, 0.05);
    const boss = put("lichKing", 6, 0.05);
    walk(1.5, 2);
    expect(Math.abs(swarm.z[elite])).toBeGreaterThan(0.5);
    expect(swarm.x[boss]).toBeCloseTo(6);
    expect(swarm.z[boss]).toBeCloseTo(0.05);
  });
});
