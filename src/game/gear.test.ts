import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../content/armory";
import { ENEMY_INDEX } from "../content/enemies";
import { GEAR_RULES, gearDef, type GearId, type GearSlot, type Quality } from "../content/gear";
import { DT, makeRun, step, STILL, type Run } from "../test-support/towerRun";
import { seededRng } from "../util/rng";

const LEFT = { x: -1, z: 0 };

/** A quiet run on the graveyard in which the hero wears `id` (nothing: undefined). */
function wearing(id?: GearId, quality: Quality = 3): Run {
  const run = makeRun("graveyard", false);
  const { session } = run;
  session.restart({ ...NO_BOOSTS, gear: id ? [{ id, quality }] : [] }, "commander", "graveyard");
  session["director"].update = () => undefined;
  session["weapons"].clear();
  run.swarm.clear();
  run.cues.clear();
  return run;
}

const best = (id: GearId) => gearDef(id).values[3];
const works = (run: Run, slot: GearSlot) => run.session.gearAtWork(slot);

/** Enemy `kind` at (x, z) of the hero, held where it is. */
function enemy(run: Run, x: number, z: number, kind: keyof typeof ENEMY_INDEX = "skeleton"): number {
  const { x: hx, z: hz } = run.hero.position;
  const i = run.swarm.spawnAt(0, 0, 1e6, ENEMY_INDEX[kind]);
  run.swarm.x[i] = hx + x;
  run.swarm.z[i] = hz + z;
  run.swarm.root(i, 1e9);
  // The next step sees it where it is now.
  step(run);
  return i;
}

const respawnWait = (run: Run) => run.army["respawnTime"](0);

/** What a soldier's blow of 100 adds to the gauge of 萬軍化身. */
function fed({ session, swarm }: Run): number {
  const before = session.colossus["fed"];
  swarm.onDamage?.("soldier", "footman", 100);
  return session.colossus["fed"] - before;
}

/** What a blow of 100 takes from an enemy of `kind`. */
function dealt(run: Run, kind: keyof typeof ENEMY_INDEX): number {
  const i = enemy(run, 2, 0, kind);
  const before = run.swarm.hp[i];
  run.swarm.damage(i, 100, 0, 0);
  return before - run.swarm.hp[i];
}

/** What the fall of the hero's soldier takes from an enemy beside him. */
function fallHurts(run: Run): number {
  step(run);
  const [soldier] = run.army.list;
  const { x, z } = run.hero.position;
  const i = enemy(run, soldier.position.x + 1.5 - x, soldier.position.z - z);
  const before = run.swarm.hp[i];
  run.army["fell"](soldier, run.time.value);
  return before - run.swarm.hp[i];
}

/** How many skills a chest raises on average. */
function raisedPerChest(id?: GearId): number {
  const { loadout } = wearing(id).session;
  for (const passive of ["haste", "vigor", "learning", "swift", "armor"] as const)
    loadout.passives.set(passive, 1);
  const rng = seededRng(7);
  let sum = 0;
  for (let n = 0; n < 600; n++) sum += loadout.rollOffers(rng, "chest").length;
  return sum / 600;
}

describe("裝備 in a run", () => {
  it("聚靈符 and 不屈旗 are worth their number", () => {
    const plain = wearing();
    expect(wearing("wisdom").session["xpMul"]).toBeCloseTo(
      plain.session["xpMul"] * (1 + best("wisdom") / 100),
    );
    expect(respawnWait(wearing("unyielding"))).toBeCloseTo(
      respawnWait(plain) * (1 - best("unyielding") / 100),
    );
  });

  it("連環符 lets weapons go off twice, on top of 急速's own", () => {
    expect(wearing().session["ctx"].echoChance).toBe(0);
    expect(wearing("echo").session["ctx"].echoChance).toBeCloseTo(best("echo") / 100);
  });

  it("集結旗 fills the colossus' gauge faster", () => {
    expect(fed(wearing("gather"))).toBeCloseTo(fed(wearing()) * (1 + best("gather") / 100));
  });

  it("獵首符 hits elites and bosses harder, and nobody else", () => {
    const mul = 1 + best("hunter") / 100;
    expect(dealt(wearing("hunter"), "boneGolem")).toBeCloseTo(100 * mul);
    expect(dealt(wearing("hunter"), "skeleton")).toBeCloseTo(100);
    expect(dealt(wearing(), "boneGolem")).toBeCloseTo(100);
  });

  it("堅守甲 softens blows only while the hero stands still", () => {
    const run = wearing("bulwark");
    step(run, STILL);
    const still = run.hero.hurtMul;
    step(run, LEFT);
    expect(still).toBeCloseTo(run.hero.hurtMul * (1 - best("bulwark") / 100));
  });

  it("疾風甲 quickens a hero who is badly hurt", () => {
    const run = wearing("gale");
    const pace = (share: number) => {
      run.hero.hp = run.hero.maxHp * share;
      run.session.update(DT, LEFT);
      return run.hero.speedMul;
    };
    expect(pace(GEAR_RULES.gale.below - 0.05)).toBeCloseTo(pace(1) * (1 + best("gale") / 100));
  });

  it("回擊甲 throws back whoever is near a hero who is hurt, once in so many seconds", () => {
    const run = wearing("recoil");
    const { swarm, hero, time } = run;
    const near = enemy(run, 1.5, 0);
    const far = enemy(run, 9, 0);
    // Free to go where they like, until the armour holds them.
    swarm["rootUntil"].fill(0);
    const speeds = () => [near, far].map((i) => Math.hypot(swarm["vx"][i], swarm["vz"][i]));
    const hurt = () => {
      const before = speeds();
      hero["invulnerableUntil"] = 0;
      hero.takeDamage(1, time.value);
      return speeds().map((v, k) => v - before[k]);
    };
    const [first, away] = hurt();
    expect(first).toBeGreaterThan(1);
    expect(away).toBe(0);
    expect([near, far].map((i) => swarm.isRooted(i))).toEqual([true, false]);
    expect(hurt()[0]).toBe(0);
    time.value += best("recoil") + 0.1;
    expect(hurt()[0]).toBeGreaterThan(0);
  });

  it("涅槃甲 gets the hero back up from a killing blow, once a run", () => {
    const run = wearing("phoenix");
    const { hero, time } = run;
    hero.takeDamage(1e6, time.value);
    expect(hero.alive).toBe(true);
    expect(hero.hp).toBe(Math.round((hero.maxHp * best("phoenix")) / 100));
    time.value += GEAR_RULES.phoenix.invulnerable + 0.1;
    hero.takeDamage(1e6, time.value);
    expect(hero.alive).toBe(false);
  });

  it("衝鋒旗: changing the formation has the whole army attack faster for a while, not every time", () => {
    const run = wearing("charge");
    const { session, army, time } = run;
    const [soldier] = army.list;
    // The two formations have paces of their own: compare the same one.
    const pace = () => army["attackSpeed"](soldier, time.value);
    const calm = pace();
    session.toggleFormation();
    session.toggleFormation();
    expect(pace()).toBeCloseTo(calm * (1 + best("charge") / 100));
    time.value += GEAR_RULES.charge.seconds + 0.1;
    session.toggleFormation();
    session.toggleFormation();
    expect(pace()).toBeCloseTo(calm);
    time.value += GEAR_RULES.charge.every;
    session.toggleFormation();
    session.toggleFormation();
    expect(pace()).toBeGreaterThan(calm);
  });

  it("殉旗: a soldier who falls hurts the enemies around him, and the others fight in fury", () => {
    const run = wearing("martyr");
    const [soldier] = run.army.list;
    const calm = run.army["attackSpeed"](soldier, run.time.value);
    expect(fallHurts(run)).toBeCloseTo(run.session["commonHp"] * GEAR_RULES.martyr.hurt, 1);
    const pace = () => run.army["attackSpeed"](soldier, run.time.value) / calm;
    expect(pace()).toBeCloseTo(1 + best("martyr") / 100);
    run.time.value += GEAR_RULES.martyr.seconds + 0.1;
    expect(pace()).toBeCloseTo(1);
    expect(fallHurts(wearing())).toBe(0);
  });

  it("尋寶符: a chest often raises one skill more, and never less", () => {
    const more = raisedPerChest("fortune") - raisedPerChest();
    expect(more).toBeGreaterThan(best("fortune") / 100 - 0.12);
    expect(more).toBeLessThan(best("fortune") / 100 + 0.12);
  });

  it("a piece says when it is at work", () => {
    const bulwark = wearing("bulwark");
    step(bulwark);
    expect(works(bulwark, "armor")).toBe(true);
    step(bulwark, LEFT);
    expect(works(bulwark, "armor")).toBe(false);

    const gale = wearing("gale");
    step(gale);
    expect(works(gale, "armor")).toBe(false);
    gale.hero.hp = gale.hero.maxHp * (GEAR_RULES.gale.below - 0.05);
    expect(works(gale, "armor")).toBe(true);

    const recoil = wearing("recoil");
    step(recoil);
    expect(works(recoil, "armor")).toBe(false);
    recoil.hero.takeDamage(5, recoil.time.value);
    expect(works(recoil, "armor")).toBe(true);
    recoil.time.value += GEAR_RULES.shines + 0.1;
    expect(works(recoil, "armor")).toBe(false);

    const phoenix = wearing("phoenix");
    step(phoenix);
    phoenix.hero.takeDamage(1e6, phoenix.time.value);
    expect(phoenix.hero.hp).toBeGreaterThan(0);
    expect(works(phoenix, "armor")).toBe(true);
    phoenix.time.value += GEAR_RULES.phoenix.invulnerable + 0.1;
    expect(works(phoenix, "armor")).toBe(false);

    const charge = wearing("charge");
    step(charge);
    expect(works(charge, "banner")).toBe(false);
    charge.session.toggleFormation();
    expect(works(charge, "banner")).toBe(true);
    charge.time.value += GEAR_RULES.charge.seconds + 0.1;
    expect(works(charge, "banner")).toBe(false);

    const martyr = wearing("martyr");
    step(martyr);
    expect(works(martyr, "banner")).toBe(false);
    martyr.army["fell"](martyr.army.list[0], martyr.time.value);
    expect(works(martyr, "banner")).toBe(true);

    const echo = wearing("echo");
    step(echo);
    expect(works(echo, "charm")).toBe(false);
    echo.session["ctx"].echoedAt = echo.time.value;
    expect(works(echo, "charm")).toBe(true);

    // What always holds has nothing to say; nor has a slot with nothing in it.
    expect(works(wearing("wisdom"), "charm")).toBe(false);
    expect(works(wearing(), "armor")).toBe(false);
  });

  it("the next run without it is a plain one again", () => {
    const { session, swarm, army, hero } = wearing("hunter");
    session.restart({ ...NO_BOOSTS, gear: [{ id: "martyr", quality: 0 }] }, "commander", "graveyard");
    expect(swarm.bigMul).toBe(1);
    expect(army.martyr).not.toBeNull();
    session.restart(NO_BOOSTS, "commander", "graveyard");
    expect(army.martyr).toBeNull();
    expect(hero.phoenix).toBeNull();
    expect(hero.onHurt).toBeNull();
  });
});
