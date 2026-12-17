import { describe, expect, it } from "vitest";
import { Chests } from "../game/Chests";
import { beamLevel, dropRing } from "./ChestBeacons";

describe("chest beacon", () => {
  it("breathes but never goes dark", () => {
    for (let t = 0; t < 4; t += 0.05) {
      expect(beamLevel(t)).toBeGreaterThan(0.25);
      expect(beamLevel(t)).toBeLessThan(0.6);
    }
  });

  it("sends out one ring that grows and fades, then stops", () => {
    const early = dropRing(10, 10.1)!;
    const late = dropRing(10, 10.7)!;
    expect(late.radius).toBeGreaterThan(early.radius);
    expect(late.level).toBeLessThan(early.level);
    expect(dropRing(10, 11)).toBeNull();
    // A ring from before a restart (time went back) is not shown.
    expect(dropRing(10, 5)).toBeNull();
  });
});

describe("chest serials", () => {
  it("give every drop a new number that follows its chest when another is opened", () => {
    const chests = new Chests();
    chests.drop(0, 0);
    chests.drop(10, 0);
    chests.drop(20, 0);
    const third = chests.serial(2);
    expect(new Set([0, 1, 2].map((k) => chests.serial(k))).size).toBe(3);
    // Opening the first moves the last chest into its slot, serial and all.
    expect(chests.update(0, 0, 0)).toBe(1);
    expect(chests.count).toBe(2);
    expect(chests.x(0)).toBe(20);
    expect(chests.serial(0)).toBe(third);
    chests.drop(30, 0);
    expect(chests.serial(2)).toBeGreaterThan(third);
  });
});
