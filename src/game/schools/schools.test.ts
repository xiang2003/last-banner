import { describe, expect, it } from "vitest";
import { CURSE_IDS } from "../../content/endless";
import { HEROES } from "../../content/heroes";
import { DRAW, MINES, OATH, PETALS, SCHOOL_DEFS, SCHOOL_IDS, SCHOOLS } from "../../content/schools";
import { enemy, field, go } from "../../test-support/schools";
import type { DrawnSword } from "./DrawnSword";
import type { Mines } from "./Mines";
import type { Petals } from "./Petals";
import type { Sanctuary } from "./Sanctuary";

describe("流派", () => {
  it("each belongs to a hero, and changes no more about them than it says", () => {
    for (const id of SCHOOL_IDS) {
      const { hero, name, def } = SCHOOLS[id];
      const own: object = HEROES[hero];
      expect(SCHOOL_DEFS[id]).toMatchObject({
        name: HEROES[hero].name,
        trait: { name },
        unit: HEROES[hero].unit,
      });
      const changed = Object.keys({ ...own, ...def }).filter(
        (key) =>
          !["style", "role", "trait"].includes(key) &&
          !Object.is(SCHOOL_DEFS[id][key as "name"], own[key as never]),
      );
      expect(changed.toSorted()).toEqual(Object.keys(def).toSorted());
    }
  });

  it("is gone by only with its own hero, and never in the daily challenge", () => {
    expect(field("oath").session.schoolId).toBe("oath");
    expect(field("oath", "commander").session.schoolId).toBeNull();
    const daily = { date: "2026-12-31", curse: CURSE_IDS[0], seed: 4 };
    expect(field("oath", "paladin", { daily }).session.schoolId).toBeNull();
    const plain = field(undefined, "paladin").session;
    expect([plain.school, plain.heroDef]).toEqual([null, HEROES.paladin]);
  });
});

describe("流派 in a run", () => {
  it("says how to get going, once, and nothing for who goes his own way", () => {
    for (const id of SCHOOL_IDS) {
      const run = field(id);
      const said = new Set<string>();
      for (let k = 0; k < 30; k++) {
        go(run, 0, 0, 0.1);
        said.add(run.session.announcement);
      }
      expect([...said]).toContain(SCHOOLS[id].hint);
      expect(SCHOOLS[id].hint.length).toBeLessThanOrEqual(20);
    }
    const own = field(undefined);
    go(own, 0, 0, 1);
    const hints = SCHOOL_IDS.map((id) => SCHOOLS[id].hint);
    expect(hints).not.toContain(own.session.announcement);
  });
});

describe("守誓", () => {
  it("makes the ground holy where he stands, bigger the longer he stays", () => {
    const run = field("oath");
    const rule = run.session.school as Sanctuary;
    go(run, 1, 0, 1);
    expect(rule.grounds).toHaveLength(0);
    go(run, 0, 0, OATH.stands + 0.1);
    expect(rule.grounds).toHaveLength(1);
    const small = rule.grounds[0].r;
    go(run, 0, 0, OATH.grows + 0.2);
    expect(small).toBeLessThan(3);
    expect(rule.grounds[0].r).toBe(OATH.to);
    expect(rule.hurtMul).toBe(OATH.guard);
  });

  it("burns and slows whoever is on it, and nobody else", () => {
    const run = field("oath");
    go(run, 0, 0, OATH.stands + OATH.grows);
    const { x, z } = run.hero.position;
    const [near, far] = [enemy(run, x + 3, z), enemy(run, x + 12, z)];
    go(run, 0, 0, 1.2);
    expect(run.swarm.hp[near]).toBeLessThan(1e6);
    expect(run.swarm.hp[far]).toBe(1e6);
  });

  it("stays for a while when he goes, two of them at most, and is taken up again if he comes back", () => {
    const run = field("oath");
    const rule = run.session.school as Sanctuary;
    for (let k = 0; k < 3; k++) {
      go(run, 0, 0, OATH.stands + 0.2);
      go(run, 1, 0, 1.2);
    }
    expect(rule.grounds).toHaveLength(OATH.most);
    expect(rule.hurtMul).toBe(1);
    go(run, 1, 0, OATH.stays);
    expect(rule.grounds).toHaveLength(0);
  });
});

describe("居合", () => {
  it("gathers three notches, and keeps them while nobody is before him", () => {
    const run = field("draw");
    const rule = run.session.school as DrawnSword;
    go(run, 1, 0, DRAW.every * 3 + 1);
    expect(rule.notches).toBe(DRAW.most);
    go(run, 0, 0, 1);
    expect(rule.notches).toBe(DRAW.most);
  });

  it("goes through whoever stands before him when he stops, cutting each once", () => {
    const run = field("draw");
    const rule = run.session.school as DrawnSword;
    go(run, 1, 0, DRAW.every * 3 + 0.5);
    const { x, z } = run.hero.position;
    const [first, second, aside, behind] = [
      enemy(run, x + 4, z),
      enemy(run, x + 8, z + 0.8),
      enemy(run, x + 5, z + 4),
      enemy(run, x - 3, z),
    ];
    go(run, 0, 0, DRAW.seconds + 0.1);
    expect(run.hero.position.x - x).toBeCloseTo(DRAW.far[2], 0);
    expect(rule.notches).toBe(0);
    const lost = [first, second].map((i) => 1e6 - run.swarm.hp[i]);
    expect(lost[0]).toBeGreaterThan(0);
    expect(lost[1]).toBeCloseTo(lost[0]);
    expect([aside, behind].map((i) => run.swarm.hp[i])).toEqual([1e6, 1e6]);
    expect(run.cues.count("swordDrawn")).toBe(1);
  });
});

describe("飛花", () => {
  it("gathers petals while she moves, and full bloom quickens her", () => {
    const run = field("petals");
    const rule = run.session.school as Petals;
    go(run, 1, 0, PETALS.every * 4 + 0.1);
    expect([rule.count, rule.speedMul]).toEqual([4, 1]);
    go(run, 1, 0, PETALS.every * 9);
    expect([rule.count, rule.speedMul, rule.cooldownMul]).toEqual([12, PETALS.speed, PETALS.cooldown]);
    go(run, 0, 0, PETALS.rests + PETALS.withers * 3.5);
    expect(rule.count).toBeLessThan(12);
  });

  it("cuts whoever is near, and a blow scatters five of them", () => {
    const run = field("petals");
    const rule = run.session.school as Petals;
    go(run, 1, 0, PETALS.every * 8 + 0.1);
    const { x, z } = run.hero.position;
    const [near, off] = [enemy(run, x + 2, z), enemy(run, x + 3.3, z)];
    go(run, 0, 0, 0.3);
    expect(run.swarm.hp[near]).toBeLessThan(1e6);
    expect(run.swarm.hp[off]).toBe(1e6);
    const before = rule.count;
    rule.hurt();
    expect(rule.count).toBe(before - PETALS.lost);
    expect(run.swarm.hp[off]).toBeLessThan(1e6);
  });
});

describe("佈雷", () => {
  it("lines her way with mines, and never too many of them", () => {
    const run = field("mines");
    const rule = run.session.school as Mines;
    go(run, 1, 0, MINES.every * 3 + 0.2);
    expect(rule.mines).toHaveLength(3);
    go(run, 1, 0, MINES.every * 14);
    expect(rule.mines).toHaveLength(MINES.most);
    expect(run.cues.count("mineBlast")).toBeGreaterThan(0);
  });

  it("goes off under whoever steps on it, and lights the ones beside it", () => {
    const run = field("mines");
    const rule = run.session.school as Mines;
    go(run, 1, 0, MINES.every * 3 + MINES.arms + 0.2);
    const [a] = rule.mines;
    // (Nearer to each other than she would lay them.)
    rule.mines.forEach((mine, k) => Object.assign(mine, { x: a.x + k * 1.8, z: a.z }));
    const i = enemy(run, a.x - 0.5, a.z);
    go(run, 0, 0, 0.6);
    expect(run.swarm.hp[i]).toBeLessThan(1e6);
    expect(rule.longest).toBe(3);
    expect(rule.mines).toHaveLength(0);
  });
});
