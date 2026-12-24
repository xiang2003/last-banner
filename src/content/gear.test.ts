import { describe, expect, it } from "vitest";
import {
  FORGE,
  FORGE_TOP,
  GEAR_IDS,
  GEAR_SLOTS,
  floorYield,
  gearDef,
  gearText,
  rollQuality,
  salvageOf,
  yieldText,
  type Quality,
} from "./gear";

describe("the craftsman's equipment", () => {
  it("every level he makes pieces at brings one for each slot", () => {
    const levels = [1, 2, 3, 4];
    for (const slot of GEAR_SLOTS)
      expect(GEAR_IDS.filter((id) => gearDef(id).slot === slot).map((id) => gearDef(id).level)).toEqual(
        levels,
      );
    expect(FORGE.pieces).toHaveLength(levels.length);
  });

  it.each(GEAR_IDS)("%s: the better it is made the more it does, and it says so", (id) => {
    const { values } = gearDef(id);
    const [first, second] = values;
    const sign = Math.sign(second - first);
    for (let q = 1; q < values.length; q++) expect(Math.sign(values[q] - values[q - 1])).toBe(sign);
    for (const quality of [0, 1, 2, 3] as const)
      expect(gearText({ id, quality })).toContain(String(values[quality]));
  });

  it("the chances add up, and a higher level never does worse", () => {
    expect(FORGE.odds).toHaveLength(FORGE_TOP);
    const mean = FORGE.odds.map((row) => row.reduce((sum, chance, q) => sum + chance * q, 0));
    for (const row of FORGE.odds) expect(row.reduce((sum, chance) => sum + chance, 0)).toBe(100);
    expect(mean).toEqual(mean.toSorted((a, b) => a - b));
  });

  it("rolls each quality as often as the level says", () => {
    for (let level = 1; level <= FORGE_TOP; level++) {
      const seen = [0, 0, 0, 0];
      for (let k = 0; k < 100; k++) seen[rollQuality(level, () => (k + 0.5) / 100)]++;
      expect(seen).toEqual([...FORGE.odds[level - 1]]);
    }
  });

  it("taking a piece apart never gives back more than it cost", () => {
    for (const id of GEAR_IDS) {
      const back = ([0, 1, 2, 3] as Quality[]).map((quality) => salvageOf({ id, quality }));
      const cost = FORGE.pieces[gearDef(id).level - 1];
      for (const { merit, iron, core } of back) {
        expect(merit).toBe(0);
        expect(iron).toBeLessThanOrEqual(cost.iron);
        expect(core).toBeLessThanOrEqual(cost.core);
      }
    }
  });

  it("every floor yields more than the one below, and every fifth a 塔心 and a finished piece", () => {
    expect(floorYield(1)).toEqual({ iron: 3, core: 0, quality: null });
    expect(floorYield(5)).toEqual({ iron: 7, core: 1, quality: 1 });
    expect(floorYield(10)).toEqual({ iron: 12, core: 2, quality: 2 });
    expect(floorYield(20)).toEqual({ iron: 22, core: 4, quality: 3 });
    expect(yieldText(1)).toEqual(["天鐵\u00a03"]);
    expect(yieldText(10)).toEqual(["天鐵\u00a012", "塔心\u00a02", "史詩裝備一件"]);
  });
});
