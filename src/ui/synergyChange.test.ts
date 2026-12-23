import { describe, expect, it } from "vitest";
import { CLASS_IDS, FACTIONS, FACTION_IDS, synergyDef } from "../content/army";
import { synergyChange } from "./synergyChange";

const KINGDOM = FACTIONS.kingdom.tiers;

describe("synergyChange", () => {
  it("says what a recruit switches on", () => {
    expect(synergyChange("kingdom", 1, 2)).toEqual({
      kind: "gain",
      tier: 1,
      goal: 2,
      label: "啟動",
      text: KINGDOM[0].text,
    });
    expect(synergyChange("kingdom", 3, 4)).toMatchObject({ kind: "gain", tier: 2, text: KINGDOM[1].text });
  });

  it("says how many more the next effect takes, and what it is", () => {
    expect(synergyChange("kingdom", 0, 1)).toEqual({
      kind: "next",
      tier: 0,
      goal: 2,
      label: "再 1 名",
      text: KINGDOM[0].text,
    });
    // A tier already on: the one after it is the goal.
    expect(synergyChange("kingdom", 2, 3)).toMatchObject({ label: "再 1 名", text: KINGDOM[1].text });
    expect(synergyChange("kingdom", 4, 5)).toMatchObject({ label: "再 1 名", text: KINGDOM[2].text });
  });

  it("warns when a merge switches an effect off", () => {
    expect(synergyChange("kingdom", 4, 3)).toEqual({
      kind: "lose",
      tier: 1,
      goal: 4,
      label: "失去",
      text: KINGDOM[1].text,
    });
    // Two tiers at once (nine copies into one): the greater loss is named.
    expect(synergyChange("kingdom", 6, 3)).toMatchObject({ kind: "lose", tier: 1, text: KINGDOM[2].text });
  });

  it("has nothing left to promise at the top", () => {
    expect(synergyChange("kingdom", 6, 7)).toEqual({
      kind: "top",
      tier: 3,
      goal: 6,
      label: "已滿",
      text: KINGDOM[2].text,
    });
  });

  it("has words for every synergy at every count", () => {
    for (const id of [...FACTION_IDS, ...CLASS_IDS])
      for (let n = 0; n <= 12; n++)
        for (const after of [n + 1, n - 1, n - 3].filter((x) => x >= 0)) {
          const change = synergyChange(id, n, after);
          expect(change.text.length).toBeGreaterThan(3);
          // The heads shown are those the effect in words takes.
          const told = synergyDef(id).tiers.find((t) => t.count === change.goal);
          expect(told?.text).toBe(change.text);
        }
  });
});
