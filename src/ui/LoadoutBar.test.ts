import { describe, expect, it } from "vitest";
import type { FormId } from "../content/evolutions";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "../content/upgrades";
import { loadoutView, offerIcon, type LoadoutInput } from "./LoadoutBar";

function input(over: Partial<LoadoutInput>): LoadoutInput {
  return {
    weapons: new Map(),
    passives: new Map(),
    evolved: () => undefined,
    awakened: () => false,
    boosts: 0,
    curses: [],
    ...over,
  };
}

describe("loadoutView", () => {
  it("shows every weapon and passive the hero has, with its level", () => {
    const view = loadoutView(
      input({
        weapons: new Map<WeaponId, number>([
          ["whirl", 2],
          ["fireball", 1],
        ]),
        passives: new Map<PassiveId, number>([["swift", 3]]),
      }),
    );
    expect(view.weapons.map((s) => [s.icon, s.badge, s.state])).toEqual([
      ["w:whirl", "2", "normal"],
      ["w:fireball", "1", "normal"],
    ]);
    expect(view.passives.map((s) => [s.icon, s.badge, s.state])).toEqual([["p:swift", "3", "normal"]]);
    expect(view.weapons[0].title).toContain(WEAPONS.whirl.name);
  });

  it("marks a maxed weapon, and gives an evolved one its form's icon and name", () => {
    const max = WEAPONS.chain.levels.length;
    const view = loadoutView(
      input({
        weapons: new Map<WeaponId, number>([
          ["chain", max],
          ["frost", WEAPONS.frost.levels.length],
        ]),
        evolved: (id) => (id === "frost" ? ("blizzard" as FormId) : undefined),
      }),
    );
    expect(view.weapons[0]).toMatchObject({ icon: "w:chain", badge: "MAX", state: "max" });
    expect(view.weapons[1]).toMatchObject({ icon: "f:frost:blizzard", badge: "✦", state: "evolved" });
    expect(view.weapons[1].title).toContain("冰霜新星進化");
  });

  it("marks an awakened passive with its awakening's name, and lists endless extras as text", () => {
    const view = loadoutView(
      input({
        passives: new Map<PassiveId, number>([["armor", PASSIVES.armor.levels.length]]),
        awakened: (id) => id === "armor",
        boosts: 2,
        curses: ["wither"],
      }),
    );
    expect(view.passives[0]).toMatchObject({ badge: "✧", state: "awakened" });
    expect(view.passives[0].title).toContain(PASSIVES.armor.awakening.name);
    expect(view.extras[0]).toBe("∞無盡強化 ×2");
    expect(view.extras).toHaveLength(2);
  });
});

describe("a fused skill", () => {
  it("stands in its weapon's slot under its own name and icon", () => {
    const { weapons } = loadoutView({
      weapons: new Map([["whirl", 5]]),
      passives: new Map(),
      evolved: () => undefined,
      fused: (id) => (id === "whirl" ? "bloodTornado" : undefined),
      remnants: () => [{ weapon: "whirl", form: "bladeStorm" }],
      awakened: () => false,
      boosts: 0,
      curses: [],
    });
    expect(weapons).toEqual([
      {
        icon: "x:bloodTornado",
        badge: "◆",
        state: "fused",
        title: expect.stringMatching(/^噬血龍捲[^]*殘響/),
        remnants: ["f:whirl:bladeStorm"],
      },
    ]);
  });
});

describe("offerIcon", () => {
  it("gives weapon, passive and evolve cards the icon they will have in the bar", () => {
    expect(offerIcon({ kind: "weapon", id: "chain", level: 1 })).toEqual({
      icon: "w:chain",
      state: "normal",
    });
    expect(offerIcon({ kind: "weapon", id: "chain", level: WEAPONS.chain.levels.length })?.state).toBe("max");
    expect(offerIcon({ kind: "passive", id: "regen", level: PASSIVES.regen.levels.length })).toEqual({
      icon: "p:regen",
      state: "awakened",
    });
    expect(offerIcon({ kind: "evolve", id: "whirl", form: "bloodWhirl" })).toEqual({
      icon: "f:whirl:bloodWhirl",
      state: "evolved",
    });
    expect(offerIcon({ kind: "fuse", id: "bloodTornado" })).toEqual({
      icon: "x:bloodTornado",
      state: "fused",
    });
    expect(offerIcon({ kind: "heal", amount: 30 })).toBeNull();
  });
});
