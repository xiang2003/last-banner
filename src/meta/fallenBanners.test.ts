import { describe, expect, it } from "vitest";
import type { FallenBanner } from "../content/legacy";
import type { LegacyRecord } from "../game/Legacy";
import type { RunReport } from "../game/Session";
import { readBanners } from "./fallenBanners";
import { Progress, emptySave, readSave } from "./Progress";

const BANNER: FallenBanner = {
  hero: "thane",
  seconds: 522,
  weapon: { id: "chain", level: 5 },
  soldier: { id: "archer", star: 2 },
  passive: { id: "area", level: 3 },
  generation: 2,
};
const LEFT: FallenBanner = { ...BANNER, hero: "commander", seconds: 300, generation: 1 };

function report(legacy?: LegacyRecord, patch: Partial<RunReport> = {}): RunReport {
  return {
    hero: "commander",
    stage: "graveyard",
    endless: false,
    won: false,
    retreated: false,
    seconds: 300,
    kills: 800,
    level: 15,
    elites: 2,
    bosses: 0,
    curses: 0,
    rank: 0,
    daily: null,
    enemies: [],
    soldiers: [],
    forms: [],
    secrets: [],
    legacy,
    ...patch,
  };
}

/** Book such a run in a save where a banner stands on two battlefields. */
function after(record: LegacyRecord | undefined, patch: Partial<RunReport> = {}) {
  const progress = new Progress(undefined);
  progress.data.legacies = { graveyard: BANNER, abyss: BANNER };
  const outcome = progress.recordRun(report(record, patch));
  return { legacies: progress.data.legacies, outcome };
}

/** Which of the feature's achievements such a run reaches. */
const feats = (record: LegacyRecord | undefined, won: boolean) =>
  after(record, { won }).outcome.achievements.filter((name) => /薪火相傳|捲土重來/.test(name));

const json = (v: unknown): unknown => JSON.parse(JSON.stringify(v));

describe("the banners in the save", () => {
  it("come back as they were, also through an export code", () => {
    const save = { ...emptySave(), legacies: { graveyard: BANNER, abyss: { ...LEFT, soldier: null } } };
    expect(readSave(json(save))).toEqual(save);
    const progress = new Progress(undefined);
    progress.recordRun(report({ found: null, raised: false, left: LEFT }));
    const other = new Progress(undefined);
    expect(other.importCode(progress.exportCode())).toBe(true);
    expect(other.data.legacies).toEqual({ graveyard: LEFT });
  });

  it("are none in a save from before there were any", () => {
    const { legacies: _, ...old } = emptySave();
    expect(readSave(json({ ...old, merit: 70 }))).toEqual({ ...emptySave(), merit: 70 });
  });

  it("are left out when they are broken, and their parts when they are unknown by now", () => {
    for (const broken of [null, 3, "x", [], {}, { ...BANNER, hero: "nobody" }, { ...BANNER, seconds: "9" }])
      expect(readBanners({ graveyard: broken })).toEqual({});
    expect(readBanners({ nowhere: BANNER })).toEqual({});
    expect(readBanners(null)).toEqual({});
    const odd = {
      hero: "thane",
      seconds: 522.9,
      weapon: { id: "slingshot", level: 3 },
      soldier: { id: "archer", star: 99 },
      passive: { id: "toString", level: 2 },
      generation: -4,
    };
    expect(readBanners({ swamp: odd })).toEqual({
      swamp: {
        hero: "thane",
        seconds: 522,
        weapon: null,
        soldier: { id: "archer", star: 3 },
        passive: null,
        generation: 1,
      },
    });
  });
});

describe("a run that ends", () => {
  it("leaves its banner on its own battlefield, in place of the one that stood there", () => {
    const { legacies, outcome } = after({ found: BANNER, raised: false, left: LEFT });
    expect(legacies).toEqual({ graveyard: LEFT, abyss: BANNER });
    expect(outcome.legacy).toEqual(LEFT);
    const older = { ...LEFT, generation: 3 };
    expect(after({ found: BANNER, raised: true, left: older }).legacies.graveyard).toEqual(older);
  });

  it("takes a raised banner away when it leaves none (a victory ends the line)", () => {
    const { legacies, outcome } = after({ found: BANNER, raised: true, left: null }, { won: true });
    expect(legacies).toEqual({ abyss: BANNER });
    expect(outcome.legacy).toBeNull();
  });

  it("uses nothing up in a run that was over before its third minute", () => {
    const { legacies, outcome } = after({ found: BANNER, raised: true, left: null }, { seconds: 170 });
    expect(legacies).toEqual({ graveyard: BANNER, abyss: BANNER });
    expect(outcome.legacy).toEqual(BANNER);
  });

  it("leaves a banner standing that nobody raised", () => {
    for (const record of [undefined, { found: BANNER, raised: false, left: null }])
      for (const won of [true, false])
        expect(after(record, { won }).legacies).toEqual({ graveyard: BANNER, abyss: BANNER });
  });

  it("changes nothing after the day's challenge", () => {
    const { legacies } = after({ found: null, raised: false, left: null }, { daily: "2026-12-23" });
    expect(legacies).toEqual({ graveyard: BANNER, abyss: BANNER });
  });

  it("reaches 薪火相傳 with the first banner raised, and 捲土重來 with a victory in such a run", () => {
    const raised = { found: BANNER, raised: true, left: null };
    expect(feats(raised, false)).toEqual(["薪火相傳"]);
    expect(feats(raised, true)).toEqual(["薪火相傳", "捲土重來"]);
    expect(feats({ found: BANNER, raised: false, left: LEFT }, false)).toEqual([]);
    expect(feats(undefined, true)).toEqual([]);
  });
});
