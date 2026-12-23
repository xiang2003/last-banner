import { describe, expect, it } from "vitest";
import {
  ARMY,
  FORMATIONS,
  SOLDIERS,
  CLASS_IDS,
  HERO_EMBLEM,
  STAR_TRAITS,
  SYNERGY,
  traitsAt,
  type SoldierId,
} from "../../content/army";
import { BALANCE } from "../../content/balance";
import { AWAKEN } from "../../content/upgrades";
import { ENEMIES, ENEMY_IDS, type EnemyId } from "../../content/enemies";
import { makeArmy, makeHero, makeSwarm, place } from "../../test-support/fixtures";
import { CueLog } from "../cues";
import { formationSlots, type Army } from "./Army";
import { Roster } from "./Roster";

const STEP = 1 / 60;

/** Index of an enemy type in the test swarm's kinds (they follow ENEMY_IDS). */
function kindIndex(id: EnemyId): number {
  return ENEMY_IDS.indexOf(id);
}

/** An army with the given recruits, a hero at the origin and an empty swarm, stepped like Session does. */
function battle(recruits: SoldierId[], knockback?: number) {
  const { swarm, time } = makeSwarm({
    despawnRadius: 100,
    ...(knockback === undefined ? {} : { knockback }),
  });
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

  // The slot moves with the hero every frame. A soldier that stops short of it, and only sets off
  // again once it is a step behind, starts and stops many times a second: it shook as it walked.
  it.each([1 / 60, 1 / 144, 1 / 240])("keeps pace with a walking hero without a hitch (step %f)", (dt) => {
    const { swarm, hero, army, time } = battle(["footman", "archer", "priest", "mage"]);
    const walk = (seconds: number, speed: number, watch?: (moved: number[]) => void) => {
      for (let t = 0; t < seconds; t += dt) {
        const before = army.list.map((s) => s.position.x);
        time.value += dt;
        hero.position.x += speed * dt;
        army.update(dt, time.value, swarm, hero, true);
        watch?.(army.list.map((s, i) => s.position.x - before[i]));
      }
    };
    // In formation first, then a moment to catch up with a hero who has set off.
    walk(3, 0);
    walk(1.5, hero.speed);
    walk(1, hero.speed, (moved) => {
      for (const d of moved) expect(d).toBeCloseTo(hero.speed * dt, 5);
    });
    // Slowed to a crawl (a slowing fog) they still walk rather than hop.
    walk(1, hero.speed * 0.4);
    walk(1, hero.speed * 0.4, (moved) => {
      for (const d of moved) expect(d).toBeCloseTo(hero.speed * 0.4 * dt, 5);
    });
    for (const s of army.list) expect(s.walking).toBe(true);
    // They come to rest with the hero, and a nudge does not stir them.
    walk(0.5, 0);
    for (const s of army.list) expect(s.walking).toBe(false);
    hero.position.x += 0.1;
    walk(0.2, 0, (moved) => {
      for (const d of moved) expect(d).toBe(0);
    });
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

  it("soldiers' blows, shots, blasts and auras are cued for the feel layer", () => {
    const { army, swarm, step } = battle(["footman", "archer", "mage", "drummer"]);
    const log = new CueLog();
    army.setCues(log);
    step(1);
    for (let k = 0; k < 12; k++) {
      const i = swarm.spawn(0, 0, 400);
      place(swarm, i, 3 + (k % 4), (k % 3) - 1);
    }
    step(6);
    const cues = ["soldierHit", "shotHit", "soldierBlast", "warDrum"] as const;
    const heard = Object.fromEntries(cues.map((cue) => [cue, log.count(cue) > 0]));
    expect(heard).toEqual({ soldierHit: true, shotHit: true, soldierBlast: true, warDrum: true });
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
    step(0.6);
    expect(s.fallen).toBe(false);
    // Hurt: weaker than one the hero has walked over to.
    expect(ARMY.respawnHp).toBeLessThan(ARMY.reviveHp);
    expect(s.hp / s.maxHp).toBeGreaterThanOrEqual(ARMY.respawnHp);
    expect(s.hp / s.maxHp).toBeLessThan(ARMY.respawnHp + 0.02);
    expect(Math.hypot(s.position.x - hero.position.x, s.position.z - hero.position.z)).toBeLessThan(2);
    expect(roster.size).toBe(1);
  });

  it("takes longer to get up every time it falls, up to a limit; a merged one starts afresh", () => {
    const { army, roster, step, time, hero } = battle(["archer"]);
    step(0.5);
    const s = army.list[0];
    const waits: number[] = [];
    for (let k = 0; k < 12; k++) {
      army.hurt(s, 1e9, time.value);
      waits.push(s.respawnAt - time.value);
      s.respawnAt = time.value;
      step(0.1);
      expect(s.fallen).toBe(false);
    }
    expect(waits[0]).toBeCloseTo(ARMY.respawnTime);
    expect(waits[1]).toBeCloseTo(ARMY.respawnTime + ARMY.respawnStep);
    expect(waits[2]).toBeCloseTo(ARMY.respawnTime + 2 * ARMY.respawnStep);
    expect(waits.at(-1)).toBeCloseTo(ARMY.maxRespawnTime);
    // Whatever shortens it shortens the whole of it.
    army.setUpgrades({ hpMul: 1, damageMul: 1, respawnMul: 0.5 });
    expect(army.respawnTime(s.falls)).toBeCloseTo(ARMY.maxRespawnTime * 0.5);
    for (let k = 1; k < ARMY.mergeCount; k++) roster.recruit("archer");
    army.sync(roster, hero.position.x, hero.position.z);
    expect(army.list[0]).toMatchObject({ star: 2, falls: 0 });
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
    expect(army.respawnTime()).toBeCloseTo(ARMY.respawnTime * 0.5);
    army.setUpgrades({ hpMul: 1, damageMul: 1, respawnMul: 0.01 });
    expect(army.respawnTime()).toBe(ARMY.minRespawnTime);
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

  it("activates faction and class synergies by soldier count, the hero counting for its faction", () => {
    const { army, hero, step } = battle(["footman", "archer", "footman", "archer"]);
    expect(army.synergies()).toEqual([
      { id: "kingdom", count: 5, tier: 2 },
      { id: "horde", count: 0, tier: 0 },
      { id: "dwarf", count: 0, tier: 0 },
      { id: "sylvan", count: 0, tier: 0 },
      { id: "demon", count: 0, tier: 0 },
      { id: "lizard", count: 0, tier: 0 },
      { id: "heaven", count: 0, tier: 0 },
      { id: "guardian", count: 2, tier: 1 },
      { id: "marksman", count: 2, tier: 1 },
      { id: "caster", count: 0, tier: 0 },
      { id: "brawler", count: 0, tier: 0 },
      { id: "mystic", count: 0, tier: 0 },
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
    expect(army.respawnTime()).toBeCloseTo(ARMY.respawnTime * SYNERGY.dwarfRespawn);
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

/** Enough recruits of one type to merge into a single soldier of `star`. */
function starred(type: SoldierId, star: number): SoldierId[] {
  return Array.from({ length: 3 ** (star - 1) }, () => type);
}

/** A tough enemy at (x, z), rooted so it stays put (the crowd kind can be rooted). */
function dummy(swarm: ReturnType<typeof battle>["swarm"], x: number, z: number, hp = 1e6): number {
  const i = swarm.spawn(0, 0, hp);
  place(swarm, i, x, z);
  swarm.root(i, 1e9);
  return i;
}

/** How many of three enemies in a row one archer of `star` hurts with its first arrow. */
function archerLineHits(star: number): number {
  const { army, swarm, step } = battle(starred("archer", star));
  step(1);
  const s = army.list[0].position;
  const line = [3, 4, 5].map((dx) => dummy(swarm, s.x + dx, s.z));
  step(0.8);
  return line.filter((i) => swarm.hp[i] < swarm.maxHp[i]).length;
}

describe("star traits", () => {
  it("every soldier has a named ★2 and ★3 trait, and ★3 keeps ★2's", () => {
    for (const id of Object.keys(SOLDIERS) as SoldierId[]) {
      const [two, three] = STAR_TRAITS[id];
      expect(two.name && two.text && three.name && three.text).toBeTruthy();
      expect(traitsAt(id, 1)).toEqual({});
      expect(traitsAt(id, 3)).toMatchObject(three.fx);
      for (const key of Object.keys(two.fx)) expect(traitsAt(id, 3)).toHaveProperty(key);
    }
  });

  it("a ★2 archer's arrow pierces a line of enemies; a ★1 archer's stops at the first", () => {
    expect(archerLineHits(1)).toBe(1);
    expect(archerLineHits(2)).toBe(3);
  });

  it("a ★3 archer looses three arrows at three enemies", () => {
    const { army, swarm, step } = battle(starred("archer", 3));
    step(1);
    const s = army.list[0].position;
    const foes = [-1, 0, 1].map((dz) => dummy(swarm, s.x + 5, s.z + dz * 2));
    army.list[0].cooldown = 0;
    step(0.5);
    for (const i of foes) expect(swarm.hp[i]).toBeLessThan(swarm.maxHp[i]);
  });

  it("a ★2 axe thrower's axe bounces on to a second enemy", () => {
    const { army, swarm, step } = battle(starred("axe", 2));
    step(1);
    const s = army.list[0].position;
    const first = dummy(swarm, s.x + 4, s.z);
    const second = dummy(swarm, s.x + 4, s.z + 3.5);
    step(1);
    expect(swarm.hp[first]).toBeLessThan(swarm.maxHp[first]);
    expect(swarm.hp[second]).toBeLessThan(swarm.maxHp[second]);
  });

  it("a ★3 grunt's every third blow roots everything around it", () => {
    const { army, swarm, step } = battle(starred("grunt", 3));
    step(1);
    const s = army.list[0];
    s.attacks = 2;
    const target = swarm.spawn(0, 0, 1e6);
    place(swarm, target, s.position.x + 1.1, s.position.z);
    const behind = swarm.spawn(0, 0, 1e6);
    place(swarm, behind, s.position.x - 1.6, s.position.z);
    step(0.3);
    expect(s.attacks).toBe(3);
    expect(swarm.isRooted(behind)).toBe(true);
    expect(swarm.hp[behind]).toBeLessThan(swarm.maxHp[behind]);
  });

  it("a ★2 treant's slam roots the enemies it hits", () => {
    const { army, swarm, step } = battle(starred("treant", 2));
    step(1);
    const s = army.list[0].position;
    const i = swarm.spawn(0, 0, 1e6);
    place(swarm, i, s.x + 1.2, s.z);
    step(0.4);
    expect(swarm.isRooted(i)).toBe(true);
  });

  it("a ★3 ranger marks what it hits to take more damage", () => {
    const { army, swarm, step } = battle(starred("ranger", 3));
    step(1);
    const s = army.list[0].position;
    const i = dummy(swarm, s.x + 4, s.z);
    step(0.6);
    expect(swarm.isExposed(i)).toBe(true);
  });

  it("a ★3 musketeer hits elites twice as hard", () => {
    const eliteKind = ENEMY_IDS.findIndex((id) => "elite" in ENEMIES[id] && ENEMIES[id].elite);
    const dealt = (star: number) => {
      const { army, swarm, step } = battle(starred("musketeer", star));
      step(1);
      const s = army.list[0];
      const i = swarm.spawn(0, 0, 1e6, eliteKind);
      place(swarm, i, s.position.x + 5, s.position.z);
      s.cooldown = 0;
      step(0.4);
      return (swarm.maxHp[i] - swarm.hp[i]) / s.damage;
    };
    expect(dealt(3)).toBeCloseTo(2 * dealt(2), 1);
  });

  it("a ★2 engineer's blast leaves the ground burning", () => {
    // No knock-back: the blast would throw the target out of the fire.
    const { army, swarm, step } = battle(starred("engineer", 2), 0);
    step(1);
    const s = army.list[0].position;
    const i = dummy(swarm, s.x + 5, s.z);
    step(1.2);
    expect(army.zoneCount).toBeGreaterThan(0);
    const after = swarm.hp[i];
    step(1);
    expect(swarm.hp[i]).toBeLessThan(after);
  });

  it("a ★2 shaman's lightning roots what it strikes", () => {
    const { army, swarm, step } = battle(starred("shaman", 2));
    step(1);
    const s = army.list[0].position;
    const i = swarm.spawn(0, 0, 1e6);
    place(swarm, i, s.x + 4, s.z);
    step(0.3);
    expect(swarm.isRooted(i)).toBe(true);
  });

  it("a ★2 shieldbearer's spikes hurt the enemies pressed against it", () => {
    const { army, swarm, step } = battle(starred("shieldbearer", 2), 0);
    step(1);
    const s = army.list[0];
    s.cooldown = 1e9; // no blows: only the spikes
    const i = dummy(swarm, s.position.x + 0.9, s.position.z);
    step(1.1);
    expect(swarm.hp[i]).toBeLessThan(swarm.maxHp[i]);
  });

  it("a ★2 priest heals two allies at once, and a ★3 one shields them too", () => {
    for (const star of [2, 3]) {
      const { army, hero, step } = battle([...starred("priest", star), "footman"]);
      step(2);
      hero.hp = hero.maxHp * 0.5;
      const footman = army.list.find((s) => s.type === "footman")!;
      footman.hp = footman.maxHp * 0.5;
      const priest = army.list.find((s) => s.type === "priest")!;
      priest.cooldown = 0;
      step(0.05);
      expect(hero.hp).toBeGreaterThan(hero.maxHp * 0.5);
      expect(footman.hp).toBeGreaterThan(footman.maxHp * 0.5);
      expect(footman.shield > 0).toBe(star === 3);
    }
  });

  it("a ★3 druid's bloom brings fallen soldiers in range back sooner", () => {
    const { army, step, time } = battle([...starred("druid", 3), "footman"]);
    step(2);
    const footman = army.list.find((s) => s.type === "footman")!;
    const druid = army.list.find((s) => s.type === "druid")!;
    footman.position.copy(druid.position);
    army.hurt(footman, 1e9, time.value);
    const due = footman.respawnAt;
    druid.cooldown = 0;
    step(0.05, true);
    expect(footman.respawnAt).toBeCloseTo(due - STAR_TRAITS.druid[1].fx.bloomRespawn!, 1);
  });

  it("a ★3 drummer's every third beat sends the soldiers around it berserk", () => {
    const { army, step, time } = battle([...starred("drummer", 3), "footman"]);
    step(2);
    const drummer = army.list.find((s) => s.type === "drummer")!;
    const footman = army.list.find((s) => s.type === "footman")!;
    drummer.attacks = 2;
    drummer.cooldown = 0;
    step(0.05);
    expect(footman.berserkUntil).toBeGreaterThan(time.value);
  });

  it("a ★2 rune priest's pulse shields the soldiers around it", () => {
    const { army, step } = battle([...starred("runePriest", 2), "footman"]);
    step(2);
    const rune = army.list.find((s) => s.type === "runePriest")!;
    const footman = army.list.find((s) => s.type === "footman")!;
    rune.cooldown = 0;
    step(0.05);
    expect(footman.shield).toBeGreaterThan(0);
  });
});

/** Whether a priest (the first recruit) heals the hero standing `distance` from it. */
function priestReachesHero(recruits: SoldierId[], distance: number): boolean {
  const { army, hero, step } = battle(recruits);
  step(2);
  const priest = army.list[0];
  hero.hp = hero.maxHp * 0.5;
  hero.position.set(priest.position.x + distance, 0, priest.position.z);
  priest.cooldown = 0;
  army.update(0.01, 2.01, makeSwarm().swarm, hero, true);
  return hero.hp > hero.maxHp * 0.5;
}

describe("class synergies", () => {
  it("every soldier has a class, and every class can reach its top tier", () => {
    for (const id of CLASS_IDS) {
      const members = (Object.keys(SOLDIERS) as SoldierId[]).filter((t) => SOLDIERS[t].class === id);
      expect(members.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("the hero's emblem counts as one soldier of its faction", () => {
    const { army } = battle(["footman"]);
    expect(army.synergyCount(HERO_EMBLEM)).toBe(2);
    expect(army.synergies().find((s) => s.id === HERO_EMBLEM)!.tier).toBe(1);
  });

  it("two guardians take less damage", () => {
    expect(footmanHit(["footman", "shieldbearer"])).toBeCloseTo(
      footmanHit(["footman", "archer"]) * SYNERGY.guardianArmor,
    );
  });

  it("two marksmen shoot faster", () => {
    expect(archerSwings(["archer", "musketeer"])).toBeGreaterThan(archerSwings(["archer", "footman"]) * 1.08);
  });

  it("four of a class lay their bonus over the soldiers' own traits", () => {
    const { army } = battle(["footman", "footman", "shieldbearer", "treant", "archer"]);
    const footman = army.list[0];
    expect(footman.fx.thorns).toBe(SYNERGY.guardianThorns);
    expect(army.list.find((s) => s.type === "archer")!.fx.thorns).toBeUndefined();
  });

  it("four brawlers expose what they hit; four casters slow it", () => {
    const { army, swarm, step } = battle([
      "grunt",
      "grunt",
      "warden",
      "warden",
      "mage",
      "mage",
      "shaman",
      "engineer",
    ]);
    expect(army.list[0].fx.expose).toBe(SYNERGY.brawlerExpose);
    step(1);
    const s = army.list[0].position;
    const i = swarm.spawn(0, 0, 1e6);
    place(swarm, i, s.x + 1.1, s.z);
    step(1.2);
    expect(swarm.isExposed(i)).toBe(true);
    expect(army.list.find((x) => x.type === "shaman")!.fx.slow).toBe(SYNERGY.casterSlow);
  });

  it("two mystics heal from further away", () => {
    const beyond = SOLDIERS.priest.range * 1.1;
    expect(priestReachesHero(["priest", "footman"], beyond)).toBe(false);
    expect(priestReachesHero(["priest", "druid"], beyond)).toBe(true);
  });
});

describe("hero guard (the paladin)", () => {
  const GUARD = { radius: 4, damageTakenMul: 0.8, healMul: 1.3 };

  it("soldiers near the hero take less damage; ones far away do not", () => {
    const plain = footmanHit(["footman"]);
    const near = battle(["footman"]);
    near.army.heroGuard = GUARD;
    near.step(2);
    const s = near.army.list[0];
    near.army.hurt(s, 40, near.time.value);
    expect(s.maxHp - s.hp).toBeCloseTo(plain * GUARD.damageTakenMul);

    const far = battle(["footman"]);
    far.army.heroGuard = GUARD;
    far.step(2);
    const f = far.army.list[0];
    f.position.x += 20;
    far.army.hurt(f, 40, far.time.value);
    expect(f.maxHp - f.hp).toBeCloseTo(plain);
  });
});

/** Arrows an archer looses at a rooted dummy in range within 3 s, under `banner` (or none). */
function archerShots(banner: Army["heroBanner"]): number {
  const { army, swarm, step } = battle(["archer"]);
  army.heroBanner = banner;
  step(1);
  const s = army.list[0];
  const i = swarm.spawn(0, 0, 1e9);
  place(swarm, i, s.position.x + SOLDIERS.archer.range * 0.5, s.position.z);
  swarm.root(i, 1e9);
  const before = s.attacks;
  step(3);
  return s.attacks - before;
}

describe("hero banner (the banner bearer)", () => {
  it("soldiers near the hero attack faster; out of its reach they do not", () => {
    const plain = archerShots(null);
    expect(plain).toBeGreaterThanOrEqual(2);
    expect(archerShots({ radius: 5, attackSpeedMul: 2 })).toBeGreaterThanOrEqual(plain * 2 - 1);
    expect(archerShots({ radius: 0.01, attackSpeedMul: 2 })).toBe(plain);
  });

  it("draws its reach around the hero and marks the soldiers inside it", () => {
    const { army, step } = battle(["footman", "archer"]);
    step(1);
    expect(army.aura.ringShown).toBe(false);
    army.heroBanner = { radius: 5, attackSpeedMul: 1.15 };
    step(0.1);
    expect(army.aura.ringShown).toBe(true);
    expect(army.aura.marked).toBe(2);
    army.heroBanner = { radius: 0.01, attackSpeedMul: 1.15 };
    step(0.1);
    expect(army.aura.marked).toBe(0);
    army.heroBanner = null;
    step(0.1);
    expect(army.aura.ringShown).toBe(false);
  });
});

/**
 * How many times its damage the first spine a spine hurler throws deals, beside `rest`,
 * who all go quiet first so nobody else hits (nor curses) the target.
 */
function spineHit(rest: SoldierId[], heroHp = 1): number {
  const { army, hero, swarm, step } = battle(["spineHurler", ...rest]);
  step(4);
  for (const s of army.list) if (s.type !== "spineHurler") s.cooldown = 1e9;
  hero.hp = hero.maxHp * heroHp;
  const s = army.list.find((o) => o.type === "spineHurler")!;
  const i = dummy(swarm, s.position.x + 5, s.position.z);
  s.cooldown = 0;
  step(0.4);
  return (swarm.maxHp[i] - swarm.hp[i]) / s.damage;
}

/** Whether an enemy beside one a spine hurler kills gets hurt, beside `rest` (kept quiet). */
function burstReaches(rest: SoldierId[]): boolean {
  const { army, swarm, step } = battle(["spineHurler", ...rest]);
  step(4);
  for (const s of army.list) if (s.type !== "spineHurler") s.cooldown = 1e9;
  const s = army.list.find((o) => o.type === "spineHurler")!;
  dummy(swarm, s.position.x + 4, s.position.z, 1);
  const beside = dummy(swarm, s.position.x + 4.3, s.position.z + 1.2);
  s.cooldown = 0;
  step(0.5);
  return swarm.hp[beside] < swarm.maxHp[beside];
}

describe("demon soldiers", () => {
  it("a whisper matron's pulse curses the enemies around her to take more damage", () => {
    const { army, swarm, step } = battle(["whisperMatron"]);
    step(1);
    const s = army.list[0];
    const i = swarm.spawn(0, 0, 1e6);
    place(swarm, i, s.position.x + 2, s.position.z);
    s.cooldown = 0;
    step(0.05);
    expect(swarm.isExposed(i)).toBe(true);
    expect(swarm.isRooted(i)).toBe(false);
  });

  it("a ★3 whisper matron's every third pulse roots the enemies around her", () => {
    const { army, swarm, step } = battle(starred("whisperMatron", 3));
    step(1);
    const s = army.list[0];
    s.attacks = 2;
    const i = swarm.spawn(0, 0, 1e6);
    place(swarm, i, s.position.x + 2, s.position.z);
    s.cooldown = 0;
    step(0.05);
    expect(swarm.isRooted(i)).toBe(true);
  });

  it("demon: two make the whole army hit harder", () => {
    expect(spineHit(["priest"])).toBeCloseTo(1, 2);
    expect(spineHit(["whisperMatron"])).toBeCloseTo(SYNERGY.demonDamage, 2);
  });

  it("demon: from four, a demon's kill bursts into hellfire around it", () => {
    expect(burstReaches(["whisperMatron", "imp", "priest"])).toBe(false);
    expect(burstReaches(["whisperMatron", "imp", "imp"])).toBe(true);
  });

  it("demon: six seal the pact, harder hits while the hero is below half", () => {
    // No three of a kind: they would merge into one ★2.
    const six: SoldierId[] = ["whisperMatron", "whisperMatron", "imp", "imp", "legionary"];
    expect(spineHit(six)).toBeCloseTo(SYNERGY.demonDamage, 2);
    expect(spineHit(six, 0.4)).toBeCloseTo(SYNERGY.demonDamage * SYNERGY.demonPactDamage, 2);
  });
});

/** A spine hurler's hit on a dummy beside `rest` (kept quiet): the dummy and the battle. */
function poisonedBy(rest: SoldierId[], shooter: SoldierId = "spineHurler") {
  const b = battle([shooter, ...rest]);
  b.step(4);
  for (const s of b.army.list) if (s.type !== shooter) s.cooldown = 1e9;
  const s = b.army.list.find((o) => o.type === shooter)!;
  const i = dummy(b.swarm, s.position.x + 5, s.position.z);
  s.cooldown = 0;
  b.step(0.4);
  s.cooldown = 1e9;
  return { ...b, i, s };
}

/** Whether a poisoned enemy that a shaman's miasma kills passes the poison on, beside `rest`. */
function plague(rest: SoldierId[]): boolean {
  const { army, swarm, step } = battle(["chameleonShaman", ...rest]);
  step(4);
  for (const o of army.list) o.cooldown = 1e9;
  const s = army.list.find((o) => o.type === "chameleonShaman")!;
  // The miasma (5 m) poisons the weak one, not the far one; its venom kills the weak one.
  const weak = dummy(swarm, s.position.x + 4.5, s.position.z, 1);
  const far = dummy(swarm, s.position.x + 4.5 + SYNERGY.lizardPlagueRadius - 0.5, s.position.z);
  s.cooldown = 0;
  step(0.05);
  s.cooldown = 1e9;
  expect(swarm.isEnvenomed(far)).toBe(false);
  step(1);
  return !swarm.isAlive(weak) && swarm.isEnvenomed(far);
}

describe("lizardfolk soldiers", () => {
  it("lizard: from two, a lizard's hit poisons; other soldiers' only from four", () => {
    const one = poisonedBy(["priest"], "dartThrower");
    expect(one.swarm.isEnvenomed(one.i)).toBe(false);
    const two = poisonedBy(["scaleWarrior"], "dartThrower");
    expect(two.swarm.isEnvenomed(two.i)).toBe(true);
    const other = poisonedBy(["scaleWarrior"]);
    expect(other.swarm.isEnvenomed(other.i)).toBe(false);
    const four = poisonedBy(["scaleWarrior", "scaleWarrior", "runnerRider", "dartThrower"]);
    expect(four.swarm.isEnvenomed(four.i)).toBe(true);
  });

  it("venom deals the share of the hit it promised over its seconds, credited to the soldier", () => {
    const { swarm, step, i, s } = poisonedBy(["scaleWarrior"], "dartThrower");
    const hit = swarm.maxHp[i] - swarm.hp[i];
    step(SYNERGY.lizardVenomSeconds + 1);
    const venom = swarm.maxHp[i] - swarm.hp[i] - hit;
    expect(venom).toBeCloseTo(hit * SYNERGY.lizardVenomShare, 0);
    expect(swarm.isEnvenomed(i)).toBe(false);
    expect(s.type).toBe("dartThrower");
  });

  it("a chameleon shaman's miasma poisons the enemies around it", () => {
    const { army, swarm, step } = battle(["chameleonShaman"]);
    step(1);
    const s = army.list[0];
    const i = dummy(swarm, s.position.x + 2, s.position.z);
    s.cooldown = 0;
    step(0.05);
    expect(swarm.isEnvenomed(i)).toBe(true);
    const before = swarm.hp[i];
    step(1.1);
    expect(swarm.hp[i]).toBeLessThan(before);
  });

  it("lizard: six spread the plague, a poisoned enemy that falls poisons those around it", () => {
    // No three of a kind: they would merge into one ★2.
    expect(plague(["scaleWarrior", "scaleWarrior", "runnerRider", "dartThrower"])).toBe(false);
    expect(plague(["scaleWarrior", "scaleWarrior", "runnerRider", "runnerRider", "dartThrower"])).toBe(true);
  });
});

/** HP a pegasus knight's first blow takes off an elite beside it (elites shrug off roots), beside `rest`. */
function holyHit(rest: SoldierId[]): number {
  const b = battle(["pegasusKnight", ...rest]);
  b.step(4);
  for (const o of b.army.list) o.cooldown = 1e9;
  const s = b.army.list.find((o) => o.type === "pegasusKnight")!;
  const i = b.swarm.spawn(0, 0, 1e6, kindIndex("marbleColossus"));
  place(b.swarm, i, s.position.x + 1, s.position.z);
  s.cooldown = 0;
  b.step(0.1);
  return b.swarm.maxHp[i] - b.swarm.hp[i];
}

/** Whether light smites a tough enemy 7.8 m from the hero within one smite period, beside `rest`. */
function smitten(rest: SoldierId[]): boolean {
  const { army, swarm, step, hero } = battle(rest);
  step(1);
  for (const o of army.list) o.cooldown = 1e9;
  const i = dummy(swarm, hero.position.x + 6, hero.position.z + 5);
  for (let t = 0; t < SYNERGY.heavenSmiteEvery + 0.5; t += 0.1) {
    for (const o of army.list) o.cooldown = 1e9;
    step(0.1);
  }
  return swarm.hp[i] < swarm.maxHp[i];
}

describe("the heavenly host", () => {
  it("heaven: from two, heavenly soldiers hit elites and bosses harder", () => {
    const one = holyHit(["priest"]);
    const two = holyHit(["gateWarden"]);
    expect(one).toBeGreaterThan(0);
    expect(two).toBeCloseTo(one * SYNERGY.heavenBigDamage, 0);
  });

  it("heaven: from four, light smites an enemy near the hero every few seconds", () => {
    expect(smitten(["gateWarden", "gateWarden", "pegasusKnight"])).toBe(false);
    expect(smitten(["gateWarden", "gateWarden", "pegasusKnight", "ringThrower"])).toBe(true);
  });

  it("heaven: six bring a fallen soldier back at once, then not again for a while", () => {
    // No three of a kind: they would merge into one ★2.
    const host: SoldierId[] = [
      "gateWarden",
      "gateWarden",
      "pegasusKnight",
      "pegasusKnight",
      "ringThrower",
      "ringThrower",
    ];
    const { army, step, time } = battle(host);
    step(0.5);
    const [a, b] = army.list;
    army.hurt(a, 1e9, time.value);
    step(0.1);
    expect(a.fallen).toBe(false);
    army.hurt(b, 1e9, time.value);
    step(0.1);
    expect(b.fallen).toBe(true);
  });

  it("a lightbearer's pulse shields the soldiers around it", () => {
    const { army, step } = battle(["lightbearer", "gateWarden"]);
    step(1);
    const s = army.list.find((o) => o.type === "lightbearer")!;
    const w = army.list.find((o) => o.type === "gateWarden")!;
    s.cooldown = 0;
    step(0.05);
    expect(w.shield).toBeCloseTo(w.maxHp * SOLDIERS.lightbearer.ward, 0);
  });
});

describe("melee ground traits", () => {
  it("a ★3 grove warden's blows leave thorns on the ground", () => {
    const { army, swarm, step } = battle(starred("warden", 3), 0);
    step(1);
    const s = army.list[0].position;
    dummy(swarm, s.x + 1.2, s.z);
    step(1.5);
    expect(army.zoneCount).toBeGreaterThan(0);
  });
});

const PLAIN = { hpMul: 1, damageMul: 1, respawnMul: 1 };

/** HP a footman loses to a hit of 10% max HP, `after` seconds after a scratch at 25% HP. */
function secondHit(brace: boolean, after: number): number {
  const { army } = battle(["footman"]);
  army.setUpgrades({ ...PLAIN, brace });
  const s = army.list[0];
  s.hp = s.maxHp * 0.25;
  army.hurt(s, 1, 1);
  const before = s.hp;
  army.hurt(s, s.maxHp * 0.1, 1 + after);
  return before - s.hp;
}

/** Damage one archer does to a dummy in 20 s, with or without 協同打擊. */
function drillDamage(drill: boolean): number {
  const { army, swarm, step } = battle(["archer"]);
  army.setUpgrades({ ...PLAIN, drill });
  step(1);
  const s = army.list[0].position;
  const i = dummy(swarm, s.x + 3, s.z);
  step(20);
  return swarm.maxHp[i] - swarm.hp[i];
}

describe("soldier awakenings", () => {
  it("鋼鐵方陣: a badly hurt soldier braces and takes half damage for a while", () => {
    const plain = secondHit(false, 1);
    expect(secondHit(true, 1)).toBeCloseTo(plain * AWAKEN.armory.damageMul, 3);
    expect(secondHit(true, AWAKEN.armory.seconds + 0.1)).toBeCloseTo(plain, 3);
  });

  it("鋼鐵方陣 braces once per cooldown", () => {
    const { army } = battle(["footman"]);
    army.setUpgrades({ ...PLAIN, brace: true });
    const s = army.list[0];
    s.hp = s.maxHp * 0.2;
    army.hurt(s, 1, 1);
    expect(s.braceUntil).toBeCloseTo(1 + AWAKEN.armory.seconds);
    army.hurt(s, 1, 10);
    expect(s.braceUntil).toBeCloseTo(1 + AWAKEN.armory.seconds);
    army.hurt(s, 1, 1 + AWAKEN.armory.every);
    expect(s.braceUntil).toBeCloseTo(1 + AWAKEN.armory.every + AWAKEN.armory.seconds);
  });

  it("協同打擊: every few attacks hit twice as hard", () => {
    const ratio = drillDamage(true) / drillDamage(false);
    expect(ratio).toBeGreaterThan(1.1);
    expect(ratio).toBeLessThan(1.3);
  });

  it("戰地急救: a fall heals the soldiers near it", () => {
    const { army, step } = battle(["footman", "footman", "footman", "footman"]);
    army.setUpgrades({ ...PLAIN, medic: true });
    step(2);
    const [fallen, ...rest] = army.list;
    for (const s of rest) s.hp = s.maxHp * 0.5;
    const near = rest.filter(
      (s) =>
        Math.hypot(s.position.x - fallen.position.x, s.position.z - fallen.position.z) <=
        AWAKEN.medic.healRadius,
    );
    expect(near.length).toBeGreaterThan(0);
    army.hurt(fallen, 1e9, 3);
    expect(fallen.fallen).toBe(true);
    for (const s of near) expect(s.hp).toBeCloseTo(s.maxHp * (0.5 + AWAKEN.medic.healShare));
  });

  it("戰地急救: a soldier back on its feet takes no damage for a moment", () => {
    const { army, step, time } = battle(["footman"]);
    army.setUpgrades({ ...PLAIN, medic: true });
    step(1);
    const s = army.list[0];
    army.hurt(s, 1e9, time.value);
    step(army.respawnTime() + 0.5);
    expect(s.fallen).toBe(false);
    const hp = s.hp;
    army.hurt(s, s.maxHp * 0.2, time.value);
    expect(s.hp).toBe(hp);
    army.hurt(s, s.maxHp * 0.2, time.value + AWAKEN.medic.guardFor);
    expect(s.hp).toBeLessThan(hp);
  });
});
