import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "../content/achievements";
import { HERO_IDS } from "../content/heroes";
import { SAND, SAND_GRADES } from "../content/sand";
import { STAGE_IDS } from "../content/stages";
import type { SandRecord } from "../game/sand/SandTable";
import type { RunReport } from "../game/Session";
import { seededRng } from "../util/rng";
import { lineOf } from "./history";
import { emptySave, Progress, readSave, type SaveData } from "./Progress";
import { bookSand, drawLands, gradesOpen, newSand, readSand, worthOf } from "./sand";

const ALL = SAND.waves;
const table = (over: Partial<SandRecord> = {}): SandRecord => ({
  grade: 0,
  lands: ["graveyard", "abyss", "swamp"],
  broken: ALL,
  retries: 1,
  seconds: 210.6,
  lineup: [{ type: "footman", star: 3 }],
  tactics: ["granary"],
  ...over,
});
const reportOf = (over: Partial<SandRecord> = {}, hero: RunReport["hero"] = "commander"): RunReport => {
  const sand = table(over);
  return {
    hero,
    stage: sand.lands[0],
    endless: false,
    won: sand.broken >= ALL,
    retreated: false,
    seconds: sand.seconds,
    kills: 400,
    level: 10,
    elites: 20,
    bosses: 1,
    curses: 0,
    enemies: ["skeleton"],
    soldiers: ["footman"],
    forms: [],
    secrets: [],
    rank: 0,
    daily: null,
    sand,
  };
};
const campWith = (part: Partial<SaveData> = {}) => {
  const progress = new Progress(undefined);
  Object.assign(progress.data, { cleared: ["graveyard", "abyss"], ...part });
  return progress;
};
const feats = (over: Partial<SandRecord>, camp = campWith(), hero?: RunReport["hero"]) =>
  camp.recordRun(reportOf(over, hero)).achievements;

/** What a save with these battlefields won remembers of the way that was picked last. */
const picked = (cleared: SaveData["cleared"]) => readSave({ ...emptySave(), cleared, mode: "sand" })!.mode;

describe("沙盤推演 in the save", () => {
  it("opens with the first battlefield won, and the next grade with a table won", () => {
    const camp = campWith({ cleared: [] });
    expect(camp.sandOpen).toBe(false);
    camp.data.cleared.push("graveyard");
    expect(camp.sandOpen).toBe(true);
    camp.pickTable(2);
    expect(camp.data.sand.grade).toBe(0);
    camp.recordRun(reportOf());
    camp.pickTable(2);
    expect(camp.data.sand.grade).toBe(1);
    expect(camp.nextTable(seededRng(1)).grade).toBe(1);
  });

  it("is picked again only while it is open", () => {
    expect(picked(["graveyard"])).toBe("sand");
    expect(picked([])).toBe("");
  });

  it("draws the people of three lands that were won, each once while there are enough", () => {
    for (let seed = 1; seed < 20; seed++) {
      const three = drawLands(STAGE_IDS, seededRng(seed));
      expect(new Set(three).size).toBe(3);
      const two = drawLands(["abyss", "frost"], seededRng(seed));
      expect(new Set(two)).toEqual(new Set(["abyss", "frost"]));
      expect(drawLands(["swamp"], seededRng(seed))).toEqual(["swamp", "swamp", "swamp"]);
    }
    expect(drawLands([], seededRng(1))).toEqual([STAGE_IDS[0], STAGE_IDS[0], STAGE_IDS[0]]);
  });

  it("remembers how far every hero has come, for each grade by itself", () => {
    const book = newSand();
    const far = (over: Partial<SandRecord>, hero?: RunReport["hero"]) => {
      const { before } = bookSand(book, reportOf(over, hero), "2027-01-02")!;
      return [before, book.far[hero ?? "commander"]];
    };
    expect(far({ broken: 4 })).toEqual([0, [4, 0, 0]]);
    expect(far({ broken: 3 })).toEqual([4, [4, 0, 0]]);
    expect(far({})).toEqual([4, [ALL, 0, 0]]);
    expect(far({ grade: 2, broken: 2 })).toEqual([0, [ALL, 0, 2]]);
    expect(far({ broken: 0 }, "lich")).toEqual([0, undefined]);
    expect([book.runs, book.wins, book.won]).toEqual([5, 1, [1, 0, 0]]);
    expect(bookSand(book, { ...reportOf(), sand: undefined }, "2027-01-02")).toBeUndefined();
  });

  it("says which grade it has opened, and only the first time", () => {
    const book = newSand();
    const opens = (over: Partial<SandRecord>) => bookSand(book, reportOf(over), "2027-01-02")!.opens;
    expect(opens({ broken: 9 })).toBeNull();
    expect(opens({})).toBe(1);
    expect(opens({})).toBeNull();
    expect(gradesOpen(book)).toBe(2);
    expect(opens({ grade: 1 })).toBe(2);
    expect(opens({ grade: 2 })).toBeNull();
    expect(gradesOpen(book)).toBe(3);
  });

  it("pays for every formation, for all of them, and on one day only for what is new", () => {
    for (const [k, { merit }] of SAND_GRADES.entries()) {
      expect(worthOf(k, 0)).toBe(0);
      expect(worthOf(k, ALL)).toBe(merit);
      expect(worthOf(k, ALL - 1)).toBeLessThanOrEqual(merit / 2);
    }
    const book = newSand();
    const paid = (over: Partial<SandRecord>, day = "2027-01-02") => {
      const out = bookSand(book, reportOf(over), day)!;
      return [out.merit, out.paid];
    };
    expect(paid({ broken: 0 })).toEqual([0, false]);
    expect(paid({ broken: 5 })).toEqual([worthOf(0, 5), false]);
    expect(paid({ broken: 5 })).toEqual([0, true]);
    expect(paid({})).toEqual([worthOf(0, ALL) - worthOf(0, 5), false]);
    expect(paid({}, "2027-01-02")).toEqual([0, true]);
    expect(paid({ grade: 1 })).toEqual([SAND_GRADES[1].merit, false]);
    expect(paid({}, "2027-01-03")).toEqual([SAND_GRADES[0].merit, false]);
  });

  it("books nothing of it as a run over a battlefield", () => {
    const camp = campWith();
    const before = structuredClone(camp.data);
    const outcome = camp.recordRun(reportOf());
    const { sand, merit, records, achievements, ...rest } = camp.data;
    const { sand: s, merit: m, records: r, achievements: a, ...was } = before;
    expect(rest).toEqual(was);
    expect({ ...records, meritEarned: 0 }).toEqual({ ...r, meritEarned: 0 });
    expect(sand.wins - s.wins).toBe(1);
    expect(achievements.length - a.length).toBe(outcome.achievements.length);
    expect(merit - m).toBe(outcome.merit);
    expect(outcome.loot).toEqual({ iron: 0, core: 0, pieces: [] });
    expect(outcome.lines[0]).toEqual({ label: "破盡十陣", amount: SAND_GRADES[0].merit });
    expect(camp.recordRun(reportOf({ grade: 1, broken: 3 })).lines[0].label).toBe("破 3 陣");
  });

  it("says when somebody has come farther than ever", () => {
    const camp = campWith();
    expect(camp.recordRun(reportOf({ broken: 3 })).records).toEqual([]);
    expect(camp.recordRun(reportOf({ broken: 3 })).records).toEqual([]);
    expect(camp.recordRun(reportOf({ broken: 6 })).records).toEqual(["沙盤推演破 6 陣"]);
  });

  it("knows its own feats, and leaves those of a run alone", () => {
    expect(feats({ broken: 9 })).toEqual([]);
    expect(feats({})).toEqual(["紙上談兵"]);
    expect(feats({ retries: 0 })).toEqual(["紙上談兵", "一氣呵成"]);
    const three = Array.from({ length: 3 }, () => ({ type: "footman", star: 3 }) as const);
    expect(feats({ broken: 7, lineup: three })).toEqual(["三星拱月"]);
    expect(feats({ grade: 2 })).toEqual(["紙上談兵", "運籌帷幄"]);
    const camp = campWith();
    const all = HERO_IDS.flatMap((hero) => feats({ broken: 5 }, camp, hero));
    expect(all).toEqual(["眾將獻策"]);
    const { sand: _, ...plain } = reportOf();
    const own = new Set(ACHIEVEMENTS.filter((a) => a.only === "sand").map((a) => a.name));
    expect(own.size).toBe(5);
    const other = campWith();
    other.data.sand = camp.data.sand;
    other.data.sand.wins = 3;
    expect(other.recordRun(plain).achievements.filter((name) => own.has(name))).toEqual([]);
  });

  it("is a line of its own on the wall of runs", () => {
    expect(lineOf(reportOf(), 20, 1000)).toMatchObject({ way: "sand", fate: "won" });
    expect(lineOf(reportOf({ broken: 4 }), 4, 1000)).toMatchObject({ way: "sand", fate: "lost" });
  });
});

describe("what was stored of the table", () => {
  it("comes back as it was", () => {
    const book = newSand();
    bookSand(book, reportOf(), "2027-01-02");
    bookSand(book, reportOf({ grade: 1, broken: 4 }, "harpist"), "2027-01-02");
    book.grade = 1;
    expect(readSand(JSON.parse(JSON.stringify(book)))).toEqual(book);
    const save = { ...emptySave(), cleared: ["frost" as const], sand: book };
    expect(readSave(JSON.parse(JSON.stringify(save)))!.sand).toEqual(book);
  });

  it("is made whole when it is missing or damaged", () => {
    for (const bad of [undefined, null, 7, "x", [], { runs: "many", far: 3, paid: {}, won: "all" }])
      expect(readSand(bad)).toEqual(newSand());
    const read = readSand({
      runs: 1.5,
      won: [3, -2, "x", 9],
      far: { commander: [99, 2.7], nobody: [3], lich: [0, 0, 0] },
      grade: 7,
      day: "2027-01-02 and more",
      paid: [99, 1],
    });
    expect(read).toEqual({
      runs: 3,
      wins: 3,
      won: [3, 0, 0],
      far: { commander: [ALL, 2, 0] },
      grade: 1,
      day: "2027-01-02",
      paid: [ALL, 1, 0],
    });
  });
});
