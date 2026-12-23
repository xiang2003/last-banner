import { describe, expect, it } from "vitest";
import { ENEMIES, ENEMY_INDEX } from "../../content/enemies";
import { makeHero, makeSwarm } from "../../test-support/fixtures";
import { seededRng } from "../../util/rng";
import { MODE, RESIST_MUL, type EnemySwarm } from "../EnemySwarm";
import { Banners } from "../Banners";
import { Hazards } from "../Hazards";
import { STAGES } from "../../content/stages";
import { Eruptions, LAVA_COLOR } from "../Eruptions";
import { Pillars } from "../Pillars";
import { Pools } from "../Pools";
import {
  ARCHANGEL,
  AVENGER,
  ARCHMAGE,
  ArchangelBrain,
  ArchmageBrain,
  AvengerBrain,
  ASH_DUKE,
  AbyssExecutionerBrain,
  FEATHERED_CHIEF,
  FeatheredChiefBrain,
  SUN_PRIESTESS,
  SunPriestessBrain,
  AshDukeBrain,
  DEATH_KNIGHT,
  DeathKnightBrain,
  EXECUTIONER,
  LICH_KING,
  LichKingBrain,
  OGRE,
  OgreMercenaryBrain,
  ULTIMATE,
  type BossContext,
} from "./bosses";
import { EnemyAI } from "./EnemyAI";

const DT = 1 / 60;

/** A small world: swarm, hazards, AI and a hero at the origin, stepped together. */
function world() {
  const { swarm, time } = makeSwarm();
  const hazards = new Hazards();
  const ai = new EnemyAI(swarm, hazards);
  const hero = makeHero();
  const eruptions = new Eruptions();
  eruptions.use(STAGES.abyss.eruptions);
  const pools = new Pools();
  pools.use(STAGES.swamp.pools);
  const pillars = new Pillars();
  pillars.use(STAGES.heaven.pillars);
  const banners = new Banners();
  banners.use(STAGES.citadel.banners);
  const announced: string[] = [];
  const step = (seconds: number, brain?: { update(c: BossContext, i: number): void; uid: number }) => {
    const ctx: BossContext = {
      swarm,
      hazards,
      eruptions,
      pools,
      pillars,
      banners,
      rng: seededRng(4),
      dt: DT,
      now: 0,
      hx: 0,
      hz: 0,
      baseHp: 10,
      announce: (text) => announced.push(text),
    };
    for (let t = 0; t < seconds; t += DT) {
      time.value += DT;
      ctx.now = time.value;
      ai.update(DT, time.value, 0, 0, 10);
      if (brain) {
        const i = swarm.indexOf(brain.uid);
        if (i >= 0 && swarm.isAlive(i)) brain.update(ctx, i);
      }
      swarm.update(DT, 0, 0, 0.5, 0.25);
      hazards.update(DT, time.value, hero, undefined, true);
    }
  };
  return { swarm, hazards, hero, step, time, pools, pillars, banners, announced };
}

function spawn(swarm: EnemySwarm, id: keyof typeof ENEMY_INDEX, x: number, z: number, hp = 1000): number {
  return swarm.spawnAt(x, z, hp, ENEMY_INDEX[id]);
}

describe("EnemyAI", () => {
  it("a spine hurler in range aims along warning lines, then shoots down them", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "spineHurler", 6, 0);
    step(0.1);
    expect(swarm.mode[i]).toBe(MODE.hold);
    expect(hazards.list.some((h) => h.role === "warning" && h.shape === "line")).toBe(true);
    expect(hazards.shotCount).toBe(0);
    step(ENEMIES.spineHurler.windup);
    expect(hazards.shotCount).toBe(ENEMIES.spineHurler.fan.count);
  });

  it("a bone rider winds up, then dashes far faster than it walks", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "boneRider", 8, 0);
    step(0.1);
    expect(hazards.list.some((h) => h.role === "warning")).toBe(true);
    const x0 = swarm.x[i];
    step(ENEMIES.boneRider.windup + 0.3);
    expect(swarm.mode[i]).toBe(MODE.dash);
    expect(x0 - swarm.x[i]).toBeGreaterThan(2);
  });

  it("a bone golem announces a slam where its dash ends", () => {
    const { swarm, hazards, step } = world();
    spawn(swarm, "boneGolem", 7, 0);
    step(0.1);
    const slam = hazards.list.find((h) => h.role === "strike");
    expect(slam?.shape).toBe("circle");
    expect(slam!.x).toBeCloseTo(7 - ENEMIES.boneGolem.dashRange, 0);
  });

  it("a necromancer keeps its distance and raises the dead around it", () => {
    const { swarm, step } = world();
    const n = spawn(swarm, "necromancer", 3, 0);
    const corpse = spawn(swarm, "skeleton", 4, 1, 5);
    swarm.damage(corpse, 99, 0, 0);
    const before = swarm.alive;
    step(1.5);
    expect(swarm.alive).toBeGreaterThan(before);
    step(3);
    const i = swarm.indexOf(swarm.uid[n]);
    expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeGreaterThan(5);
  });

  it("a necromancer raises nobody while the field is at the summon cap", () => {
    const { swarm, step } = world();
    spawn(swarm, "necromancer", 3, 0);
    const corpse = spawn(swarm, "skeleton", 4, 1, 5);
    swarm.damage(corpse, 99, 0, 0);
    swarm.summonCap = swarm.alive;
    const before = swarm.alive;
    step(1.5);
    expect(swarm.alive).toBe(before);
  });

  it("a legionary up close plants its feet and thrusts along a line", () => {
    const { swarm, hazards, hero, step } = world();
    const i = spawn(swarm, "legionary", 1.8, 0);
    swarm.root(i, 1e9);
    step(0.05);
    const thrust = hazards.list.find((h) => h.role === "strike");
    expect(thrust?.shape).toBe("line");
    expect(thrust!.dirX).toBeCloseTo(-1);
    expect(swarm.mode[i]).toBe(MODE.hold);
    step(ENEMIES.legionary.windup);
    expect(hero.maxHp - hero.hp).toBe(ENEMIES.legionary.thrustDamage);
  });

  it("a legionary's thrust misses a hero who stepped aside", () => {
    const { swarm, hazards, hero, step } = world();
    const i = spawn(swarm, "legionary", 1.8, 0);
    swarm.root(i, 1e9);
    step(0.05);
    expect(hazards.list.some((h) => h.role === "strike")).toBe(true);
    hero.position.set(0, 0, 1.5);
    step(ENEMIES.legionary.windup);
    expect(hero.hp).toBe(hero.maxHp);
  });

  it("a spine hurler throws a fan of three spines, each announced", () => {
    const { swarm, hazards, step } = world();
    spawn(swarm, "spineHurler", 6, 0);
    step(0.1);
    expect(hazards.list.filter((h) => h.role === "warning" && h.shape === "line")).toHaveLength(3);
    step(ENEMIES.spineHurler.windup);
    expect(hazards.shotCount).toBe(3);
    // The widest angle between two of the spines is the fan's spread.
    let widest = 0;
    for (let a = 0; a < 3; a++) {
      for (let b = a + 1; b < 3; b++) {
        const dot = hazards.shotDx[a] * hazards.shotDx[b] + hazards.shotDz[a] * hazards.shotDz[b];
        widest = Math.max(widest, Math.acos(Math.min(1, dot)));
      }
    }
    expect(widest).toBeCloseTo(ENEMIES.spineHurler.fan.spread, 2);
  });

  it("a censer bearer up close pulses fire around itself after a warning", () => {
    const { swarm, hazards, hero, step } = world();
    const i = spawn(swarm, "censerBearer", 1.5, 0);
    swarm.root(i, 1e9);
    step(0.05);
    const pulse = hazards.list.find((h) => h.role === "strike");
    expect(pulse?.shape).toBe("circle");
    expect(pulse!.burn).toBe(ENEMIES.censerBearer.pulse.burn);
    expect(hero.burnStacks).toBe(0);
    step(ENEMIES.censerBearer.pulse.windup);
    expect(hero.burnStacks).toBe(ENEMIES.censerBearer.pulse.burn);
  });

  it("a nightmare rider's dash leaves a trail of fire behind it", () => {
    const { swarm, hazards, step } = world();
    spawn(swarm, "nightmareRider", 8, 0);
    const def = ENEMIES.nightmareRider;
    step(def.windup + def.dashRange / def.dashSpeed + 0.2);
    const trail = hazards.list.find((h) => h.role === "zone" && h.burn > 0);
    expect(trail?.shape).toBe("line");
    expect(trail!.length).toBe(def.dashRange);
  });

  it("a magma colossus leaves burning ground where its dash ends", () => {
    const { swarm, hazards, step } = world();
    spawn(swarm, "magmaColossus", 8, 0);
    const def = ENEMIES.magmaColossus;
    step(def.windup + def.dashRange / def.dashSpeed + 0.2);
    const fire = hazards.list.find((h) => h.role === "zone" && h.burn > 0);
    expect(fire?.shape).toBe("circle");
    expect(fire!.radius).toBe(def.slamFire.radius);
  });

  it("a cultist summoner's ritual also calls a hex of fire down on the hero", () => {
    const { swarm, hazards, step } = world();
    spawn(swarm, "cultistSummoner", 3, 0);
    let hex: (typeof hazards.list)[number] | undefined;
    for (let t = 0; t < 3 && !hex; t += 0.1) {
      step(0.1);
      hex = hazards.list.find((h) => h.role === "strike" && h.burn > 0);
    }
    expect(Math.hypot(hex!.x, hex!.z)).toBeLessThan(0.01);
    expect(hex!.radius).toBe(ENEMIES.cultistSummoner.hex.radius);
    expect(hex!.burnLethal).toBe(false);
  });

  it("a cultist summoner calls imps from bare ground", () => {
    const { swarm, step } = world();
    spawn(swarm, "cultistSummoner", 3, 0);
    step(1.5);
    expect(aliveOf(swarm, "imp")).toBeGreaterThan(0);
    expect(aliveOf(swarm, "skeleton")).toBe(0);
  });
});

describe("The swamp", () => {
  it("a chameleon shaman is unseen until it is close, or dead", () => {
    const { swarm, step } = world();
    const i = spawn(swarm, "chameleonShaman", 9, 0);
    step(0.05);
    expect(swarm.hidden(i)).toBe(true);
    step(3);
    expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeLessThan(ENEMIES.chameleonShaman.stealth);
    expect(swarm.hidden(i)).toBe(false);
    const far = spawn(swarm, "chameleonShaman", 20, 0);
    step(0.05);
    swarm.damage(far, 1e6, 0, 0);
    expect(swarm.hidden(far)).toBe(false);
  });

  it("a blowgun hunter's flask and a swamp bulwark's slam leave poison pools", () => {
    const { swarm, hazards, step } = world();
    spawn(swarm, "blowgunHunter", 7, 0);
    step(2);
    expect(hazards.list.some((h) => h.role === "zone" && h.poison > 0)).toBe(true);
    hazards.clear();
    swarm.clear();
    spawn(swarm, "swampBulwark", 6, 0);
    step(ENEMIES.swampBulwark.windup + 2);
    const pool = hazards.list.find((h) => h.role === "zone" && h.poison > 0);
    expect(pool?.radius).toBe(ENEMIES.swampBulwark.pool.radius);
  });

  it("the Feathered Chief cries war (hastening the lizardfolk), leaps onto the hero, then throws spears", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "featheredChief", 5, 0, 1e6);
    const w = spawn(swarm, "scaleWarrior", 7, 2);
    const walk = swarm.speedOf(w);
    const brain = new FeatheredChiefBrain(swarm.uid[i]);
    step(FEATHERED_CHIEF.every + 0.1, brain);
    expect(brain.status).toBe("戰吼");
    expect(swarm.speedOf(w)).toBeCloseTo(walk * FEATHERED_CHIEF.cryHaste);
    step(FEATHERED_CHIEF.every, brain);
    const leap = hazards.list.find((h) => h.role === "strike" && h.shape === "circle");
    expect(leap?.pool).toBe(FEATHERED_CHIEF.leapPoolSeconds);
    step(FEATHERED_CHIEF.leapWarn + 0.1, brain);
    const c = swarm.indexOf(brain.uid);
    expect(Math.hypot(swarm.x[c], swarm.z[c])).toBeLessThan(1.5);
    expect(hazards.list.some((h) => h.role === "zone" && h.poison > 0)).toBe(true);
    step(FEATHERED_CHIEF.every - FEATHERED_CHIEF.leapWarn, brain);
    const spears = hazards.list.filter((h) => h.role === "strike" && h.shape === "line");
    expect(spears).toHaveLength(FEATHERED_CHIEF.spears);
  });

  it("the Sun Priestess turns sun beams, calls coronas and hunters, and makes the swamp rise at half HP", () => {
    const { swarm, hazards, step, pools } = world();
    const i = spawn(swarm, "sunPriestess", 7, 0, 1000);
    const brain = new SunPriestessBrain(swarm.uid[i]);
    step(SUN_PRIESTESS.beamEvery * 0.5 + 0.1, brain);
    const beams = hazards.list.filter((h) => h.role === "strike" && h.shape === "line");
    expect(beams).toHaveLength(SUN_PRIESTESS.beams);
    step(SUN_PRIESTESS.summonEvery * 0.5, brain);
    expect(aliveOf(swarm, "blowgunHunter")).toBe(SUN_PRIESTESS.summonCount);
    hazards.clear();
    step(SUN_PRIESTESS.coronaEvery - SUN_PRIESTESS.summonEvery * 0.5 - SUN_PRIESTESS.beamEvery * 0.5, brain);
    expect(hazards.list.some((h) => h.shape === "storm")).toBe(true);

    expect(pools.grow).toBe(1);
    swarm.damage(swarm.indexOf(brain.uid), 1000 * SUN_PRIESTESS.riseAt + 1, 0, 0);
    step(0.1, brain);
    expect(brain.risen).toBe(true);
    expect(pools.grow).toBe(SUN_PRIESTESS.grow);
    hazards.clear();
    let most = 0;
    for (let t = 0; t < SUN_PRIESTESS.beamEvery; t += 0.1) {
      step(0.1, brain);
      most = Math.max(most, hazards.list.filter((h) => h.role === "strike" && h.shape === "line").length);
    }
    expect(most).toBe(SUN_PRIESTESS.risenBeams);
  });

  it("no enemy is wider than the earlier stages' widest, so the crowd's grid stays as it was", () => {
    // The swarm sizes its grid cells by the widest kind; a wider newcomer reorders every stage's
    // crowd and changes the earlier stages' simulations.
    expect(Math.max(...Object.values(ENEMIES).map((d) => d.radius))).toBe(0.95);
  });
});

describe("The gate of heaven", () => {
  it("a herald's rally hastens the enemies around it, each only once", () => {
    const { swarm, step } = world();
    const h = spawn(swarm, "heraldTrumpeter", 8, 0);
    const near = spawn(swarm, "gateWarden", 10, 2);
    const far = spawn(swarm, "gateWarden", 30, 0);
    const walk = swarm.speedOf(near);
    const rally = ENEMIES.heraldTrumpeter.rally;
    step(0.9);
    expect(swarm.speedOf(near)).toBeCloseTo(walk * rally.haste);
    expect(swarm.rallied[far]).toBe(0);
    expect(swarm.rallied[h]).toBe(0);
    step(rally.every + 1);
    expect(swarm.speedOf(near)).toBeCloseTo(walk * rally.haste);
  });

  it("a lightbearer's cast calls apprentices and wards the crowd around it, not itself", () => {
    const { swarm, step } = world();
    const l = spawn(swarm, "lightbearer", 8, 0);
    const w = spawn(swarm, "gateWarden", 10, 1);
    // It casts as soon as it arrives; the ward comes with the summons.
    step(1.2);
    expect(aliveOf(swarm, "angelApprentice")).toBeGreaterThan(0);
    expect(swarm.isWarded(w)).toBe(true);
    expect(swarm.wardHp[w]).toBeCloseTo(swarm.maxHp[w] * ENEMIES.lightbearer.ward);
    expect(swarm.isWarded(l)).toBe(false);
  });

  it("a scale oracle calls judgement under the hero and summons nothing", () => {
    const { swarm, hazards, step } = world();
    spawn(swarm, "scaleOracle", 8, 0);
    step(0.2);
    const hex = hazards.list.find((h) => h.role === "strike" && h.shape === "circle");
    expect(hex && Math.hypot(hex.x, hex.z)).toBeLessThan(0.5);
    step(1.5);
    expect(swarm.alive).toBe(1);
  });

  it("a ring thrower sends a ring along the ground, open on one side of the hero", () => {
    const { swarm, hazards, step } = world();
    spawn(swarm, "ringThrower", 6, 0);
    step(1.2);
    expect(hazards.waves).toHaveLength(1);
    const { dirX, half } = hazards.waves[0];
    expect(Math.acos(-dirX)).toBeGreaterThan(half);
  });

  it("the Avenger whirls, leaps, then storms in two rings; at half HP vengeance makes him quicker", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "avenger", 6, 0, 1000);
    const brain = new AvengerBrain(swarm.uid[i]);
    const run = swarm.speedOf(i);
    step(AVENGER.every + 0.1, brain);
    expect(brain.status).toBe("旋風斬");
    const whirl = hazards.list.find((h) => h.role === "strike" && h.shape === "line");
    expect(whirl?.width).toBe(AVENGER.whirlWidth);
    step(AVENGER.whirlWarn + 0.1, brain);
    const a = swarm.indexOf(brain.uid);
    expect(swarm.x[a]).toBeLessThan(0);
    step(AVENGER.every - AVENGER.whirlWarn, brain);
    expect(brain.status).toBe("躍擊");
    step(AVENGER.leapWarn + AVENGER.every, brain);
    expect(brain.status).toBe("劍刃風暴");
    expect(hazards.list.some((h) => h.role === "strike" && h.shape === "ring")).toBe(true);
    swarm.damage(swarm.indexOf(brain.uid), 1000 * AVENGER.vengeanceAt + 1, 0, 0);
    step(0.1, brain);
    expect(brain.vengeful).toBe(true);
    expect(swarm.speedOf(swarm.indexOf(brain.uid))).toBeCloseTo(run * AVENGER.vengeanceHaste);
  });

  it("the Archangel throws swords, judges through the pillars and calls knights", () => {
    const { swarm, hazards, step, pillars } = world();
    const i = spawn(swarm, "archangel", 7, 0, 1000);
    const brain = new ArchangelBrain(swarm.uid[i]);
    step(ARCHANGEL.swordEvery * 0.5 + 0.1, brain);
    const swords = hazards.list.filter((h) => h.role === "strike" && h.shape === "line");
    expect(swords).toHaveLength(ARCHANGEL.swords);
    hazards.clear();
    step(ARCHANGEL.judgementEvery * 0.6 - ARCHANGEL.swordEvery * 0.5, brain);
    const def = STAGES.heaven.pillars!;
    let near = 0;
    pillars.forEachPillar(0, 0, def.reach, () => near++);
    expect(near).toBeGreaterThan(0);
    const judged = hazards.list.filter((h) => h.role === "strike" && h.shape === "circle");
    expect(judged).toHaveLength(near);
    expect(pillars.lit.length / 4).toBe(near);
    step(ARCHANGEL.summonEvery * 0.5 - ARCHANGEL.judgementEvery * 0.6 + 0.2, brain);
    expect(aliveOf(swarm, "pegasusKnight")).toBe(ARCHANGEL.summonKnights);
  });

  it("the Archangel names her final judgement, which spares only one pillar a short run away", () => {
    const { swarm, hazards, step, announced } = world();
    const i = spawn(swarm, "archangel", 7, 0, 1000);
    const brain = new ArchangelBrain(swarm.uid[i]);
    step(ARCHANGEL.finalFirst + 0.1, brain);
    const final = hazards.list.find((h) => h.ultimate);
    expect(final?.shape).toBe("storm");
    expect(final?.share).toBe(ULTIMATE.share);
    expect(final!.at - final!.born).toBeCloseTo(ULTIMATE.warn);
    expect(final?.safe).toHaveLength(2);
    const off = Math.hypot(final!.safe[0], final!.safe[1]);
    expect(off).toBeGreaterThan(2);
    expect(off).toBeLessThan(ARCHANGEL.finalReach);
    expect(final?.safeRadius).toBe(STAGES.heaven.pillars!.radius);
    expect(announced).toContain("最終審判！");
    expect(brain.status).toBe("最終審判");
    // Her other judgement does not land on top of it.
    expect(hazards.list.some((h) => h.role === "strike" && h.shape === "circle")).toBe(false);
  });

  it("the Archangel falls once, rises with half her HP, then wards herself against blades and spells by turns", () => {
    const { swarm, step, announced } = world();
    const i = spawn(swarm, "archangel", 7, 0, 1000);
    const brain = new ArchangelBrain(swarm.uid[i]);
    step(0.1, brain);
    swarm.damage(i, 5000, 0, 0);
    expect(swarm.isAlive(i)).toBe(true);
    step(0.1, brain);
    const a = swarm.indexOf(brain.uid);
    expect(brain.status).toBe("復活中");
    expect(swarm.invulnerable[a]).toBe(1);
    step(ARCHANGEL.reviveSeconds, brain);
    expect(brain.risen).toBe(true);
    expect(swarm.invulnerable[a]).toBe(0);
    expect(swarm.hp[a]).toBeCloseTo(1000 * ARCHANGEL.reviveHp);
    expect(announced).toContain("大天使展翼再臨！");

    step(ARCHANGEL.auraFirst, brain);
    expect(swarm.resisting(a)).toBe("physical");
    expect(brain.status).toBe("聖盾：物理減傷");
    let hp = swarm.hp[a];
    swarm.damage(a, 100, 0, 0);
    expect(hp - swarm.hp[a]).toBeCloseTo(100 * RESIST_MUL);
    hp = swarm.hp[a];
    swarm.damageType = "magic";
    swarm.damage(a, 100, 0, 0);
    swarm.damageType = "physical";
    expect(hp - swarm.hp[a]).toBeCloseTo(100);

    step(ARCHANGEL.auraSeconds, brain);
    expect(swarm.resisting(a)).toBe(null);
    step(ARCHANGEL.auraEvery - ARCHANGEL.auraSeconds, brain);
    expect(swarm.resisting(a)).toBe("magic");

    // Risen, she falls for good.
    swarm.damage(a, 5000, 0, 0);
    expect(swarm.isAlive(a)).toBe(false);
  });
});

function aliveOf(swarm: EnemySwarm, id: keyof typeof ENEMY_INDEX): number {
  let n = 0;
  for (let j = 0; j < swarm.count; j++) if (swarm.isAlive(j) && swarm.kind[j] === ENEMY_INDEX[id]) n++;
  return n;
}

describe("Bosses", () => {
  it("the Death Knight cleaves three times in a row when the hero is close", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "deathKnight", 3, 0, 1e6);
    const brain = new DeathKnightBrain(swarm.uid[i]);
    let arcs = 0;
    const seen = new Set<number>();
    for (let t = 0; t < DEATH_KNIGHT.every + DEATH_KNIGHT.slashGap * 3 + 0.5; t += 0.1) {
      step(0.1, brain);
      for (const h of hazards.list) {
        if (h.shape === "arc" && !seen.has(h.id)) {
          seen.add(h.id);
          arcs++;
        }
      }
    }
    expect(arcs).toBe(DEATH_KNIGHT.slashes);
  });

  it("the Lich King turns invulnerable behind four necromancers, then brings the storm", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "lichKing", 7, 0, 1000);
    const brain = new LichKingBrain(swarm.uid[i]);
    step(0.1, brain);
    expect(brain.phase).toBe(1);

    swarm.damage(i, 400, 0, 0);
    step(0.1, brain);
    expect(brain.phase).toBe(2);
    expect(swarm.invulnerable[swarm.indexOf(brain.uid)]).toBe(1);
    const necros: number[] = [];
    for (let j = 0; j < swarm.count; j++) {
      if (swarm.isAlive(j) && swarm.kind[j] === ENEMY_INDEX.necromancer) necros.push(swarm.uid[j]);
    }
    expect(necros).toHaveLength(LICH_KING.necromancers);
    // The ward's necromancers stand their ground instead of running from the hero.
    const before = necros.map((uid) => swarm.x[swarm.indexOf(uid)]);
    step(1, brain);
    expect(necros.map((uid) => swarm.x[swarm.indexOf(uid)])).toEqual(before);
    expect(swarm.damage(swarm.indexOf(brain.uid), 1e6, 0, 0)).toBe(false);

    for (const uid of necros) swarm.damage(swarm.indexOf(uid), 1e9, 0, 0);
    step(0.1, brain);
    expect(brain.phase).toBe(3);
    expect(swarm.invulnerable[swarm.indexOf(brain.uid)]).toBe(0);
    let storm = false;
    for (let t = 0; t < LICH_KING.stormEvery + 0.5 && !storm; t += 0.1) {
      step(0.1, brain);
      storm = hazards.list.some((h) => h.shape === "storm");
    }
    expect(storm).toBe(true);
  });

  it("the Executioner chops twice along a line, then slams around itself; every third time calls imps", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "abyssExecutioner", 3, 0, 1e6);
    const brain = new AbyssExecutionerBrain(swarm.uid[i]);
    const seen = new Set<number>();
    const order: string[] = [];
    let slamBurn = 0;
    const pattern = EXECUTIONER.every + EXECUTIONER.chopGap * EXECUTIONER.chops + 0.5;
    for (let t = 0; t < pattern; t += 0.1) {
      step(0.1, brain);
      for (const h of hazards.list) {
        if (h.role === "strike" && !seen.has(h.id)) {
          seen.add(h.id);
          order.push(h.shape);
          if (h.shape === "circle") slamBurn = h.burn;
        }
      }
    }
    expect(order).toEqual(["line", "line", "circle"]);
    expect(slamBurn).toBe(EXECUTIONER.slamBurn);
    expect(aliveOf(swarm, "imp")).toBe(0);
    for (let t = 0; t < EXECUTIONER.every * 2 + 3 && aliveOf(swarm, "imp") === 0; t += 0.1) step(0.1, brain);
    expect(aliveOf(swarm, "imp")).toBe(EXECUTIONER.summonCount);
  });

  it("the Ash Duke surges the lava after a while even unhurt, so he cannot hang back forever", () => {
    const { swarm, step } = world();
    const i = spawn(swarm, "ashDuke", 7, 0, 1000);
    const brain = new AshDukeBrain(swarm.uid[i]);
    step(ASH_DUKE.surgeAfter - 1, brain);
    expect(brain.phase).toBe(1);
    step(ASH_DUKE.castTime + 1.2, brain);
    expect(brain.phase).toBe(2);
  });

  it("the Ash Duke rains meteors, then surges the lava, then judges with crosses of fire", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "ashDuke", 7, 0, 1000);
    const brain = new AshDukeBrain(swarm.uid[i]);
    step(ASH_DUKE.meteorEvery * 0.6 + 0.2, brain);
    expect(brain.phase).toBe(1);
    // One meteor always falls right on the hero, and its fire can kill.
    const meteor = hazards.list.find((h) => h.shape === "circle" && Math.hypot(h.x, h.z) < 0.01);
    expect(meteor?.burn).toBe(ASH_DUKE.meteorBurn);
    expect(meteor!.burnLethal).toBe(true);
    // Before the judgement, meteors leave no burning ground.
    step(ASH_DUKE.meteorWarn + 0.2, brain);
    expect(hazards.list.some((h) => h.role === "zone" && h.burn > 0)).toBe(false);

    swarm.damage(i, 1000 * (1 - ASH_DUKE.surgeAt) + 1, 0, 0);
    hazards.clear();
    step(ASH_DUKE.castTime + 0.2, brain);
    expect(brain.phase).toBe(2);
    expect(aliveOf(swarm, "imp")).toBe(ASH_DUKE.surgeImps);
    expect(hazards.list.filter((h) => h.color === LAVA_COLOR).length).toBeGreaterThan(1);

    swarm.damage(swarm.indexOf(brain.uid), 1000 * (ASH_DUKE.surgeAt - ASH_DUKE.judgementAt), 0, 0);
    hazards.clear();
    step(ASH_DUKE.castTime + 0.2, brain);
    expect(brain.phase).toBe(3);
    const crosses = hazards.list.filter((h) => h.shape === "line" && h.role === "strike");
    expect(crosses).toHaveLength(4);
    expect(crosses.every((h) => h.burn === ASH_DUKE.crossBurn && h.burnLethal)).toBe(true);
    // In the judgement, every meteor that lands leaves a pool of lethal fire.
    step(ASH_DUKE.meteorEvery * 0.8 + ASH_DUKE.meteorWarn + 0.3, brain);
    const pools = hazards.list.filter((h) => h.role === "zone" && h.burn > 0);
    expect(pools.length).toBe(ASH_DUKE.meteors);
    expect(pools.every((h) => h.burnLethal)).toBe(true);
  });
});

describe("Ultimates", () => {
  it("the Lich King's soul harvest spares only the ground at his feet, where he stands until it lands", () => {
    const { swarm, hazards, step, announced } = world();
    const i = spawn(swarm, "lichKing", 7, 0, 1000);
    const brain = new LichKingBrain(swarm.uid[i]);
    step(ULTIMATE.first + 0.1, brain);
    const harvest = hazards.list.find((h) => h.ultimate);
    expect(harvest?.shape).toBe("storm");
    expect(harvest?.share).toBe(ULTIMATE.share);
    expect(harvest?.safeRadius).toBe(LICH_KING.harvestSafeRadius);
    const a = swarm.indexOf(brain.uid);
    const [x, z] = [swarm.x[a], swarm.z[a]];
    expect(Math.hypot(harvest!.safe[0] - x, harvest!.safe[1] - z)).toBeLessThan(0.3);
    expect(announced).toContain("靈魂收割！");
    expect(brain.status).toBe("靈魂收割");
    step(ULTIMATE.warn - 0.5, brain);
    expect(Math.hypot(swarm.x[a] - x, swarm.z[a] - z)).toBeLessThan(0.3);
    step(0.6, brain);
    expect(brain.status).toBe("");
  });

  it("the Ash Duke's doom meteor falls on the hero and leaves a field of fire", () => {
    const { swarm, hazards, step, announced } = world();
    const i = spawn(swarm, "ashDuke", 7, 0, 1e6);
    const brain = new AshDukeBrain(swarm.uid[i]);
    step(ULTIMATE.first + 0.1, brain);
    const doom = hazards.list.find((h) => h.ultimate);
    expect(doom?.shape).toBe("circle");
    expect(doom?.radius).toBe(ASH_DUKE.doomRadius);
    expect(Math.hypot(doom!.x, doom!.z)).toBeLessThan(0.01);
    expect(announced).toContain("末日隕石！");
    expect(brain.status).toBe("末日隕石");
    step(ULTIMATE.warn, brain);
    const fire = hazards.list.find((h) => h.role === "zone" && h.radius === ASH_DUKE.doomFireRadius);
    expect(fire?.burn).toBeGreaterThan(0);
    expect(fire!.at - fire!.born).toBeCloseTo(ASH_DUKE.doomFireSeconds);
    expect(brain.status).toBe("");
  });

  it("the Sun Priestess's eclipse spares only the poison pools nearest the hero", () => {
    const { swarm, hazards, step, announced, pools } = world();
    const i = spawn(swarm, "sunPriestess", 7, 0, 1e6);
    const brain = new SunPriestessBrain(swarm.uid[i]);
    step(ULTIMATE.first + 0.1, brain);
    const eclipse = hazards.list.find((h) => h.ultimate);
    expect(eclipse?.shape).toBe("storm");
    const near: number[][] = [];
    pools.forEachPool(0, 0, SUN_PRIESTESS.eclipseReach, (x, z, r) => {
      const d = Math.hypot(x, z);
      if (d >= SUN_PRIESTESS.eclipseMinDistance) near.push([d, x, z, r]);
    });
    expect(near.length).toBeGreaterThan(0);
    const expected = near.toSorted((a, b) => a[0] - b[0]).slice(0, SUN_PRIESTESS.eclipsePools);
    expect(eclipse?.safe).toEqual(expected.flatMap(([, x, z]) => [x, z]));
    expect(eclipse?.safeRadius).toBe(Math.min(...expected.map(([, , , r]) => r)));
    expect(announced).toContain("日蝕！");
    expect(brain.status).toBe("日蝕");
  });
});

function strikes(hazards: Hazards, shape: string) {
  return hazards.list.filter((h) => h.role === "strike" && h.shape === shape && !h.ultimate);
}

describe("The fallen citadel", () => {
  it("the ogre taunts, leaps onto the hero, then throws a peasant that gets up again", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "ogreMercenary", 7, 0, 1e6);
    const near = spawn(swarm, "halberdier", 10, 4);
    const walk = swarm.speedOf(near);
    const brain = new OgreMercenaryBrain(swarm.uid[i]);
    step(OGRE.every + 0.1, brain);
    expect(brain.status).toBe("嘲諷");
    expect(swarm.speedOf(near)).toBeCloseTo(walk * OGRE.tauntHaste);
    step(OGRE.every, brain);
    expect(strikes(hazards, "circle")[0].radius).toBe(OGRE.leapRadius);
    step(OGRE.leapWarn + 0.1, brain);
    const o = swarm.indexOf(brain.uid);
    expect(Math.hypot(swarm.x[o], swarm.z[o])).toBeLessThan(1.5);
    // With no peasant about he drags one out himself.
    expect(aliveOf(swarm, "peasant")).toBe(0);
    step(OGRE.every - OGRE.leapWarn, brain);
    expect(brain.status).toBe("擲人");
    expect(aliveOf(swarm, "peasant")).toBe(1);
    expect(strikes(hazards, "circle")[0].radius).toBe(OGRE.throwRadius);
    step(OGRE.liftTime + OGRE.flight + 0.1, brain);
    expect(aliveOf(swarm, "peasant")).toBe(1);
  });

  it("the ogre rages below half HP: his moves come sooner", () => {
    const { swarm, step } = world();
    const i = spawn(swarm, "ogreMercenary", 7, 0, 1000);
    const brain = new OgreMercenaryBrain(swarm.uid[i]);
    step(0.1, brain);
    const walk = swarm.speedOf(swarm.indexOf(brain.uid));
    swarm.damage(swarm.indexOf(brain.uid), 501, 0, 0);
    step(0.1, brain);
    expect(brain.raging).toBe(true);
    expect(swarm.speedOf(swarm.indexOf(brain.uid))).toBeCloseTo(walk * OGRE.rageHaste);
  });

  it("the usurper fires fans, calls the royal guard, and blinks away from a hero beside him", () => {
    const { swarm, hazards, step } = world();
    const i = spawn(swarm, "archmage", 5.5, 0, 1e6);
    const brain = new ArchmageBrain(swarm.uid[i]);
    step(ARCHMAGE.missileEvery + 0.05, brain);
    expect(hazards.shotCount).toBe(ARCHMAGE.missiles);
    step(ARCHMAGE.summonEvery * 0.4 - ARCHMAGE.missileEvery + 0.1, brain);
    expect(aliveOf(swarm, "royalKnight")).toBe(ARCHMAGE.summonKnights);
    hazards.clear();
    const k = swarm.indexOf(brain.uid);
    swarm.moveTo(k, 2, 0);
    step(0.1, brain);
    const [burst] = strikes(hazards, "circle");
    expect(burst.radius).toBe(ARCHMAGE.blinkRadius);
    expect(Math.hypot(burst.x - 2, burst.z)).toBeLessThan(0.5);
    step(ARCHMAGE.blinkWarn, brain);
    const after = swarm.indexOf(brain.uid);
    expect(Math.hypot(swarm.x[after], swarm.z[after])).toBeGreaterThan(ARCHMAGE.blinkDistance - 0.5);
  });

  it("at half HP the usurper takes the banners back; his verdict spares only gold ground", () => {
    const { swarm, hazards, step, banners, announced, time } = world();
    // Capture the banner nearest the hero's spot, as if he had stood there.
    const b = banners.nearestRed(0, 0, 20)!;
    for (let t = 0; t < 3.1; t += DT) banners.update(DT, time.value, b.x, b.z, swarm);
    // Too far to run to; one of ours beside the hero is not.
    expect(Math.hypot(b.x, b.z)).toBeGreaterThan(ARCHMAGE.verdictReach);
    banners.gold.push({ x: 6, z: 4, progress: 1, gold: true });
    const i = spawn(swarm, "archmage", 5.5, 0, 1e6);
    const brain = new ArchmageBrain(swarm.uid[i]);
    step(ULTIMATE.first + 0.1, brain);
    const verdict = hazards.list.find((h) => h.ultimate)!;
    expect(verdict.shape).toBe("storm");
    expect(announced).toContain("王權裁決！");
    expect([verdict.safe, verdict.safeRadius]).toEqual([[6, 4], STAGES.citadel.banners!.guard]);

    banners.gold.pop();
    swarm.damage(swarm.indexOf(brain.uid), 5e5 + 1, 0, 0);
    step(0.1, brain);
    expect(brain.crowned).toBe(true);
    expect(banners.gold).toHaveLength(0);
    hazards.clear();
    step(ULTIMATE.every, brain);
    const second = hazards.list.find((h) => h.ultimate)!;
    expect(second.safeRadius).toBe(ARCHMAGE.verdictFallbackRadius);
    expect(Math.hypot(second.safe[0], second.safe[1])).toBeCloseTo(ARCHMAGE.verdictFallback, 1);
  });
});
