import { describe, expect, it } from "vitest";
import { xpToNext } from "../content/balance";
import { PASSIVES, WEAPONS } from "../content/upgrades";
import { seededRng } from "../util/rng";
import { Experience, Loadout, describeOffer } from "./progression";

describe("Experience", () => {
  it("needs more XP for each level", () => {
    for (let l = 1; l < 20; l++) expect(xpToNext(l + 1)).toBeGreaterThan(xpToNext(l));
  });

  it("levels up and carries the remainder", () => {
    const xp = new Experience();
    expect(xp.add(xpToNext(1) - 1)).toBe(0);
    expect(xp.add(3)).toBe(1);
    expect(xp.level).toBe(2);
    expect(xp.xp).toBe(2);
  });

  it("can gain several levels from one big pickup", () => {
    const xp = new Experience();
    expect(xp.add(xpToNext(1) + xpToNext(2) + xpToNext(3))).toBe(3);
    expect(xp.level).toBe(4);
    expect(xp.xp).toBe(0);
  });
});

describe("Loadout", () => {
  it("starts with only the starting weapon", () => {
    const l = new Loadout();
    l.reset("whirl");
    expect([...l.weapons]).toEqual([["whirl", 1]]);
    expect(l.passives.size).toBe(0);
  });

  it("offers distinct cards for the next level of each item", () => {
    const l = new Loadout();
    l.reset("whirl");
    const offers = l.rollOffers(seededRng(1));
    expect(offers).toHaveLength(3);
    const keys = offers.map((o) => (o.kind === "heal" ? "heal" : `${o.kind}:${o.id}`));
    expect(new Set(keys).size).toBe(3);
    // The owned whirl offers its next level; anything new starts at level 1.
    const levels = offers.map((o) => (o.kind === "heal" ? 0 : o.level));
    const expected = offers.map((o) => (o.kind === "weapon" && o.id === "whirl" ? 2 : 1));
    expect(levels).toEqual(expected);
  });

  it("never offers an item past its max level, and heals when all is maxed", () => {
    const l = new Loadout();
    l.reset("whirl");
    for (const id of Object.keys(WEAPONS) as (keyof typeof WEAPONS)[])
      l.weapons.set(id, WEAPONS[id].levels.length);
    for (const id of Object.keys(PASSIVES) as (keyof typeof PASSIVES)[])
      l.passives.set(id, PASSIVES[id].levels.length);
    expect(l.candidates()).toEqual([]);
    expect(l.rollOffers(seededRng(2))).toEqual([{ kind: "heal", amount: 30 }]);
  });

  it("combines passives", () => {
    const l = new Loadout();
    l.reset("whirl");
    l.apply({ kind: "passive", id: "swift", level: 2 });
    l.apply({ kind: "passive", id: "vigor", level: 1 });
    const s = l.passiveStats();
    expect(s.moveSpeedMul).toBeCloseTo(1.2);
    expect(s.maxHpBonus).toBe(20);
    expect(s.pickupRadiusMul).toBe(1);
  });

  it("describes new items and level-ups differently", () => {
    expect(describeOffer({ kind: "weapon", id: "fireball", level: 1 }).tag).toBe("新武器");
    expect(describeOffer({ kind: "weapon", id: "fireball", level: 2 }).tag).toBe("Lv 2");
  });
});
