import { describe, expect, it } from "vitest";
import { Chronicle } from "../../game/Chronicle";
import { tellRun } from "../../meta/novel";
import { byTheFire, wait } from "../../test-support/raidRun";
import { novelRun } from "./novelRun";

describe("what the storyteller is told", () => {
  const run = byTheFire({ guards: ["paladin", "lich"] });
  const chronicle = new Chronicle(run.session, () => 0);
  chronicle.begin();
  wait(run, 40);
  const told = novelRun(run.session, "won", chronicle.deeds);

  it("says what it was, who did it, and who did most of it, without the signs of the damage table", () => {
    expect(told).toMatchObject({ hero: "commander", way: "raid", ending: "won", endless: false });
    expect(told.seconds).toBeGreaterThan(39);
    expect(told.kills).toBeGreaterThan(0);
    expect(told.weapon).not.toBe("");
    expect(told.soldiers).toContain("步兵");
    expect(told.best!.share).toBeGreaterThan(0);
    expect(told.best!.share).toBeLessThanOrEqual(100);
    expect(`${told.weapon}${told.best!.name}`).not.toMatch(/[✦◆✧・]/u);
  });

  it("keeps the deeds as they were, and a chapter can be made of them", () => {
    expect(told.deeds[0]).toEqual({ id: "keeps", who: "領主指揮官", at: 0 });
    chronicle.begin();
    expect(chronicle.deeds).toHaveLength(1);
    expect(
      tellRun(told, 1, new Set(), () => 0.4)
        .text.flat()
        .join(""),
    ).toContain("守夜的不是別人");
  });
});
