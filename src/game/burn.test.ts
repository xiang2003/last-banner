import { describe, expect, it } from "vitest";
import { BALANCE } from "../content/balance";
import { makeArmy, makeHero } from "../test-support/fixtures";
import { Hazards } from "./Hazards";
import { Roster } from "./army/Roster";

const BURN = BALANCE.burn;
const STILL = { x: 0, z: 0 };

/** HP one tick of `stacks` burn takes. */
function tick(stacks: number): number {
  return stacks * BURN.dpsPerStack * BURN.tick;
}

describe("burning", () => {
  it("stacks up to the max, burns every tick and loses a stack every decay", () => {
    const hero = makeHero();
    hero.ignite(2, 0);
    expect(hero.burnStacks).toBe(2);
    hero.updateBurn(BURN.tick);
    expect(hero.hp).toBe(hero.maxHp - tick(2));
    hero.updateBurn(BURN.decay);
    // Ticks at 0.5 and 1.0 burn two stacks; at 1.5 one stack falls off before the tick.
    expect(hero.burnStacks).toBe(1);
    expect(hero.hp).toBe(hero.maxHp - 2 * tick(2) - tick(1));
    hero.updateBurn(10);
    expect(hero.burnStacks).toBe(0);
    const after = hero.hp;
    hero.updateBurn(20);
    expect(hero.hp).toBe(after);

    hero.ignite(99, 30);
    expect(hero.burnStacks).toBe(BURN.maxStacks);
  });

  it("more fire refreshes the decay, so standing in it keeps the stacks", () => {
    const hero = makeHero();
    hero.ignite(1, 0);
    hero.ignite(1, 1.2);
    // Without the refresh the first stack would have fallen off at 1.5.
    hero.updateBurn(1.2 + BURN.decay - 0.05);
    expect(hero.burnStacks).toBe(2);
    hero.updateBurn(1.2 + BURN.decay + 0.05);
    expect(hero.burnStacks).toBe(1);
  });

  it("ignores armor and invulnerability, but the shield soaks it", () => {
    const hero = makeHero();
    hero.armor = 5;
    hero.takeDamage(10, 0);
    const hp = hero.hp;
    hero.ignite(3, 0);
    hero.updateBurn(BURN.tick);
    expect(hero.hp).toBe(hp - tick(3));

    const shielded = makeHero();
    shielded.addShield(100);
    shielded.ignite(3, 0);
    shielded.updateBurn(BURN.tick);
    expect(shielded.hp).toBe(shielded.maxHp);
    expect(shielded.shield).toBe(100 - tick(3));
  });

  it("ordinary fire stops at its floor (a share of max HP) and never burns lower; a boss's fire can kill", () => {
    const hero = makeHero();
    const floor = hero.maxHp * BURN.floor;
    hero.hp = floor + 2;
    hero.ignite(BURN.maxStacks, 0);
    hero.updateBurn(1);
    expect(hero.hp).toBe(floor);

    // Already below the floor (from blows): fire leaves the hero where it is.
    const low = makeHero();
    low.hp = 3;
    low.ignite(BURN.maxStacks, 0);
    low.updateBurn(1);
    expect(low.hp).toBe(3);
    expect(low.alive).toBe(true);

    const doomed = makeHero();
    doomed.hp = 3;
    doomed.ignite(BURN.maxStacks, 0, true);
    doomed.updateBurn(1);
    expect(doomed.alive).toBe(false);
    expect(doomed.burnStacks).toBe(0);
  });

  it("halves regen while burning", () => {
    const hero = makeHero();
    hero.regen = 2;
    hero.hp = 50;
    hero.update(1, STILL, 0);
    expect(hero.hp).toBeCloseTo(52);
    hero.ignite(1, 1);
    hero.update(1, STILL, 1);
    expect(hero.hp).toBeCloseTo(52 + 2 * BURN.regenMul);
  });

  it("a reset puts the fire out", () => {
    const hero = makeHero();
    hero.ignite(3, 0);
    hero.reset();
    expect(hero.burnStacks).toBe(0);
  });
});

describe("fire hazards", () => {
  it("burning ground sets the hero on fire at once, then once a second while inside", () => {
    const h = new Hazards();
    const hero = makeHero();
    h.fire(0, 10, { shape: "circle", x: 0, z: 0, radius: 2 });
    h.update(0.1, 0.1, hero, undefined, true);
    expect(h.heroFire).toBe(1);
    expect(hero.burnStacks).toBe(1);
    h.update(0.5, 0.6, hero, undefined, true);
    expect(hero.burnStacks).toBe(1);
    h.update(0.6, 1.2, hero, undefined, true);
    expect(hero.burnStacks).toBe(2);

    hero.position.set(5, 0, 0);
    h.update(1, 2.2, hero, undefined, true);
    expect(h.heroFire).toBe(0);
    expect(hero.burnStacks).toBe(2);
  });

  it("burning ground hurts the soldiers in it, and nothing once the run is over", () => {
    const h = new Hazards();
    const hero = makeHero();
    hero.position.set(20, 0, 0);
    const army = makeArmy();
    const roster = new Roster();
    roster.recruit("footman");
    roster.recruit("archer");
    army.sync(roster, 0, 0);
    const [inside, outside] = army.list;
    inside.position.set(5, 0, 0);
    outside.position.set(-5, 0, 0);
    h.fire(0, 10, { shape: "circle", x: 5, z: 0, radius: 1.5 });
    let now = 0;
    for (let k = 0; k < 60; k++) h.update(1 / 60, (now += 1 / 60), hero, army, true);
    expect(inside.maxHp - inside.hp).toBeGreaterThan(0);
    expect(outside.hp).toBe(outside.maxHp);
    expect(hero.burnStacks).toBe(0);

    const before = inside.hp;
    hero.position.set(5, 0, 0);
    for (let k = 0; k < 60; k++) h.update(1 / 60, (now += 1 / 60), hero, army, false);
    expect(inside.hp).toBe(before);
    expect(hero.burnStacks).toBe(0);
  });

  it("a fiery strike or shot sets the hero on fire when it reaches the hero", () => {
    const h = new Hazards();
    const hero = makeHero();
    h.strike(0, 0.1, 10, { shape: "circle", x: 0, z: 0, radius: 2, burn: 2 });
    h.update(0.2, 0.2, hero, undefined, true);
    expect(hero.burnStacks).toBe(2);

    // Still invulnerable from that hit: the next one does not hurt, but its fire still catches.
    const hp = hero.hp;
    h.strike(0.2, 0.05, 10, { shape: "circle", x: 0, z: 0, radius: 2, burn: 2 });
    h.update(0.1, 0.3, hero, undefined, true);
    expect(hero.hp).toBe(hp);
    expect(hero.burnStacks).toBe(4);

    const shot = makeHero();
    h.shoot(-6, 0, 1, 0, 10, 5, 20, 0xff6a7a, 1);
    let now = 1;
    for (let k = 0; k < 60; k++) h.update(1 / 60, (now += 1 / 60), shot, undefined, true);
    expect(shot.burnStacks).toBe(1);
  });
});
