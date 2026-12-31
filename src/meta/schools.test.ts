import { describe, expect, it } from "vitest";
import { HERO_IDS } from "../content/heroes";
import { SCHOOL_ICONS } from "../content/schoolIcons";
import { SCHOOL_IDS, SCHOOLS, schoolsOf } from "../content/schools";
import { enemy, field } from "../test-support/schools";
import { Progress } from "./Progress";

describe("流派 in the save", () => {
  it("opens with a win of that hero, and is the hero's way until another is picked", () => {
    const progress = new Progress(undefined);
    progress.pickSchool("paladin", "oath");
    expect(progress.schoolOf("paladin")).toBeUndefined();
    progress.data.heroWins.push("paladin");
    expect(progress.schoolOpen("oath")).toBe(true);
    expect(progress.schoolOpen("draw")).toBe(false);
    progress.pickSchool("paladin", "oath");
    expect([progress.schoolOf("paladin"), progress.schoolOf("blademaster")]).toEqual(["oath", undefined]);
    progress.pickSchool("paladin", null);
    expect(progress.schoolOf("paladin")).toBeUndefined();
  });

  it("tells of a school learnt once, with the first win of that hero", () => {
    const run = field(undefined, "banner");
    const progress = new Progress(undefined);
    const report = { ...run.session.report(), won: true };
    expect(progress.recordRun(report).learnt).toEqual(["flags"]);
    expect(progress.recordRun(report).learnt).toEqual([]);
    expect(progress.recordRun({ ...report, hero: "lich", won: false }).learnt).toEqual([]);
  });

  it("keeps who won with a school apart from who won without", () => {
    const run = field("flags");
    enemy(run, 3, 0);
    const progress = new Progress(undefined);
    progress.data.heroWins.push("banner");
    progress.recordRun({ ...run.session.report(), won: true });
    expect(progress.data.schoolWins).toEqual(["flags"]);
  });

  it("teaches a hero's second school with a win by the first, and not before", () => {
    const run = field("flags");
    enemy(run, 3, 0);
    const progress = new Progress(undefined);
    progress.data.heroWins.push("banner");
    progress.pickSchool("banner", "resolve");
    expect([progress.schoolOpen("resolve"), progress.schoolOf("banner")]).toEqual([false, undefined]);
    expect(progress.recordRun({ ...run.session.report(), won: true }).learnt).toEqual(["resolve"]);
    progress.pickSchool("banner", "resolve");
    expect(progress.schoolOf("banner")).toBe("resolve");
    for (const id of HERO_IDS) expect(schoolsOf(id)).toHaveLength(2);
  });

  it("never sends a hero another's way", () => {
    const progress = new Progress(undefined);
    progress.data.heroWins.push("paladin", "blademaster");
    progress.pickSchool("paladin", "draw");
    expect(progress.data.schools).toEqual({});
  });

  it("gives every school a hero and an emblem of the size of the others", () => {
    expect(HERO_IDS.flatMap(schoolsOf).toSorted()).toEqual(SCHOOL_IDS.toSorted());
    for (const id of SCHOOL_IDS) {
      expect(HERO_IDS).toContain(SCHOOLS[id].hero);
      const { rows, palette } = SCHOOL_ICONS[id];
      expect(rows.map((row) => row.length)).toEqual(Array.from({ length: 12 }, () => 12));
      expect([...rows.join("")].every((c) => c === "." || c in palette)).toBe(true);
    }
  });
});
