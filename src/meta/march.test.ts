import { describe, expect, it } from "vitest";
import { SCENE_IDS, waysOf } from "../content/fates";
import { MARCH } from "../content/march";
import { emptySave, meritFor, Progress, readSave, type SaveData } from "./Progress";
import { lootOf } from "./forge";
import { STAGES, type StageId } from "../content/stages";
import type { RunReport } from "../game/Session";

const reportOf = (over: Partial<RunReport>): RunReport => ({
  hero: "commander",
  stage: "graveyard",
  endless: false,
  won: false,
  retreated: false,
  seconds: 300,
  kills: 500,
  level: 10,
  elites: 1,
  bosses: 0,
  curses: 0,
  enemies: [],
  soldiers: [],
  forms: [],
  secrets: [],
  rank: 0,
  daily: null,
  ...over,
});

const path = (stops: number, camps = 0) =>
  Array.from({ length: stops }, (_, k) => ({
    kind: k < camps ? ("camp" as const) : ("battle" as const),
    stage: "graveyard" as const,
    name: "",
  }));
const march = (stops: number, camps = 0) => ({
  stops,
  path: path(stops, camps),
  master: STAGES.abyss.finalBoss,
});

const campWith = (part: Partial<SaveData>) => {
  const progress = new Progress(undefined);
  Object.assign(progress.data, part);
  return progress;
};

const sum = (lines: { amount: number }[]) => lines.reduce((total, { amount }) => total + amount, 0);
const iron = (run: RunReport) => lootOf(run, () => 0.5).iron;

/** What a march to the end with so many nights in the camp earns. */
const feats = (camps: number) =>
  campWith({ cleared: ["graveyard", "abyss"] }).recordRun(reportOf({ won: true, march: march(9, camps) }))
    .achievements;

/** Whether a save with these battlefields won remembers that a march was picked. */
const saved = (cleared: readonly StageId[]) =>
  readSave({ ...emptySave(), cleared, march: { ...emptySave().march, picked: true } })!.march.picked;

describe("a march in the save", () => {
  it("opens after two battlefields are won", () => {
    expect(campWith({ cleared: ["graveyard"] }).marchOpen).toBe(false);
    expect(campWith({ cleared: ["graveyard", "abyss"] }).marchOpen).toBe(true);
  });

  it("leads over every battlefield that can be entered", () => {
    expect(campWith({ cleared: ["graveyard", "abyss"] }).marchLands).toEqual(["graveyard", "abyss", "swamp"]);
  });

  it("remembers that a march was picked, until a battlefield is", () => {
    const progress = campWith({ cleared: ["graveyard", "abyss"] });
    progress.pickMode("march");
    expect(progress.modePicked).toBe("march");
    // (Even the one that was picked before it.)
    progress.pickStage(progress.data.stage);
    expect(progress.modePicked).toBeNull();
  });

  it("gives way to another way to play, and that to a battlefield", () => {
    const progress = campWith({ cleared: ["graveyard", "abyss"] });
    progress.pickMode("march");
    progress.pickMode("arena");
    expect(progress.modePicked).toBe("arena");
    progress.pickStage(progress.data.stage);
    expect(progress.modePicked).toBeNull();
  });

  it("is not what is picked in a save in which it is locked", () => {
    expect(saved(["graveyard"])).toBe(false);
    expect(saved(["graveyard", "abyss"])).toBe(true);
  });

  it("counts how many set out, how many came to the end and the farthest", () => {
    const progress = campWith({ cleared: ["graveyard", "abyss"] });
    progress.recordRun(reportOf({ stage: "swamp", march: march(4) }));
    progress.recordRun(reportOf({ stage: "swamp", won: true, march: march(9) }));
    progress.recordRun(reportOf({ stage: "swamp", march: march(2) }));
    expect(progress.data.march).toMatchObject({ runs: 3, wins: 1, best: 9, walked: 15 });
  });

  it("wins no battlefield and passes no banner rank", () => {
    const progress = campWith({ cleared: ["graveyard", "abyss"] });
    const outcome = progress.recordRun(reportOf({ stage: "swamp", won: true, march: march(9) }));
    expect(progress.data.cleared).toEqual(["graveyard", "abyss"]);
    expect(progress.data.ranks).toEqual({});
    expect(outcome?.opened).toEqual([]);
  });

  it("tells of a new farthest only when there was one before", () => {
    const progress = campWith({ cleared: ["graveyard", "abyss"] });
    const first = progress.recordRun(reportOf({ march: march(3) }));
    const second = progress.recordRun(reportOf({ march: march(5) }));
    expect(first?.records).not.toContain("遠征走得最遠");
    expect(second?.records).toContain("遠征走得最遠");
  });

  it("pays more merit than the same run on a battlefield, and iron for every stop", () => {
    const report = reportOf({ stage: "graveyard", seconds: 600, kills: 2000 });
    const plain = sum(meritFor(report, false));
    const far = sum(meritFor({ ...report, march: march(5) }, false));
    expect(far / plain).toBeCloseTo(MARCH.merit, 1);
    expect(iron({ ...report, march: march(5) }) - iron(report)).toBe(5 * MARCH.iron);
  });

  it("knows one that never made camp", () => {
    expect(feats(0)).toContain("過營不入");
    expect(feats(1)).not.toContain("過營不入");
  });

  it.each([undefined, null, 7, { runs: -3, wins: "x" }, { runs: 2, wins: 9, best: 99, walked: 1.5 }])(
    "is read from any save (%o)",
    (stored) => {
      const { march: book } = readSave({ ...emptySave(), march: stored })!;
      expect(book.wins).toBeLessThanOrEqual(book.runs);
      expect(book.best).toBeLessThanOrEqual(MARCH.stops + 1);
      expect(Number.isInteger(book.walked)).toBe(true);
    },
  );
});

/** A march on which these things were done. */
const met = (...ways: string[]) => ({
  ...march(3),
  path: path(3).map((stop, k) => (ways[k] ? { ...stop, kind: "chance" as const, way: ways[k] } : stop)),
});

describe("奇遇 in the save", () => {
  it("what was done on the way is kept once, and only what there is", () => {
    const progress = campWith({ cleared: ["graveyard", "abyss"] });
    progress.recordRun(reportOf({ march: met("bridge/mend", "grave/pull") }));
    progress.recordRun(reportOf({ march: met("bridge/mend") }));
    expect(progress.data.fates).toEqual(["bridge/mend", "grave/pull"]);
    expect(readSave({ ...emptySave(), fates: ["grave/pull", "grave/dance", 7] })!.fates).toEqual([
      "grave/pull",
    ]);
  });

  it("whoever has met everybody is told so, no matter what they did", () => {
    const all = SCENE_IDS.map((id) => waysOf(id)[0]);
    const progress = campWith({ cleared: ["graveyard", "abyss"], fates: all.slice(1) });
    const { achievements } = progress.recordRun(reportOf({ march: met(all[0]) }));
    expect(achievements).toContain("閱盡千帆");
  });
});
