import { describe, expect, it } from "vitest";
import { UNLOCKS, UNLOCK_IDS } from "../../content/armory";
import { COMING } from "../../content/coming";
import { HERO_IDS, heroDef } from "../../content/heroes";
import { TOOL_ART } from "./shop";

describe("the shop's 解鎖 shelf", () => {
  it("has a hero who can be played or a picture for everything it sells", () => {
    const heroes = new Set<string>(HERO_IDS.map((id) => heroDef(id).unlock ?? ""));
    expect(UNLOCK_IDS.filter((id) => !heroes.has(id) && !TOOL_ART[id])).toEqual([]);
  });

  it("does not sell a hero who is still to come", () => {
    expect(UNLOCK_IDS.filter((id) => COMING.heroes.has(id))).toEqual([]);
    expect(UNLOCK_IDS).toHaveLength(Object.keys(UNLOCKS).filter((id) => !COMING.heroes.has(id)).length);
  });
});
