import { describe, expect, it } from "vitest";
import {
  ARMORY,
  ARMORY_IDS,
  MERIT,
  NO_BOOSTS,
  UNLOCKS,
  UNLOCK_IDS,
  boostsFor,
  openingDraft,
  type UnlockId,
} from "../content/armory";
import { FACTIONS, SOLDIERS } from "../content/army";
import { COLOSSUS_IDS } from "../content/colossi";
import { CORRUPTION } from "../content/endless";
import { GENERAL_IDS } from "../content/generals";
import { MOUNT_IDS } from "../content/mounts";
import { OMEN_IDS } from "../content/omens";
import { RANK_MERIT } from "../content/ranks";
import { RIFT_IDS, type RiftId } from "../content/rifts";
import { STAGES } from "../content/stages";
import type { RunReport } from "../game/Session";
import { LESSON_IDS } from "../content/tutorial";
import { WEAPONS } from "../content/upgrades";
import { ALL_FORMS, Progress, SAVE_VERSION, emptySave, meritFor, readSave, type Store } from "./Progress";

function memoryStore(initial: Record<string, string> = {}): Store & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

/** A save as it was before there was a songbook. */
const unsung = (patch: object) => {
  const { songs: _, tune: __, ...rest } = { ...emptySave(), ...patch };
  return readSave(rest)!;
};

function report(patch: Partial<RunReport> = {}): RunReport {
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
    enemies: ["skeleton", "boneGolem"],
    soldiers: ["footman"],
    forms: [],
    secrets: [],
    ...patch,
  };
}

const total = (lines: { amount: number }[]) => lines.reduce((s, l) => s + l.amount, 0);

describe("merit", () => {
  it("pays for time, kills, elites and bosses, and more for a clear", () => {
    const lost = meritFor(report(), false);
    expect(total(lost)).toBe(
      Math.floor(5 * MERIT.perMinute) + Math.floor(800 / MERIT.killsPerMerit) + 2 * MERIT.elite,
    );
    const won = meritFor(report({ won: true, seconds: 600, kills: 2400, elites: 6, bosses: 2 }), false);
    expect(won.map((l) => l.label)).toContain("通關");
    expect(won.map((l) => l.label)).not.toContain("首次通關");
    const first = meritFor(report({ won: true, seconds: 600 }), true);
    expect(first.find((l) => l.label === "首次通關")?.amount).toBe(MERIT.firstVictory);
  });

  it("each curse taken in endless mode adds a quarter of the run's merit", () => {
    const plain = meritFor(report({ endless: true }), false);
    const cursed = meritFor(report({ endless: true, curses: 2 }), false);
    const line = cursed.find((l) => l.label === "腐化 ×2");
    expect(line?.amount).toBe(Math.floor(total(plain) * 0.5));
    expect(total(cursed)).toBe(total(plain) + line!.amount);
    expect(plain.some((l) => l.label.startsWith("腐化"))).toBe(false);
  });

  it("bonuses are shares of the run itself: they add up, and none of them raises another", () => {
    const run = {
      endless: true,
      stage: "frost",
      seconds: 1800,
      kills: 15_000,
      elites: 30,
      bosses: 8,
    } as const;
    const plain = total(meritFor(report({ ...run, stage: "graveyard" }), false));
    const all = meritFor(report({ ...run, curses: 6, rank: 5, spoils: 0.2 }), false);
    const shares = 6 * CORRUPTION.merit + 5 * RANK_MERIT + (STAGES.frost.meritMul - 1) + 0.2;
    expect(total(all)).toBeLessThanOrEqual(plain * (1 + shares));
    expect(total(all)).toBeGreaterThan(plain * (1 + shares) - 5);
    // A plain win on the first battlefield brings what it always has.
    expect(total(meritFor(report({ won: true, seconds: 600 }), true))).toBe(
      (600 / 60) * MERIT.perMinute + 20 + 2 * MERIT.elite + MERIT.victory + MERIT.firstVictory,
    );
  });

  it("a loss halfway through pays about half of a win", () => {
    const won = total(
      meritFor(report({ won: true, seconds: 600, kills: 2400, elites: 6, bosses: 2 }), false),
    );
    const lost = total(meritFor(report({ seconds: 300, kills: 900, elites: 2, bosses: 0 }), false));
    expect(lost / won).toBeGreaterThan(0.25);
    expect(lost / won).toBeLessThan(0.6);
  });
});

describe("armory", () => {
  it("no upgrades means no boosts", () => {
    expect(boostsFor({}, new Set())).toEqual(NO_BOOSTS);
  });

  it("every bonus stays within +40%, even fully upgraded", () => {
    const max = Object.fromEntries(ARMORY_IDS.map((id) => [id, ARMORY[id].costs.length]));
    const b = boostsFor(max, new Set(Object.keys(UNLOCKS) as (keyof typeof UNLOCKS)[]));
    for (const mul of [b.heroHpMul, b.pickupMul, b.soldierHpMul, b.soldierDamageMul]) {
      expect(mul).toBeGreaterThan(1);
      expect(mul).toBeLessThanOrEqual(1.41);
    }
    expect(b.respawnMul).toBeGreaterThanOrEqual(0.6);
    expect(b.rerolls).toBe(2 + 3);
    expect(b.banishes).toBe(2);
  });

  it("a line that needs an unlock does nothing without it", () => {
    expect(boostsFor({ supply: 3 }, new Set()).rerolls).toBe(0);
    expect(boostsFor({ supply: 3 }, new Set(["reroll"])).rerolls).toBe(5);
  });

  it("the arsenal and barracks open the opening drafts: 3 cards, then 4", () => {
    expect(openingDraft(0)).toEqual({ picks: 0, choices: 0 });
    expect(openingDraft(1)).toEqual({ picks: 1, choices: 3 });
    expect(openingDraft(2)).toEqual({ picks: 1, choices: 4 });
    expect(openingDraft(5)).toEqual({ picks: 1, choices: 4 });
    const b = boostsFor({ arsenal: 2, barracks: 1 }, new Set());
    expect([b.startSkillPicks, b.startSkillChoices]).toEqual([1, 4]);
    expect([b.startSoldierPicks, b.startSoldierChoices]).toEqual([1, 3]);
    expect([NO_BOOSTS.startSkillPicks, NO_BOOSTS.startSoldierPicks]).toEqual([0, 0]);
  });

  it("costs rise level by level", () => {
    for (const id of ARMORY_IDS) {
      const costs = ARMORY[id].costs;
      for (let k = 1; k < costs.length; k++) expect(costs[k]).toBeGreaterThan(costs[k - 1]);
    }
  });
});

describe("Progress", () => {
  it("starts empty, books a run and keeps it in storage", () => {
    const store = memoryStore();
    const p = new Progress(store);
    expect(p.data).toEqual(emptySave());
    const out = p.recordRun(report());
    expect(out.merit).toBe(total(out.lines));
    expect(p.data.merit).toBe(out.merit);
    expect(p.data.records).toMatchObject({
      runs: 1,
      wins: 0,
      bestSeconds: 300,
      bestKills: 800,
      bestLevel: 15,
    });
    expect(out.discovered).toBe(3);

    const again = new Progress(store);
    expect(again.data).toEqual(p.data);
  });

  it("曲譜: keeps the songs heard, and plays one of them at the fire", () => {
    const store = memoryStore();
    const progress = new Progress(store);
    expect(progress.tune).toBe("camp");
    expect(progress.keepTune("chess")).toBe(false);
    progress.hear("camp");
    progress.hear("chess");
    progress.hear("chess");
    expect(progress.data.songs).toEqual(["camp", "chess"]);
    expect(progress.keepTune("chess")).toBe(true);
    expect(new Progress(store).tune).toBe("chess");
    // Back to what the camp always played.
    expect(progress.keepTune("camp")).toBe(true);
    expect(new Progress(store).data).toMatchObject({ songs: ["camp", "chess"], tune: null });
  });

  it("曲譜: a save from before it knows the songs of the lands won, and no others", () => {
    const records = { ...emptySave().records, runs: 9, wins: 2 };
    expect(unsung({}).songs).toEqual([]);
    expect(unsung({ records, cleared: ["graveyard", "abyss"] }).songs).toEqual([
      "camp",
      "graveyard",
      "abyss",
    ]);
    expect(readSave({ ...emptySave(), songs: ["den", "noise", 4], tune: "chess" })).toMatchObject({
      songs: ["den"],
      tune: null,
    });
  });

  it("remembers the first-run hints learned, across visits, until they are replayed", () => {
    const store = memoryStore();
    const p = new Progress(store);
    p.learn(["move", "gems"]);
    p.learn(["move"]);
    expect(new Progress(store).learned).toEqual(["move", "gems"]);
    // Finishing a run does not count as having learned the rest.
    p.recordRun(report());
    expect(new Progress(store).learned).toEqual(["move", "gems"]);
    p.replayLessons();
    expect(new Progress(store).learned).toEqual([]);
  });

  it("takes a save from before the tutorial as knowing it once it has runs", () => {
    const { lessons: _, ...old } = emptySave();
    expect(readSave(old)!.lessons).toEqual([]);
    expect(readSave({ ...old, records: { runs: 2 } })!.lessons).toEqual(LESSON_IDS);
    expect(readSave({ ...emptySave(), lessons: ["move", "nonsense"] })!.lessons).toEqual(["move"]);
  });

  it("names broken records only after the first run, and the first clear pays once", () => {
    const p = new Progress(memoryStore());
    expect(p.recordRun(report()).records).toEqual([]);
    expect(p.recordRun(report({ seconds: 400 })).records).toEqual(["最長存活"]);
    const first = p.recordRun(report({ won: true, seconds: 600, kills: 2000 }));
    expect(first.records).toEqual(["最長存活", "最多擊殺"]);
    expect(first.lines.map((l) => l.label)).toContain("首次通關");
    const second = p.recordRun(report({ won: true, seconds: 600 }));
    expect(second.lines.map((l) => l.label)).not.toContain("首次通關");
    expect(p.data.records.wins).toBe(2);
  });

  it("winning the graveyard opens the abyss, whose first clear pays again, with its bonus", () => {
    const p = new Progress(memoryStore());
    expect(p.stageOpen("graveyard")).toBe(true);
    expect(p.stageOpen("abyss")).toBe(false);
    p.pickStage("abyss");
    expect(p.data.stage).toBe("graveyard");

    expect(p.recordRun(report({ won: false })).opened).toEqual([]);
    const won = p.recordRun(report({ won: true, seconds: 600 }));
    expect(won.opened).toEqual([STAGES.abyss.name]);
    expect(won.joined).toEqual([]);
    expect(p.data.cleared).toEqual(["graveyard"]);
    expect(p.stageOpen("abyss")).toBe(true);
    expect(p.recordRun(report({ won: true, seconds: 600 })).opened).toEqual([]);

    p.pickStage("abyss");
    expect(p.data.stage).toBe("abyss");
    const abyss = p.recordRun(report({ stage: "abyss", won: true, seconds: 600 }));
    expect(abyss.lines.map((l) => l.label)).toContain("首次通關");
    const bonus = abyss.lines.find((l) => l.label === "戰場加成")!.amount;
    // Achievements are paid after the stage's bonus, not multiplied by it.
    const rest = total(abyss.lines.filter((l) => l.label !== "成就")) - bonus;
    expect(bonus).toBe(Math.floor(rest * (STAGES.abyss.meritMul - 1)));
    expect(p.data.cleared).toEqual(["graveyard", "abyss"]);
    expect(abyss.joined).toEqual([FACTIONS.demon.name]);
    expect(p.boosts().factions).toEqual(["demon"]);
    expect(p.recordRun(report({ stage: "abyss", won: true, seconds: 600 })).joined).toEqual([]);
    p.pickStage("swamp");
    const swamp = p.recordRun(report({ stage: "swamp", won: true, seconds: 600 }));
    expect(swamp.joined).toEqual([FACTIONS.lizard.name]);
    expect(p.boosts().factions).toEqual(["demon", "lizard"]);
    expect(swamp.opened).toEqual([STAGES.heaven.name]);
    expect(p.stageOpen("heaven")).toBe(true);
    p.pickStage("heaven");
    const heaven = p.recordRun(report({ stage: "heaven", won: true, seconds: 600 }));
    expect(heaven.joined).toEqual([FACTIONS.heaven.name]);
    expect(heaven.opened).toEqual([STAGES.citadel.name]);
    expect(p.boosts().factions).toEqual(["demon", "lizard", "heaven"]);
    expect(p.boosts().soldiers).toEqual([]);
    expect([p.endingSeen, heaven.ending]).toEqual([false, false]);
    p.pickStage("citadel");
    expect(p.recordRun(report({ stage: "citadel", won: false })).ending).toBe(false);
    const citadel = p.recordRun(report({ stage: "citadel", won: true, seconds: 600 }));
    expect(citadel.ending).toBe(true);
    expect(citadel.opened).toEqual([STAGES.forest.name]);
    expect(citadel.joined).toEqual([SOLDIERS.halberdier.name, SOLDIERS.crossbowman.name]);
    expect(p.boosts().soldiers).toEqual(["halberdier", "crossbowman"]);
    expect(p.endingSeen).toBe(true);
    // The ending comes up by itself only once.
    const again = p.recordRun(report({ stage: "citadel", won: true, seconds: 600 }));
    expect([again.ending, again.joined]).toEqual([false, []]);
    // The lands beyond the story bring soldiers and a weapon each.
    expect(citadel.weapons).toEqual([]);
    const forest = p.recordRun(report({ stage: "forest", won: true, seconds: 600 }));
    expect(forest.weapons).toEqual([WEAPONS.fireworks.name]);
    expect(forest.joined.length).toBeGreaterThan(0);
    const frost = p.recordRun(report({ stage: "frost", won: true, seconds: 600 }));
    expect(frost.weapons).toEqual([WEAPONS.brush.name]);
    expect(p.boosts().weapons).toEqual(["fireworks", "brush"]);
    expect(p.recordRun(report({ stage: "frost", won: true, seconds: 600 })).weapons).toEqual([]);
  });

  it("opens the gate of heaven only once every earlier battlefield is won", () => {
    const p = new Progress(memoryStore());
    p.data.cleared.push("graveyard", "swamp");
    expect(p.stageOpen("swamp")).toBe(false);
    expect(p.stageOpen("heaven")).toBe(false);
    p.data.cleared.push("abyss");
    expect(p.stageOpen("heaven")).toBe(true);
  });

  it("buys armory levels with merit, up to the max", () => {
    const p = new Progress(memoryStore());
    expect(p.buyArmory("vigor")).toBe(false);
    p.data.merit = 10_000;
    for (let k = 0; k < ARMORY.vigor.costs.length; k++) expect(p.buyArmory("vigor")).toBe(true);
    expect(p.buyArmory("vigor")).toBe(false);
    expect(p.armoryCost("vigor")).toBeNull();
    const spent = ARMORY.vigor.costs.reduce((a, b) => a + b, 0);
    expect(p.data.merit).toBe(10_000 - spent);
    expect(p.boosts().heroHpMul).toBeCloseTo(1 + 0.05 * ARMORY.vigor.costs.length);
  });

  it("an unlock with a condition opens only once it is met", () => {
    const p = new Progress(memoryStore());
    p.data.merit = 1000;
    expect(p.armoryCost("supply")).toBeNull();
    expect(p.buyUnlock("reroll")).toBe(true);
    expect(p.buyUnlock("reroll")).toBe(false);
    expect(p.armoryCost("supply")).toBe(ARMORY.supply.costs[0]);
    expect(p.unlockOpen("banish")).toBe(false);
    expect(p.buyUnlock("banish")).toBe(false);
    p.recordRun(report({ won: true }));
    expect(p.buyUnlock("banish")).toBe(true);
    expect(p.boosts()).toMatchObject({ rerolls: 2, banishes: 2 });
  });

  it("the heroes of the later lands ask for a win there, 撥弦者 for three marches", () => {
    const p = new Progress(memoryStore());
    p.data.merit = 5000;
    const open = () => (["dancer", "sapper", "harpist"] as const).filter((id) => p.unlockOpen(id));
    expect(open()).toEqual([]);
    p.data.cleared = ["graveyard", "forest"];
    expect(open()).toEqual(["dancer"]);
    p.data.cleared = ["graveyard", "forest", "frost"];
    p.data.march.wins = 2;
    expect(open()).toEqual(["dancer", "sapper"]);
    p.data.march.wins = 3;
    expect(open()).toEqual(["dancer", "sapper", "harpist"]);
    expect(p.heroOpen("dancer")).toBe(false);
    expect(p.buyUnlock("dancer")).toBe(true);
    expect(p.heroOpen("dancer")).toBe(true);
  });

  it("export and import carry the whole save; bad codes change nothing", () => {
    const a = new Progress(memoryStore());
    a.recordRun(report({ won: true, forms: [ALL_FORMS[0]] }));
    a.data.merit = 500;
    a.buyUnlock("reroll");
    const code = a.exportCode();
    expect(code.startsWith("LB1.")).toBe(true);

    const b = new Progress(memoryStore());
    expect(b.importCode("hello")).toBe(false);
    expect(b.importCode("LB1.not base64!")).toBe(false);
    expect(b.data).toEqual(emptySave());
    expect(b.importCode(`  ${code}\n`)).toBe(true);
    expect(b.data).toEqual(a.data);
  });

  it("reset starts over", () => {
    const store = memoryStore();
    const p = new Progress(store);
    p.recordRun(report());
    p.reset();
    expect(new Progress(store).data).toEqual(emptySave());
  });

  it("never writes over a save from a newer version", () => {
    const newer = JSON.stringify({ version: SAVE_VERSION + 1, merit: 99 });
    const store = memoryStore({ "lastBanner.save": newer });
    const p = new Progress(store);
    expect(p.readOnly).toBe(true);
    p.recordRun(report());
    expect(store.data["lastBanner.save"]).toBe(newer);
  });

  it("survives storage that throws or holds garbage", () => {
    const broken: Store = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const p = new Progress(broken);
    expect(() => p.recordRun(report())).not.toThrow();
    expect(new Progress(memoryStore({ "lastBanner.save": "{oops" })).data).toEqual(emptySave());
  });
});

describe("readSave", () => {
  it("gives the merit back for a hero who was sold before he was there", () => {
    const early = (Object.keys(UNLOCKS) as UnlockId[]).filter((id) => !UNLOCK_IDS.includes(id));
    const paid = early.reduce((sum, id) => sum + UNLOCKS[id].cost, 0);
    const save = readSave({ ...emptySave(), merit: 10, unlocked: ["paladin", ...early] })!;
    expect(save.merit).toBe(10 + paid);
    expect(save.unlocked).toEqual(["paladin"]);
  });

  it("reads a save from before the opening drafts: neither line bought, the rest kept", () => {
    const store = memoryStore({
      "lastBanner.save": JSON.stringify({ version: 1, merit: 500, armory: { vigor: 2, herald: 1 } }),
    });
    const p = new Progress(store);
    expect(p.data.armory).toEqual({ vigor: 2, herald: 1 });
    expect([p.armoryLevel("arsenal"), p.armoryLevel("barracks")]).toEqual([0, 0]);
    expect(p.boosts().startSkillPicks).toBe(0);
    expect(p.buyArmory("arsenal")).toBe(true);
    expect(p.buyArmory("barracks")).toBe(true);
    expect(p.data.merit).toBe(500 - ARMORY.arsenal.costs[0] - ARMORY.barracks.costs[0]);
    const again = new Progress(store);
    expect(again.boosts()).toMatchObject({ startSkillPicks: 1, startSkillChoices: 3, startSoldierPicks: 1 });
    // A level past the cap (an edited save) is clamped.
    expect(readSave({ version: 1, armory: { barracks: 9 } })!.armory.barracks).toBe(2);
  });

  it("drops unknown ids, bad numbers and levels past the max", () => {
    const save = readSave({
      version: 1,
      merit: -5,
      armory: { vigor: 99, lodestone: "2", nope: 3 },
      unlocked: ["reroll", "reroll", "flying"],
      records: { runs: 3.7, wins: Number.NaN },
      codex: { enemies: ["skeleton", "dragon"], soldiers: "footman", forms: [ALL_FORMS[1]] },
    })!;
    expect(save.merit).toBe(0);
    expect(save.armory).toEqual({ vigor: ARMORY.vigor.costs.length });
    expect(save.unlocked).toEqual(["reroll"]);
    expect(save.records.runs).toBe(3);
    expect(save.records.wins).toBe(0);
    expect(save.codex).toEqual({ enemies: ["skeleton"], soldiers: [], forms: [ALL_FORMS[1]] });
  });

  it("endless mode opens on a stage once it is won, and the pick is remembered", () => {
    const p = new Progress(memoryStore());
    expect(p.endlessOpen("graveyard")).toBe(false);
    p.recordRun(report({ won: true, seconds: 600 }));
    expect(p.endlessOpen("graveyard")).toBe(true);
    expect(p.endlessOpen("abyss")).toBe(false);
    p.pickEndless(true);
    expect(p.data.endless).toBe(true);
    expect(p.boosts().cleared).toEqual(["graveyard"]);
    expect(readSave({ version: 1, endless: true, cleared: ["graveyard"] })!.endless).toBe(true);
    // Not kept for a stage that is not won.
    expect(readSave({ version: 1, endless: true })!.endless).toBe(false);
  });

  it("endless runs keep their own best per hero and stage, apart from the normal records", () => {
    const p = new Progress(memoryStore());
    p.recordRun(report({ won: true, seconds: 600, kills: 3000 }));
    const first = p.recordRun(report({ endless: true, seconds: 1300.7, kills: 9000 }));
    expect(first.endless).toEqual({ seconds: 1300, kills: 9000, best: null });
    expect(first.records).toEqual([]);
    expect(p.data.records).toMatchObject({ runs: 2, bestSeconds: 600, bestKills: 3000 });
    expect(p.data.endlessBest).toEqual({ "commander/graveyard": { seconds: 1300, kills: 9000 } });

    const longer = p.recordRun(report({ endless: true, seconds: 1500, kills: 8000 }));
    expect(longer.endless!.best).toEqual({ seconds: 1300, kills: 9000 });
    expect(longer.records).toEqual(["無盡最長存活"]);
    expect(p.data.endlessBest["commander/graveyard"]).toEqual({ seconds: 1500, kills: 9000 });
    p.recordRun(report({ endless: true, hero: "paladin", seconds: 700 }));
    expect(Object.keys(p.data.endlessBest)).toEqual(["commander/graveyard", "paladin/graveyard"]);

    const read = readSave({
      version: 1,
      endlessBest: {
        "commander/graveyard": { seconds: 90.5, kills: "x" },
        "ghost/graveyard": { seconds: 5 },
      },
    })!;
    expect(read.endlessBest).toEqual({ "commander/graveyard": { seconds: 90, kills: 0 } });
  });

  it("counts an old save's wins as graveyard clears, and never starts on a closed stage", () => {
    expect(readSave({ version: 1, records: { wins: 2 } })!.cleared).toEqual(["graveyard"]);
    expect(readSave({ version: 1, records: { wins: 0 } })!.cleared).toEqual([]);
    expect(readSave({ version: 1, cleared: ["abyss", "moon"], records: { wins: 3 } })!.cleared).toEqual([
      "abyss",
    ]);
    expect(readSave({ version: 1, stage: "abyss" })!.stage).toBe("graveyard");
    expect(readSave({ version: 1, stage: "abyss", cleared: ["graveyard"] })!.stage).toBe("abyss");
  });

  it("treats anything that is not an object as an empty save", () => {
    expect(readSave(null)).toEqual(emptySave());
    expect(readSave("text")).toEqual(emptySave());
  });
});

/** A run of `hero` that cleared `cleared` floors of the tower and fell on the next. */
const climb = (p: Progress, hero: RunReport["hero"], cleared: number) =>
  p.recordRun(report({ hero, stage: "citadel", endless: true, tower: { cleared, fell: cleared + 1 } }));

describe("records of the tower", () => {
  it("keep the best floor of every hero, and who holds the best", () => {
    const store = memoryStore();
    const p = new Progress(store);
    const first = climb(p, "commander", 4);
    expect(first.tower).toEqual({ cleared: 4, fell: 5, best: 0 });
    expect(first.records).toContain("通天塔最高層");
    expect(first.achievements).toContain("初登高塔");
    expect(climb(p, "paladin", 7).achievements).toContain("凌雲之志");
    expect(climb(p, "commander", 5).records).not.toContain("通天塔最高層");
    const kept = { best: { commander: 5, paladin: 7 }, holder: "paladin" };
    expect(p.data.tower).toEqual(kept);
    expect(new Progress(store).data.tower).toEqual(kept);
  });

  it("are empty in a save from before the tower, and mended in a broken one", () => {
    const old: Record<string, unknown> = { ...emptySave() };
    delete old.tower;
    expect(readSave(old)!.tower).toEqual({ best: {}, holder: null });
    const broken = { best: { commander: 3, nobody: 9, paladin: -2 }, holder: "nobody" };
    expect(readSave({ ...emptySave(), tower: broken })!.tower).toEqual({
      best: { commander: 3 },
      holder: "commander",
    });
    expect(readSave({ ...emptySave(), tower: 7 })!.tower).toEqual({ best: {}, holder: null });
  });
});

describe("the giants the army became (萬軍化身)", () => {
  it("add up over the runs: the first one and all seven make achievements", () => {
    const store = memoryStore();
    const p = new Progress(store);
    const [first, ...others] = COLOSSUS_IDS;
    expect(p.recordRun(report()).achievements).not.toContain("千軍一體");
    expect(p.recordRun(report({ colossi: [first] })).achievements).toContain("千軍一體");
    expect(p.recordRun(report({ colossi: others })).achievements).toContain("七像齊聚");
    expect(new Progress(store).data.colossi).toHaveLength(COLOSSUS_IDS.length);
  });

  it("are none in a save from before them, and mended in a broken one", () => {
    const old: Record<string, unknown> = { ...emptySave() };
    delete old.colossi;
    expect(readSave(old)!.colossi).toEqual([]);
    expect(readSave({ ...emptySave(), colossi: ["horde", "nope", "horde", 3] })!.colossi).toEqual(["horde"]);
  });
});

describe("the giants ridden (坐騎)", () => {
  it("add up over the runs: the first one and all five make achievements", () => {
    const store = memoryStore();
    const p = new Progress(store);
    const [first, ...others] = MOUNT_IDS;
    expect(p.recordRun(report()).achievements).not.toContain("馭獸者");
    expect(p.recordRun(report({ mounts: [first] })).achievements).toContain("馭獸者");
    expect(p.recordRun(report({ mounts: others })).achievements).toContain("五獸歸心");
    expect(new Progress(store).data.mounts).toHaveLength(MOUNT_IDS.length);
  });

  it("are none in a save from before them, and mended in a broken one", () => {
    const old: Record<string, unknown> = { ...emptySave() };
    delete old.mounts;
    expect(readSave(old)!.mounts).toEqual([]);
    expect(readSave({ ...emptySave(), mounts: ["boneGolem", "footman", "boneGolem", 3] })!.mounts).toEqual([
      "boneGolem",
    ]);
  });
});

describe("the generals who have served (降將)", () => {
  it("add up over the runs: the first one and all five make achievements", () => {
    const store = memoryStore();
    const p = new Progress(store);
    const [first, ...others] = GENERAL_IDS;
    expect(p.recordRun(report()).achievements).not.toContain("不打不相識");
    expect(p.recordRun(report({ generals: [first] })).achievements).toContain("不打不相識");
    expect(p.recordRun(report({ generals: others })).achievements).toContain("五虎上將");
    expect(new Progress(store).data.generals).toHaveLength(GENERAL_IDS.length);
  });

  it("are none in a save from before them, and mended in a broken one", () => {
    const old: Record<string, unknown> = { ...emptySave() };
    delete old.generals;
    expect(readSave(old)!.generals).toEqual([]);
    expect(readSave({ ...emptySave(), generals: ["avenger", "footman", "avenger", 3] })!.generals).toEqual([
      "avenger",
    ]);
  });
});

const visit = (id: RiftId, score: number, stars: number) => ({ id, score, stars });

describe("the worlds behind the rifts", () => {
  it("keep the best visit, and three stars in each make an achievement", () => {
    const store = memoryStore();
    const p = new Progress(store);
    const first = p.recordRun(report({ rifts: [visit("hunt", 16, 2)] }));
    expect(first.achievements).toContain("別有洞天");
    expect(first.rifts).toEqual([{ id: "hunt", score: 16, stars: 2, best: 0 }]);
    const second = p.recordRun(report({ rifts: [visit("hunt", 9, 1), visit("dream", 12, 3)] }));
    expect(second.rifts.map((r) => r.best)).toEqual([16, 0]);
    expect(new Progress(store).data.rifts).toEqual({
      hunt: { score: 16, stars: 2 },
      dream: { score: 12, stars: 3 },
    });
    expect(p.recordRun(report()).rifts).toEqual([]);
    const [last, ...others] = RIFT_IDS;
    const most = p.recordRun(report({ rifts: others.map((id) => visit(id, 22, 3)) }));
    expect(most.achievements).not.toContain("異界稱雄");
    expect(p.recordRun(report({ rifts: [visit(last, 210, 3)] })).achievements).toContain("異界稱雄");
  });

  it("are none in a save from before them, and mended in a broken one", () => {
    const old: Record<string, unknown> = { ...emptySave() };
    delete old.rifts;
    expect(readSave(old)!.rifts).toEqual({});
    const broken = {
      hunt: { stars: 9, score: 12 },
      dream: 4,
      nowhere: { stars: 1, score: 1 },
      lilliput: null,
    };
    expect(readSave({ ...emptySave(), rifts: broken })!.rifts).toEqual({ hunt: { stars: 3, score: 12 } });
  });
});

describe("the omens seen", () => {
  it("add up over the runs, and all of them make an achievement", () => {
    const store = memoryStore();
    const p = new Progress(store);
    const [last, ...others] = OMEN_IDS;
    expect(p.recordRun(report({ omens: others })).achievements).not.toContain("觀天者");
    expect(p.recordRun(report()).achievements).not.toContain("觀天者");
    expect(p.recordRun(report({ omens: [last, others[0]] })).achievements).toContain("觀天者");
    expect(new Progress(store).data.omens).toHaveLength(OMEN_IDS.length);
  });

  it("are none in a save from before the omens, and mended in a broken one", () => {
    const old: Record<string, unknown> = { ...emptySave() };
    delete old.omens;
    expect(readSave(old)!.omens).toEqual([]);
    expect(readSave({ ...emptySave(), omens: ["eclipse", "nope", "eclipse", 3] })!.omens).toEqual([
      "eclipse",
    ]);
  });
});
