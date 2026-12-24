import { describe, expect, it } from "vitest";
import { RIVAL, spoilsOf, type Rival } from "../content/rivals";
import type { RivalRecord } from "../game/rival/Vendetta";
import type { RunReport } from "../game/Session";
import { Progress, readSave } from "./Progress";
import { bookRival, newRivals, readRivals } from "./rivals";

const REPORT: RunReport = {
  hero: "paladin",
  stage: "swamp",
  endless: false,
  won: false,
  retreated: false,
  seconds: 400,
  kills: 300,
  level: 9,
  elites: 1,
  bosses: 0,
  curses: 0,
  enemies: [],
  soldiers: [],
  forms: [],
  secrets: [],
  rank: 0,
  daily: null,
};
const GROM: Rival = {
  enemy: "scaleWarrior",
  given: 0,
  level: 1,
  arms: ["holy"],
  hero: "paladin",
  felled: 1,
};
const NOTHING: RivalRecord = { found: null, beaten: false, won: false, slayer: null };
const SLAIN = { enemy: "scaleWarrior", arms: ["holy", "chain", "axe", "frost"] } as const;

const run = (rival: Partial<RivalRecord>): RunReport => ({ ...REPORT, rival: { ...NOTHING, ...rival } });
const half = () => 0.5;

describe("宿敵 between runs", () => {
  it("makes a name for whoever struck the hero down, with the hero's best weapon", () => {
    const rivals = newRivals();
    const news = bookRival(rivals, run({ slayer: { ...SLAIN, arms: [...SLAIN.arms] } }), half);
    expect(news).toMatchObject({ beaten: null, rose: false, took: "holy", next: { ...GROM, given: 12 } });
    expect(rivals.on).toEqual({ swamp: news.next });
  });

  it("lets him rise when he wins again, a weapon richer until he can carry no more", () => {
    const rivals = newRivals();
    let rival = GROM;
    for (let level = 2; level <= RIVAL.top + 1; level++) {
      rivals.on.swamp = rival;
      const slayer = { enemy: "scaleWarrior" as const, arms: [...SLAIN.arms] };
      const news = bookRival(rivals, run({ found: rival, won: true, slayer }), half);
      expect(news.rose).toBe(true);
      rival = news.next!;
      expect(rival.level).toBe(Math.min(level, RIVAL.top));
      expect(rival.felled).toBe(level);
      expect(news.took).toBe(SLAIN.arms[level - 1] && level <= RIVAL.takes ? SLAIN.arms[level - 1] : null);
    }
    expect(rival.arms).toEqual(["holy", "chain", "axe"]);
    expect(rivals.on.swamp).toEqual(rival);
  });

  it("stays as he is when he was not found, or somebody else struck first", () => {
    const rivals = newRivals();
    rivals.on.swamp = GROM;
    const slayer = { enemy: "dartThrower" as const, arms: ["axe" as const] };
    expect(bookRival(rivals, run({ found: GROM, slayer }), half).next).toBeNull();
    expect(bookRival(rivals, run({ found: GROM }), half)).toEqual({
      beaten: null,
      next: null,
      rose: false,
      took: null,
    });
    expect(rivals.on.swamp).toEqual(GROM);
  });

  it("clears the field when he is beaten, and somebody else may take his place in the same run", () => {
    const rivals = newRivals();
    rivals.on.swamp = GROM;
    expect(bookRival(rivals, run({ found: GROM, beaten: true }), half).beaten).toEqual(GROM);
    expect(rivals).toEqual({ on: {}, beaten: 1 });
    rivals.on.swamp = GROM;
    const slayer = { enemy: "dartThrower" as const, arms: [] };
    const news = bookRival(rivals, run({ found: GROM, beaten: true, slayer }), half);
    expect(news).toMatchObject({
      beaten: GROM,
      rose: false,
      next: { enemy: "dartThrower", arms: ["whirl"] },
    });
    expect(rivals.beaten).toBe(2);
  });

  it("pays for revenge: merit, iron and a piece of the quality he was worth", () => {
    const p = new Progress(undefined);
    const top: Rival = { ...GROM, level: RIVAL.top };
    p.data.rivals.on.swamp = top;
    const outcome = p.recordRun(run({ found: top, beaten: true }), half);
    const { iron, merit, quality } = spoilsOf(RIVAL.top);
    expect(outcome.lines).toContainEqual({ label: "雪恥", amount: merit });
    expect(outcome.loot.iron).toBe(iron);
    expect(outcome.loot.pieces.map((g) => g.quality)).toEqual([quality]);
    expect(outcome.achievements).toEqual(expect.arrayContaining(["雪恥", "養虎為患"]));
    expect(p.data.rivals.on.swamp).toBeUndefined();
  });

  it("is what a 懸賞 may ask for, while he waits there", () => {
    const p = new Progress(undefined);
    p.data.rivals.on.graveyard = { ...GROM, enemy: "skeleton" };
    p.data.board.posters[1] = "rival:graveyard";
    const found = p.data.rivals.on.graveyard;
    const outcome = p.recordRun({ ...run({ found, beaten: true }), stage: "graveyard" }, half);
    expect(outcome.bounties.map((b) => b.id)).toContain("rival:graveyard");
  });

  it("is kept in the save, and reads anything", () => {
    const stored = { on: { swamp: { ...GROM, arms: ["holy", "holy", "spoon", "axe"] } }, beaten: 3 };
    expect(readRivals(stored)).toEqual({ on: { swamp: { ...GROM, arms: ["holy", "axe"] } }, beaten: 3 });
    for (const bad of [
      { enemy: "lichKing" },
      { enemy: "toString" },
      { hero: "nobody" },
      { arms: [] },
      { arms: "axe" },
    ])
      expect(readRivals({ on: { swamp: { ...GROM, ...bad } } }).on).toEqual({});
    expect(readRivals({ on: { swamp: { ...GROM, level: 99, given: -3, felled: "x" } } }).on.swamp).toEqual({
      ...GROM,
      level: RIVAL.top,
    });
    expect(readRivals("x")).toEqual(newRivals());
    expect(readSave({ version: 1 })?.rivals).toEqual(newRivals());
  });
});
