import { describe, expect, it } from "vitest";
import { BALANCE, spawnRateAt } from "../content/balance";
import { Director } from "./Director";

function run(seconds: number, alive = 0, startAt = 0): number {
  const d = new Director();
  let spawned = 0;
  for (let t = 0; t < seconds; t += 1 / 60) d.update(1 / 60, startAt + t, alive, () => spawned++);
  return spawned;
}

describe("Director", () => {
  it("spawns at the configured rate regardless of frame rate", () => {
    // The rate ramps linearly, so the count over [0, 10] is the mean rate times ten.
    const expected = ((spawnRateAt(0) + spawnRateAt(10)) / 2) * 10;
    expect(Math.abs(run(10) - expected)).toBeLessThanOrEqual(1);
    const coarse = new Director();
    let coarseCount = 0;
    for (let t = 0; t < 10; t += 0.1) coarse.update(0.1, t, 0, () => coarseCount++);
    expect(Math.abs(coarseCount - expected)).toBeLessThanOrEqual(1);
  });

  it("spawns faster later in the run", () => {
    expect(run(10, 0, 180)).toBeGreaterThan(run(10, 0, 0) * 3);
  });

  it("respects the population cap and does not bank a burst while capped", () => {
    expect(run(10, BALANCE.spawn.maxAlive)).toBe(0);
    const d = new Director();
    for (let t = 0; t < 10; t += 1 / 60) d.update(1 / 60, t, BALANCE.spawn.maxAlive, () => {});
    let burst = 0;
    d.update(1 / 60, 10, 0, () => burst++);
    expect(burst).toBeLessThanOrEqual(1);
  });

  it("hands out enemy HP that grows with time", () => {
    const d = new Director();
    const hps: number[] = [];
    d.update(1, 0, 0, (hp) => hps.push(hp));
    d.update(1, 300, 0, (hp) => hps.push(hp));
    expect(hps.at(-1)!).toBeGreaterThan(hps[0]);
  });
});
