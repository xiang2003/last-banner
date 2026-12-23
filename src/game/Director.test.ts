import { describe, expect, it } from "vitest";
import { BALANCE, enemyHpAt, spawnRateAt } from "../content/balance";
import { ENEMIES, type EnemyId } from "../content/enemies";
import { STAGES } from "../content/stages";

const STAGE1 = STAGES.graveyard;
import { seededRng } from "../util/rng";
import { Director, type DirectorSink } from "./Director";

interface Log {
  spawned: { id: EnemyId; hp: number; at: number }[];
  events: { enemy: EnemyId; hp: number; at: number }[];
}

function recorder(clock: { t: number }): DirectorSink & Log {
  const spawned: Log["spawned"] = [];
  const events: Log["events"] = [];
  return {
    spawned,
    events,
    spawn: (id, hp) => spawned.push({ id, hp, at: clock.t }),
    event: (ev, hp) => events.push({ enemy: ev.enemy, hp, at: clock.t }),
  };
}

function run(seconds: number, alive = 0, startAt = 0, dt = 1 / 60): Log {
  const d = new Director(STAGE1, seededRng(5));
  const clock = { t: 0 };
  const log = recorder(clock);
  // Integer steps so floating-point drift cannot add or drop a frame.
  const steps = Math.round(seconds / dt);
  for (let k = 0; k < steps; k++) {
    clock.t = startAt + k * dt;
    d.update(dt, clock.t, alive, log);
  }
  return log;
}

describe("Director", () => {
  it("spawns at the configured rate regardless of frame rate", () => {
    // The rate ramps linearly, so the count over [0, 10] is the mean rate times ten.
    const expected = ((spawnRateAt(0) + spawnRateAt(10)) / 2) * 10;
    expect(Math.abs(run(10).spawned.length - expected)).toBeLessThanOrEqual(1);
    expect(Math.abs(run(10, 0, 0, 0.1).spawned.length - expected)).toBeLessThanOrEqual(1);
  });

  it("spawns faster later in the run", () => {
    expect(run(10, 0, 180).spawned.length).toBeGreaterThan(run(10, 0, 0).spawned.length * 3);
  });

  it("respects the population cap and does not bank a burst while capped", () => {
    expect(run(10, BALANCE.spawn.maxAlive).spawned).toHaveLength(0);
    const d = new Director(STAGE1, seededRng(1));
    const clock = { t: 0 };
    const log = recorder(clock);
    for (let k = 0; k < 600; k++) d.update(1 / 60, k / 60, BALANCE.spawn.maxAlive, log);
    d.update(1 / 60, 10, 0, log);
    expect(log.spawned.length).toBeLessThanOrEqual(1);
  });

  it("lets fewer come while the rush is under 1, and does not send the others later", () => {
    const [plain, held] = [1, 0.4].map((rush) => {
      const d = new Director(STAGE1, seededRng(5));
      const clock = { t: 0 };
      const log = recorder(clock);
      for (let k = 0; k < 1200; k++) {
        clock.t = 180 + k / 60;
        d.update(1 / 60, clock.t, 0, log, k < 600 ? rush : 1);
      }
      const [first, later] = [log.spawned.filter((s) => s.at < 190), log.spawned.filter((s) => s.at >= 190)];
      return { first: first.length, later: later.length };
    });
    expect(held.first / plain.first).toBeCloseTo(0.4, 1);
    expect(Math.abs(held.later - plain.later)).toBeLessThanOrEqual(1);
  });

  it("follows the stage's mix: only first-wave types early, later types later", () => {
    const early = new Set(run(30).spawned.map((s) => s.id));
    const firstWave = Object.keys(STAGE1.waves[0].weights);
    for (const id of early) expect(firstWave).toContain(id);
    const late = new Set(run(30, 0, 400).spawned.map((s) => s.id));
    expect(late.has("boneRider")).toBe(true);
  });

  it("gives each type the stage HP times its multiplier, growing over time", () => {
    const log = run(5, 0, 300);
    for (const s of log.spawned) expect(s.hp).toBeCloseTo(enemyHpAt(s.at) * ENEMIES[s.id].hpMul, 3);
    expect(enemyHpAt(300)).toBeGreaterThan(enemyHpAt(0));
  });

  it("fires every scheduled event once, in order, including the final boss", () => {
    const log = run(STAGE1.bossAt + 1, BALANCE.spawn.maxAlive, 0, 0.25);
    expect(log.events.map((e) => e.enemy)).toEqual(STAGE1.events.map((e) => e.enemy));
    expect(log.events.at(-1)!.enemy).toBe("lichKing");
    expect(log.events.at(-1)!.hp).toBeCloseTo(enemyHpAt(STAGE1.bossAt) * ENEMIES.lichKing.hpMul, 1);
  });
});
