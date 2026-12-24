import { describe, expect, it } from "vitest";
import { FORGE, FORGE_TOP, MASTER_IRON, floorYield, pieceCost } from "../content/gear";
import type { RunReport } from "../game/Session";
import { Progress, readSave } from "./Progress";
import { readForge } from "./forge";

const REPORT: RunReport = {
  hero: "commander",
  stage: "citadel",
  endless: true,
  won: false,
  retreated: false,
  seconds: 700,
  kills: 900,
  level: 20,
  elites: 3,
  bosses: 2,
  curses: 0,
  enemies: [],
  soldiers: [],
  forms: [],
  secrets: [],
  rank: 0,
  daily: null,
};

/** A camp with a purse. */
function rich(level = 1): Progress {
  const p = new Progress(undefined);
  p.data.merit = 50_000;
  Object.assign(p.data.forge, { level, iron: 5000, core: 50 });
  return p;
}

const often = () => 0.99;

describe("營地工匠", () => {
  it("makes what he has learned, for merit and materials, and it can be worn", () => {
    const p = rich();
    const { merit } = p.data;
    const cost = pieceCost("bulwark");
    const piece = p.makeGear("bulwark", often)!;
    expect(piece).toMatchObject({ id: "bulwark", quality: 0 });
    expect(p.data.merit).toBe(merit - cost.merit);
    expect(p.data.forge.iron).toBe(5000 - cost.iron);
    expect(p.boosts().gear).toEqual([]);
    expect(p.wearGear(piece.no)).toBe(true);
    expect(p.boosts().gear).toEqual([piece]);

    // Another in the same slot takes its place; taken off, nothing is worn.
    const other = p.makeGear("bulwark", often)!;
    p.wearGear(other.no);
    expect(p.boosts().gear).toEqual([other]);
    expect(p.takeOffGear("armor")).toBe(true);
    expect(p.boosts().gear).toEqual([]);
    expect(p.takeOffGear("armor")).toBe(false);
  });

  it("makes nothing above his level, without the means, or without room", () => {
    const p = rich();
    expect(p.makeGear("phoenix")).toBeNull();
    p.data.forge.iron = pieceCost("wisdom").iron - 1;
    expect(p.makeGear("wisdom")).toBeNull();
    p.data.forge.iron = 5000;
    for (let k = 0; k < FORGE.room; k++) expect(p.makeGear("wisdom")).not.toBeNull();
    expect(p.makeGear("wisdom")).toBeNull();
    expect(p.data.forge.pieces).toHaveLength(FORGE.room);
  });

  it("learns level after level, each dearer than the last", () => {
    const p = rich();
    let before = 0;
    for (let level = 1; level < FORGE_TOP; level++) {
      const cost = p.forgeCost!;
      expect(cost.merit).toBeGreaterThan(before);
      before = cost.merit;
      expect(p.raiseForge()).toBe(true);
      expect(p.data.forge.level).toBe(level + 1);
    }
    expect(p.forgeCost).toBeNull();
    expect(p.raiseForge()).toBe(false);
    p.data.forge.level = 1;
    p.data.merit = FORGE.levels[0].merit - 1;
    expect(p.raiseForge()).toBe(false);
  });

  it("takes a piece apart for some of its materials, but never one that is worn", () => {
    const p = rich();
    const piece = p.makeGear("unyielding", often)!;
    p.wearGear(piece.no);
    const { iron } = p.data.forge;
    expect(p.salvageGear(piece.no)).toBe(false);
    p.takeOffGear("banner");
    expect(p.salvageGear(piece.no)).toBe(true);
    expect(p.data.forge.iron).toBe(iron + pieceCost("unyielding").iron / 2);
    expect(p.data.forge.pieces).toEqual([]);
    expect(p.salvageGear(piece.no)).toBe(false);
  });

  it("what is worn takes no room in the store", () => {
    const p = rich();
    p.wearGear(p.makeGear("wisdom")!.no);
    for (let k = 0; k < FORGE.room; k++) expect(p.makeGear("wisdom")).not.toBeNull();
    expect(p.makeGear("wisdom")).toBeNull();
    expect(readSave(JSON.parse(JSON.stringify(p.data)))!.forge).toEqual(p.data.forge);
  });

  it("a battlefield's master yields a little 天鐵, more under a banner rank; a lost run none", () => {
    const p = new Progress(undefined);
    const won = { ...REPORT, stage: "swamp", endless: false, won: true, rank: 2 } as const;
    const first = p.recordRun(won);
    expect(first.loot).toEqual({ iron: MASTER_IRON.swamp + 2, core: 0, pieces: [] });
    // The first ever comes with a word on what it is for.
    expect(first.firstIron).toBe(true);
    expect(p.recordRun({ ...won, won: false })).toMatchObject({ loot: { iron: 0 }, firstIron: false });
    const taken = p.recordRun({ ...REPORT, fieldTaken: true });
    expect(taken).toMatchObject({ loot: { iron: MASTER_IRON.citadel }, firstIron: false });
    expect(p.data.forge.iron).toBe(MASTER_IRON.swamp + 2 + MASTER_IRON.citadel);
  });

  it("every floor of 通天塔 yields materials, also for whoever falls in there, and the fifth a piece", () => {
    const p = new Progress(undefined);
    const { loot } = p.recordRun({ ...REPORT, tower: { cleared: 6, fell: 7 } }, () => 0);
    let iron = 0;
    for (let n = 1; n <= 6; n++) iron += floorYield(n).iron;
    expect(loot).toMatchObject({ iron, core: 1, pieces: [{ id: "unyielding", quality: 1 }] });
    // 精良: two lines.
    expect(loot!.pieces[0].affixes).toHaveLength(2);
    expect(p.data.forge).toMatchObject({ iron, core: 1, pieces: [{ no: 1, id: "unyielding", quality: 1 }] });
    // No room left: it is taken apart at once.
    const full = rich();
    while (full.makeGear("wisdom")) continue;
    const before = full.data.forge.iron;
    full.recordRun({ ...REPORT, tower: { cleared: 5, fell: 0 } }, () => 0);
    expect(full.data.forge.pieces).toHaveLength(FORGE.room);
    expect(full.data.forge.iron).toBe(before + 25 + Math.floor(12 * FORGE.salvage[1]));
  });

  it("being fully equipped, a master of his craft and a 傳說 piece are achievements", () => {
    const p = rich(5);
    const names = () => p.recordRun(REPORT).achievements;
    expect(names()).toContain("百鍊成鋼");
    for (const id of ["unyielding", "bulwark", "wisdom"] as const) p.wearGear(p.makeGear(id, () => 0)!.no);
    expect(names()).toEqual(expect.arrayContaining(["全副武裝", "神兵天降"]));
    expect(names()).toEqual([]);
  });

  it("survives a save and a load, and whatever is broken in one is left out", () => {
    const p = rich(5);
    const piece = p.makeGear("echo", () => 0)!;
    expect(piece.quality).toBe(3);
    p.wearGear(piece.no);
    expect(readSave(JSON.parse(JSON.stringify(p.data)))!.forge).toEqual(p.data.forge);
    expect(readSave({})!.forge).toEqual(readForge(undefined));
    const odd = readForge({
      level: 99,
      iron: -5,
      core: "many",
      pieces: [{ no: 3, id: "echo", quality: 7 }, { no: 3, id: "gale" }, { no: 4, id: "sword" }, null, 5],
      worn: { charm: 3, armor: 3, banner: 8 },
    });
    expect(odd).toEqual({
      level: FORGE_TOP,
      iron: 0,
      core: 0,
      pieces: [{ no: 3, id: "echo", quality: 3, affixes: expect.any(Array) }],
      worn: { charm: 3 },
      made: 3,
    });
  });
});
