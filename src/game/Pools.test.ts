import { describe, expect, it } from "vitest";
import { BALANCE } from "../content/balance";
import { STAGES } from "../content/stages";
import { makeArmy, makeHero } from "../test-support/fixtures";
import { Hazards } from "./Hazards";
import { Pools } from "./Pools";
import { Roster } from "./army/Roster";

const DEF = STAGES.swamp.pools!;
const POISON = BALANCE.poison;

function pools(p: Pools, x: number, z: number, r: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  p.forEachPool(x, z, r, (px, pz, pr) => out.push([px, pz, pr]));
  return out;
}

/** A swamp pool away from the start, and the pools tracker it came from. */
function somePool(): { p: Pools; x: number; z: number; r: number } {
  const p = new Pools();
  p.use(DEF);
  const [x, z, r] = pools(p, 40, 40, 30)[0];
  return { p, x, z, r };
}

describe("Pools", () => {
  it("has none on a stage without a swamp", () => {
    const p = new Pools();
    p.use(STAGES.graveyard.pools);
    expect(pools(p, 0, 0, 60)).toEqual([]);
    expect(p.contains(10, 10, 5)).toBe(false);
  });

  it("puts the pools in the same places every run, none at the start, each sized in range", () => {
    const a = new Pools();
    const b = new Pools();
    a.use(DEF);
    b.use(DEF);
    const found = pools(a, -20, 35, 60);
    expect(found.length).toBeGreaterThan(10);
    expect(pools(b, -20, 35, 60)).toEqual(found);
    for (const [, , r] of found) {
      expect(r).toBeGreaterThanOrEqual(DEF.radius[0]);
      expect(r).toBeLessThanOrEqual(DEF.radius[1]);
    }
    for (const [x, z] of pools(a, 0, 0, 12)) expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(6);
  });

  it("knows who stands in one, and grows them when the swamp rises", () => {
    const { p, x, z, r } = somePool();
    expect(p.contains(x, z, 0)).toBe(true);
    expect(p.contains(x + r + 0.2, z, 0)).toBe(false);
    expect(p.contains(x + r + 0.2, z, 0.5)).toBe(true);
    p.grow = 1.5;
    expect(p.contains(x + r * 1.4, z, 0)).toBe(true);
  });
});

describe("Poison", () => {
  it("a pool slows the hero and poisons it through invulnerability and armor, never below half", () => {
    const { p, x, z } = somePool();
    const h = new Hazards();
    h.pools = p;
    const hero = makeHero();
    hero.armor = 100;
    hero.position.set(x, 0, z);
    let now = 0;
    h.update(0.1, (now += 0.1), hero, undefined, true);
    expect(h.heroSlow).toBe(POISON.slow);
    expect(h.heroPoison).toBe(POISON.heroDps);
    const first = hero.hp;
    expect(first).toBeCloseTo(hero.maxHp - POISON.heroDps * POISON.tick);
    // A blow makes the hero invulnerable; poison ticks on regardless.
    hero.takeDamage(1, now);
    const afterBlow = hero.hp;
    for (let k = 0; k < 4; k++) h.update(POISON.tick, (now += POISON.tick), hero, undefined, true);
    expect(hero.hp).toBeLessThan(afterBlow);
    for (let k = 0; k < 400; k++) h.update(POISON.tick, (now += POISON.tick), hero, undefined, true);
    expect(hero.hp).toBeCloseTo(hero.maxHp * POISON.floor);
    expect(hero.alive).toBe(true);
    // Out of the pool: no slow, no poison.
    hero.position.set(0, 0, 0);
    h.update(0.1, (now += 0.1), hero, undefined, true);
    expect(h.heroSlow).toBe(1);
    expect(h.heroPoison).toBe(0);
  });

  it("soldiers wading through take poison too", () => {
    const { p, x, z } = somePool();
    const h = new Hazards();
    h.pools = p;
    const hero = makeHero();
    const army = makeArmy();
    const roster = new Roster();
    roster.recruit("footman");
    army.sync(roster, 0, 0);
    const s = army.list[0];
    s.position.set(x, 0, z);
    h.update(0.1, 0.1, hero, army, true);
    expect(s.hp).toBeLessThan(s.maxHp);
  });

  it("a poisoned shot leaves a pool where it ends; a poisoned strike where it lands", () => {
    const h = new Hazards();
    const hero = makeHero();
    hero.position.set(50, 0, 0);
    h.shoot(0, 0, 1, 0, 10, 4, 5, POISON.color, 0, { radius: 1.3, seconds: 5 });
    for (let t = 0; t < 1; t += 0.1) h.update(0.1, t, hero, undefined, true);
    const shotPool = h.list.find((z) => z.role === "zone" && z.poison > 0);
    expect(shotPool?.x).toBeCloseTo(5);
    expect(shotPool?.radius).toBeCloseTo(1.3);

    h.strike(1, 0.5, 10, { shape: "circle", x: -8, z: 0, radius: 2, pool: 4 });
    h.update(0.6, 1.6, hero, undefined, true);
    const strikePool = h.list.find((z) => z.role === "zone" && z.poison > 0 && z.x === -8);
    expect(strikePool?.radius).toBe(2);
    expect(strikePool!.at).toBeCloseTo(1.6 + 4);
  });
});
