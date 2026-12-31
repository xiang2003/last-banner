import { describe, expect, it } from "vitest";
import { SCENE_IDS, sceneDef, STATUES } from "../content/fates";
import { markOf } from "./fateCard";

describe("the cards of 奇遇", () => {
  it("whatever a choice brings has a picture and can be read", () => {
    const ends = [
      ...SCENE_IDS.flatMap((id) => sceneDef(id).choices).flatMap((c) => c.ends),
      ...Object.values(STATUES),
    ];
    const boons = ends.flatMap((end) => end.boons);
    expect(boons.length).toBeGreaterThan(60);
    for (const boon of boons) {
      const mark = markOf(boon);
      expect(Object.values(mark).length).toBeGreaterThan(1);
      expect(JSON.stringify(mark)).not.toMatch(/undefined|NaN|null/);
    }
  });
});
