import { describe, expect, it } from "vitest";
import { ARENA, VOW_IDS, type VowId } from "../content/arena";
import type { HeroId } from "../content/heroes";
import type { StageId } from "../content/stages";
import type { ArenaRecord } from "../game/arena/Arena";
import type { RunReport } from "../game/Session";
import { newArena, readArena } from "./arena";
import { lootOf } from "./forge";
import { emptySave, meritFor, Progress, readSave, type SaveData } from "./Progress";

const reportOf = (over: Partial<RunReport>): RunReport => ({
  hero: "commander",
  stage: "graveyard",
  endless: false,
  won: false,
  retreated: false,
  seconds: 300,
  kills: 40,
  level: 20,
  elites: 0,
  bosses: 9,
  curses: 0,
  enemies: [],
  soldiers: [],
  forms: [],
  secrets: [],
  rank: 0,
  daily: null,
  ...over,
});

const ring = (rounds: number, over: Partial<ArenaRecord> = {}): ArenaRecord => ({
  rounds,
  seconds: 280,
  vows: [],
  cheers: 4,
  fell: null,
  challenged: rounds >= ARENA.rounds - 1,
  arms: ["holy", "axe"],
  ...over,
});
const won = (over: Partial<ArenaRecord> = {}, hero: HeroId = "commander") =>
  reportOf({ hero, won: true, arena: ring(ARENA.rounds, over) });
const lost = (rounds: number, over: Partial<ArenaRecord> = {}, hero: HeroId = "commander") =>
  reportOf({ hero, arena: ring(rounds, over) });

const campWith = (part: Partial<SaveData> = {}) => {
  const progress = new Progress(undefined);
  Object.assign(progress.data, { cleared: ["graveyard", "abyss"], ...part });
  return progress;
};
const sum = (lines: { amount: number }[]) => lines.reduce((total, { amount }) => total + amount, 0);
const iron = (run: RunReport) => lootOf(run, () => 0.5).iron;

/** What a save with these battlefields won remembers of the way that was picked last. */
const picked = (cleared: readonly StageId[]) => readSave({ ...emptySave(), cleared, mode: "arena" })!.mode;

/** The deeds such a run is the first for. */
const feats = (run: RunReport) => campWith().recordRun(run).achievements;

describe("鏡中擂台 in the save", () => {
  it("opens after two battlefields, and is not picked before", () => {
    const camp = campWith({ cleared: ["graveyard"] });
    expect(camp.arenaOpen).toBe(false);
    camp.data.cleared.push("swamp");
    expect(camp.arenaOpen).toBe(true);
    camp.pickMode("arena");
    expect(camp.modePicked).toBe("arena");
    expect(picked(["graveyard", "abyss"])).toBe("arena");
    expect(picked(["graveyard"])).toBe("");
  });

  it("makes a valid book of anything", () => {
    for (const junk of [undefined, null, 3, "x", [], {}]) expect(readArena(junk)).toEqual(newArena());
    const read = readArena({
      runs: 3.7,
      wins: 9,
      best: {
        paladin: { rounds: 99, seconds: -4, leaves: 40 },
        nobody: { rounds: 1 },
        commander: { rounds: 6, seconds: 0, leaves: 0 },
      },
      vows: ["dark", "alone", "sing"],
      kept: "dry",
      champion: { hero: "paladin", arms: ["holy", "holy", "spoon"], held: 2 },
    });
    expect(read).toEqual({
      runs: 3,
      wins: 3,
      best: {
        paladin: { rounds: ARENA.rounds, seconds: 0, leaves: VOW_IDS.length },
        commander: { rounds: 6, seconds: 0, leaves: 0 },
      },
      vows: ["alone", "dark"],
      kept: [],
      champion: { hero: "paladin", arms: ["holy"], held: 2 },
    });
    // Somebody without a weapon, or nobody anybody knows, holds no ring.
    expect(readArena({ champion: { hero: "paladin", arms: [] } }).champion).toBeNull();
    expect(readArena({ champion: { hero: "x", arms: ["holy"] } }).champion).toBeNull();
    expect(readSave({ ...emptySave(), arena: undefined })!.arena).toEqual(newArena());
  });

  it("takes a vow and lays it down again, and remembers them in their order", () => {
    const camp = campWith();
    camp.vow("dark");
    camp.vow("alone");
    expect(camp.data.arena.vows).toEqual(["alone", "dark"]);
    camp.vow("dark");
    expect(camp.data.arena.vows).toEqual(["alone"]);
  });

  it("keeps the best of every hero", () => {
    const camp = campWith();
    const first = camp.recordRun(lost(4));
    expect(first.arena).toMatchObject({ rounds: 4, won: false, before: null, leaves: 0 });
    expect(first.records).toEqual([]);
    const better = camp.recordRun(lost(7));
    expect(better.records).toEqual(["擂台贏得最多"]);
    expect(better.arena!.before!.rounds).toBe(4);
    camp.recordRun(lost(2));
    camp.recordRun(won({ seconds: 400.4, vows: ["dry", "dark"] }));
    camp.recordRun(won({ seconds: 320 }));
    camp.recordRun(won({ seconds: 390, vows: ["alone"] }));
    camp.recordRun(lost(1, {}, "paladin"));
    expect(camp.data.arena.best).toEqual({
      commander: { rounds: 10, seconds: 320, leaves: 2 },
      paladin: { rounds: 1, seconds: 0, leaves: 0 },
    });
    expect(camp.data.arena).toMatchObject({ runs: 7, wins: 3, kept: ["alone", "dry", "dark"] });
  });

  it("lets whoever won hold the ring, the stronger the more challengers fell to him", () => {
    const camp = campWith();
    camp.recordRun(lost(9));
    // (Nobody held it yet: it was only a reflection.)
    expect(camp.data.arena.champion).toBeNull();
    camp.recordRun(won({ arms: ["quake", "gale"] }, "paladin"));
    const paladin = { hero: "paladin", arms: ["quake", "gale"], held: 0 };
    expect(camp.data.arena.champion).toEqual(paladin);
    camp.recordRun(lost(6));
    expect(camp.data.arena.champion).toEqual(paladin);
    camp.recordRun(lost(9));
    camp.recordRun(lost(9));
    expect(camp.data.arena.champion).toEqual({ ...paladin, held: 2 });
    const { arena } = camp.recordRun(won({ arms: ["axe"] }, "thane"));
    expect(arena).toMatchObject({ won: true, challenged: true, champion: { hero: "paladin", held: 2 } });
    expect(camp.data.arena.champion).toEqual({ hero: "thane", arms: ["axe"], held: 0 });
  });

  it("wins no battlefield, and no record of one", () => {
    const camp = campWith();
    const { opened, rankOpened, ending } = camp.recordRun(won());
    expect(camp.data.cleared).toEqual(["graveyard", "abyss"]);
    expect([opened, rankOpened, ending]).toEqual([[], null, false]);
    const { bestSeconds, bestKills, bestLevel, wins } = camp.data.records;
    expect([bestSeconds, bestKills, bestLevel]).toEqual([0, 0, 0]);
    expect(wins).toBe(1);
    // But the hero has won something.
    expect(camp.data.heroWins).toEqual(["commander"]);
  });

  it("pays for every round and every vow, and once for the first time through", () => {
    const plain = sum(meritFor(won(), false));
    const bound = sum(meritFor(won({ vows: ["alone", "dry"] }), false));
    expect(bound).toBe(plain + Math.floor(plain * ARENA.vowMerit * 2));
    const camp = campWith();
    const labels = (run: RunReport) => camp.recordRun(run).lines.map(({ label }) => label);
    expect(labels(won())).toContain("首次通關");
    expect(labels(won())).not.toContain("首次通關");
    expect(iron(lost(6))).toBe(6 * ARENA.iron);
    expect(iron(lost(6, { vows: ["dry"] }))).toBe(6 * ARENA.iron);
    expect(iron(won({ vows: ["dry"] }))).toBe(10 * ARENA.iron + ARENA.leafIron);
  });

  it("has three deeds of its own", () => {
    expect(feats(lost(9))).not.toContain("鏡中稱王");
    expect(feats(won())).toContain("鏡中稱王");
    const vows: VowId[] = ["alone", "dry", "dark"];
    expect(feats(won({ vows: vows.slice(1) }))).not.toContain("作繭不縛");
    expect(feats(lost(9, { vows }))).not.toContain("作繭不縛");
    expect(feats(won({ vows }))).toContain("作繭不縛");
    expect(feats(lost(5, { cheers: 14 }))).not.toContain("滿堂喝采");
    expect(feats(lost(5, { cheers: 15 }))).toContain("滿堂喝采");
  });
});
