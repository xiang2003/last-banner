import { describe, expect, it } from "vitest";
import { enemyHpAt } from "../../content/balance";
import { ENEMIES, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import { CREEDS, GENERAL, GENERAL_IDS, GENERALS, isGeneral, type GeneralId } from "../../content/generals";
import { STAGE_IDS, STAGES } from "../../content/stages";
import { stageEnemies } from "../../content/stageEnemies";
import { place } from "../../test-support/fixtures";
import { DT, goIn, makeRun, rise, step, STILL, wait, type Run } from "../../test-support/towerRun";
import { Bot } from "../Bot";

/** An empty field: nobody comes, and the hero has neither weapons nor soldiers. */
function field(stage: Parameters<typeof makeRun>[0] = "graveyard"): Run {
  const run = makeRun(stage, false);
  const { session } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  run.gems.drop = () => undefined;
  step(run);
  run.swarm.clear();
  run.cues.clear();
  return run;
}

/** An enemy at (x, z) of the hero, rooted there unless `free`. */
function enemy(
  run: Run,
  x: number,
  z: number,
  { hp = 1e6, free = false, kind = "skeleton" as EnemyId } = {},
): number {
  const { swarm, hero } = run;
  const i = swarm.spawnAt(0, 0, hp, ENEMY_INDEX[kind]);
  place(swarm, i, hero.position.x + x, hero.position.z + z);
  if (!free) swarm.root(i, 1e9);
  return i;
}

/** A mini-boss falls at (x, z) of the hero. */
function fell(run: Run, id: EnemyId = "deathKnight", x = 6, z = 0): void {
  run.swarm.damage(enemy(run, x, z, { hp: 5, kind: id }), 10, 0, 0);
}

/** `id` serves, on his feet, with nobody else around. */
function serving(id: GeneralId): Run {
  const run = field();
  fell(run, id, 1, 0);
  wait(run, GENERAL.kneels + GENERAL.pledge + GENERAL.rises + 0.2);
  expect(run.session.generals).toMatchObject({ id, phase: "serving" });
  run.swarm.clear();
  run.cues.clear();
  return run;
}

/** He strikes his great move next. */
function great(run: Run): void {
  run.session.generals["blows"] = GENERAL.great - 1;
}

/** How many enemies are alive. */
function alive({ swarm }: Run): number {
  let n = 0;
  for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i)) n++;
  return n;
}

const lost = (run: Run, i: number) => run.swarm.maxHp[i] - run.swarm.hp[i];
const allLost = (run: Run, who: number[]) => who.reduce((n, i) => n + lost(run, i), 0);
const worth = (run: Run) => enemyHpAt(run.session.elapsed);

describe("a beaten mini-boss", () => {
  it("each battlefield has one, and he has a word for its last boss", () => {
    for (const stage of STAGE_IDS) {
      const his = stageEnemies(stage).filter((id) => isGeneral(id));
      expect({ stage, his: his.length }).toEqual({ stage, his: 1 });
      expect(GENERALS[his[0] as GeneralId].lord).toBe(STAGES[stage].finalBoss);
    }
    for (const id of GENERAL_IDS) expect(ENEMIES[id]).toMatchObject({ boss: true });
  });

  it("goes down on his knee with his treasure beside him; the crowd keeps back", () => {
    const run = field();
    const { session, swarm, hero } = run;
    const near = enemy(run, 7, 0, { free: true });
    step(run);
    fell(run);
    const { offer } = session.generals;
    expect(offer).toMatchObject({ id: "deathKnight", x: hero.position.x + 6 });
    expect(alive(run)).toBe(1);
    expect(session.kills).toBe(1);
    // Nothing blows up over one who is still there.
    expect(run.cues.count("bossDeath")).toBe(0);
    expect(run.cues.count("generalKneel")).toBe(1);
    // 將星 falls all the same.
    expect(session.relics.count).toBeGreaterThan(0);
    expect(session.chests.count).toBe(1);
    // To either side of him, not at his feet: whoever picks something up does not take him by mistake.
    const { chests, relics } = session;
    const [left, right] = [chests.z(0) - offer!.z, relics.z(0) - offer!.z];
    expect(Math.abs(left)).toBeCloseTo(GENERAL.aside, 3);
    expect(right).toBeCloseTo(-left, 3);
    const before = swarm.x[near];
    wait(run, 1.5);
    expect(swarm.x[near]).toBeGreaterThan(before);
  });

  it("whoever stands by him for a moment has him, and not the treasure", () => {
    const run = field();
    const { session } = run;
    fell(run, "deathKnight", 1, 0);
    wait(run, GENERAL.kneels + GENERAL.pledge * 0.6);
    expect(session.generals.offer?.pledge).toBeGreaterThan(0.3);
    expect(session.generals.id).toBeNull();
    wait(run, GENERAL.pledge * 0.6);
    expect(session.generals).toMatchObject({ id: "deathKnight", phase: "rising", offer: null });
    expect(session.chests.count).toBe(0);
    wait(run, GENERAL.rises + DT);
    expect(session.generals.phase).toBe("serving");
    expect(run.cues.count("generalJoin")).toBe(1);
    expect(session.report().generals).toEqual(["deathKnight"]);
  });

  it("whoever takes the treasure has it, and not him", () => {
    const run = field();
    const { session, hero } = run;
    fell(run);
    wait(run, GENERAL.kneels + DT);
    hero.position.set(session.chests.x(0), 0, session.chests.z(0));
    wait(run, 0.2);
    expect(session.generals).toMatchObject({ id: null, offer: null });
    expect(run.cues.count("generalGone")).toBe(1);
    expect(session.report().generals).toEqual([]);
  });

  it("unanswered he goes his way, and leaves the treasure", () => {
    const run = field();
    fell(run);
    wait(run, GENERAL.kneels + GENERAL.waits + 0.2);
    expect(run.session.generals).toMatchObject({ id: null, offer: null });
    expect(run.session.chests.count).toBe(1);
  });

  it("no last boss kneels, no shade, and nobody in 通天塔", () => {
    const run = field();
    const { session } = run;
    fell(run, "lichKing");
    expect(session.generals.offer).toBeNull();
    const other = field();
    const i = enemy(other, 5, 0, { hp: 5, kind: "deathKnight" });
    other.swarm.shade[i] = 1;
    other.swarm.damage(i, 10, 0, 0);
    expect(other.session.generals.offer).toBeNull();
    expect(alive(run)).toBe(0);
    const tower = makeRun("citadel", true);
    rise(tower);
    goIn(tower);
    expect(tower.session.generals.fell("ogreMercenary", 0, 0)).toBe(false);
  });
});

describe("in service", () => {
  it("he goes to whoever is near the hero and strikes them down, and it is counted as his", () => {
    const run = serving("deathKnight");
    const { session } = run;
    const { generals } = session;
    const i = enemy(run, 6, 2);
    const away = () => Math.hypot(generals.x - run.swarm.x[i], generals.z - run.swarm.z[i]);
    let nearest = away();
    for (let t = 0; t < 2.5; t += DT) {
      step(run);
      nearest = Math.min(nearest, away());
    }
    expect(lost(run, i)).toBeGreaterThan(worth(run));
    expect(nearest).toBeLessThan(3.2);
    expect(session.meter.list("general")[0]).toMatchObject({ id: "deathKnight" });
    expect(session.meter.list("general")[0].damage).toBeCloseTo(lost(run, i), 0);
  });

  it("he keeps up with the hero, and never goes far from them", () => {
    const run = serving("avenger");
    enemy(run, 8, 0);
    const { hero, session } = run;
    for (let k = 0; k < 150; k++) {
      step(run, { x: -1, z: 0 });
      const d = Math.hypot(session.generals.x - hero.position.x, session.generals.z - hero.position.z);
      expect(d).toBeLessThan(GENERAL.leash + 0.6);
    }
  });

  it.each(GENERAL_IDS)("%s lands his great move", (id) => {
    const run = serving(id);
    const ring = [0, 1, 2, 3, 4, 5].map((k) => enemy(run, 4 + Math.cos(k) * 1.2, Math.sin(k) * 1.2));
    const plain = serving(id);
    const same = [0, 1, 2, 3, 4, 5].map((k) => enemy(plain, 4 + Math.cos(k) * 1.2, Math.sin(k) * 1.2));
    great(run);
    // One blow each: the great one takes more off the group than a sweep.
    wait(run, 1.6);
    wait(plain, 1.6);
    expect(allLost(run, ring)).toBeGreaterThan(allLost(plain, same));
    expect(alive(run)).toBe(6);
  });

  it("strikes harder at the lord he served, and says why", () => {
    const run = serving("deathKnight");
    const { session } = run;
    const told: string[] = [];
    session["generals"]["host"].tell = (text: string) => told.push(text) > 0;
    session.generals.meets("ashDuke", ENEMY_INDEX.ashDuke);
    step(run);
    expect(told).toEqual([]);
    session.generals.meets("lichKing", ENEMY_INDEX.lichKing);
    step(run);
    expect(told).toEqual([`死亡騎士：「${GENERALS.deathKnight.line}」`]);
    const [lord, other] = [enemy(run, 3, 0, { kind: "lichKing" }), enemy(run, 3, 1, { kind: "ashDuke" })];
    session.generals["muster"]();
    session.generals.hit(lord, 1);
    session.generals.hit(other, 1);
    expect(lost(run, lord) / lost(run, other)).toBeCloseTo(GENERAL.grudge, 2);
  });

  it("is beaten down by blows, and up again with less, later every time", () => {
    const run = serving("ogreMercenary");
    const { generals } = run.session;
    const { off } = GENERAL.armour;
    const all = GENERAL.health + off;
    generals.hurt(GENERAL.health * 0.5 + off);
    expect(generals).toMatchObject({ phase: "serving", hp: 0.5 });
    generals.hurt(all);
    expect(generals).toMatchObject({ phase: "down", hp: 0, left: GENERAL.down.first });
    generals.hurt(50);
    wait(run, GENERAL.down.first + DT);
    expect(generals.phase).toBe("serving");
    expect(generals.hp).toBeCloseTo(GENERAL.down.share, 1);
    generals.hurt(all);
    expect(generals.left).toBe(GENERAL.down.first + GENERAL.down.more);
  });

  it("is met by what the enemies lay on the ground, and by the crowd", () => {
    const run = serving("deathKnight");
    const { generals, hazards } = run.session;
    hazards.strike(run.time.value, 0.1, 100, {
      shape: "circle",
      x: generals.x,
      z: generals.z,
      radius: 2,
      color: 0,
    });
    wait(run, 0.2);
    expect(generals.hp).toBeLessThan(0.9);
    const { hp } = generals;
    const ring = [0, 1, 2, 3, 4, 5].map((k) => {
      const i = enemy(run, 0, 0);
      place(run.swarm, i, generals.x + 0.3 * Math.cos(k), generals.z + 0.3 * Math.sin(k));
      return i;
    });
    generals["nextIn"] = 9;
    wait(run, 0.2);
    expect(generals.hp).toBeLessThan(hp);
    // Nobody stands inside him.
    for (const i of ring) {
      const d = Math.hypot(run.swarm.x[i] - generals.x, run.swarm.z[i] - generals.z);
      expect(d).toBeGreaterThan(GENERAL.body);
    }
  });

  it("whoever comes after others is worth more, the same one or another who takes his place", () => {
    const run = serving("deathKnight");
    const { generals } = run.session;
    fell(run, "deathKnight", 1, 0);
    wait(run, GENERAL.kneels + GENERAL.pledge + GENERAL.rises + 0.2);
    expect(generals).toMatchObject({ id: "deathKnight", rank: 2, phase: "serving" });
    fell(run, "avenger", 1, 0);
    wait(run, GENERAL.kneels + GENERAL.pledge + GENERAL.rises + 0.2);
    expect(generals).toMatchObject({ id: "avenger", rank: 3 });
    expect(run.session.report().generals).toEqual(["deathKnight", "avenger"]);
  });

  it("hardly feels the stabs of the crowd", () => {
    const { generals } = serving("avenger").session;
    for (let k = 0; k < 20; k++) generals.hurt(4);
    expect(generals.hp).toBeCloseTo(1 - (80 * GENERAL.armour.least) / GENERAL.health, 5);
    // (As a blow of his old lord's does.)
    generals.hurt(30);
    expect(generals.hp).toBeLessThan(1 - (30 - GENERAL.armour.off) / GENERAL.health);
  });

  it("comes along into 通天塔, and does not outlast the run", () => {
    const run = makeRun("citadel", true);
    const { session } = run;
    session.generals.fell("ogreMercenary", run.hero.position.x + 1, run.hero.position.z);
    wait(run, GENERAL.kneels + GENERAL.pledge + GENERAL.rises + 0.2);
    expect(session.generals.id).toBe("ogreMercenary");
    rise(run);
    goIn(run);
    step(run);
    const d = Math.hypot(session.generals.x - run.hero.position.x, session.generals.z - run.hero.position.z);
    expect(d).toBeLessThan(GENERAL.leash);
    session.restart();
    expect(session.generals).toMatchObject({ id: null, phase: "none", offer: null });
    expect(session.army.recall).toBe(1);
  });
});

describe("what he brings", () => {
  it("亡者聽令: the fallen are back sooner while he stands", () => {
    const run = serving("deathKnight");
    const { army, generals } = run.session;
    step(run);
    const sooner = army.respawnTime(1);
    generals.hurt(1e5);
    step(run);
    expect(sooner / army.respawnTime(1)).toBeCloseTo(CREEDS.deathKnight.recall, 5);
  });

  it("處刑: whoever is nearly beaten is put to death, but no boss", () => {
    const run = serving("abyssExecutioner");
    const { swarm, hero } = run;
    const { generals } = run.session;
    const kinds: EnemyId[] = ["skeleton", "boneGolem", "lichKing"];
    const near = kinds.map((kind) => enemy(run, generals.x - hero.position.x + 1, 0, { kind }));
    for (const i of near) swarm.hp[i] = swarm.maxHp[i] * 0.05;
    const uids = near.map((i) => swarm.uid[i]);
    generals["nextIn"] = 9;
    wait(run, CREEDS.abyssExecutioner.every + 2 * DT);
    expect(uids.map((uid) => swarm.indexOf(uid) >= 0 && swarm.isAlive(swarm.indexOf(uid)))).toEqual([
      false,
      false,
      true,
    ]);
  });

  it("羽毒: whoever he strikes takes more from everybody", () => {
    const run = serving("featheredChief");
    const i = enemy(run, 3, 0);
    wait(run, 2);
    expect(run.swarm.isExposed(i)).toBe(true);
  });

  it("以牙還牙: a blow at the hero is answered at once, once in a while", () => {
    const run = serving("avenger");
    const { hero, cues } = run;
    const { generals } = run.session;
    generals["nextIn"] = 99;
    const i = enemy(run, 2.5, 0);
    const struck = () => {
      hero.hp = hero.maxHp - 10;
      run.session.update(DT, STILL);
      step(run);
    };
    struck();
    expect(cues.count("generalAvenge")).toBe(1);
    expect(lost(run, i)).toBeGreaterThan(0);
    struck();
    expect(cues.count("generalAvenge")).toBe(1);
    wait(run, CREEDS.avenger.every);
    struck();
    expect(cues.count("generalAvenge")).toBe(2);
  });

  it("戰利品: whoever he beats leaves more experience", () => {
    const run = serving("ogreMercenary");
    const drops: number[] = [];
    run.gems.drop = (_x: number, _z: number, value: number) => void drops.push(value);
    enemy(run, 3, 0, { hp: 1 });
    wait(run, 2);
    expect(drops).toHaveLength(2);
    expect(Math.min(...drops) / Math.max(...drops)).toBeCloseTo(CREEDS.ogreMercenary.loot, 5);
  });

  it("五芒星舞: the star goes through the thickest crowd, line by line, and leaves who stands apart", () => {
    const run = serving("bladeDancer");
    const crowd = [0, 1, 2, 3, 4, 5].map((k) => enemy(run, 4 + Math.cos(k) * 0.8, Math.sin(k) * 0.8));
    const apart = enemy(run, -4.5, 0);
    great(run);
    wait(run, 1.6);
    // The way to its first corner, then the five lines.
    expect(run.cues.count("starStep")).toBe(6);
    for (const i of crowd) expect(lost(run, i)).toBeGreaterThan(0);
    expect(lost(run, apart)).toBe(0);
  });

  it("旋身撥箭: shots close to the hero fly back at whoever is nearest, once in a while", () => {
    const run = serving("bladeDancer");
    const { session, hero, cues } = run;
    session.generals["nextIn"] = 99;
    const archer = enemy(run, 7, 0);
    step(run);
    const { x, z } = hero.position;
    const { radius, every } = CREEDS.bladeDancer;
    const volley = () => {
      for (const [dx, dz] of [
        [radius - 0.4, 0],
        [radius - 0.4, 0.6],
        [radius + 3, 0],
      ])
        // prettier-ignore
        session.hazards.shoot(x + dx, z + dz, -1, 0, 0.1, 10, 20);
      step(run);
    };
    volley();
    expect([cues.count("pirouette"), cues.count("shotBack")]).toEqual([1, 2]);
    // (The one that is still far off flies on.)
    expect(session.hazards.shotCount).toBe(1);
    expect(lost(run, archer)).toBeGreaterThan(0);
    volley();
    expect([cues.count("pirouette"), session.hazards.shotCount]).toEqual([1, 4]);
    wait(run, every);
    expect([cues.count("pirouette"), cues.count("shotBack")]).toEqual([2, 4]);
  });
});

describe("the bot", () => {
  it("takes him into service when he offers it", () => {
    const run = field();
    const { session, swarm, gems } = run;
    fell(run, "deathKnight", 9, 4);
    const bot = new Bot(1);
    const move = { x: 0, z: 0 };
    for (let t = 0; t < 12 && !session.generals.id; t += DT) {
      bot.steer(session, swarm, gems, move);
      wait(run, DT / 2, move);
    }
    expect(session.generals.id).toBe("deathKnight");
  });
});
