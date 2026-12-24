import { describe, expect, it } from "vitest";
import { yieldText } from "../../content/gear";
import { NO_BOOSTS } from "../../content/armory";
import { describeOffer } from "../progression";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX } from "../../content/enemies";
import { BLESSED, TOWER, floorHp, type LawId } from "../../content/tower";
import {
  DT,
  STILL,
  goIn,
  inTower,
  makeRun,
  rise,
  step,
  toPanel,
  wait,
  win,
  type Run,
  complete,
} from "../../test-support/towerRun";

/** What lies and stands on the field. */
const field = ({ session, swarm, gems, hero }: Run) => ({
  elapsed: session.elapsed,
  uids: Array.from(swarm.uid.slice(0, swarm.count)),
  alive: swarm.alive,
  gems: gems.count,
  chests: session.chests.count,
  crystals: session.crystals.count,
  relics: session.relics.count,
  summonCap: swarm.summonCap,
  banners: session.banners.nearestRed(hero.position.x, hero.position.z, 60) !== null,
});

const bossHp = ({ swarm, session }: Run) => swarm.maxHp[swarm.indexOf(session.tower.bosses[0])];

/** A boss falls beside the hero. */
const bossFalls = ({ swarm, hero }: Run) =>
  swarm.onDeath?.(hero.position.x, hero.position.z, ENEMY_INDEX.avenger, -1);

/** The farthest anyone stands from the middle of the arena. */
function farthest({ session, hero, army, swarm }: Run): number {
  const { x, z } = session.tower;
  let most = Math.hypot(hero.position.x - x, hero.position.z - z);
  for (const s of army.list) most = Math.max(most, Math.hypot(s.position.x - x, s.position.z - z));
  for (let i = 0; i < swarm.count; i++) most = Math.max(most, Math.hypot(swarm.x[i] - x, swarm.z[i] - z));
  return most;
}

/** Where everyone stands after a while on floor 11, under three laws. */
function under(laws: LawId[]): number[] {
  const run = makeRun();
  rise(run);
  Reflect.set(run.session.tower, "plan", { at: () => ({ n: 11, bosses: ["deathKnight", "avenger"], laws }) });
  goIn(run);
  wait(run, 14, { x: 0.2, z: 0.4 });
  const { swarm, hero } = run;
  return [
    hero.position.x,
    hero.position.z,
    ...swarm.x.slice(0, swarm.count),
    ...swarm.hp.slice(0, swarm.count),
  ];
}

function climbed(seed: number): number[] {
  const run = inTower(seed);
  wait(run, 12, { x: 0.4, z: 0.2 });
  const { swarm } = run;
  return [swarm.count, ...swarm.x.slice(0, swarm.count), ...swarm.hp.slice(0, swarm.count)];
}

describe("the tower's gate", () => {
  it("rises when the usurper falls in the citadel's endless mode", () => {
    const run = makeRun();
    expect(run.session.tower.phase).toBe("none");
    rise(run);
    expect(run.session.tower.phase).toBe("gate");
    expect(run.cues.count("towerRise")).toBe(1);
    expect(run.session.announcement).toContain("通天塔");
  });

  it("rises nowhere else", () => {
    for (const run of [makeRun("graveyard"), makeRun("citadel", false)])
      expect(run.session.tower.rise()).toBe(false);
  });

  it("asks before letting the hero in, and can be put off", () => {
    const run = makeRun();
    rise(run);
    run.session.tower.ask();
    step(run);
    expect(run.session.state).toBe("levelup");
    expect(run.session.offers.map((o) => o.kind)).toEqual(["tower", "tower"]);
    expect(run.session.canReroll).toBe(false);
    run.session.choose(1);
    expect(run.session.tower.inside).toBe(false);
    expect(run.session.state).toBe("playing");
  });

  it("says in words who holds the floor, under which laws, and what is won", () => {
    const run = makeRun();
    rise(run);
    Reflect.set(run.session.tower, "plan", {
      at: () => ({ n: 15, bosses: ["ashDuke"], laws: ["mist", "sands", "legion"] }),
    });
    const [go, later] = run.session.tower.offers("tower").map(describeOffer);
    expect(go.tag).toBe("第 15 層・灰燼公爵");
    expect(go.lines!.map((l) => l.name)).toEqual([
      "塔律「迷霧」",
      "塔律「時砂」",
      "塔律「軍魂」",
      "通過獎勵",
    ]);
    expect(go.lines!.at(-1)!.text).toMatch(/寶箱.*將星.*塔之恩賜/);
    expect(later.title).toBe("稍後");
  });

  it("opens the panel when the hero walks into it, once per visit", () => {
    const run = makeRun();
    rise(run);
    const { hero, session } = run;
    const walkIn = () => {
      hero.position.set(session.tower.x, 0, session.tower.z);
      step(run);
    };
    walkIn();
    expect(session.draft).toBe("tower");
    session.choose(1);
    for (let k = 0; k < 5; k++) walkIn();
    expect(session.state).toBe("playing");
    hero.position.set(session.tower.x + 6, 0, session.tower.z);
    step(run);
    walkIn();
    expect(session.state).toBe("levelup");
  });
});

describe("塔印", () => {
  it("trades every boss felled on the field for a blessing on the way in", () => {
    const run = makeRun();
    const { session } = run;
    const { tower } = session;
    // Nothing for those who fall before the tower stands, nor for the usurper whose fall raises it.
    bossFalls(run);
    rise(run);
    expect(tower.seals).toBe(0);
    bossFalls(run);
    bossFalls(run);
    expect(tower.seals).toBe(2);
    const [go, later] = tower.offers("tower").map(describeOffer);
    expect(go.lines![0].name).toBe("塔印 ×2");
    expect(later.text).toContain("塔印");

    goIn(run);
    // (Level-ups from what the bosses dropped may come first.)
    const choices: number[] = [];
    for (; session.state === "levelup"; session.choose(0))
      if (session.draft === "blessing") choices.push(session.offers.length);
    expect(choices).toEqual([TOWER.blessingChoices, TOWER.blessingChoices]);
    expect(tower.phase).toBe("fight");
    expect(new Set(session.loadout.blessings).size).toBe(2);
    expect(tower.seals).toBe(0);
    // The floor's own words come once the blessing's have been read.
    expect(session.announcement).toContain("塔之恩賜");
    wait(run, 3.7);
    expect(session.announcement).toContain("第 1 層");
  });

  it("earns none inside, and forgets them with the run", () => {
    const run = inTower();
    const { session } = run;
    win(run);
    toPanel(run);
    session.choose(1);
    expect(session.tower.phase).toBe("gate");
    expect(session.tower.seals).toBe(0);
    bossFalls(run);
    expect(session.tower.seals).toBe(1);
    session.restart();
    expect(session.tower.seals).toBe(0);
  });
});

describe("inside the tower", () => {
  it("leaves everything outside behind, and finds it again", () => {
    const run = makeRun();
    rise(run);
    const { session, gems, hero } = run;
    wait(run, 6);
    for (let k = 0; k < 5; k++) gems.drop(hero.position.x + 12 + k, hero.position.z + 12, 2);
    session.chests.drop(hero.position.x - 14, hero.position.z);
    session.crystals.drop(hero.position.x + 14, hero.position.z, "whirl");
    session.relics.drop("generalStar", hero.position.x, hero.position.z + 15);
    session.hazards.strike(run.time.value, 9, 50, { shape: "circle", x: 0, z: 0, radius: 3 });
    step(run);
    session.tower.ask();
    step(run);
    const before = field(run);
    expect(before.alive).toBeGreaterThan(1);
    expect(before.banners).toBe(true);
    session.choose(0);
    expect(session.tower.inside).toBe(true);
    expect(field(run)).toMatchObject({
      alive: 1,
      gems: 0,
      chests: 0,
      crystals: 0,
      relics: 0,
      banners: false,
    });
    expect(session.hazards.list).toHaveLength(0);
    wait(run, 5);
    expect(session.elapsed).toBe(before.elapsed);
    win(run);
    toPanel(run);
    session.choose(1);
    expect(session.tower.phase).toBe("gate");
    expect(field(run)).toEqual(before);
    wait(run, 1);
    expect(session.elapsed).toBeGreaterThan(before.elapsed + 0.9);
  });

  it("gives what was to last outside as long to go as before", () => {
    const run = makeRun();
    rise(run);
    wait(run, 6);
    const { swarm, time, session } = run;
    session.tower.ask();
    step(run);
    swarm.ward(1, 1e6, time.value + 4);
    swarm.resist(0, "physical", time.value + 3);
    const [a, b] = [swarm.uid[0], swarm.uid[1]];
    session.choose(0);
    wait(run, 8);
    win(run);
    toPanel(run);
    session.choose(1);
    expect(swarm.resistUntil[swarm.indexOf(a)] - time.value).toBeCloseTo(3, 1);
    expect(swarm.wardUntil[swarm.indexOf(b)] - time.value).toBeCloseTo(4, 1);
  });

  it("holds a boss of the floor's strength", () => {
    const run = inTower();
    const { session, swarm } = run;
    const [boss] = session.tower.ahead.bosses;
    expect(ENEMY_IDS[swarm.kind[swarm.indexOf(session.tower.bosses[0])]]).toBe(boss);
    expect(bossHp(run) / (floorHp(1) * ENEMIES[boss].hpMul)).toBeCloseTo(1, 2);
    expect(session.bossBars().map((b) => b.name)).toEqual([ENEMIES[boss].name]);
  });

  it("lets nobody out of the arena", () => {
    const run = inTower();
    let most = 0;
    for (let k = 0; k < 300; k++) {
      step(run, { x: 1, z: 0.3 });
      most = Math.max(most, farthest(run));
    }
    expect(most).toBeLessThanOrEqual(TOWER.radius);
    expect(most).toBeGreaterThan(TOWER.radius - 2);
  });

  it("is as hard whenever it is entered", () => {
    const early = makeRun();
    const late = makeRun();
    for (const run of [early, late]) rise(run);
    late.session.elapsed = 2400;
    for (const run of [early, late]) {
      goIn(run);
      step(run);
    }
    expect(bossHp(late)).toBe(bossHp(early));
    expect(late.hero.hurtMul).toBe(early.hero.hurtMul);
  });

  it("mends the hero and raises the fallen when the floor is cleared, then goes on up", () => {
    const run = inTower();
    const { session, hero, army } = run;
    // The commander starts with a footman of its own (統帥).
    const [s] = army.list;
    army.hurt(s, 1e6, run.time.value);
    expect(s.fallen).toBe(true);
    win(run);
    hero.hp = 20;
    session.update(DT, STILL);
    expect(hero.hp).toBeCloseTo(20 + (hero.maxHp - 20) * TOWER.heal, 0);
    expect(s.alive).toBe(true);
    expect(session.tower.cleared).toBe(1);
    expect(session.announcement).toBe(`第 1 層通過！帶走${yieldText(1).join("、")}`);
    expect(run.cues.count("towerClear")).toBe(1);
    toPanel(run);
    const next = session.tower.ahead;
    expect(next.n).toBe(2);
    session.choose(0);
    expect(session.tower.phase).toBe("fight");
    expect(session.tower.bosses).toHaveLength(next.bosses.length);
  });

  it("grants a chest's draft each floor, a star every third and a blessing every fifth", () => {
    const run = inTower();
    const drafts: string[][] = [];
    for (let n = 1; n <= 5; n++) {
      win(run);
      drafts.push(toPanel(run));
      run.session.choose(0);
    }
    for (const seen of drafts) expect(seen).toContain("chest");
    expect(drafts.map((d) => d.includes("blessing"))).toEqual([false, false, false, false, true]);
    expect(run.session.loadout.blessings).toHaveLength(1);
    expect(run.cues.count("relicPickup")).toBe(1);
  });

  it("ends the run when the hero falls, and says how far it got", () => {
    const run = inTower();
    const { session, hero } = run;
    win(run);
    toPanel(run);
    session.choose(0);
    wait(run, 1);
    for (let k = 0; k < 5 && session.state === "playing"; k++) {
      hero.takeDamage(1e6, run.time.value + k);
      session.update(DT, STILL);
    }
    expect(session.state).toBe("dead");
    expect(session.report().tower).toEqual({ cleared: 1, fell: 2 });
    session.restart(NO_BOOSTS, "commander", "citadel", true);
    expect(session.tower.phase).toBe("none");
    expect(session.tower.floor).toBe(1);
    expect(session.report().tower).toBeUndefined();
    expect(field(run)).toMatchObject({ alive: 0, gems: 0, chests: 0, crystals: 0, relics: 0 });
  });

  it("goes the same way twice from the same seed", () => {
    expect(climbed(5)).toEqual(climbed(5));
  });

  it("goes the same way twice under any laws", () => {
    for (const laws of [
      ["tide", "theft", "mist"],
      ["starRing", "legion", "sands"],
      ["meteor", "legion", "mist"],
    ] as LawId[][])
      expect(under(laws)).toEqual(under(laws));
  });

  it("leaves no law behind when a new run begins inside", () => {
    const run = makeRun();
    rise(run);
    const { session, swarm } = run;
    Reflect.set(session.tower, "plan", {
      at: () => ({ n: 11, bosses: ["avenger"], laws: ["mist", "legion", "shrink"] }),
    });
    goIn(run);
    wait(run, 4);
    expect([swarm.veil > 0, swarm.guard !== undefined, session.hazards.bounds !== null]).toEqual([
      true,
      true,
      true,
    ]);
    session.restart(NO_BOOSTS, "commander", "citadel", true);
    expect([swarm.veil, swarm.guard, session.hazards.bounds, session.tower.radius]).toEqual([
      0,
      undefined,
      null,
      TOWER.radius,
    ]);
    expect(swarm.summonCap).toBe(makeRun().swarm.summonCap);
  });
});

describe("塔之恩賜", () => {
  it("the lamp takes a killing blow back, once in a while", () => {
    const run = makeRun();
    const { session, hero, time } = run;
    session.loadout.blessings.push("lamp");
    hero.takeDamage(1e6, time.value);
    expect(hero.alive).toBe(true);
    expect(hero.hp / hero.maxHp).toBeCloseTo(BLESSED.lamp.hpShare, 1);
    hero.takeDamage(1e6, time.value + 5);
    expect(hero.alive).toBe(false);
  });

  it("counts every floor cleared, also those before it was granted", () => {
    const { session } = makeRun();
    const { loadout } = session;
    const before = loadout.passiveStats().damageMul;
    loadout.towerFloors = 5;
    loadout.blessings.push("skyward");
    expect(loadout.passiveStats().damageMul / before).toBeCloseTo(1.04 ** 5, 3);
  });

  it("a star falls on the toughest enemy near the hero", () => {
    const run = makeRun();
    const { session, swarm, hero } = run;
    swarm.clear();
    const i = swarm.spawnAt(hero.position.x + 5, hero.position.z, 1e5, 0, 0, 0);
    step(run);
    const hp = swarm.hp[i];
    session.loadout.blessings.push("starCall");
    step(run);
    expect(run.cues.count("starFall")).toBe(1);
    expect(hp - swarm.hp[i]).toBeGreaterThan(hp * 0.02);
  });
});

describe("the tower and skill fusion", () => {
  it("lets its bosses leave a fusion core, which is used before the next panel", () => {
    const run = makeRun();
    rise(run);
    complete(run, "bloodTornado");
    goIn(run);
    wait(run, TOWER.overture + 0.1);
    win(run);
    expect(toPanel(run)).toContain("fuse");
    expect(run.session.fusedSkill("whirl")).toBe("bloodTornado");
    expect(run.session.draft).toBe("tower");
  });
});
