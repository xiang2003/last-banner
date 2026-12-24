import { describe, expect, it } from "vitest";
import { seededRng } from "../util/rng";
import {
  affixText,
  affixWeapon,
  AFFIX_WEAPONS,
  bonusOf,
  fusedBonus,
  HONES,
  HONE_IDS,
  LINES,
  linesOf,
  otherAffixes,
  QUIRK_IDS,
  readAffix,
  rollAffixes,
  sameAffix,
  STAT_IDS,
  STATS,
  TURN_IDS,
  TURNS,
  type Affix,
  type TurnId,
} from "./affixes";
import { BASE_FACTIONS, FACTION_IDS, SOLDIERS, SYNERGY_IDS, type FactionId, type SoldierDef } from "./army";
import { QUALITIES, type Quality } from "./gear";
import { MULTI_SHOT_WEAPONS, WEAPONS } from "./upgrades";

const GRADES = QUALITIES.map((_, q) => q as Quality);
const BEST = 3;
const ALL = new Set<FactionId>(FACTION_IDS);

/** Many pieces of one quality, as the craftsman would make them. */
function many(quality: Quality, factions: ReadonlySet<FactionId> = ALL, n = 1500): Affix[][] {
  const rng = seededRng(quality + 1);
  return Array.from({ length: n }, () => rollAffixes(quality, rng, factions));
}

/** A line of a 精良 piece as a save has it. */
const read = (raw: unknown, line: number) => readAffix(raw, line, 1);
const worn = (...affixes: Affix[]) => bonusOf([{ affixes }]);

describe("裝備詞墜", () => {
  it("the better the piece, the more lines, each of a kind of its own", () => {
    expect(GRADES.map(linesOf)).toEqual([1, 2, 3, 4]);
    for (const q of GRADES)
      for (const piece of many(q, ALL, 200)) {
        expect(piece).toHaveLength(linesOf(q));
        expect(piece.every((a, line) => LINES[line].includes(a.kind))).toBe(true);
      }
  });

  it("everything there is comes up on 傳說 pieces sooner or later", () => {
    const seen = new Set(many(BEST, ALL, 4000).flatMap((piece) => piece.map((a) => `${a.kind} ${idOf(a)}`)));
    const all = [
      ...STAT_IDS.map((id) => `stat ${id}`),
      ...HONE_IDS.map((id) => `skill ${id}`),
      ...SYNERGY_IDS.map((id) => `bond ${id}`),
      ...QUIRK_IDS.map((id) => `quirk ${id}`),
      ...TURN_IDS.map((id) => `turn ${id}`),
    ];
    expect(all.filter((a) => !seen.has(a))).toEqual([]);
  });

  it("a better piece's numbers are never worse, and a skill's outweigh a common one", () => {
    const worse = Object.entries(STATS).filter(([, { ranges }]) =>
      ranges.some(([from, to], q) => from > to || (q > 0 && from < ranges[q - 1][1])),
    );
    expect(worse).toEqual([]);
    for (const q of [1, 2, 3]) {
      expect(HONES.might.ranges[q][0]).toBeGreaterThan(STATS.power.ranges[q][1]);
      expect(HONES.wide.ranges[q][0]).toBeGreaterThan(STATS.reach.ranges[q][1]);
      expect(HONES.swift.ranges[q][0]).toBeGreaterThan(STATS.haste.ranges[q][1]);
    }
  });

  it("no line is about a skill it does nothing for", () => {
    const lines = many(BEST).flat();
    for (const a of lines) {
      const weapon = affixWeapon(a);
      expect(!weapon || !("exclusive" in WEAPONS[weapon])).toBe(true);
      const not: readonly string[] | undefined =
        a.kind === "turn" ? (TURNS[a.id] as { not?: readonly string[] }).not : undefined;
      expect(not?.includes(weapon!) ?? false).toBe(false);
      expect(a.kind !== "skill" || a.id !== "volley" || MULTI_SHOT_WEAPONS.has(a.weapon)).toBe(true);
    }
    // One more shot is worth a lot: not on a 精良 piece yet.
    expect(many(1).some(([, hone]) => hone.kind === "skill" && hone.id === "volley")).toBe(false);
  });

  it("a 質變 is of the skill its piece strengthens about every other time", () => {
    const same = many(BEST).filter(([, hone, , turn]) => affixWeapon(hone) === affixWeapon(turn));
    expect(same.length / 1500).toBeGreaterThan(0.45);
    expect(same.length / 1500).toBeLessThan(0.65);
  });

  it("speaks only of factions whose soldiers can come", () => {
    const base = new Set(BASE_FACTIONS);
    const closed = new Set<string>(FACTION_IDS.filter((f) => !base.has(f)));
    for (const a of many(BEST, base).flat()) {
      expect(a.kind === "bond" && closed.has(a.synergy)).toBe(false);
      const def: SoldierDef | null = a.kind === "quirk" && a.soldier ? SOLDIERS[a.soldier] : null;
      expect(!def || (base.has(def.faction) && !def.opensAfter)).toBe(true);
    }
  });

  it("reads back from a save as it was written", () => {
    for (const q of GRADES)
      for (const piece of many(q, ALL, 400))
        expect(piece.map((a, line) => readAffix(JSON.parse(JSON.stringify(a)), line, q))).toEqual(piece);
  });

  it("does not believe a save everything", () => {
    expect(read({ kind: "stat", id: "power", value: 900 }, 0)).toEqual({
      kind: "stat",
      id: "power",
      value: STATS.power.ranges[1][1],
    });
    expect(read({ kind: "stat", id: "power", value: "x" }, 0)).toEqual({
      kind: "stat",
      id: "power",
      value: STATS.power.ranges[1][0],
    });
    expect(read({ kind: "stat", id: "toString", value: 5 }, 0)).toBeNull();
    // A 質變 has no place on the first line, nor a skill one of a hero's own.
    expect(read({ kind: "turn", id: "frost", weapon: "whirl" }, 0)).toBeNull();
    expect(AFFIX_WEAPONS).not.toContain("gale");
    expect(read({ kind: "skill", id: "might", weapon: "gale", value: 20 }, 1)).toBeNull();
    expect(read({ kind: "skill", id: "wide", weapon: "arcane", value: 12 }, 1)).toBeNull();
    expect(readAffix({ kind: "turn", id: "frost", weapon: "frost" }, 3, BEST)).toBeNull();
    for (const raw of [null, 5, "stat", {}, { kind: "quirk", id: "taught" }]) expect(read(raw, 2)).toBeNull();
  });

  it("the craftsman offers other lines of the same kind, none of them the old one or twice", () => {
    const rng = seededRng(5);
    for (const piece of many(BEST, ALL, 200))
      for (const line of piece.keys()) {
        const others = otherAffixes(piece, line, BEST, 2, rng, ALL);
        expect(others).toHaveLength(2);
        const [a, b] = others;
        const old = piece[line];
        expect(sameAffix(a, old) || sameAffix(b, old) || sameAffix(a, b)).toBe(false);
        expect(others.every((o) => LINES[line].includes(o.kind))).toBe(true);
      }
  });

  it("says what it does in a few words", () => {
    for (const a of many(BEST, ALL, 600).flat()) {
      const text = affixText(a);
      expect(text).not.toMatch(/undefined|NaN|null/);
      // (Letters and digits are half as wide.)
      expect(text.length - (text.match(/[ -~]/g)?.length ?? 0) / 2).toBeLessThanOrEqual(33);
    }
    expect(affixText({ kind: "skill", id: "might", weapon: "whirl", value: 30 })).toBe("旋風劍斬：傷害 +30%");
    expect(affixText({ kind: "quirk", id: "taught", weapon: "axe", value: 1 })).toBe("開局就會迴旋飛斧");
  });
});

describe("what the lines worn come to", () => {
  it("nothing worn changes nothing", () => {
    const none = bonusOf([]);
    for (const id of STAT_IDS) expect(none.stats[id]).toBe(id === "keen" ? 0 : 1);
    expect([none.skills.size, none.bonds.size, none.taught.size, none.squires.size]).toEqual([0, 0, 0, 0]);
    // (A piece from before there were lines has none.)
    expect(bonusOf([{}])).toEqual(none);
  });

  it("adds up what is given, and never takes all of what is taken off", () => {
    const { stats } = worn(
      { kind: "stat", id: "power", value: 10 },
      { kind: "stat", id: "power", value: 15 },
      { kind: "stat", id: "guard", value: 10 },
      { kind: "stat", id: "guard", value: 10 },
      { kind: "stat", id: "keen", value: 7 },
    );
    expect(stats.power).toBeCloseTo(1.25);
    expect(stats.guard).toBeCloseTo(0.81);
    expect(stats.keen).toBeCloseTo(0.07);
  });

  it("keeps each skill's lines apart, and joins them when two are fused", () => {
    const { skills } = worn(
      { kind: "skill", id: "might", weapon: "whirl", value: 40 },
      { kind: "skill", id: "swift", weapon: "whirl", value: 20 },
      { kind: "turn", id: "frost", weapon: "whirl" },
      { kind: "skill", id: "might", weapon: "axe", value: 20 },
      { kind: "skill", id: "volley", weapon: "axe", value: 1 },
      { kind: "turn", id: "frost", weapon: "axe" },
      { kind: "turn", id: "storm", weapon: "axe" },
    );
    expect(skills.get("whirl")).toMatchObject({ damage: 1.4, cooldown: 0.8, shots: 0 });
    expect(skills.get("axe")).toMatchObject({ damage: 1.2, cooldown: 1, shots: 1 });
    const both = fusedBonus([skills.get("whirl"), skills.get("axe")])!;
    expect(both.damage).toBeCloseTo(1.6);
    expect(both).toMatchObject({ cooldown: 0.8, shots: 1 });
    expect([...both.turns]).toEqual<[TurnId, number][]>([
      ["frost", 2],
      ["storm", 1],
    ]);
    // Neither of the two has lost its own by that.
    expect([...skills.get("whirl")!.turns]).toEqual([["frost", 1]]);
    expect(fusedBonus([undefined, skills.get("axe")])).toEqual(skills.get("axe"));
    expect(fusedBonus([undefined, undefined])).toBeUndefined();
  });

  it("counts heads, lessons and the rest", () => {
    const bonus = worn(
      { kind: "bond", synergy: "kingdom" },
      { kind: "bond", synergy: "kingdom" },
      { kind: "quirk", id: "taught", weapon: "axe", value: 1 },
      { kind: "quirk", id: "taught", weapon: "axe", value: 1 },
      { kind: "quirk", id: "squire", soldier: "archer", value: 1 },
      { kind: "quirk", id: "reroll", value: 2 },
      { kind: "quirk", id: "banish", value: 1 },
      { kind: "quirk", id: "renew", value: 6 },
      { kind: "quirk", id: "trumpet", value: 1 },
    );
    expect(bonus.bonds.get("kingdom")).toBe(2);
    expect(bonus.taught.get("axe")).toBe(2);
    expect(bonus.squires.get("archer")).toBe(1);
    expect(bonus).toMatchObject({ rerolls: 2, banishes: 1, renew: 0.06, trumpet: true, lodestone: 0 });
    // Two lodestones pull more often than one.
    const slow = { kind: "quirk", id: "lodestone", value: 45 } as const;
    const quick = { ...slow, value: 30 };
    expect(worn(slow).lodestone).toBe(45);
    expect(worn(slow, quick).lodestone).toBeLessThan(30);
  });
});

function idOf(a: Affix): string {
  return a.kind === "bond" ? a.synergy : a.id;
}
