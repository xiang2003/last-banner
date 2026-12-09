import { describe, expect, it } from "vitest";
import { seededRng, weightedOrder } from "./rng";

describe("weightedOrder", () => {
  it("keeps every item once", () => {
    const items = [1, 2, 3, 4, 5, 6, 7];
    const out = weightedOrder(items, (n) => (n % 2 ? 2 : 1), seededRng(3));
    expect(out.toSorted((a, b) => a - b)).toEqual(items);
  });

  it("puts heavier items first in proportion to their weights", () => {
    // Two items, weights 1.5 and 1: the heavier one comes first 1.5 / 2.5 = 60% of the time (any weights work).
    const rng = seededRng(11);
    let first = 0;
    const runs = 20_000;
    for (let k = 0; k < runs; k++)
      if (weightedOrder(["held", "new"], (s) => (s === "held" ? 1.5 : 1), rng)[0] === "held") first++;
    expect(first / runs).toBeCloseTo(0.6, 1);
  });

  it("is a fair shuffle when all weights are equal", () => {
    const rng = seededRng(5);
    const firsts = [0, 0, 0, 0];
    for (let k = 0; k < 20_000; k++) firsts[weightedOrder([0, 1, 2, 3], () => 1, rng)[0]]++;
    for (const n of firsts) expect(n / 20_000).toBeCloseTo(0.25, 1);
  });
});
