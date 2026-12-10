import { describe, expect, it } from "vitest";
import { GroundPatches } from "./GroundPatches";

/** The opacity instance `i` is drawn with. */
function alphaOf(p: GroundPatches, i: number): number {
  return (p.mesh.geometry.getAttribute("instanceAlpha") as { getX(i: number): number }).getX(i);
}

describe("GroundPatches", () => {
  it("draws every living patch as one instance of a single mesh", () => {
    const p = new GroundPatches(8);
    p.add(0, 0, 1, 0x00ff00, 2, 0.3);
    p.add(3, 0, 2, 0xff0000, 2, 0.3);
    p.update(0.01);
    expect(p.mesh.count).toBe(2);
    expect(p.shown).toBe(2);
  });

  it("fades in, holds its opacity, fades out and disappears", () => {
    const p = new GroundPatches(4);
    p.add(0, 0, 1, 0x00ff00, 2, 0.3);
    p.update(0.05);
    expect(alphaOf(p, 0)).toBeGreaterThan(0);
    expect(alphaOf(p, 0)).toBeLessThan(0.3);
    p.update(0.5);
    expect(alphaOf(p, 0)).toBeCloseTo(0.3);
    p.update(1.3);
    expect(alphaOf(p, 0)).toBeLessThan(0.3);
    p.update(0.2);
    expect(p.mesh.count).toBe(0);
    expect(p.shown).toBe(0);
  });

  it("when full, the patch nearest its end makes room", () => {
    const p = new GroundPatches(2);
    p.add(0, 0, 1, 0x00ff00, 1, 0.3);
    p.update(0.5);
    p.add(5, 0, 1, 0x00ff00, 10, 0.3);
    p.add(9, 0, 1, 0x00ff00, 10, 0.3);
    p.update(0.6);
    // The first (half gone) was replaced, so both left outlive its end.
    expect(p.shown).toBe(2);
  });

  it("clear hides everything", () => {
    const p = new GroundPatches(4);
    p.add(0, 0, 1, 0x00ff00, 2, 0.3);
    p.update(0.1);
    p.clear();
    expect(p.mesh.count).toBe(0);
    expect(p.shown).toBe(0);
  });
});
