import { describe, expect, it } from "vitest";
import { panned, zoomed } from "./PhotoMode";

const HERO = { x: 10, z: -4 };
const pose = { ...HERO, zoom: 1 };

describe("留影", () => {
  it("draws the picture along with the finger, and never far from the hero", () => {
    const moved = panned(pose, 1, 0.5, 0.5, HERO);
    expect([moved.x, moved.z]).toEqual([9, -5]);
    const far = panned(pose, -100, 100, 0.5, HERO);
    expect(far.x - HERO.x).toBe(HERO.z - far.z);
    expect(panned(far, -1, 1, 0.5, HERO)).toEqual(far);
  });

  it("comes closer, but never shows more of the field than there is to see in the fight", () => {
    const near = zoomed(pose, 0.5);
    expect(near).toEqual({ ...pose, zoom: 0.5 });
    expect(zoomed(near, 10).zoom).toBe(1);
    const nearest = zoomed(pose, 0.001);
    expect(nearest.zoom).toBeGreaterThan(0.1);
    expect(zoomed(nearest, 0.5)).toEqual(nearest);
  });
});
