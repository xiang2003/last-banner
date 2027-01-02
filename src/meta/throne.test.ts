import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "../content/achievements";
import { HERO_IDS } from "../content/heroes";
import { GRADES } from "../content/throne";
import type { RunReport } from "../game/Session";
import type { ThroneRecord } from "../game/throne/Throne";
import { emptySave, Progress, readSave, type SaveData } from "./Progress";
import { bookThrone, newThrone, readThrone } from "./throne";

const night = (over: Partial<ThroneRecord> = {}): ThroneRecord => ({
  grade: 0,
  land: "graveyard",
  hero: "commander",
  felled: true,
  dawn: false,
  seconds: 180.4,
  watch: 3,
  left: 0,
  level: 12,
  cards: 40,
  sent: 300,
  called: false,
  inPerson: false,
  harm: [{ by: "mob", hp: 200 }],
  ...over,
});
const reportOf = (over: Partial<ThroneRecord> = {}): RunReport => {
  const throne = night(over);
  return {
    hero: throne.hero,
    stage: throne.land,
    endless: false,
    won: throne.felled,
    retreated: false,
    seconds: throne.seconds,
    kills: 260,
    level: throne.level,
    elites: 9,
    bosses: 1,
    curses: 0,
    enemies: ["skeleton"],
    soldiers: ["footman"],
    forms: [],
    secrets: [],
    rank: 0,
    daily: null,
    throne,
  };
};
const lost = { felled: false, dawn: true, seconds: 300, watch: 4, left: 0.4 } as const;

const campWith = (part: Partial<SaveData> = {}) => {
  const progress = new Progress(undefined);
  Object.assign(progress.data, { cleared: ["graveyard", "abyss"], ...part });
  return progress;
};
/** What a save with these battlefields won remembers of the way that was picked last. */
const picked = (cleared: SaveData["cleared"]) => readSave({ ...emptySave(), cleared, mode: "throne" })!.mode;
/** The deeds such a night is the first for. */
const feats = (over: Partial<ThroneRecord>, camp = campWith()) => camp.recordRun(reportOf(over)).achievements;

describe("換你當魔王 in the save", () => {
  it("opens with the first battlefield won, on the land won last", () => {
    const camp = campWith({ cleared: [] });
    expect(camp.throneOpen).toBe(false);
    camp.data.cleared.push("graveyard");
    expect(camp.throneOpen).toBe(true);
    camp.data.cleared.push("frost");
    expect(camp.throneLand).toBe("frost");
    camp.pickNight({ land: "graveyard", grade: 2 });
    expect(camp.throneLand).toBe("graveyard");
    expect(camp.data.throne).toMatchObject({ land: "graveyard", grade: 2 });
  });

  it("remembers that it was picked last, once it is open", () => {
    expect(picked(["graveyard"])).toBe("throne");
    expect(picked([])).toBe("");
  });

  it("keeps the best against every hero: the farther he had come the better, then the faster", () => {
    const book = newThrone();
    const best = (over: Partial<ThroneRecord>) => {
      bookThrone(book, reportOf(over), "2026-12-31");
      return book.best.commander;
    };
    expect(best({})).toEqual({ grade: 0, seconds: 180 });
    expect(best({ seconds: 240 })).toEqual({ grade: 0, seconds: 180 });
    expect(best({ seconds: 120 })).toEqual({ grade: 0, seconds: 120 });
    expect(best({ grade: 1, seconds: 290 })).toEqual({ grade: 1, seconds: 290 });
    expect(best({ seconds: 60 })).toEqual({ grade: 1, seconds: 290 });
    expect(best(lost)).toEqual({ grade: 1, seconds: 290 });
    expect([book.runs, book.wins]).toEqual([6, 5]);
    expect(Object.keys(book.best)).toEqual(["commander"]);
  });

  it("pays once a day for every kind of hero", () => {
    const book = newThrone();
    const paid = (day: string, over: Partial<ThroneRecord> = {}) => {
      const { merit, paid: before } = bookThrone(book, reportOf(over), day)!;
      return [merit, before];
    };
    expect(paid("2026-12-31", lost)).toEqual([0, false]);
    expect(paid("2026-12-31")).toEqual([GRADES[0].merit, false]);
    expect(paid("2026-12-31", { hero: "lich" })).toEqual([0, true]);
    expect(paid("2026-12-31", { grade: 2 })).toEqual([GRADES[2].merit, false]);
    expect(paid("2027-01-01")).toEqual([GRADES[0].merit, false]);
    expect(book.paid).toEqual([0]);
  });

  it("books nothing of the night as a run of the hero's", () => {
    const camp = campWith();
    const before = structuredClone(camp.data);
    const outcome = camp.recordRun(reportOf());
    const { throne, merit, records, achievements, ...rest } = camp.data;
    const { throne: t, merit: m, records: r, achievements: a, ...was } = before;
    expect(rest).toEqual(was);
    expect({ ...records, meritEarned: 0 }).toEqual({ ...r, meritEarned: 0 });
    expect(throne.wins - t.wins).toBe(1);
    expect(achievements.length - a.length).toBe(outcome.achievements.length);
    expect(merit - m).toBe(outcome.merit);
    expect(records.meritEarned - r.meritEarned).toBe(outcome.merit);
    expect(outcome.loot).toEqual({ iron: 0, core: 0, pieces: [] });
    expect(outcome.lines[0]).toEqual({ label: "打倒英雄", amount: GRADES[0].merit });
  });

  it("says when he fell faster than ever", () => {
    const camp = campWith();
    expect(camp.recordRun(reportOf()).records).toEqual([]);
    expect(camp.recordRun(reportOf({ seconds: 200 })).records).toEqual([]);
    expect(camp.recordRun(reportOf({ seconds: 100 })).records).toHaveLength(1);
    expect(camp.recordRun(reportOf({ seconds: 90, grade: 1 })).records).toEqual([]);
  });

  it("knows its own feats, and none of the hero's", () => {
    expect(feats(lost)).toEqual([]);
    expect(feats({})).toEqual(["一夜之主"]);
    expect(feats({ inPerson: true })).toEqual(["一夜之主", "御駕親征"]);
    expect(feats({ watch: 2, grade: 1 })).toEqual(["一夜之主", "不見四更"]);
    expect(feats({ watch: 2, grade: 0 })).toEqual(["一夜之主"]);
    expect(feats({ watch: 2, grade: 2 })).toEqual(["一夜之主", "不見四更", "傳奇落幕"]);
    const camp = campWith();
    const all = HERO_IDS.flatMap((hero) => feats({ hero }, camp));
    expect(all).toEqual(["一夜之主", "獵盡群英"]);
  });

  it("leaves its feats alone in every other run", () => {
    const camp = campWith();
    camp.data.throne.wins = 3;
    const { throne: _, ...plain } = reportOf();
    const names = new Set(ACHIEVEMENTS.filter((a) => a.only === "throne").map((a) => a.name));
    expect(camp.recordRun(plain).achievements.filter((name) => names.has(name))).toEqual([]);
  });
});

describe("what was stored of it", () => {
  it("comes back as it was", () => {
    const book = newThrone();
    bookThrone(book, reportOf({ grade: 2, hero: "harpist" }), "2026-12-31");
    bookThrone(book, reportOf(lost), "2026-12-31");
    Object.assign(book, { grade: 2, land: "frost" });
    expect(readThrone(JSON.parse(JSON.stringify(book)))).toEqual(book);
    const save = { ...emptySave(), cleared: ["frost" as const], throne: book };
    expect(readSave(JSON.parse(JSON.stringify(save)))!.throne).toEqual(book);
  });

  it("is made whole when it is missing or damaged", () => {
    for (const bad of [undefined, null, 7, "x", [], { runs: "many", best: 3, paid: {} }])
      expect(readThrone(bad)).toEqual(newThrone());
    const read = readThrone({
      runs: 2.6,
      wins: 9,
      best: {
        lich: { grade: 99, seconds: 60.7 },
        commander: { grade: 0, seconds: -4 },
        nobody: { grade: 0, seconds: 5 },
      },
      grade: -3,
      land: "moon",
      day: "2026-12-31T10:00:00Z",
      paid: [2, 7, "0", 0],
    });
    expect(read).toEqual({
      runs: 2,
      wins: 2,
      best: { lich: { grade: 2, seconds: 60 } },
      grade: 0,
      land: null,
      day: "2026-12-31",
      paid: [0, 2],
    });
  });
});
