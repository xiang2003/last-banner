import { describe, expect, it } from "vitest";
import { HERO_IDS } from "../content/heroes";
import { schoolsOf } from "../content/schools";
import { STAGE_IDS } from "../content/stages";
import type { RunReport } from "../game/Session";
import {
  against,
  LETTER_HEROES,
  LETTER_LANDS,
  LETTER_MERIT,
  letterOf,
  openLetter,
  readLetters,
  sealLetter,
  type Letter,
} from "./letter";
import { Progress } from "./Progress";

const BATTLE: Letter = {
  hero: "thane",
  tale: false,
  stage: "frost",
  endless: false,
  rank: 7,
  school: schoolsOf("thane")[1],
  seed: 4_000_000_007,
  won: false,
  score: 512,
  kills: 1830,
  pace: [41, 187, 420, 715, 990, 1204, 1510, 1802],
  banner: "1.3.05.02.11.07".split(".").map(Number).join("."),
};
const STORY: Letter = {
  ...BATTLE,
  hero: "dancer",
  tale: true,
  stage: "forest",
  rank: 0,
  school: null,
  won: true,
  score: 90,
  kills: 0,
  pace: [],
  banner: null,
};
const run = (of: Partial<RunReport>): RunReport => ({
  hero: "thane",
  stage: "frost",
  endless: false,
  won: false,
  retreated: false,
  seconds: 300,
  kills: 500,
  level: 12,
  elites: 3,
  bosses: 1,
  curses: 0,
  enemies: [],
  soldiers: [],
  forms: [],
  secrets: [],
  rank: 0,
  daily: null,
  ...of,
});
const told = (score: number, won = true) =>
  run({ hero: "dancer", stage: "forest", won, tale: { id: "dancer", won, medals: 2, score } });
/** (Never to be changed: somebody may still have it.) */
const SENT = "AQgjdu5rKAeABKYOAQMFAgsHCCmSAekBpwKTAtYBsgKkAuiE";
const fuse = (score: number) => run({ tale: { id: "sapper", won: true, medals: 2, score } });
const memory = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
  };
};

describe("戰書", () => {
  it("has a number for every hero and every battlefield", () => {
    expect([...LETTER_HEROES].toSorted()).toEqual([...HERO_IDS].toSorted());
    expect([...LETTER_LANDS].toSorted()).toEqual([...STAGE_IDS].toSorted());
  });

  it("comes out of a link as it went in, and is short", () => {
    for (const letter of [BATTLE, STORY]) {
      const code = sealLetter(letter);
      expect(code).toMatch(/^[\w-]+$/);
      expect(openLetter(code)).toEqual(letter);
    }
    expect(sealLetter(STORY).length).toBeLessThan(24);
    expect(sealLetter(BATTLE).length).toBeLessThan(64);
  });

  it("still reads what was sent when there were letters for the first time", () => {
    expect(openLetter(SENT)).toEqual(BATTLE);
  });

  it("is not taken in by what is none", () => {
    const code = sealLetter(BATTLE);
    const slips = [...code].map((c, k) => code.slice(0, k) + (c === "A" ? "B" : "A") + code.slice(k + 1));
    expect(slips.filter((slip) => openLetter(slip) !== null)).toEqual([]);
    for (const other of ["", "hello", code.slice(4), `${code}AA`, "A".repeat(40), "%3Cscript%3E".repeat(3)])
      expect(openLetter(other)).toBeNull();
  });

  it("is written for a battle that was fought out and a story that was told, and nothing else", () => {
    const sealed = { seed: 9, banner: null, pace: [50] };
    expect(letterOf(run({ won: true, seconds: 600.7 }), sealed)).toMatchObject({ won: true, score: 600 });
    expect(letterOf(told(77), sealed)).toMatchObject({ tale: true, score: 77, pace: [] });
    for (const other of [run({ retreated: true }), run({ daily: "2027-01-02" }), told(77, false)])
      expect(letterOf(other, sealed)).toBeNull();
  });

  it("weighs a battle by who won, then by time, then by the slain", () => {
    expect(against(BATTLE, run({ won: true, seconds: 10 }))).toBeGreaterThan(0);
    expect(against(BATTLE, run({ seconds: 513 }))).toBeGreaterThan(0);
    expect(against(BATTLE, run({ seconds: 511, kills: 9999 }))).toBeLessThan(0);
    expect(against(BATTLE, run({ seconds: 512.9, kills: 1831 }))).toBeGreaterThan(0);
    const won = { ...BATTLE, won: true };
    expect(against(won, run({ won: true, seconds: 500 }))).toBeGreaterThan(0);
    expect(against(won, run({ won: true, seconds: 520 }))).toBeLessThan(0);
  });

  it("weighs a story by what it counts, also where less is better", () => {
    expect([91, 90, 89].map((score) => Math.sign(against(STORY, told(score))))).toEqual([1, 0, -1]);
    expect(against(STORY, told(99, false))).toBeLessThan(0);
    expect(against({ ...STORY, hero: "sapper" }, fuse(80))).toBeGreaterThan(0);
  });

  it("pays for beating it once, and opens nothing on the field it lent", () => {
    const progress = new Progress(memory());
    const better = run({ won: true, seconds: 600, kills: 2000 });
    const first = progress.recordRun(better, Math.random, BATTLE);
    expect(first.lines.map(({ amount }) => amount)).toContain(LETTER_MERIT);
    expect(progress.data.cleared).toEqual([]);
    expect(progress.data.records.runs).toBe(0);
    const again = progress.recordRun(better, Math.random, BATTLE);
    expect(again.merit).toBe(
      first.merit - LETTER_MERIT - first.lines.slice(2).reduce((s, l) => s + l.amount, 0),
    );
    expect(progress.data.letters.won).toBe(1);
  });

  it("books a story that answers one like any other, with its due on top", () => {
    const progress = new Progress(memory());
    const { lines } = progress.recordRun(told(95), Math.random, STORY);
    expect(lines.slice(0, 2).map(({ amount }) => amount)).toEqual([400, LETTER_MERIT]);
    expect(progress.data.tales.best.dancer?.score).toBe(95);
  });

  it("reads a save from before there were any, and a broken one", () => {
    for (const data of [undefined, null, 3, { won: "x", paid: 4 }, { won: -2, paid: ["junk"] }])
      expect(readLetters(data)).toEqual({ won: 0, paid: [] });
  });
});
