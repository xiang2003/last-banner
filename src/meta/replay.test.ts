import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, ACHIEVEMENT_IDS } from "../content/achievements";
import { DAILY_MERIT } from "../content/daily";
import { MAX_RANK } from "../content/ranks";
import type { RunReport } from "../game/Session";
import { Progress, emptySave, meritFor, readSave } from "./Progress";

function report(patch: Partial<RunReport> = {}): RunReport {
  return {
    hero: "commander",
    stage: "graveyard",
    endless: false,
    won: false,
    retreated: false,
    seconds: 300,
    kills: 800,
    level: 15,
    elites: 0,
    bosses: 0,
    curses: 0,
    enemies: [],
    soldiers: [],
    forms: [],
    secrets: [],
    rank: 0,
    daily: null,
    ...patch,
  };
}

const sum = (rank: number) => meritFor(report({ rank }), false).reduce((n, l) => n + l.amount, 0);

const amount = (lines: { label: string; amount: number }[], label: string) =>
  lines.find((l) => l.label === label)?.amount;

describe("banner ranks", () => {
  it("open one at a time, per stage, by winning", () => {
    const p = new Progress(undefined);
    expect(p.rankOpen("graveyard")).toBe(0);
    p.recordRun(report({ won: true }));
    expect(p.rankOpen("graveyard")).toBe(1);
    expect(p.rankOpen("abyss")).toBe(0);
    expect(p.recordRun(report({ rank: 1 })).rankOpened).toBeNull();
    expect(p.recordRun(report({ rank: 1, won: true })).rankOpened).toBe("二階");
    expect(p.rankOpen("graveyard")).toBe(2);
    expect(p.recordRun(report({ rank: 1, won: true })).rankOpened).toBeNull();
    for (let r = 2; r <= MAX_RANK; r++) p.recordRun(report({ rank: r, won: true }));
    expect(p.rankOpen("graveyard")).toBe(MAX_RANK);
  });

  it("pay more merit the higher they are", () => {
    expect(sum(1)).toBeGreaterThan(sum(0));
    expect(sum(5)).toBe(sum(0) * 2);
  });

  it("go together with endless mode: picking one leaves the other as it is", () => {
    const p = new Progress(undefined);
    p.pickEndless(true);
    p.pickRank(3);
    // Neither is open on a stage that is not won.
    expect(p.picked("graveyard")).toEqual({ endless: false, rank: 0 });
    p.recordRun(report({ won: true }));
    // The first rank is all that is open there so far.
    expect(p.picked("graveyard")).toEqual({ endless: true, rank: 1 });
    p.pickEndless(false);
    expect(p.picked("graveyard")).toEqual({ endless: false, rank: 1 });
    p.pickEndless(true);
    p.pickRank(0);
    expect(p.picked("graveyard")).toEqual({ endless: true, rank: 0 });
  });

  it("are passed in an endless run once the stage's master has fallen", () => {
    const p = new Progress(undefined);
    p.recordRun(report({ won: true }));
    const run = { endless: true, rank: 1 };
    expect(p.recordRun(report({ ...run, fieldTaken: false })).rankOpened).toBeNull();
    expect(p.recordRun(report({ ...run, rank: 0, fieldTaken: true })).rankOpened).toBeNull();
    expect(p.recordRun(report({ ...run, fieldTaken: true })).rankOpened).toBe("二階");
    expect(p.rankOpen("graveyard")).toBe(2);
    // In a normal run only the win counts: the hero may still fall beside the master.
    expect(p.recordRun(report({ rank: 2, fieldTaken: true })).rankOpened).toBeNull();
  });

  it("keep endless records of their own, which a save holds on to", () => {
    const p = new Progress(undefined);
    p.recordRun(report({ endless: true, seconds: 1300, kills: 9000 }));
    const flagged = p.recordRun(report({ endless: true, rank: 3, seconds: 700, kills: 4000 }));
    expect(flagged.endless!.best).toBeNull();
    expect(p.recordRun(report({ endless: true, rank: 3, seconds: 800 })).records).toEqual(["無盡最長存活"]);
    expect(p.data.endlessBest).toEqual({
      "commander/graveyard": { seconds: 1300, kills: 9000 },
      "commander/graveyard/3": { seconds: 800, kills: 4000 },
    });
    expect(readSave(JSON.parse(JSON.stringify(p.data)))!.endlessBest).toEqual(p.data.endlessBest);
  });
});

describe("daily challenge", () => {
  const day = { daily: "2026-12-22" };

  it("pays once a day for playing and once for winning, and keeps the day's best", () => {
    const p = new Progress(undefined);
    const first = p.recordRun(report(day));
    expect(amount(first.lines, "今日首次挑戰")).toBe(DAILY_MERIT.played);
    const won = p.recordRun(report({ ...day, won: true, seconds: 640, kills: 500 }));
    expect(amount(won.lines, "今日首次挑戰")).toBeUndefined();
    expect(amount(won.lines, "每日挑戰獲勝")).toBe(DAILY_MERIT.won);
    expect(amount(p.recordRun(report({ ...day, won: true })).lines, "每日挑戰獲勝")).toBeUndefined();
    expect(p.data.daily).toEqual({ date: day.daily, seconds: 640, kills: 800, won: true, days: 1, wins: 1 });
    p.recordRun(report({ daily: "2026-12-23" }));
    expect(p.data.daily).toMatchObject({ date: "2026-12-23", won: false, days: 2, wins: 1 });
  });

  it("opens nothing and sets no normal record: its hero, stage and camp are borrowed", () => {
    const p = new Progress(undefined);
    const out = p.recordRun(report({ ...day, won: true, stage: "heaven", hero: "thane" }));
    expect(p.data.cleared).toEqual([]);
    expect(p.data.heroWins).toEqual([]);
    expect(p.data.records.bestSeconds).toBe(0);
    expect(amount(out.lines, "首次通關")).toBeUndefined();
  });

  it("a retreat in the first minute does not count as an attempt", () => {
    const p = new Progress(undefined);
    p.recordRun(report({ ...day, retreated: true, seconds: 20 }));
    expect(p.data.daily.days).toBe(0);
  });
});

describe("achievements", () => {
  it("have unique ids and a goal an empty save has not reached", () => {
    expect(new Set(ACHIEVEMENT_IDS).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) expect(a.count(emptySave(), null)).toBeLessThan(a.goal);
  });

  it("pay once, with the run that reaches them", () => {
    const p = new Progress(undefined);
    const first = p.recordRun(report());
    expect(first.achievements).toEqual(["扛起殘旗"]);
    expect(amount(first.lines, "成就")).toBe(20);
    expect(p.data.merit).toBe(first.merit);
    expect(p.recordRun(report()).achievements).toEqual([]);
  });
});

it("tells of an update on every visit until the player waves it off, and of the next one again", () => {
  const p = new Progress(undefined);
  expect(p.newsWaiting("1.17.0")).toBe(false);
  p.recordRun(report());
  expect(p.newsWaiting("1.17.0")).toBe(true);
  p.muteNews("1.17.0");
  expect(p.newsWaiting("1.17.0")).toBe(false);
  expect(p.newsWaiting("1.18.0")).toBe(true);
  expect(readSave(JSON.parse(JSON.stringify(p.data)))!.news).toBe("1.17.0");
  p.muteNews("");
  expect(p.newsWaiting("1.17.0")).toBe(true);
  expect(readSave({ version: 1, news: 7 })!.news).toBe("");
});

it("a save keeps the new fields and drops bad ones; an older save reads as empty ones", () => {
  const p = new Progress(undefined);
  p.recordRun(report({ won: true }));
  p.recordRun(report({ won: true, rank: 1, daily: null }));
  p.recordRun(report({ daily: "2026-12-22" }));
  p.pickRank(2);
  expect(readSave(JSON.parse(JSON.stringify(p.data)))).toEqual(p.data);
  const bad = readSave({
    version: 1,
    ranks: { graveyard: 99, moon: 2 },
    achievements: ["x"],
    daily: { date: "<b>" },
  })!;
  expect(bad.ranks).toEqual({ graveyard: MAX_RANK });
  expect(bad.achievements).toEqual([]);
  expect(bad.daily).toEqual(emptySave().daily);
});
