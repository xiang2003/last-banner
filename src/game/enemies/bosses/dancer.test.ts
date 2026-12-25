import { describe, expect, it } from "vitest";
import { DANCE } from "../../../content/lands/forest/dance";
import { bossBench } from "../../../test-support/bossBench";
import { Hazards } from "../../Hazards";
import { type BladeDancerBrain, Way } from "./dancer";
import { cross, FIGURES, spiral, star, type Figure } from "./figures";

/** How far (x, z) lies from the nearest leg of the path `corners`. */
function off(corners: readonly number[], x: number, z: number): number {
  let least = Infinity;
  for (let k = 2; k < corners.length; k += 2) {
    const [ax, az, bx, bz] = corners.slice(k - 2, k + 2);
    const long = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long));
    least = Math.min(least, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
  }
  return least;
}

/** What a blow along the path reaches of the hero. */
const REACH = DANCE.width + 0.5;

describe("the figures of the dance", () => {
  it.each(Object.keys(FIGURES) as Figure[])(
    "%s runs through the hero's place, whichever way it is danced",
    (id) => {
      for (const side of [1, -1])
        for (const way of [0, 1, 2.5, -2])
          expect(off(FIGURES[id](3, -2, way, side, DANCE.figures[id].size, []), 3, -2)).toBeLessThan(1e-6);
    },
  );

  it("the star is closed, and its middle is safe", () => {
    const { size } = DANCE.figures.star;
    const corners = star(0, 0, 0, 1, size, []);
    expect(corners).toHaveLength(12);
    expect(corners[10]).toBeCloseTo(corners[0]);
    expect(corners[11]).toBeCloseTo(corners[1]);
    let [x, z] = [0, 0];
    for (let k = 0; k < 10; k += 2) [x, z] = [x + corners[k] / 5, z + corners[k + 1] / 5];
    expect(off(corners, x, z)).toBeGreaterThan(REACH + 0.3);
  });

  it("between the windings of the spiral there is room to stand", () => {
    const { size } = DANCE.figures.spiral;
    const corners = spiral(0, 0, 0, 1, size, []);
    expect(Math.hypot(corners.at(-2)!, corners.at(-1)!)).toBeCloseTo(0);
    let most = 0;
    for (let a = 0; a < 6.28; a += 0.2)
      for (let r = 0; r < size - 1; r += 0.2)
        most = Math.max(most, off(corners, Math.cos(a) * r, Math.sin(a) * r));
    expect(most).toBeGreaterThan(REACH + 0.3);
  });

  it("the cross leaves the quarters open", () => {
    const { size } = DANCE.figures.cross;
    expect(off(cross(0, 0, 0, 1, size, []), -2.5, -2.5)).toBeGreaterThan(REACH + 0.3);
  });
});

/** She and a hero, once her first figure lies on the ground. */
function begun() {
  const b = bossBench<BladeDancerBrain>("bladeDancer");
  b.until(() => b.brain.dancing);
  return b;
}

describe("劍舞者", () => {
  it("shows every step before she sets out, and is where they come down", () => {
    const b = begun();
    expect(b.brain.dancing).toBe(true);
    const strikes = b.hazards.list.filter((h) => h.role === "strike");
    expect(strikes.length).toBeGreaterThanOrEqual(5);
    for (const h of strikes) expect(h.at - h.born).toBeGreaterThanOrEqual(DANCE.lead);
    const marks = strikes.map((h) => ({ ...h, safe: [] }));
    // Whether she stood on the piece that came down, each time one did.
    const there: boolean[] = [];
    b.until(() => {
      const now = b.time.value;
      const landed = marks.find((h) => h.at <= now && h.at > now - b.dt);
      if (landed) there.push(Hazards.contains(landed, b.swarm.x[b.at()], b.swarm.z[b.at()], 0.8));
      return !b.brain.dancing;
    });
    expect(b.brain.dancing).toBe(false);
    expect(there.length).toBeGreaterThanOrEqual(5);
    expect(there).not.toContain(false);
  });

  it("bows after the last step, open to every blow", () => {
    const b = begun();
    b.until(() => !b.brain.dancing);
    expect(b.brain.status).toBe("謝幕");
    expect(b.swarm.isExposed(b.at())).toBe(true);
    const from = b.time.value;
    b.until(() => !b.swarm.isExposed(b.at()));
    expect(b.time.value - from).toBeCloseTo(DANCE.bow, 1);
  });

  it("an after-image follows her from half her HP on, and not before", () => {
    const b = begun();
    expect(b.brain.doubled).toBe(false);
    b.until(() => !b.brain.dancing);
    b.swarm.hp[b.at()] = b.swarm.maxHp[b.at()] * (DANCE.doublesAt - 0.01);
    b.until(() => b.brain.dancing);
    expect(b.brain.doubled).toBe(true);
    expect(b.brain.echo.setsOutAt).toBeCloseTo(b.brain.way.setsOutAt + DANCE.echo);
    expect(b.cues.count("bossPhase")).toBe(1);
  });

  it("dances every figure in turn, and only watches while a duel is on", () => {
    const b = begun();
    const seen = new Set<Figure>([b.brain.figure]);
    b.until(() => seen.add(b.brain.figure).size === 3, 30);
    expect([...seen].toSorted()).toEqual(["cross", "spiral", "star"]);
    b.until(() => !b.brain.dancing);
    b.ctx.watching = true;
    expect(b.until(() => b.brain.dancing, 8)).toBe(false);
  });
});

describe("a way", () => {
  it("is walked at one pace from its first corner to its last", () => {
    const way = new Way();
    way.corners.push(0, 0, 3, 0, 3, 4);
    way.lay(10);
    const at = { x: 0, z: 0, dx: 0, dz: 0 };
    expect(way.endsAt).toBeCloseTo(10 + 7 / DANCE.pace);
    way.at(9, at);
    expect(at).toMatchObject({ x: 0, z: 0 });
    way.at(10 + 5 / DANCE.pace, at);
    expect(at.x).toBeCloseTo(3);
    expect(at.z).toBeCloseTo(2);
    way.at(99, at);
    expect(at.z).toBeCloseTo(4);
  });
});
