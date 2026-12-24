import { describe, expect, it } from "vitest";
import { BannerTrail } from "./BannerTrail";

const CODE = "1.3.01.02.05.02";
const DT = 1 / 60;

/** Run for `seconds` at `speed` (m/s); whether scraps were ever seen. */
function run(trail: BannerTrail, speed: number, seconds = 3, from = 0): boolean {
  let seen = false;
  for (let t = 0; t < seconds; t += DT) {
    trail.update(from + t, { x: speed * t, z: 0 }, 0);
    seen ||= trail.mesh.count > 0;
  }
  return seen;
}

describe("scraps of the banner", () => {
  it("come loose while the hero runs, not while they stand or stroll", () => {
    const trail = new BannerTrail();
    trail.fly(CODE);
    expect([run(trail, 0), run(trail, 1.2, 3, 10), run(trail, 5, 3, 20)]).toEqual([false, false, true]);
  });

  it("are none without a banner, and none when the hero is put somewhere else", () => {
    const trail = new BannerTrail();
    expect(run(trail, 5)).toBe(false);
    trail.fly(CODE);
    trail.update(50, { x: 0, z: 0 }, 0);
    trail.update(50 + DT, { x: 0, z: 6000 }, 0);
    trail.update(50 + 2 * DT, { x: 0, z: 6000 }, 0);
    expect(trail.mesh.count).toBe(0);
  });

  it("are gone soon after", () => {
    const trail = new BannerTrail();
    trail.fly(CODE);
    expect(run(trail, 5)).toBe(true);
    trail.update(9, { x: 15, z: 0 }, 0);
    expect(trail.mesh.count).toBe(0);
  });
});
