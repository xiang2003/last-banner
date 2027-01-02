import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "../content/achievements";
import { UNLOCK_IDS } from "../content/armory";
import { HERO_IDS, heroDef } from "../content/heroes";
import { POST_IDS, RAID, RAID_GRADES } from "../content/raid";
import { STAGE_IDS } from "../content/stages";
import type { RaidRecord } from "../game/raid/Raid";
import type { RunReport } from "../game/Session";
import { seededRng } from "../util/rng";
import { lineOf } from "./history";
import { emptySave, Progress, readSave, type SaveData } from "./Progress";
import { bookRaid, newRaid, nightsOpen, nightWorth, postsOf, readRaid, starsOf, STARS } from "./raid";

const DAY = "2027-01-02";
const night = (over: Partial<RaidRecord> = {}): RaidRecord => ({
  grade: 0,
  lands: ["graveyard", "abyss", "swamp"],
  guards: 3,
  posts: 8,
  watch: 5,
  won: true,
  stood: [...POST_IDS],
  fire: 0.5,
  carried: 1,
  felled: false,
  seconds: 263.2,
  ...over,
});
const reportOf = (over: Partial<RaidRecord> = {}): RunReport => {
  const raid = night(over);
  return {
    hero: "commander",
    stage: raid.lands[0],
    endless: false,
    won: raid.won,
    retreated: false,
    seconds: raid.seconds,
    kills: 1000,
    level: 17,
    elites: 20,
    bosses: 1,
    curses: 0,
    enemies: ["skeleton"],
    soldiers: ["footman"],
    forms: [],
    secrets: [],
    rank: 0,
    daily: null,
    raid,
  };
};
const campWith = (part: Partial<SaveData> = {}) => {
  const progress = new Progress(undefined);
  Object.assign(progress.data, { cleared: ["graveyard", "abyss"], ...part });
  return progress;
};
const feats = (over: Partial<RaidRecord>) => campWith().recordRun(reportOf(over)).achievements;
const LOST: Partial<RaidRecord> = { won: false, watch: 3, fire: 0, stood: [] };

describe("夜襲營地 in the save", () => {
  it("opens with the second battlefield won, and the next grade with a night", () => {
    const camp = campWith({ cleared: ["graveyard"] });
    expect(camp.raidOpen).toBe(false);
    camp.data.cleared.push("abyss");
    expect([camp.raidOpen, RAID.opensAfter]).toEqual([true, 2]);
    camp.pickRaid(2);
    expect(camp.data.raid.grade).toBe(0);
    camp.recordRun(reportOf());
    camp.pickRaid(2);
    expect(camp.nextRaid("commander", seededRng(1)).grade).toBe(1);
  });

  it("is picked again only while it is open", () => {
    const save = { ...emptySave(), mode: "raid" };
    expect(readSave({ ...save, cleared: ["graveyard", "abyss"] })!.mode).toBe("raid");
    expect(readSave({ ...save, cleared: ["graveyard"] })!.mode).toBe("");
  });

  it("calls everybody who has joined to the fire, but the one who is played", () => {
    const first = HERO_IDS.filter((id) => !heroDef(id).unlock);
    const young = campWith().nextRaid(first[0], seededRng(1));
    expect(young.guards).toEqual(first.slice(1));
    const old = campWith({ unlocked: [...UNLOCK_IDS] }).nextRaid("lich", seededRng(1));
    expect(old.guards).toHaveLength(HERO_IDS.length - 1);
    expect(old.guards).not.toContain("lich");
  });

  it("finds the camp as the player has made it", () => {
    const few = postsOf(emptySave());
    expect(Object.values(few).every((n) => n === 1)).toBe(true);
    expect(few.den).toBeUndefined();
    const save = { ...emptySave(), cleared: [...STAGE_IDS], unlocked: [...UNLOCK_IDS] };
    save.den.played = { dice: 400 };
    const much = postsOf(save);
    expect([much.records, much.unlocks]).toEqual([3, 3]);
    expect(Object.values({ ...few, ...much }).every((n) => n >= 1 && n <= 3)).toBe(true);
  });

  it("gives a star for the fire, two for half of the places, three for all of them", () => {
    const nights = [0, 3, 4, 7, 8].map((stood) => night({ stood: POST_IDS.slice(0, stood) }));
    expect(nights.map(starsOf)).toEqual([1, 1, 2, 2, 3]);
    expect(starsOf(night({ posts: 7, stood: POST_IDS.slice(0, 7) }))).toBe(3);
    expect(starsOf(night({ won: false }))).toBe(0);
  });

  it("keeps the best of every grade, and says what a night has opened, once", () => {
    const book = newRaid();
    const went = (over: Partial<RaidRecord>) => {
      const { stars, before, opens } = bookRaid(book, reportOf(over), DAY)!;
      return [stars, before, opens];
    };
    expect(went(LOST)).toEqual([0, 0, null]);
    expect(went({ stood: POST_IDS.slice(0, 5) })).toEqual([2, 0, 1]);
    expect(went({ stood: [] })).toEqual([1, 2, null]);
    expect(went({})).toEqual([3, 2, null]);
    expect(went({ grade: 1 })).toEqual([3, 0, 2]);
    expect([book.runs, book.wins, book.won, book.best]).toEqual([5, 4, [3, 1, 0], [3, 3, 0]]);
    expect(nightsOpen(book)).toBe(3);
    expect(bookRaid(book, { raid: undefined }, DAY)).toBeUndefined();
  });

  it("pays for stars, and on one day only for what is better", () => {
    for (const [k, { merit }] of RAID_GRADES.entries()) {
      expect([nightWorth(k, 0), nightWorth(k, STARS)]).toEqual([0, merit]);
      expect(nightWorth(k, 1)).toBeLessThan(nightWorth(k, 2));
    }
    const book = newRaid();
    const paid = (over: Partial<RaidRecord>, day = DAY) => {
      const out = bookRaid(book, reportOf(over), day)!;
      return [out.merit, out.paid];
    };
    expect(paid(LOST)).toEqual([0, false]);
    expect(paid({ stood: [] })).toEqual([nightWorth(0, 1), false]);
    expect(paid({ stood: [] })).toEqual([0, true]);
    expect(paid({})).toEqual([nightWorth(0, 3) - nightWorth(0, 1), false]);
    expect(paid({})).toEqual([0, true]);
    expect(paid({ grade: 1 })).toEqual([RAID_GRADES[1].merit, false]);
    expect(paid({}, "2027-01-03")).toEqual([RAID_GRADES[0].merit, false]);
  });

  it("books nothing of it as a run over a battlefield", () => {
    const camp = campWith();
    const { cleared, bests, heroes } = structuredClone(camp.data) as unknown as Record<string, unknown>;
    const outcome = camp.recordRun(reportOf());
    const now = camp.data as unknown as Record<string, unknown>;
    expect([now.cleared, now.bests, now.heroes]).toEqual([cleared, bests, heroes]);
    expect(outcome.raid!.stars).toBe(3);
    expect(outcome.lines[0]).toEqual({ label: "守住營火", amount: RAID_GRADES[0].merit });
    expect(camp.data.raid.wins).toBe(1);
  });

  it("says so when one has done better than before", () => {
    const camp = campWith();
    expect(camp.recordRun(reportOf({ stood: [] })).records).toEqual([]);
    expect(camp.recordRun(reportOf()).records).toEqual(["夜襲營地★★★"]);
  });

  it("has five achievements, and nothing else can bring them", () => {
    const own = ACHIEVEMENTS.filter((a) => a.only === "raid").map((a) => a.id);
    expect(own).toHaveLength(5);
    expect(feats(LOST)).toEqual([]);
    expect(feats({ stood: [] })).toEqual(["長夜將盡"]);
    expect(feats({ carried: 0, felled: true }).toSorted()).toEqual(
      ["長夜將盡", "擒賊擒王", "不倒之人", "固若金湯"].toSorted(),
    );
    expect(feats({ grade: 2, stood: [] })).toEqual(["長夜將盡", "群魔退散"]);
    expect(feats({ felled: true, ...LOST })).toEqual([]);
  });

  it("reads whatever it finds", () => {
    expect(readRaid(undefined)).toEqual(newRaid());
    expect(readRaid("x")).toEqual(newRaid());
    const odd = readRaid({ runs: 1, won: [3, "x", 1], best: [9, 2, 0], grade: 7, day: 4, paid: [5, -1] });
    expect(odd).toEqual({
      runs: 4,
      wins: 4,
      won: [3, 0, 1],
      best: [3, 0, 1],
      grade: 1,
      day: "",
      paid: [3, 0, 0],
    });
  });

  it("is a way of its own on the wall of runs", () => {
    expect(lineOf(reportOf(), 0, 0).way).toBe("raid");
  });
});
