import { describe, expect, it, vi } from "vitest";
import { ARMY } from "../content/army";
import { NO_BOOSTS, type RunBoosts } from "../content/armory";
import { BALANCE, enemyHpAt, xpToNext } from "../content/balance";
import { CORRUPTION, endlessHurtMul } from "../content/endless";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX } from "../content/enemies";
import { SOUL, formsOf } from "../content/evolutions";
import { HERO_IDS, HEROES } from "../content/heroes";
import { rankEffects } from "../content/ranks";
import { STAR_FALL } from "../content/relics";
import { STAGES } from "../content/stages";
import { makeArmy, makeGems, makeHero, makeSwarm, place } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import type { MoveVector } from "./Input";
import { CueLog } from "./cues";
import { isRaise, offerKey } from "./progression";
import { Session, type RunReport } from "./Session";

const STILL: MoveVector = { x: 0, z: 0 };
const HURT = BALANCE.hero.hurt;

function makeSession() {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  const hero = makeHero();
  const gems = makeGems();
  const session = new Session({ hero, army: makeArmy(), swarm, gems, time, rng: seededRng(3) });
  return { session, hero, swarm, gems, time };
}

function makeCuedSession() {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  const hero = makeHero();
  const gems = makeGems();
  const cues = new CueLog();
  const session = new Session({ hero, army: makeArmy(), swarm, gems, time, cues, rng: seededRng(3) });
  return { session, hero, swarm, gems, cues };
}

function play(session: Session, seconds: number, move = STILL): void {
  for (let t = 0; t < seconds && session.state === "playing"; t += 1 / 60) session.update(1 / 60, move);
}

/**
 * A session with `copies` more footmen than the hero's own, and the star of a mini-boss that just
 * fell (its experience and chest are swept away, so nothing else opens a draft).
 */
function fallenMiniBoss(copies: number) {
  const game = makeCuedSession();
  const { session, swarm, hero, gems } = game;
  session.update(1 / 60, STILL);
  for (let k = 0; k < copies; k++) {
    session.loadout.apply({ kind: "recruit", id: "footman", star: 1, isNew: false });
  }
  swarm.damage(swarm.spawnAt(0, 9, 5, ENEMY_INDEX.deathKnight), 10, 0, 0);
  expect(session.relics.count).toBe(1);
  expect(session.announcement).toContain("將星");
  gems.clear();
  session.chests.clear();
  const pickUp = () => {
    hero.position.set(session.relics.x(0), 0, session.relics.z(0));
    play(session, 1);
  };
  return { ...game, pickUp };
}

/** A stage event that brings a boss (not an elite). */
function isBoss(e: { enemy: keyof typeof ENEMIES }): boolean {
  return "boss" in ENEMIES[e.enemy];
}

describe("Session", () => {
  it("starts a run with the starting weapon, full HP and no enemies", () => {
    const { session, hero, swarm } = makeSession();
    expect(session.state).toBe("playing");
    expect([...session.weaponLevels()]).toEqual([["whirl", 1]]);
    expect(hero.hp).toBe(BALANCE.hero.maxHp);
    expect(swarm.count).toBe(0);
  });

  it("spawns enemies over time, and the whirl kills the ones that reach the hero", () => {
    const { session, swarm } = makeSession();
    play(session, 20);
    expect(swarm.count).toBeGreaterThan(0);
    expect(session.kills).toBeGreaterThan(0);
  });

  it("turns kills into gems and gems into a level-up that freezes the run", () => {
    const { session, gems, time } = makeSession();
    for (let k = 0; k < xpToNext(1); k++) gems.drop(0.5, 0, 1);
    session.update(1 / 60, STILL);
    expect(session.state).toBe("levelup");
    expect(session.offers.length).toBeGreaterThan(0);

    const frozen = time.value;
    session.update(1, STILL);
    expect(time.value).toBe(frozen);

    session.choose(0);
    expect(session.state).toBe("playing");
    expect(session.xp.level).toBe(2);
  });

  it("chains level-ups when one pickup is worth several levels", () => {
    const { session, gems } = makeSession();
    gems.drop(0.5, 0, xpToNext(1) + xpToNext(2));
    session.update(1 / 60, STILL);
    session.choose(0);
    expect(session.state).toBe("levelup");
    session.choose(1);
    expect(session.state).toBe("playing");
  });

  it("takes contact damage with invulnerability between hits", () => {
    const { session, hero, swarm } = makeSession();
    const i = swarm.spawn(0, 0, 1e9);
    place(swarm, i, 0.8, 0);
    session.update(1 / 60, STILL);
    expect(hero.hp).toBeCloseTo(BALANCE.hero.maxHp - ENEMIES.skeleton.contactDamage * HURT);
    // Still touching, but invulnerable: only regen moves the bar.
    const dt = BALANCE.hero.invulnerableFor / 2;
    session.update(dt, STILL);
    expect(hero.hp).toBeCloseTo(
      BALANCE.hero.maxHp - ENEMIES.skeleton.contactDamage * HURT + BALANCE.hero.regen * dt,
    );
  });

  it("ends the run when the hero dies, and restarts cleanly", () => {
    const { session, hero, swarm, gems } = makeSession();
    for (let k = 0; k < 8; k++) {
      const i = swarm.spawn(0, 0, 1e9);
      place(swarm, i, Math.cos(k) * 0.9, Math.sin(k) * 0.9);
    }
    // Nearly dead already, so the crowd finishes the hero before any level-up can interrupt.
    hero.hp = 10;
    play(session, 60);
    expect(session.state).toBe("dead");
    expect(hero.alive).toBe(false);

    session.restart();
    expect(session.state).toBe("playing");
    expect(hero.hp).toBe(BALANCE.hero.maxHp);
    expect(swarm.count).toBe(0);
    expect(gems.count).toBe(0);
    expect(session.kills).toBe(0);
    expect(session.xp.level).toBe(1);
  });

  it("applies passives to the hero", () => {
    const { session, hero, gems } = makeSession();
    gems.drop(0.5, 0, xpToNext(1));
    session.update(1 / 60, STILL);
    session.offers = [{ kind: "passive", id: "vigor", level: 1 }];
    session.choose(0);
    expect(hero.maxHp).toBe(BALANCE.hero.maxHp + 20);
  });

  it("armor softens every hit (never below 1) and regen heals over time", () => {
    const { session, hero, gems } = makeSession();
    gems.drop(0.5, 0, xpToNext(1));
    session.update(1 / 60, STILL);
    session.offers = [{ kind: "passive", id: "armor", level: 5 }];
    session.choose(0);
    expect(hero.armor).toBe(5);
    hero.takeDamage(12, 100);
    const left = hero.maxHp - (12 * HURT - 5);
    expect(hero.hp).toBeCloseTo(left);
    hero.takeDamage(3, 200);
    expect(hero.hp).toBeCloseTo(left - 1);
    hero.regen = 2;
    hero.update(1, STILL, 201);
    expect(hero.hp).toBeCloseTo(left - 1 + 2, 5);
  });

  it("a recruit card adds a soldier to the army, and a restart disbands it", () => {
    const { session, gems } = makeSession();
    gems.drop(0.5, 0, xpToNext(1));
    session.update(1 / 60, STILL);
    // The commander starts with a footman of its own (統帥).
    const start = session.army.list.length;
    session.offers = [{ kind: "recruit", id: "archer", star: 1, isNew: true }];
    session.choose(0);
    expect(session.army.list.map((s) => s.type)).toContain("archer");
    expect(session.army.list).toHaveLength(start + 1);
    session.restart();
    expect(session.army.list).toHaveLength(start);
    expect(session.army.list.map((s) => s.type)).not.toContain("archer");
  });

  it("switches formation only while playing", () => {
    const { session, gems } = makeSession();
    session.toggleFormation();
    expect(session.army.formation).toBe("spread");
    gems.drop(0.5, 0, xpToNext(1));
    session.update(1 / 60, STILL);
    expect(session.state).toBe("levelup");
    session.toggleFormation();
    expect(session.army.formation).toBe("spread");
  });

  it("every third level is a recruit draft, also inside a chain of level-ups", () => {
    const { session, gems } = makeSession();
    gems.drop(0.5, 0, xpToNext(1) + xpToNext(2));
    session.update(1 / 60, STILL);
    expect(session.draft).toBe("upgrade"); // Lv 2
    session.choose(0);
    expect(session.draft).toBe("recruit"); // Lv 3
    expect(session.offers.every((o) => o.kind === "recruit")).toBe(true);
    const start = session.army.list.length;
    session.choose(0);
    expect(session.army.list).toHaveLength(start + 1);
    expect(session.state).toBe("playing");
  });

  it("an elite drops a chest that opens a free upgrade draft", () => {
    const { session, swarm, hero } = makeSession();
    const i = swarm.spawnAt(3, 0, 10, ENEMY_INDEX.boneGolem);
    swarm.damage(i, 99, 0, 0);
    expect(session.chests.count).toBe(1);
    hero.position.set(session.chests.x(0), 0, session.chests.z(0));
    session.update(1 / 60, STILL);
    expect(session.state).toBe("levelup");
    // The golem's XP arrives with it, so its level-ups are queued ahead of the chest.
    for (let k = 0; k < 10 && session.draft !== "chest"; k++) session.choose(0);
    expect(session.draft).toBe("chest");
    expect(session.offers.every((o) => o.kind === "weapon" || o.kind === "passive")).toBe(true);
    session.choose(0);
    expect(session.state).toBe("playing");
  });

  it("a chest raises one to three of the hero's own skills, all of them at once", () => {
    const { session, hero } = makeSession();
    const { loadout } = session;
    for (const id of ["haste", "vigor", "learning"] as const) loadout.passives.set(id, 1);
    const sizes = new Set<number>();
    for (let seed = 0; seed < 200; seed++) {
      const gains = loadout.rollOffers(seededRng(seed), "chest");
      sizes.add(gains.length);
      expect(gains.every(isRaise)).toBe(true);
      expect(new Set(gains.map(offerKey)).size).toBe(gains.length);
    }
    expect([...sizes].toSorted((a, b) => a - b)).toEqual([1, 2, 3]);

    const levels = () =>
      [...loadout.weapons.values(), ...loadout.passives.values()].reduce((a, b) => a + b, 0);
    const open = () => {
      session.chests.drop(hero.position.x, hero.position.z);
      session.update(1 / 60, STILL);
    };
    open();
    let most = 0;
    for (let k = 0; k < 40 && session.draft === "chest"; k++) {
      expect([session.canReroll, session.canBanish(0)]).toEqual([false, false]);
      const before = levels();
      const gains = session.offers.length;
      session.choose(gains - 1);
      expect(levels()).toBe(before + gains);
      most = Math.max(most, gains);
      open();
    }
    expect(most).toBeGreaterThan(1);
    // Nothing of the hero's is left to raise: a draft like a level-up's, with something new.
    expect(session.draft).toBe("upgrade");
    expect(session.offers.some(isRaise)).toBe(false);
  });

  describe("將星 (what the mini-boss leaves behind)", () => {
    it("raises the soldier chosen by a star, and that soldier alone", () => {
      const { session, cues, pickUp } = fallenMiniBoss(2);
      pickUp();
      expect(session.draft).toBe("promote");
      expect(session.offers).toEqual([{ kind: "promote", id: "footman", from: 2, star: 3 }]);
      expect(session.canReroll).toBe(false);
      cues.clear();
      session.choose(0);
      expect(session.army.list.map((s) => `${s.type}${s.star}`)).toEqual(["footman3"]);
      expect(cues.count("promote")).toBe(1);
      expect(cues.count("merge")).toBe(0);
      expect(session.state).toBe("playing");
      expect(session.relics.count).toBe(0);
    });

    it("gives a chest's upgrades when nobody can rise", () => {
      const { session, pickUp } = fallenMiniBoss(8);
      expect(session.loadout.roster.promotions()).toEqual([]);
      pickUp();
      expect(session.state).toBe("levelup");
      expect(session.draft).toBe("chest");
      expect(session.offers.every((o) => o.kind === "weapon" || o.kind === "passive")).toBe(true);
    });

    it("comes from the mini-boss, never from elites or the stage's master", () => {
      const { session, swarm } = makeSession();
      session.update(1 / 60, STILL);
      swarm.damage(swarm.spawnAt(3, 0, 5, ENEMY_INDEX.boneGolem), 10, 0, 0);
      expect(session.relics.count).toBe(0);
      swarm.damage(swarm.spawnAt(3, 0, 5, ENEMY_INDEX[STAGES.graveyard.finalBoss]), 10, 0, 0);
      expect(session.relics.count).toBe(0);
    });

    it("every stage has a mini-boss to earn it from before its master comes", () => {
      for (const stage of Object.values(STAGES)) {
        const before = stage.events.filter((e) => isBoss(e) && e.at < stage.bossAt);
        expect({ stage: stage.name, before: before.length }).toEqual({ stage: stage.name, before: 1 });
      }
    });

    it("falls from the sky once in every run, a walk away, whatever the hero has beaten", () => {
      const { session, hero } = makeSession();
      play(session, 1);
      session.elapsed = STAR_FALL.at - 0.5;
      expect(session.relics.count).toBe(0);
      session.update(1, STILL);
      expect(session.relics.count).toBe(1);
      expect(session.announcement).toBe(STAR_FALL.announce);
      const far = Math.hypot(session.relics.x(0) - hero.position.x, session.relics.z(0) - hero.position.z);
      expect(far).toBeGreaterThan(STAR_FALL.near - 0.5);
      expect(far).toBeLessThan(STAR_FALL.far + 0.5);
      session.update(1, STILL);
      expect(session.relics.count).toBe(1);
    });

    it("falls before the stage's master comes", () => {
      for (const stage of Object.values(STAGES)) expect(STAR_FALL.at).toBeLessThan(stage.bossAt - 60);
    });

    it("is gone with the run it fell in", () => {
      const { session } = fallenMiniBoss(0);
      session.restart();
      expect(session.relics.count).toBe(0);
    });
  });

  it("a mourner leaves a fog that slows the hero", () => {
    const { session, swarm, hero } = makeSession();
    const i = swarm.spawnAt(1, 0, 10, ENEMY_INDEX.mourner);
    swarm.damage(i, 99, 0, 0);
    session.update(1 / 60, STILL);
    session.update(1 / 60, STILL);
    expect(hero.slowMul).toBe(ENEMIES.mourner.deathFog.slow);
  });

  it("a censer bearer leaves burning ground that sets the hero on fire", () => {
    const { session, swarm, hero } = makeSession();
    const i = swarm.spawnAt(1, 0, 10, ENEMY_INDEX.censerBearer);
    swarm.damage(i, 99, 0, 0);
    session.update(1 / 60, STILL);
    session.update(1 / 60, STILL);
    expect(hero.burnStacks).toBeGreaterThan(0);
    expect(hero.slowMul).toBe(1);
  });

  it("an imp's touch sets the hero on fire, but not again at once", () => {
    const { session, swarm, hero } = makeSession();
    const i = swarm.spawnAt(0.8, 0, 1e6, ENEMY_INDEX.imp);
    swarm.root(i, 1e9);
    play(session, 0.2);
    expect(hero.burnStacks).toBe(1);
    play(session, 0.6);
    expect(hero.burnStacks).toBe(1);
  });

  it("a skeleton's touch hurts but never burns", () => {
    const { session, swarm, hero } = makeSession();
    const i = swarm.spawnAt(0.8, 0, 1e6, ENEMY_INDEX.skeleton);
    swarm.root(i, 1e9);
    play(session, 1);
    expect(hero.hp).toBeLessThan(hero.maxHp);
    expect(hero.burnStacks).toBe(0);
  });

  it("the stage's events arrive on time and the boss gets a health bar", () => {
    const { session } = makeSession();
    expect(session.bossBar()).toBeNull();
    session.elapsed = session.stage.events[0].at - 0.01;
    session.update(1 / 30, STILL);
    const bar = session.bossBar();
    expect(bar?.name).toBe(ENEMIES[session.stage.events[0].enemy].name);
    expect(session.announcement).toBe(session.stage.events[0].announce);
  });

  it("lists every elite and boss alive for the off-screen pointers, bosses first", () => {
    const { session } = makeSession();
    expect(session.threats()).toEqual([]);
    const boss = session.stage.events.find(isBoss);
    const elite = session.stage.events.find((e) => !isBoss(e));
    if (!boss || !elite) throw new Error("the stage needs an elite and a boss");
    session.elapsed = elite.at - 0.01;
    session.update(1 / 30, STILL);
    session.elapsed = boss.at - 0.01;
    session.update(1 / 30, STILL);
    const threats = session.threats();
    expect(threats.length).toBeGreaterThanOrEqual(2);
    expect(threats[0]).toMatchObject({ name: ENEMIES[boss.enemy].name, boss: true });
    expect(threats.some((t) => !t.boss && t.name === ENEMIES[elite.enemy].name)).toBe(true);
  });

  it("in endless mode the Lich King's fall does not end the run, and the timer turns to the next boss", () => {
    const { session, swarm } = makeSession();
    session.restart(NO_BOOSTS, "commander", "graveyard", true);
    expect(swarm.summonCap).toBe(BALANCE.spawn.maxAlive);
    expect(session.countdownLabel).toBe(session.stage.countdown);
    const i = swarm.spawnAt(6, 0, 10, ENEMY_INDEX.lichKing);
    swarm.damage(i, 99, 0, 0);
    session.update(1 / 60, STILL);
    expect(session.state).toBe("playing");
    expect(session.announcement).toContain(session.stage.victory);
    session.elapsed = session.stage.bossAt + 1;
    expect(session.countdownLabel).toBe("下一個首領");
    expect(session.bossIn).toBeGreaterThan(0);
    expect(session.report()).toMatchObject({ endless: true, won: false, bosses: 1 });
    session.restart(NO_BOOSTS, "commander", "graveyard", false);
    expect(session.endless).toBe(false);
    expect(swarm.summonCap).toBe(Infinity);
  });

  it("in endless mode a corruption draft comes every ten minutes; curses taken count and act", () => {
    const { session, swarm, hero } = makeSession();
    const corrupt = (n: number) => {
      session.elapsed = CORRUPTION.every * n - 0.001;
      session.update(1 / 60, STILL);
    };
    session.restart(NO_BOOSTS, "commander", "graveyard", true);
    corrupt(1);
    expect(session.state).toBe("levelup");
    expect(session.draft).toBe("corrupt");
    expect(session.offers).toHaveLength(CORRUPTION.choices + 1);
    expect(session.offers.at(-1)).toEqual({ kind: "refuse" });
    expect(session.canReroll).toBe(false);
    session.offers = [{ kind: "curse", id: "wither" }, { kind: "refuse" }];
    session.choose(0);
    expect(session.state).toBe("playing");
    expect(session.announcement).toContain("枯竭詛咒");
    expect(hero.healMul).toBe(0.5);
    hero.hp = 50;
    hero.heal(10);
    expect(hero.hp).toBe(55);

    corrupt(2);
    session.offers = [{ kind: "curse", id: "frenzy" }, { kind: "refuse" }];
    session.choose(0);
    expect(swarm.speedMul).toBeCloseTo(1.12);
    corrupt(3);
    expect(session.offers.some((o) => o.kind === "curse" && session.curses.includes(o.id))).toBe(false);
    session.choose(session.offers.length - 1);
    expect(session.curses).toEqual(["wither", "frenzy"]);
    expect(session.report().curses).toBe(2);

    session.restart(NO_BOOSTS, "commander", "graveyard", true);
    expect(session.curses).toEqual([]);
    expect(swarm.speedMul).toBe(1);
    expect(hero.healMul).toBe(1);
    session.restart(NO_BOOSTS, "commander", "graveyard", false);
    corrupt(1);
    expect(session.state).toBe("playing");
  });

  it("a banner rank holds in endless mode as well, and the fall of the stage's master passes it", () => {
    const { session, swarm, hero } = makeSession();
    const mode = { rank: 2, daily: null };
    session.restart(NO_BOOSTS, "commander", "graveyard", true, mode);
    session.elapsed = 1200;
    session.update(1 / 60, STILL);
    expect(hero.hurtMul).toBeCloseTo(HURT * endlessHurtMul(session.elapsed) * rankEffects(2).hurtMul);

    session.restart(NO_BOOSTS, "commander", "graveyard", true, mode);
    expect(session.report()).toMatchObject({ endless: true, rank: 2, fieldTaken: false });
    const said = new Set<string>();
    swarm.damage(swarm.spawnAt(6, 0, 10, ENEMY_INDEX.lichKing), 99, 0, 0);
    for (let step = 0; step < 600; step++) {
      session.update(1 / 60, STILL);
      said.add(session.announcement);
    }
    expect(session.report()).toMatchObject({ won: false, fieldTaken: true });
    expect(said).toContain("戰旗二階通過！");
  });

  it("in endless mode blows on the hero grow past ten minutes; a normal run never changes them", () => {
    const { session, hero } = makeSession();
    session.restart(NO_BOOSTS, "commander", "graveyard", true);
    session.elapsed = 1200;
    session.update(1 / 60, STILL);
    expect(hero.hurtMul).toBeCloseTo(HURT * endlessHurtMul(session.elapsed));
    const hp = hero.hp;
    hero.takeDamage(10, 1e6);
    expect(hp - hero.hp).toBeCloseTo(10 * hero.hurtMul - hero.armor, 0);

    session.restart(NO_BOOSTS, "commander", "graveyard", false);
    session.elapsed = 1200;
    session.update(1 / 60, STILL);
    expect(hero.hurtMul).toBe(HURT);
  });

  it("felling the Lich King wins the run and clears the field", () => {
    const { session, swarm } = makeSession();
    const i = swarm.spawnAt(6, 0, 10, ENEMY_INDEX.lichKing);
    swarm.spawnAt(-6, 0, 10, ENEMY_INDEX.deathKnight);
    swarm.spawnAt(0, 6, 10);
    swarm.damage(i, 99, 0, 0);
    session.update(1 / 60, STILL);
    expect(session.state).toBe("won");
    // Everything left standing falls with it.
    expect(swarm.alive).toBe(0);
  });

  it("plays the stage it is restarted on: its timeline, HP, lava and final boss", () => {
    const { session, swarm } = makeSession();
    expect(session.stage.name).toBe(STAGES.graveyard.name);
    expect(session.eruptions.def).toBeNull();

    session.restart(NO_BOOSTS, session.heroId, "abyss");
    expect(session.stage.name).toBe(STAGES.abyss.name);
    expect(session.eruptions.def).toBe(STAGES.abyss.eruptions);
    play(session, 2);
    let i = 0;
    while (!swarm.isAlive(i)) i++;
    const id = ENEMY_IDS[swarm.kind[i]];
    expect(Object.keys(STAGES.abyss.waves[0].weights)).toContain(id);
    expect(swarm.maxHp[i]).toBeCloseTo(
      enemyHpAt(session.elapsed) * STAGES.abyss.hpMul * ENEMIES[id].hpMul,
      0,
    );

    // The Lich King is no final boss here; the Ash Duke is.
    swarm.damage(swarm.spawnAt(6, 0, 10, ENEMY_INDEX.lichKing), 99, 0, 0);
    session.update(1 / 60, STILL);
    expect(session.state).toBe("playing");
    swarm.damage(swarm.spawnAt(6, 0, 10, ENEMY_INDEX.ashDuke), 99, 0, 0);
    session.update(1 / 60, STILL);
    expect(session.state).toBe("won");
    expect(session.announcement).toBe(STAGES.abyss.victory);
    expect(session.report().stage).toBe("abyss");

    // A plain restart keeps the stage.
    session.restart();
    expect(session.stageId).toBe("abyss");
  });

  describe("cues", () => {
    it("reports kills by rank: the crowd, elites, bosses (both of those drop chests)", () => {
      const { session, swarm, cues } = makeCuedSession();
      swarm.damage(swarm.spawnAt(3, 0, 5, 0), 10, 0, 0);
      swarm.damage(swarm.spawnAt(-3, 0, 5, ENEMY_INDEX.boneGolem), 10, 0, 0);
      swarm.damage(swarm.spawnAt(0, 3, 5, ENEMY_INDEX.deathKnight), 10, 0, 0);
      session.update(1 / 60, STILL);
      expect([cues.count("enemyDeath"), cues.count("eliteDeath")]).toEqual([1, 1]);
      // The mini-boss yields (降將); the stage's master does not.
      expect([cues.count("generalKneel"), cues.count("bossDeath")]).toEqual([1, 0]);
      expect(cues.count("chestDrop")).toBe(2);
      swarm.damage(swarm.spawnAt(0, -3, 5, ENEMY_INDEX.lichKing), 10, 0, 0);
      expect([cues.count("generalKneel"), cues.count("bossDeath")]).toEqual([1, 1]);
    });

    it("reports hits on elites with their uid, for damage numbers", () => {
      const { swarm, cues } = makeCuedSession();
      const i = swarm.spawnAt(3, 0, 1000, ENEMY_INDEX.boneGolem);
      swarm.damage(i, 25, 0, 0);
      swarm.damage(swarm.spawnAt(-3, 0, 1000, 0), 25, 0, 0);
      expect(cues.list.filter((c) => c.name === "bigHit")).toEqual([
        { name: "bigHit", x: swarm.x[i], z: swarm.z[i], size: swarm.uid[i], value: 25 },
      ]);
    });

    it("reports the hero's hurt, level-ups and gem pickups", () => {
      const { session, hero, swarm, gems, cues } = makeCuedSession();
      place(swarm, swarm.spawn(0, 0, 1e6), 0.8, 0);
      gems.drop(0.5, 0, xpToNext(1));
      session.update(1 / 60, STILL);
      expect(cues.list.find((c) => c.name === "heroHurt")?.value).toBeCloseTo(
        ENEMIES.skeleton.contactDamage * HURT,
      );
      expect(cues.count("gemPickup")).toBe(1);
      expect(cues.count("levelUp")).toBe(1);
      expect(hero.alive).toBe(true);
    });

    it("reports the weapons as they fire", () => {
      const { session, swarm, cues } = makeCuedSession();
      place(swarm, swarm.spawn(0, 0, 1e6), 1.5, 0);
      for (let k = 0; k < 120; k++) session.update(1 / 60, STILL);
      expect(cues.count("whirl")).toBeGreaterThan(0);
    });
  });
});

/** A session whose RNG never rolls a lucky drop, so soul crystals come only from elites and pity. */
function makeUnluckySession() {
  // Room for every corpse of the pity tests: they stay in the pool until the swarm next updates.
  const { swarm, time } = makeSwarm({ capacity: 1200 });
  const hero = makeHero();
  const cues = new CueLog();
  const session = new Session({
    hero,
    army: makeArmy(),
    swarm,
    gems: makeGems(),
    time,
    cues,
    rng: () => 0.99,
  });
  return { session, hero, swarm, cues };
}

/** What the level-ups of a run set out with `boosts` offer, one after the other. */
function draftsToLevel(top: number, boosts: RunBoosts): string[] {
  const { session, gems } = makeSession();
  session.restart(boosts, "paladin");
  while (session.state === "levelup") session.choose(0);
  const drafts: string[] = [];
  for (let level = 2; level <= top; level++) {
    for (let k = 0; k < xpToNext(session.xp.level); k++) gems.drop(0.5, 0, 1);
    session.update(1 / 60, STILL);
    expect(session.xp.level).toBe(level);
    expect(session.state).toBe("levelup");
    drafts.push(session.draft);
    session.choose(0);
  }
  return drafts;
}

/** Kill a crowd enemy on the spot (as if a weapon had). */
function killOne(swarm: ReturnType<typeof makeSwarm>["swarm"], x = 20, z = 0): void {
  const i = swarm.spawnAt(x, z, 1, 0);
  swarm.damage(i, 99, 0, 0);
}

describe("weapon evolution", () => {
  it("drops no soul crystals while no weapon is at its max level", () => {
    const { session, swarm } = makeUnluckySession();
    for (let k = 0; k < SOUL.pity + 5; k++) killOne(swarm);
    const elite = swarm.spawnAt(20, 0, 10, ENEMY_INDEX.boneGolem);
    swarm.damage(elite, 99, 0, 0);
    expect(session.crystals.count).toBe(0);
  });

  it("drops a crystal for a max-level weapon from an elite at once, and from the crowd by pity", () => {
    const { session, swarm } = makeUnluckySession();
    session.loadout.weapons.set("whirl", 5);
    const elite = swarm.spawnAt(20, 0, 10, ENEMY_INDEX.boneGolem);
    swarm.damage(elite, 99, 0, 0);
    expect(session.crystals.count).toBe(1);
    expect(session.crystals.has("whirl")).toBe(true);

    // One crystal per weapon on the way: no second whirl crystal while the first lies there.
    for (let k = 0; k < SOUL.pity + 5; k++) killOne(swarm);
    expect(session.crystals.count).toBe(1);

    // A second weapon maxes out: the crowd's pity drop goes to it.
    session.loadout.weapons.set("frost", 5);
    for (let k = 0; k < SOUL.pity - 1; k++) killOne(swarm);
    expect(session.crystals.count).toBe(1);
    killOne(swarm);
    expect(session.crystals.has("frost")).toBe(true);
  });

  it("picking up a crystal offers the weapon's three forms; choosing one swaps the weapon for good", () => {
    const { session, swarm, hero, cues } = makeUnluckySession();
    session.loadout.weapons.set("whirl", 5);
    const elite = swarm.spawnAt(1.5, 0, 10, ENEMY_INDEX.boneGolem);
    swarm.damage(elite, 99, 0, 0);
    // Skip the elite's own drafts (its XP and chest) until the evolution comes up.
    for (let k = 0; k < 120 && session.draft !== "evolve"; k++) {
      if (session.state === "levelup") session.choose(0);
      else session.update(1 / 60, STILL);
    }
    expect(session.draft).toBe("evolve");
    expect(session.evolving).toBe("whirl");
    expect(session.offers).toEqual(formsOf("whirl").map((form) => ({ kind: "evolve", id: "whirl", form })));
    expect(cues.count("soulPickup")).toBe(1);

    session.choose(1);
    expect(session.evolvedForm("whirl")).toBe("rendingWave");
    expect(cues.count("evolve")).toBe(1);
    expect(session.loadout.evolvable()).toEqual([]);
    // An evolved weapon is never offered again.
    expect(session.loadout.upgradeCandidates().some((o) => o.kind === "weapon" && o.id === "whirl")).toBe(
      false,
    );

    // The new form fights: its waves fly out past the old whirl's reach.
    while (session.state === "levelup") session.choose(0);
    const far = swarm.spawnAt(hero.position.x + 7, hero.position.z, 1000, 0);
    const uid = swarm.uid[far];
    for (let k = 0; k < 90; k++) session.update(1 / 60, STILL);
    const now = swarm.indexOf(uid);
    expect(now >= 0 ? swarm.hp[now] : 0).toBeLessThan(1000);
  });

  it("a restart forgets evolutions and crystals", () => {
    const { session, swarm } = makeUnluckySession();
    session.loadout.weapons.set("whirl", 5);
    const elite = swarm.spawnAt(20, 0, 10, ENEMY_INDEX.boneGolem);
    swarm.damage(elite, 99, 0, 0);
    session.loadout.evolved.set("frost", "shatter");
    session.restart();
    expect(session.crystals.count).toBe(0);
    expect(session.loadout.evolved.size).toBe(0);
  });
});

describe("camp boosts and draft tools", () => {
  const BOOSTS = { ...NO_BOOSTS, heroHpMul: 1.2, pickupMul: 1.3, rerolls: 2, banishes: 1, recruitChoices: 1 };

  /** A session sitting on an open upgrade draft. */
  function onDraft(boosts = BOOSTS) {
    const made = makeSession();
    made.session.restart(boosts);
    for (let k = 0; k < xpToNext(1); k++) made.gems.drop(0.5, 0, 1);
    made.session.update(1 / 60, STILL);
    expect(made.session.state).toBe("levelup");
    return made;
  }

  it("a restart applies the camp's boosts, and keeps them for the next restart", () => {
    const { session, hero } = makeSession();
    session.restart(BOOSTS);
    expect(hero.maxHp).toBe(Math.round(BALANCE.hero.maxHp * 1.2));
    expect(hero.hp).toBe(hero.maxHp);
    expect(session.pickupRadius).toBeCloseTo(BALANCE.hero.pickupRadius * 1.3);
    // The camp's herald and the commander's own trait each add one.
    expect(session.loadout.recruitDraftSize).toBe(ARMY.recruitDraftSize + 2);
    expect([session.rerolls, session.banishes]).toEqual([2, 1]);

    session.rerolls = 0;
    session.restart();
    expect(session.rerolls).toBe(2);
    expect(hero.maxHp).toBe(Math.round(BALANCE.hero.maxHp * 1.2));
  });

  it("the camp's forge and muster carry over to the soldiers", () => {
    const { session } = makeSession();
    const setUpgrades = vi.spyOn(session.army, "setUpgrades");
    session.restart({ ...NO_BOOSTS, soldierHpMul: 1.4, soldierDamageMul: 1.3 });
    expect(setUpgrades).toHaveBeenLastCalledWith({
      hpMul: 1.4,
      damageMul: 1.3,
      respawnMul: 1,
      brace: false,
      drill: false,
      medic: false,
      attackSpeedMul: 1,
      horn: false,
    });
  });

  it("a reroll deals the draft again and spends one reroll", () => {
    const { session } = onDraft();
    const before = session.offers;
    expect(session.reroll()).toBe(true);
    expect(session.offers).not.toBe(before);
    expect(session.offers.length).toBe(before.length);
    expect(session.rerolls).toBe(1);
    session.reroll();
    expect(session.canReroll).toBe(false);
    expect(session.reroll()).toBe(false);
  });

  it("a banished card never comes back this run, and a restart forgets it", () => {
    const { session } = onDraft({ ...BOOSTS, banishes: 1, rerolls: 50 });
    const gone = offerKey(session.offers[0])!;
    expect(session.banish(0)).toBe(true);
    expect(session.banishes).toBe(0);
    expect(session.canBanish(0)).toBe(false);
    for (let k = 0; k < 50; k++) {
      session.reroll();
      expect(session.offers.map(offerKey)).not.toContain(gone);
    }
    session.restart();
    expect(session.loadout.banished.size).toBe(0);
  });

  it("the camp's opening drafts come before the first enemy: soldiers, then skills, all new", () => {
    const { session, swarm } = makeSession();
    session.restart(
      {
        ...NO_BOOSTS,
        startSoldierPicks: 1,
        startSoldierChoices: 4,
        startSkillPicks: 2,
        startSkillChoices: 3,
      },
      "commander",
    );
    expect(session.state).toBe("levelup");
    expect(session.draft).toBe("startSoldier");
    expect(session.offers).toHaveLength(4);
    expect(session.offers.every((o) => o.kind === "recruit")).toBe(true);
    session.choose(0);
    // The commander's own footman stays; the pick joins it.
    expect(session.loadout.roster.size).toBe(2);
    for (let k = 0; k < 2; k++) {
      expect(session.draft).toBe("startSkill");
      expect(session.offers).toHaveLength(3);
      for (const o of session.offers) {
        expect(o.kind === "weapon" || o.kind === "passive").toBe(true);
        expect("level" in o && o.level).toBe(1);
      }
      session.choose(0);
    }
    expect(session.state).toBe("playing");
    expect(session.loadout.weapons.size + session.loadout.passives.size).toBe(3);
    expect(swarm.alive).toBe(0);
    expect(session.elapsed).toBe(0);
  });

  it("the opening picks are extra: every upgrade and recruit draft of the run still comes", () => {
    const opened = { startSoldierPicks: 1, startSoldierChoices: 4, startSkillPicks: 1, startSkillChoices: 4 };
    const drafts = draftsToLevel(8, NO_BOOSTS);
    expect(drafts).toContain("upgrade");
    expect(drafts).toContain("recruit");
    expect(draftsToLevel(8, { ...NO_BOOSTS, ...opened })).toEqual(drafts);
  });

  it("without tools there is nothing to reroll or banish", () => {
    const { session } = onDraft(NO_BOOSTS);
    expect(session.canReroll).toBe(false);
    expect(session.canBanish(0)).toBe(false);
  });

  it("reports the run once when it ends, with what it met", () => {
    const { session, swarm } = makeSession();
    const reports: RunReport[] = [];
    session.onEnd = (r) => reports.push(r);
    swarm.damage(swarm.spawnAt(-3, 0, 5, ENEMY_INDEX.boneGolem), 10, 0, 0);
    swarm.damage(swarm.spawnAt(0, 3, 5, ENEMY_INDEX.deathKnight), 10, 0, 0);
    swarm.damage(swarm.spawnAt(6, 0, 10, ENEMY_INDEX.lichKing), 99, 0, 0);
    session.update(1 / 60, STILL);
    session.update(1 / 60, STILL);
    expect(session.state).toBe("won");
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ won: true, retreated: false, elites: 1, bosses: 2, kills: 3 });
  });

  it("a retreat ends the run as a loss", () => {
    const { session } = makeSession();
    const reports: RunReport[] = [];
    session.onEnd = (r) => reports.push(r);
    play(session, 5);
    expect(session.hasRetreated).toBe(false);
    session.retreat();
    expect(session.state).toBe("dead");
    expect(session.hasRetreated).toBe(true);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ won: false, retreated: true });
    expect(reports[0].enemies.length).toBeGreaterThan(0);
    session.retreat();
    expect(reports).toHaveLength(1);
  });
});

describe("heroes", () => {
  it("each hero starts with its own weapon, stats and emblem", () => {
    const { session, hero } = makeSession();
    for (const id of HERO_IDS) {
      const def = HEROES[id];
      session.restart(NO_BOOSTS, id);
      expect([...session.weaponLevels()]).toEqual([[def.weapon, 1]]);
      expect(hero.maxHp).toBe(def.maxHp);
      expect(hero.speed).toBe(def.speed);
      // The emblem counts as one soldier, plus the soldier a hero may start with.
      const start = "startSoldier" in def ? session.loadout.roster.factionCount(def.emblem) : 0;
      expect(session.army.synergyCount(def.emblem)).toBe(1 + start);
      expect(session.report().hero).toBe(id);
    }
  });

  it("a hero's own weapon is never offered to another hero", () => {
    const { session } = makeSession();
    session.restart(NO_BOOSTS, "commander");
    for (let k = 0; k < 30; k++) {
      const ids = session.loadout.rollOffers(seededRng(k), "upgrade").map((o) => ("id" in o ? o.id : ""));
      expect(ids).not.toContain("gale");
      expect(ids).not.toContain("quake");
    }
    session.restart(NO_BOOSTS, "blademaster");
    const offered = new Set<string>();
    for (let k = 0; k < 30; k++) {
      for (const o of session.loadout.rollOffers(seededRng(k), "upgrade")) if ("id" in o) offered.add(o.id);
    }
    expect(offered).toContain("gale");
    expect(offered).not.toContain("quake");
  });

  it("only the commander gets the extra recruit choice", () => {
    const { session } = makeSession();
    session.restart(NO_BOOSTS, "commander");
    expect(session.loadout.recruitDraftSize).toBe(ARMY.recruitDraftSize + 1);
    session.restart(NO_BOOSTS, "paladin");
    expect(session.loadout.recruitDraftSize).toBe(ARMY.recruitDraftSize);
  });

  it("the blademaster goes into a frenzy every so many kills", () => {
    const { session, hero, swarm } = makeCuedSession();
    session.restart(NO_BOOSTS, "blademaster");
    const frenzy = HEROES.blademaster.frenzy;
    for (let k = 0; k < frenzy.every; k++) swarm.damage(swarm.spawnAt(8, 0, 1, 0), 5, 0, 0);
    session.update(1 / 60, STILL);
    expect(session.frenzyLeft).toBeGreaterThan(frenzy.seconds - 0.1);
    session.update(1 / 60, STILL);
    expect(hero.speedMul).toBeCloseTo(frenzy.speedMul);
  });

  it("the thane shrugs off half of a slow and some of every hit", () => {
    const { session, hero } = makeSession();
    session.restart(NO_BOOSTS, "thane");
    expect(hero.armor).toBe(HEROES.thane.steadfast.armor);
    session.hazards.zone(session.time, 10, 0.5, { shape: "circle", x: 0, z: 0, radius: 3, color: 0 });
    session.update(1 / 60, STILL);
    session.update(1 / 60, STILL);
    expect(hero.slowMul).toBeCloseTo(0.75);
  });

  it("the paladin's aura softens blows on soldiers near the hero only", () => {
    const { session } = makeSession();
    session.restart(NO_BOOSTS, "paladin");
    expect(session.army.heroGuard).toEqual(HEROES.paladin.guard);
    session.restart(NO_BOOSTS, "commander");
    expect(session.army.heroGuard).toBeNull();
  });
});
