import { describe, expect, it } from "vitest";
import { ENDLESS } from "../../content/endless";
import { ENEMIES } from "../../content/enemies";
import { OMEN, OMENS, OMEN_IDS, type OmenId } from "../../content/omens";
import { STAGES } from "../../content/stages";
import { clashes, OmenSchedule } from "./OmenSchedule";

const SEEDS = Array.from({ length: 300 }, (_, k) => k * 7919 + 1);

/** The first `n` omens of `seed`. */
function plan(seed: number, n: number, endless = false): { id: OmenId; at: number }[] {
  const schedule = new OmenSchedule(seed, endless);
  return Array.from({ length: n }, () => {
    const { id, at } = schedule;
    schedule.advance();
    return { id, at };
  });
}

describe("OmenSchedule", () => {
  it("brings three omens in ten minutes, about when it should, and never the same twice", () => {
    for (const seed of SEEDS) {
      const omens = plan(seed, 4);
      omens.slice(0, 3).forEach(({ at }, k) => {
        expect(Math.abs(at - OMEN.at[k])).toBeLessThanOrEqual(OMEN.jitter);
      });
      expect(omens[3].at).toBe(Infinity);
      expect(new Set(omens.slice(0, 3).map((o) => o.id)).size).toBe(3);
    }
  });

  it("keeps clear of the bosses of every battlefield", () => {
    for (const stage of Object.values(STAGES)) {
      const bosses = stage.events.filter((e) => "boss" in ENEMIES[e.enemy]).map((e) => e.at);
      expect(bosses.length).toBeGreaterThanOrEqual(2);
      for (const seed of SEEDS)
        for (const { at } of plan(seed, 3)) for (const boss of bosses) expect(clashes(at, boss)).toBe(false);
    }
  });

  it("is the same for the same seed, and not for another", () => {
    expect(plan(42, 12, true)).toEqual(plan(42, 12, true));
    const orders = new Set(
      SEEDS.map((seed) =>
        plan(seed, 3)
          .map((o) => o.id)
          .join(),
      ),
    );
    expect(orders.size).toBeGreaterThan(100);
  });

  it("goes on in endless mode, one about every three minutes, all of them before any comes again", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const n = OMEN_IDS.length;
      const omens = plan(seed, n * 3, true);
      for (let k = 3; k < omens.length; k++) {
        const gap = omens[k].at - omens[k - 1].at;
        expect(gap).toBeGreaterThan(OMEN.every - 2 * OMEN.everyJitter - 1);
        expect(gap).toBeLessThan(OMEN.every + 2 * OMEN.everyJitter + 1);
        expect(omens[k].id).not.toBe(omens[k - 1].id);
      }
      for (let round = 0; round < 3; round++)
        expect(new Set(omens.slice(round * n, (round + 1) * n).map((o) => o.id)).size).toBe(n);
    }
  });

  it("puts one off that would run into a boss", () => {
    const schedule = new OmenSchedule(5, true);
    for (let k = 0; k < 3; k++) schedule.advance();
    for (const boss of [ENDLESS.bossFrom, schedule.at, schedule.at + 40, schedule.at - 15]) {
      schedule.avoid(boss);
      expect(clashes(schedule.at, boss)).toBe(false);
    }
  });

  it("every omen says in a line what changes and what to do", () => {
    expect(OMEN_IDS.length).toBeGreaterThanOrEqual(8);
    for (const id of OMEN_IDS) {
      const { name, text, advice } = OMENS[id];
      expect(name.length).toBeLessThanOrEqual(5);
      expect(text.length).toBeLessThanOrEqual(34);
      expect(advice.length).toBeLessThanOrEqual(24);
      expect(advice.length).toBeGreaterThan(5);
    }
  });
});
