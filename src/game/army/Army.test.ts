import { describe, expect, it } from "vitest";
import { ARMY, FORMATIONS, SOLDIERS, SYNERGY, type SoldierId } from "../../content/army";
import { BALANCE } from "../../content/balance";
import { ENEMY_IDS, type EnemyId } from "../../content/enemies";
import { makeArmy, makeHero, makeSwarm, place } from "../../test-support/fixtures";
import { formationSlots, type Army } from "./Army";
import { Roster } from "./Roster";

const STEP = 1 / 60;

/** Index of an enemy type in the test swarm's kinds (they follow ENEMY_IDS). */
function kindIndex(id: EnemyId): number {
  return ENEMY_IDS.indexOf(id);
}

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

  it("a fallen soldier nobody picks up rises again by the hero after its respawn time", () => {
    const { army, roster, step, time, hero } = battle(["archer"]);
    step(0.5);
    const s = army.list[0];
    s.position.set(6, 0, 0);
    army.hurt(s, 1e9, time.value);
    expect(s.fallen).toBe(true);
    step(ARMY.respawnTime - 0.5);
    expect(s.fallen).toBe(true);
    step(1);
    expect(s.fallen).toBe(false);
    expect(s.hp).toBeCloseTo(s.maxHp * ARMY.respawnHp, 0);
    expect(Math.hypot(s.position.x - hero.position.x, s.position.z - hero.position.z)).toBeLessThan(2);
    expect(roster.size).toBe(1);
  });

  it("bigger enemies hurt soldiers more", () => {
    expect(hurtBy(kindIndex("boneGolem"))).toBeGreaterThan(hurtBy(0) * 2);
  });

  it("soldiers only regenerate after a moment out of combat", () => {
    const { army, step, time } = battle(["footman"]);
    step(0.5);
    const s = army.list[0];
    army.hurt(s, s.maxHp * 0.5, time.value);
    const hurt = s.hp;
    step(ARMY.regenDelay - 0.5);
    expect(s.hp).toBeCloseTo(hurt, 3);
    step(2);
    expect(s.hp).toBeGreaterThan(hurt);
  });

  it("army upgrades scale soldiers' HP, damage and respawn time", () => {
    const { army } = battle(["footman"]);
    const s = army.list[0];
    s.hp = s.maxHp / 2;
    army.setUpgrades({ hpMul: 1.5, damageMul: 1.2, respawnMul: 0.5 });
    expect(s.maxHp).toBeCloseTo(s.baseMaxHp * 1.5);
    expect(s.hp).toBeCloseTo(s.maxHp / 2);
    expect(s.damage).toBeCloseTo(s.baseDamage * 1.2);
    expect(army.respawnTime).toBeCloseTo(ARMY.respawnTime * 0.5);
    army.setUpgrades({ hpMul: 1, damageMul: 1, respawnMul: 0.01 });
    expect(army.respawnTime).toBe(ARMY.minRespawnTime);
  });

  it("soldiers step aside for the hero instead of overlapping it", () => {
    const { army, hero, step } = battle(["footman", "archer", "treant", "priest", "ranger", "grunt"]);
    step(2);
    // Walk straight through the ranks one way, then turn back into the stragglers.
    let closest = Infinity;
    const walk = (dx: number, seconds: number) => {
      for (let t = 0; t < seconds; t += STEP) {
        hero.position.x += dx * hero.speed * STEP;
        step(STEP);
        for (const s of army.list) {
          closest = Math.min(
            closest,
            Math.hypot(s.position.x - hero.position.x, s.position.z - hero.position.z),
          );
        }
      }
    };
    walk(1, 1.5);
    walk(-1, 1.5);
    expect(closest).toBeGreaterThanOrEqual(ARMY.heroClearance - 1e-4);
  });

  it("the shield wall takes less damage than the spread formation", () => {
    expect(contactDamage(false)).toBeCloseTo(contactDamage(true) * FORMATIONS.wall.damageTakenMul);
  });

  it("activates faction synergies by soldier count", () => {
    const { army, hero, step } = battle(["footman", "archer", "footman", "archer"]);
    expect(army.synergies()).toEqual([
      { faction: "kingdom", count: 4, tier: 2 },
      { faction: "horde", count: 0, tier: 0 },
      { faction: "dwarf", count: 0, tier: 0 },
      { faction: "sylvan", count: 0, tier: 0 },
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
    expect(hero.hp).toBeCloseTo(hero.maxHp * 0.5 + SOLDIERS.priest.heal * ARMY.heroHealShare, 0);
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

/** HP a footman loses in one second of touching one enemy of `kind`. */
function hurtBy(kind: number): number {
  const { army, swarm, step } = battle(["footman"]);
  step(2);
  const s = army.list[0];
  const i = swarm.spawnAt(0, 0, 1e9, kind);
  place(swarm, i, s.position.x + 0.9, s.position.z);
  swarm.update(0, 0, 0, 0.5, 0.25, army.blockers);
  army.applyContacts(1, 0);
  return s.maxHp - s.hp;
}

/** HP the first recruit (a footman) loses to a 40-damage hit alongside `recruits`. */
function footmanHit(recruits: SoldierId[]): number {
  const { army, step, time } = battle(recruits);
  step(2);
  const footman = army.list[0];
  army.hurt(footman, 40, time.value);
  return footman.maxHp - footman.hp;
}

/** Whether a ranger alongside `recruits` hits an enemy just past its base range. */
function rangerReaches(recruits: SoldierId[]): boolean {
  const { army, swarm, step } = battle(recruits);
  step(1);
  const r = army.list.find((s) => s.type === "ranger")!;
  const i = swarm.spawn(0, 0, 1e6);
  place(swarm, i, r.position.x + SOLDIERS.ranger.range * 1.1, r.position.z);
  step(0.6);
  return swarm.hp[i] < 1e6;
}

describe("dwarf and sylvan soldiers", () => {
  it("a shieldbearer takes less damage than a footman under the same hit", () => {
    const { army, time } = battle(["footman", "shieldbearer"]);
    const [footman, shield] = army.list;
    army.hurt(footman, 50, time.value);
    army.hurt(shield, 50, time.value);
    const lost = (s: typeof footman) => s.maxHp - s.hp;
    expect(lost(shield)).toBeCloseTo(lost(footman) * SOLDIERS.shieldbearer.damageTaken);
  });

  it("a rune priest's aura cuts the damage nearby soldiers take", () => {
    expect(footmanHit(["footman", "runePriest"])).toBeCloseTo(
      footmanHit(["footman"]) * SOLDIERS.runePriest.aura.damageTaken,
    );
  });

  it("a druid heals every hurt ally in range at once, hero included", () => {
    const { army, hero, step } = battle(["druid", "footman", "archer"]);
    step(2);
    hero.hp = hero.maxHp * 0.5;
    for (const s of army.list) s.hp = s.maxHp * 0.5;
    army.list[0].cooldown = 0;
    step(0.05);
    expect(hero.hp).toBeGreaterThanOrEqual(
      hero.maxHp * 0.5 + SOLDIERS.druid.healAll * ARMY.heroHealShare - 0.01,
    );
    for (const s of army.list.slice(1)) expect(s.hp).toBeGreaterThan(s.maxHp * 0.5 + 1);
  });

  it("a grove warden's hits slow enemies", () => {
    const { army, swarm, step } = battle(["warden"]);
    step(1);
    const s = army.list[0].position;
    const i = swarm.spawn(0, 0, 1e6);
    place(swarm, i, s.x + 1.2, s.z);
    step(1);
    expect(swarm.isChilled(i)).toBe(true);
  });

  it("dwarf: soldiers come back sooner from four, and blow up around them at six", () => {
    const { army, swarm, step, time } = battle([
      "shieldbearer",
      "shieldbearer",
      "musketeer",
      "musketeer",
      "engineer",
      "runePriest",
    ]);
    expect(army.respawnTime).toBeCloseTo(ARMY.respawnTime * SYNERGY.dwarfRespawn);
    expect(army.list[0].maxHp).toBeCloseTo(army.list[0].baseMaxHp * SYNERGY.dwarfHp);
    step(1);
    const s = army.list[0];
    const i = swarm.spawn(0, 0, 50);
    place(swarm, i, s.position.x + 1, s.position.z);
    // The swarm's grid (used for area hits) is rebuilt by its update.
    swarm.update(0, 0, 0, 0.5, 0.25);
    army.hurt(s, 1e9, time.value);
    expect(s.fallen).toBe(true);
    expect(swarm.isAlive(i)).toBe(false);
  });

  it("sylvan: ranged soldiers reach further from two", () => {
    expect(rangerReaches(["ranger"])).toBe(false);
    expect(rangerReaches(["ranger", "warden"])).toBe(true);
  });
});
