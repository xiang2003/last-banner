import { describe, expect, it } from "vitest";
import { SpatialHash } from "./SpatialHash";

function neighbours(grid: SpatialHash, x: number, z: number): Set<number> {
  const found = new Set<number>();
  const cx = grid.cell(x);
  const cz = grid.cell(z);
  for (let ox = -1; ox <= 1; ox++) {
    for (let oz = -1; oz <= 1; oz++) {
      for (let j = grid.head[grid.bucket(cx + ox, cz + oz)]; j !== -1; j = grid.next[j]) found.add(j);
    }
  }
  return found;
}

describe("SpatialHash", () => {
  it("finds every point within one cell, including negative coordinates", () => {
    const grid = new SpatialHash(1, 16);
    grid.clear();
    const points: [number, number][] = [
      [0.1, 0.1],
      [0.9, -0.4],
      [-0.6, 0.7],
      [-0.9, -0.8],
    ];
    points.forEach(([x, z], i) => grid.insert(i, x, z));
    expect(neighbours(grid, 0, 0)).toEqual(new Set([0, 1, 2, 3]));
  });

  it("does not return far-away points (beyond hash collisions)", () => {
    const grid = new SpatialHash(1, 16, 12);
    grid.clear();
    grid.insert(0, 0, 0);
    grid.insert(1, 50, 50);
    expect(neighbours(grid, 0, 0).has(1)).toBe(false);
  });

  it("is empty before the first clear (regression: a query used to loop forever)", () => {
    const grid = new SpatialHash(1, 4);
    expect(neighbours(grid, 0, 0).size).toBe(0);
  });

  it("forgets everything on clear", () => {
    const grid = new SpatialHash(1, 4);
    grid.clear();
    grid.insert(0, 0, 0);
    grid.clear();
    expect(neighbours(grid, 0, 0).size).toBe(0);
  });
});
