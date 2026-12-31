import { describe, expect, it } from "vitest";
import type { RunReport } from "../game/Session";
import { epic, History, KEPT, lineOf, tally } from "./history";

const reportOf = (over: Partial<RunReport> = {}): RunReport => ({
  hero: "commander",
  stage: "graveyard",
  endless: false,
  won: false,
  retreated: false,
  seconds: 300.4,
  kills: 500,
  level: 10,
  elites: 1,
  bosses: 0,
  curses: 0,
  enemies: [],
  soldiers: [],
  forms: [],
  secrets: [],
  rank: 2,
  daily: null,
  ...over,
});

const slainBy = (enemy: "skeleton" | "dartThrower"): Partial<RunReport> => ({
  rival: { found: null, beaten: false, won: false, slayer: { enemy, arms: [] } },
});

const line = (over: Partial<RunReport>) => lineOf(reportOf(over), 0, 0);

/** A browser's store. */
const shelf = () => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  };
};

describe("戰史", () => {
  it("a run is written down and can be read again", () => {
    const store = shelf();
    const history = new History(store, 12);
    history.book(reportOf(slainBy("dartThrower")), 88, 1000);
    history.book(reportOf({ won: true, hero: "paladin", daily: "2026-12-31" }), 120, 2000);
    const again = new History(store, 14);
    expect(again.lines).toEqual([
      { ...history.lines[0], seconds: 300, slayer: "dartThrower", fate: "lost", merit: 88, at: 1000 },
      { ...history.lines[1], seconds: 300, way: "daily", fate: "won", hero: "paladin", slayer: null },
    ]);
    // Twelve were fought before there was a wall, and that does not change.
    expect(again.early).toBe(12);
  });

  it("tells one way to fight from another, and how it ended", () => {
    expect(line({ endless: true, fieldTaken: true })).toMatchObject({ way: "endless", fate: "won" });
    expect(line({ endless: true })).toMatchObject({ way: "endless", fate: "lost" });
    expect(line({ retreated: true, ...slainBy("skeleton") })).toMatchObject({ fate: "home", slayer: null });
    const march = { stops: 3, path: [], master: "lichKing" as const };
    expect(line({ march })).toMatchObject({ way: "march", fate: "lost" });
  });

  it("the oldest fade, and are still counted", () => {
    const store = shelf();
    const history = new History(store);
    for (let k = 0; k < KEPT + 5; k++) history.book(reportOf({ level: 1 + (k % 9) }), k, k);
    const again = new History(store);
    expect(again.lines).toHaveLength(KEPT);
    expect(again.lines[0].at).toBe(5);
    expect(again.early).toBe(5);
    // (All of it is less than what a picture takes.)
    expect([...store.kept.values()].join("").length).toBeLessThan(40_000);
  });

  it("nonsense is not read, and what a newer version wrote is left alone", () => {
    const store = shelf();
    new History(store).book(reportOf(), 1, 1);
    const [key] = store.kept.keys();
    const { runs } = JSON.parse(store.getItem(key)!) as { runs: unknown[][] };
    const bad = [7, [], runs[0].with(3, "nobody"), runs[0].with(1, 99), runs[0].with(6, "long"), runs[0]];
    store.setItem(key, JSON.stringify({ v: 1, early: -3, runs: bad }));
    expect(new History(store, 4)).toMatchObject({ early: 4, lines: [{ hero: "commander" }] });
    for (const text of ["{", "null", "[]", '{"v":"x"}']) {
      store.setItem(key, text);
      expect(new History(store, 4)).toMatchObject({ early: 4, lines: [] });
    }
    const newer = JSON.stringify({ v: 9, runs: [] });
    store.setItem(key, newer);
    new History(store).book(reportOf(), 1, 1);
    expect(store.getItem(key)).toBe(newer);
  });

  it("a full store costs the wall, and nothing else", () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("no room");
      },
    };
    const history = new History(full);
    history.book(reportOf(), 1, 1);
    expect(history.lines).toHaveLength(1);
  });

  it("all of them together tell who went out, who struck them down, and a sentence of it", () => {
    const night = { kills: 0, won: true } as unknown as NonNullable<RunReport["throne"]>;
    const lines = [
      reportOf({ won: true, seconds: 754 }),
      reportOf(slainBy("skeleton")),
      reportOf(slainBy("skeleton")),
      reportOf({ hero: "thane", ...slainBy("dartThrower") }),
      reportOf({ hero: "lich", won: true, throne: night }),
    ].map((report) => lineOf(report, 0, 0));
    const { heroes, slayers } = tally(lines);
    expect(heroes).toEqual([
      { id: "commander", runs: 3, won: 1 },
      { id: "thane", runs: 1, won: 0 },
    ]);
    expect(slayers[0]).toEqual({ id: "skeleton", times: 2 });
    expect(epic(lines)).toMatch(/^五戰，二勝。最常倒在.+面前。最長的一仗打了十二分鐘。$/);
    expect(epic(lines.slice(1, 2))).toBe("一戰，還沒有勝過。最長的一仗打了五分鐘。");
    expect(epic([])).toBe("");
  });
});
