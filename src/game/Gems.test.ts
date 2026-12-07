import { describe, expect, it } from "vitest";
import { makeGems } from "../test-support/fixtures";

function run(gems: ReturnType<typeof makeGems>, seconds: number, hx: number, hz: number, pickup: number) {
  let gained = 0;
  for (let t = 0; t < seconds; t += 1 / 60) gained += gems.update(1 / 60, t, hx, hz, pickup);
  return gained;
}

describe("Gems", () => {
  it("stay put outside the pickup radius", () => {
    const gems = makeGems();
    gems.drop(5, 0, 1);
    expect(run(gems, 2, 0, 0, 2)).toBe(0);
    expect(gems.x[0]).toBe(5);
  });

  it("fly to the hero once inside the radius and are collected", () => {
    const gems = makeGems();
    gems.drop(1.8, 0, 3);
    gems.drop(-1.5, 1, 2);
    expect(run(gems, 1, 0, 0, 2)).toBe(5);
    expect(gems.count).toBe(0);
  });

  it("keep chasing after the hero walks away", () => {
    const gems = makeGems();
    gems.drop(1.5, 0, 1);
    gems.update(1 / 60, 0, 0, 0, 2); // magnetised
    expect(run(gems, 2, -6, 0, 2)).toBe(1);
  });

  it("fold drops into existing gems when the pool is full", () => {
    const gems = makeGems();
    for (let k = 0; k < 210; k++) gems.drop(50, 50, 1);
    expect(gems.count).toBe(200);
    gems.drop(50, 50, 1);
    expect(run(gems, 10, 50, 50, 2)).toBe(211);
  });
});
