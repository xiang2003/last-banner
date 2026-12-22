import { describe, expect, it } from "vitest";
import { ENEMIES } from "./enemies";
import { STAGES } from "./stages";
import {
  BLESSINGS,
  BLESSING_IDS,
  FloorPlan,
  LAWS,
  LAW_IDS,
  TOWER,
  TOWER_BOSSES,
  bossCount,
  clash,
  floorHp,
  floorHurt,
  lawCount,
  suits,
  type Floor,
} from "./tower";

const SEEDS = Array.from({ length: 60 }, (_, k) => k * 7919 + 1);

/** The lowest `n` floors of the tower grown from `seed`. */
function floors(seed: number, n: number): Floor[] {
  const plan = new FloorPlan(seed);
  return Array.from({ length: n }, (_, k) => plan.at(k + 1));
}

/** Every pair of different laws that rule a floor together somewhere in the towers of `SEEDS`. */
const PAIRS = SEEDS.flatMap((seed) =>
  floors(seed, 24).flatMap(({ laws }) =>
    laws.flatMap((a, k) => laws.slice(k + 1).map((b) => [a, b] as const)),
  ),
);

describe("tower floors", () => {
  it("are held by all ten bosses of the five battlefields", () => {
    expect(TOWER_BOSSES).toHaveLength(10);
    for (const id of TOWER_BOSSES) expect(ENEMIES[id]).toMatchObject({ boss: true });
  });

  it("are the same for the same seed, whichever is asked for first", () => {
    expect(new FloorPlan(42).at(20)).toEqual(floors(42, 20)[19]);
    expect(floors(43, 10)).not.toEqual(floors(42, 10));
  });

  it("show every boss once before any comes again", () => {
    for (const seed of SEEDS) {
      const met = floors(seed, 30).flatMap((f) => f.bosses);
      for (let k = 0; k + 10 <= met.length; k += 10) expect(new Set(met.slice(k, k + 10)).size).toBe(10);
    }
  });

  it("begin with mini-bosses, not with the masters of the battlefields", () => {
    const masters = new Set<string>(Object.values(STAGES).map((s) => s.finalBoss));
    for (const seed of SEEDS)
      expect(floors(seed, TOWER.easy).filter((f) => masters.has(f.bosses[0]))).toEqual([]);
  });

  it("have two different bosses on every other floor from the sixth", () => {
    expect([1, 5, 6, 7, 8, 9, 10].map(bossCount)).toEqual([1, 1, 2, 1, 2, 1, 2]);
    for (const seed of SEEDS)
      for (const { n, bosses } of floors(seed, 24)) expect(new Set(bosses).size).toBe(bossCount(n));
  });

  it("never have two masters at once", () => {
    const masters = new Set<string>(Object.values(STAGES).map((s) => s.finalBoss));
    for (const seed of SEEDS)
      for (const { bosses } of floors(seed, 40))
        expect(bosses.filter((b) => masters.has(b)).length).toBeLessThanOrEqual(1);
  });

  it("grow harder with every floor, in damage more than in HP", () => {
    for (let n = 1; n < 25; n++) {
      expect(floorHp(n + 1)).toBeGreaterThan(floorHp(n));
      expect(floorHurt(n + 1) / floorHurt(n)).toBeGreaterThan(floorHp(n + 1) / floorHp(n));
    }
  });
});

describe("tower laws", () => {
  it("say in words what they do", () => {
    expect(LAW_IDS.length).toBeGreaterThanOrEqual(8);
    for (const id of LAW_IDS) expect(LAWS[id].text.length).toBeGreaterThan(12);
    for (const id of BLESSING_IDS) expect(BLESSINGS[id].text.length).toBeGreaterThan(5);
  });

  it("are as many as the floor asks for, all different, and suit its bosses", () => {
    for (const seed of SEEDS)
      for (const { n, laws, bosses } of floors(seed, 24)) {
        expect(new Set(laws).size).toBe(lawCount(n));
        expect(laws.every((law) => suits(law, bosses))).toBe(true);
      }
  });

  it("are never unfair together", () => {
    expect(PAIRS.filter(([a, b]) => clash(a, b))).toEqual([]);
  });

  it("clash both ways, never with themselves", () => {
    for (const a of LAW_IDS) {
      expect(clash(a, a)).toBe(false);
      for (const b of LAW_IDS) expect(clash(a, b)).toBe(clash(b, a));
    }
  });
});
