import { describe, expect, it } from "vitest";
import { ARRAYS, SAND } from "../content/sand";
import type { SandRecord } from "../game/sand/SandTable";
import { atTable, sweepTheTable } from "../test-support/sandRun";
import { mainColour } from "../content/menuIcons";
import { endTitle, modeName, runRecord, summaryLine } from "./runRecord";
import { arrayArt } from "./sand/arrayArt";
import { GRADE_FLAGS, sandLine, sandText, sandTitle } from "./sandUi";

const DEVICE = { version: "2.17.0", width: 1280, height: 800, touch: false };
const table = (over: Partial<SandRecord> = {}): SandRecord => ({
  grade: 1,
  lands: ["graveyard", "graveyard", "swamp"],
  broken: 6,
  retries: 2,
  seconds: 201,
  lineup: [
    { type: "footman", star: 3 },
    { type: "priest", star: 1 },
  ],
  tactics: ["granary", "tent"],
  ...over,
});

describe("how a table is told of", () => {
  it("says who has won it, or which formation was too much", () => {
    expect(sandTitle(table({ broken: SAND.waves }), false)).toBe("破盡十陣！");
    expect(sandTitle(table(), false)).toBe(`敗在${ARRAYS[6].name}`);
    expect(sandTitle(table(), true)).toBe("離開沙盤");
  });

  it("puts it in a line", () => {
    expect(sandLine(table())).toBe("老將的沙盤　破 6 陣　重擺 2 次　交戰 03:21");
    expect(sandLine(table({ retries: 0 }))).not.toContain("重擺");
  });

  it("writes down who stood there, and by which stratagems", () => {
    const [first, lineup, tactics] = sandText(table());
    expect(first).toContain("來犯：亡者墓園、毒沼");
    expect(lineup).toBe("陣容：步兵★★★、牧師★");
    expect(tactics).toBe("計策：屯田、中軍大帳");
    expect(sandText(table({ lineup: [], tactics: [] }))).toHaveLength(1);
  });

  it("is a run of its own kind in the record that is copied", () => {
    const run = atTable();
    const { session, sand } = run;
    expect(modeName(session)).toBe("沙盤推演");
    sand.act("begin");
    sweepTheTable(run);
    sand.act("begin");
    session.retreat();
    expect(endTitle(session)).toBe("離開沙盤");
    expect(summaryLine(session)).toContain("破 1 陣");
    const text = runRecord(session, null, DEVICE);
    expect(text).toContain("沙盤推演");
    expect(text).toContain("陣容：步兵★");
  });
});

describe("十陣圖", () => {
  it("draws every formation, with the squares and somebody in the middle, and no two alike", () => {
    const drawn = ARRAYS.map(({ id }) => arrayArt(id));
    for (const { rows, palette } of drawn) {
      expect(rows.every((row) => row.length === rows.length)).toBe(true);
      const middle = (rows.length - 1) / 2;
      expect(rows[middle][middle]).toBe("h");
      for (const cell of new Set(rows.join(""))) expect(palette[cell]).toBeDefined();
      expect(rows.join("").replaceAll(/[peh]/g, "").length).toBeGreaterThan(12);
    }
    expect(new Set(drawn.map(({ rows }) => rows.join())).size).toBe(ARRAYS.length);
    // (Whoever asks again is shown the same picture.)
    expect(arrayArt(ARRAYS[0].id)).toBe(drawn[0]);
  });

  it("has a flag of another colour for each grade", () => {
    expect(new Set(GRADE_FLAGS.map((art) => mainColour(art))).size).toBe(GRADE_FLAGS.length);
  });
});
