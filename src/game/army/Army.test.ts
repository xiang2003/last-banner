import { describe, expect, it } from "vitest";
import { ARMY, FORMATIONS, SOLDIERS, SYNERGY, type SoldierId } from "../../content/army";
import { BALANCE } from "../../content/balance";
import { makeArmy, makeHero, makeSwarm, place } from "../../test-support/fixtures";
import { formationSlots, type Army } from "./Army";
import { Roster } from "./Roster";

const STEP = 1 / 60;

/** An army with the given recruits, a hero at the origin and an empty swarm, stepped like Session does. */
function battle(recruits: SoldierId[]) {
  const { swarm, time } = makeSwarm({ despawnRadius: 100 });
  const hero = makeHero();
  const army = makeArmy();
  const roster = new Roster();
  for (const r of recruits) roster.recruit(r);
  army.sync(roster, 0, 0);
  const step = (seconds: number, playing = true) => {
    for (let t = 0; t < seconds; t += STEP) {
      time.value += STEP;
      swarm.update(STEP, hero.position.x, hero.position.z, BALANCE.hero.radius, 0.25, army.blockers);
      if (playing) army.applyContacts(STEP, time.value);
      army.update(STEP, time.value, swarm, hero, playing);
    }
  };
  return { swarm, hero, army, roster, step, time };
}

function slotDistance(army: Army, i: number): number {
  const p = army.list[i].position;
  return Math.hypot(p.x, p.z);
}

/** Damage one touching enemy deals a footman in one second, in the wall or (toggled) spread. */
function contactDamage(spread: boolean): number {
  const { army, swarm, step } = battle(["footman"]);
  if (spread) army.toggleFormation();
  step(2);
  const s = army.list[0];
  const i = swarm.spawn(0, 0, 1e9);
  place(swarm, i, s.position.x + 0.9, s.position.z);
  swarm.update(0, 0, 0, 0.5, 0.25, army.blockers);
  army.applyContacts(1, 0);
  return s.maxHp - s.hp;
}

describe("formationSlots", () => {
  it("puts the first six on one ring and the rest further out", () => {
    const out = new Float32Array(24);
    formationSlots(9, "wall", out);
    const r = (k: number) => Math.hypot(out[k * 2], out[k * 2 + 1]);
    for (let k = 0; k < 6; k++) expect(r(k)).toBeCloseTo(FORMATIONS.wall.ringRadius);
    for (let k = 6; k < 9; k++)
      expect(r(k)).toBeCloseTo(FORMATIONS.wall.ringRadius + FORMATIONS.wall.ringStep);
  });

  it("spreads wider than the shield wall", () => {
    const wall = new Float32Array(2);
    const spread = new Float32Array(2);
    formationSlots(1, "wall", wall);
    formationSlots(1, "spread", spread);
    expect(Math.hypot(spread[0], spread[1])).toBeGreaterThan(Math.hypot(wall[0], wall[1]) * 2);
  });
});

describe("Army", () => {
  it("creates one soldier per recruit and follows the hero into formation", () => {
    const { army, hero, step } = battle(["footman", "archer"]);
    expect(army.list).toHaveLength(2);
    hero.position.set(5, 0, 0);
    step(3);
    for (const s of army.list) {
      const d = Math.hypot(s.position.x - 5, s.position.z);
      expect(d).toBeCloseTo(FORMATIONS.wall.ringRadius, 0);
    }
  });

  it("spreads out when the formation is toggled", () => {
    const { army, step } = battle(["footman"]);
    step(2);
    expect(slotDistance(army, 0)).toBeCloseTo(FORMATIONS.wall.ringRadius, 0);
    army.toggleFormation();
    step(2);
    expect(slotDistance(army, 0)).toBeCloseTo(FORMATIONS.spread.ringRadius, 0);
  });

  it("melee soldiers step out and kill enemies near their slot", () => {
    const { army, swarm, step } = battle(["footman"]);
    step(1);
    const s = army.list[0].position;
    const i = swarm.spawn(0, 0, 20);
    place(swarm, i, s.x + 1.5, s.z);
    step(4);
    expect(swarm.alive).toBe(0);
    expect(army.kills).toBe(1);
  });

  it("archers shoot enemies at range", () => {
    const { army, swarm, step } = battle(["archer"]);
    step(1);
    const i = swarm.spawn(0, 0, 10);
    place(swarm, i, 7, 0);
    swarm.update(0, 0, 0, 0.5, 0.25);
    step(1.5);
    expect(swarm.alive).toBe(0);
    expect(army.kills).toBe(1);
  });

  it("merged soldiers are stronger", () => {
    const { army } = battle(["footman", "footman", "footman"]);
    expect(army.list).toHaveLength(1);
    expect(army.list[0].star).toBe(2);
    expect(army.list[0].maxHp).toBeCloseTo(SOLDIERS.footman.maxHp * ARMY.starMul[1]);
  });

  it("blocks enemies: they cannot walk through a soldier", () => {
    const { army, swarm, hero, step } = battle(["footman"]);
    step(2);
    const s = army.list[0].position;
    // An enemy far beyond the soldier, on the line from the hero through it.
    const i = swarm.spawn(0, 0, 1e9);
    const d = Math.hypot(s.x, s.z);
    place(swarm, i, (s.x / d) * 8, (s.z / d) * 8);
    let minGap = Infinity;
    for (let k = 0; k < 120; k++) {
      step(STEP, false);
      minGap = Math.min(minGap, Math.hypot(swarm.x[i] - s.x, swarm.z[i] - s.z));
    }
    expect(minGap).toBeGreaterThanOrEqual(ARMY.radius + 0.42 - 1e-3);
    expect(Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z)).toBeGreaterThan(1);
  });

  it("soldiers fall under a mob, leave a banner, and the hero can pick it up", () => {
    const { army, swarm, hero, step, roster } = battle(["archer"]);
    step(1);
    const s = army.list[0];
    for (let k = 0; k < 10; k++) {
      const i = swarm.spawn(0, 0, 1e9);
      place(swarm, i, s.position.x + Math.cos(k) * 0.9, s.position.z + Math.sin(k) * 0.9);
    }
    for (let t = 0; t < 20 && !s.fallen; t += 0.5) step(0.5);
    expect(s.fallen).toBe(true);
    swarm.clear();
    // Standing next to it is not enough; walking onto it after it settles is.
    step(ARMY.bannerArmDelay);
    expect(s.fallen).toBe(true);
    hero.position.copy(s.position);
    step(0.1);
    expect(s.fallen).toBe(false);
    // Back at the revive share (plus a moment of regeneration).
    expect(s.hp / s.maxHp).toBeGreaterThanOrEqual(ARMY.reviveHp);
    expect(s.hp / s.maxHp).toBeLessThan(ARMY.reviveHp + 0.02);
    expect(roster.size).toBe(1);
  });

  it("loses a fallen soldier whose banner is not picked up in time", () => {
    const { army, roster, step, time } = battle(["archer"]);
    step(0.5);
    const s = army.list[0];
    s.position.set(6, 0, 0);
    s.takeDamage(1e9, time.value);
    step(ARMY.bannerTime + 0.5);
    expect(army.list).toHaveLength(0);
    expect(roster.size).toBe(0);
  });

  it("the shield wall takes less damage than the spread formation", () => {
    expect(contactDamage(false)).toBeCloseTo(contactDamage(true) * FORMATIONS.wall.damageTakenMul);
  });

  it("activates faction synergies by soldier count", () => {
    const { army, hero, step } = battle(["footman", "archer", "footman", "archer"]);
    expect(army.synergies()).toEqual([
      { faction: "kingdom", count: 4, tier: 2 },
      { faction: "horde", count: 0, tier: 0 },
    ]);
    step(SYNERGY.kingdomShieldEvery + 0.1);
    expect(hero.shield).toBeCloseTo(hero.maxHp * SYNERGY.kingdomShield);
  });
});

/** Archer hits landed in six seconds on one target alongside `recruits`. */
function archerSwings(recruits: SoldierId[]): number {
  const { army, swarm, step } = battle(recruits);
  step(1);
  const archer = army.list.find((s) => s.type === "archer")!;
  const i = swarm.spawn(0, 0, 1e6);
  place(swarm, i, archer.position.x + 4, archer.position.z);
  const before = swarm.hp[i];
  step(6);
  return (before - swarm.hp[i]) / archer.damage;
}

/** HP share a hurt grunt (the first recruit) is back to after three seconds of fighting. */
function lifestealRun(recruits: SoldierId[]): number {
  const { army, swarm, step } = battle(recruits);
  step(1);
  const grunt = army.list[0];
  const i = swarm.spawn(0, 0, 1e6);
  place(swarm, i, grunt.position.x + 1.2, grunt.position.z);
  grunt.hp = grunt.maxHp * 0.3;
  step(3);
  return grunt.hp / grunt.maxHp;
}

describe("support and caster soldiers", () => {
  it("a priest heals whoever is hurt worst, hero included, and never attacks", () => {
    const { army, hero, swarm, step } = battle(["priest", "footman"]);
    const i = swarm.spawn(0, 0, 1000);
    place(swarm, i, 1.5, 0);
    hero.hp = hero.maxHp * 0.5;
    const footman = army.list[1];
    footman.hp = footman.maxHp * 0.8;
    // The first heal comes at once; the next only after a full cooldown.
    step(0.1);
    expect(hero.hp).toBeCloseTo(hero.maxHp * 0.5 + SOLDIERS.priest.heal, 0);
    expect(footman.hp).toBeLessThan(footman.maxHp * 0.85);
    expect(army.list[0].cooldown).toBeGreaterThan(SOLDIERS.priest.cooldown - 0.2);
  });

  it("a drummer's aura makes nearby soldiers attack faster", () => {
    expect(archerSwings(["archer", "drummer"])).toBeGreaterThan(archerSwings(["archer"]) * 1.15);
  });

  it("a shaman's lightning jumps across several enemies", () => {
    const { army, swarm, step } = battle(["shaman"]);
    step(1);
    const s = army.list[0];
    const ids = [0, 1, 2, 3, 4].map((k) => {
      const i = swarm.spawn(0, 0, 1e6);
      place(swarm, i, s.position.x + 3 + k * 2, s.position.z);
      return swarm.uid[i];
    });
    step(SOLDIERS.shaman.cooldown);
    const hit = ids.filter((uid) => swarm.hp[swarm.indexOf(uid)] < 1e6);
    expect(hit.length).toBe(SOLDIERS.shaman.chainJumps + 1);
  });
});

describe("six-soldier synergies", () => {
  it("kingdom: a soldier takes the hero's fatal blow, once per cooldown", () => {
    const { army, hero, time } = battle(["footman", "footman", "archer", "archer", "priest", "mage"]);
    hero.onLethal = () => army.sacrifice(hero, time.value);
    hero.takeDamage(hero.maxHp + 50, 10);
    expect(hero.alive).toBe(true);
    expect(hero.hp).toBeCloseTo(hero.maxHp * SYNERGY.kingdomSacrificeHp);
    expect(army.living).toBe(5);
    hero.takeDamage(hero.maxHp + 50, 20);
    expect(hero.alive).toBe(false);
  });

  it("horde: soldiers heal from the damage they deal", () => {
    const six = lifestealRun(["grunt", "grunt", "axe", "axe", "shaman", "drummer"]);
    const four = lifestealRun(["grunt", "grunt", "axe", "axe"]);
    expect(six).toBeGreaterThan(four + 0.05);
  });
});
