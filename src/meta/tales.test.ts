import { describe, expect, it } from "vitest";
import { HERO_IDS, type HeroId } from "../content/heroes";
import { medalsFor, TALE, TALES } from "../content/tales";
import { PLAIN_RUN, type RunReport } from "../game/Session";
import { inTale } from "../test-support/taleRun";
import { emptySave, Progress, readSave, type SaveData } from "./Progress";
import { newTales, outdoes, readTales } from "./tales";

/** What comes of `id`'s story, told to its end with `score` (or left before it). */
const reportOf = (id: HeroId, score: number, won = true): RunReport => ({
  ...inTale(id).session.report(),
  won,
  tale: { id, won, score, medals: won ? medalsFor(id, score) : 0 },
});
const camp = (part: Partial<SaveData> = {}) => {
  const progress = new Progress(undefined);
  Object.assign(progress.data, part);
  return progress;
};
const told = (progress: Progress, id: HeroId, score: number) => progress.recordRun(reportOf(id, score));
const names = (progress: Progress, id: HeroId, score: number) => [...told(progress, id, score).achievements];

describe("英雄外傳 in the save", () => {
  it("is open to whoever has won a run with that hero", () => {
    const progress = camp({ heroWins: ["lich"] });
    expect([progress.taleOpen("lich"), progress.taleOpen("banner")]).toEqual([true, false]);
  });

  it("pays every medal once, and a little for telling it again", () => {
    const progress = camp();
    const first = told(progress, "commander", 9);
    expect(first.tale).toMatchObject({ before: null, merit: TALE.merit[0] + TALE.merit[1] });
    expect(told(progress, "commander", 7).tale?.merit).toBe(TALE.again);
    expect(told(progress, "commander", 12).tale?.merit).toBe(TALE.merit[2]);
    expect(progress.data.tales).toEqual({ runs: 3, best: { commander: { medals: 3, score: 12 } } });
  });

  it("keeps the best of it, which is the least where less is better", () => {
    expect([outdoes("lich", 90, 120), outdoes("commander", 9, 12)]).toEqual([true, false]);
    const progress = camp();
    told(progress, "lich", 150);
    expect(told(progress, "lich", 160).records).toEqual([]);
    expect(told(progress, "lich", 92).records).toEqual([`外傳「${TALES.lich.name}」`]);
    expect(progress.data.tales.best.lich).toEqual({ medals: 3, score: 92 });
  });

  it("has nothing for a story without an end but its being begun", () => {
    const progress = camp();
    const before = progress.data.merit;
    const outcome = progress.recordRun(reportOf("dancer", 40, false));
    expect([outcome.merit, progress.data.merit - before]).toEqual([0, 0]);
    expect(progress.data.tales).toEqual({ runs: 1, best: {} });
  });

  it("is no run of the hero's: it wins no land, opens nobody and breaks no record", () => {
    const progress = camp();
    const before = structuredClone(progress.data);
    told(progress, "paladin", 95);
    const { cleared, heroWins, records, codex } = progress.data;
    expect({ cleared, heroWins, codex }).toEqual({
      cleared: before.cleared,
      heroWins: before.heroWins,
      codex: before.codex,
    });
    expect({ ...records, meritEarned: 0 }).toEqual({ ...before.records, meritEarned: 0 });
  });

  it("reaches what is about the stories, and no feat of a run", () => {
    const progress = camp();
    expect(names(progress, "commander", 6)).toEqual(["話說當年"]);
    expect(names(progress, "commander", 12)).toEqual(["一字不漏"]);
    const rest = HERO_IDS.filter((id) => id !== "commander");
    const seen = rest.flatMap((id) => names(progress, id, TALES[id].marks[0]));
    expect(seen).toEqual(["英雄譜"]);
    const all = rest.flatMap((id) => names(progress, id, TALES[id].marks[2]));
    expect(all).toEqual(["滿篇星光"]);
  });

  it("reads what was stored, and makes the best of what is broken", () => {
    const best = {
      commander: { medals: 7, score: 12 },
      lich: { medals: 0, score: 3 },
      nobody: { medals: 1 },
    };
    expect(readTales({ runs: 0, best })).toEqual({ runs: 1, best: { commander: { medals: 3, score: 12 } } });
    expect(["x", null, undefined, [], 3].map(readTales)).toEqual(Array.from({ length: 5 }, newTales));
    const { tales: _, ...old } = emptySave();
    expect(readSave(old)!.tales).toEqual(newTales());
  });

  it("has a report of its own from a run", () => {
    expect(inTale("sapper").session.report().tale).toMatchObject({ id: "sapper", won: false });
    expect(PLAIN_RUN.tale).toBeUndefined();
  });
});
