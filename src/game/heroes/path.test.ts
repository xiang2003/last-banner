import { describe, expect, it } from "vitest";
import { findLoops, nearestOnPath, newLoops, stretchesCross } from "./path";

/** A path through these points. */
function path(...points: readonly (readonly [number, number])[]): { x: number[]; z: number[]; n: number } {
  return { x: points.map((p) => p[0]), z: points.map((p) => p[1]), n: points.length };
}

/** `steps` footprints round a circle of `steps` × 0.9 m, `extra` more on a second round. */
function circle(steps: number, extra = 0): { x: number[]; z: number[]; n: number } {
  const r = (steps * 0.9) / (Math.PI * 2);
  const at = Array.from({ length: steps + 1 + extra }, (_, k) => (k / steps) * Math.PI * 2);
  return { x: at.map((a) => Math.cos(a) * r), z: at.map((a) => Math.sin(a) * r), n: at.length };
}

describe("a chain of footprints", () => {
  it("knows how far a point is off it, and how far along", () => {
    const p = path([0, 0], [2, 0], [2, 4]);
    const out = { off: 0, along: 0 };
    expect(nearestOnPath(p.x, p.z, p.n, 1, 0.5, out)).toEqual({ off: 0.5, along: 0.5 });
    expect(nearestOnPath(p.x, p.z, p.n, 3, 3, out)).toEqual({ off: 1, along: 1.75 });
    // Beyond its ends the end itself counts.
    expect(nearestOnPath(p.x, p.z, p.n, -3, 0, out)).toEqual({ off: 3, along: 0 });
    expect(nearestOnPath(p.x, p.z, p.n, 2, 6, out)).toEqual({ off: 2, along: 2 });
  });

  it("sees two stretches cross, and not two that only come near", () => {
    const cross = path([0, 0], [2, 2], [2, 0], [0, 2]);
    expect(stretchesCross(cross.x, cross.z, 0, 2)).toBe(true);
    const beside = path([0, 0], [2, 0], [2, 1], [0, 1]);
    expect(stretchesCross(beside.x, beside.z, 0, 2)).toBe(false);
  });

  it("finds no loop in a straight line or a bend", () => {
    const loops = newLoops(4);
    const line = path(...Array.from({ length: 12 }, (_, k) => [k * 0.9, 0] as const));
    expect(findLoops(line.x, line.z, line.n, 1.1, 5, loops)).toBe(0);
    const half = circle(20);
    expect(findLoops(half.x, half.z, 11, 1.1, 5, loops)).toBe(0);
  });

  it("finds one loop in a round, also when she runs on along it", () => {
    const loops = newLoops(4);
    const once = circle(12);
    expect(findLoops(once.x, once.z, once.n, 1.1, 5, loops)).toBe(1);
    expect(loops.from[0]).toBe(0);
    expect(loops.to[0]).toBeGreaterThanOrEqual(11);
    const more = circle(12, 6);
    expect(findLoops(more.x, more.z, more.n, 1.1, 5, loops)).toBe(1);
  });
});
