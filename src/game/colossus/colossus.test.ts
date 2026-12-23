import { describe, expect, it } from "vitest";
import { ARMY, SOLDIERS, type FactionId, type SoldierId } from "../../content/army";
import { enemyHpAt } from "../../content/balance";
import { BLOWS, COLOSSI, COLOSSUS, COLOSSUS_IDS } from "../../content/colossi";
import { ENEMY_INDEX } from "../../content/enemies";
import { place } from "../../test-support/fixtures";
import { DT, goIn, inTower, makeRun, rise, step, STILL, wait, type Run } from "../../test-support/towerRun";
import { Bot } from "../Bot";

/** The soldier types that fight, by faction, and one of each. */
const fighters = (id: FactionId) =>
  (Object.keys(SOLDIERS) as SoldierId[]).filter(
    (s) => SOLDIERS[s].faction === id && SOLDIERS[s].role !== "support",
  );
const FIGHTER = Object.fromEntries(COLOSSUS_IDS.map((id) => [id, fighters(id)[0]])) as Record<
  FactionId,
  SoldierId
>;

/** A run on the graveyard with these soldiers, nobody else on the field, and a hero that does no harm. */
function withArmy(...soldiers: SoldierId[]): Run {
  const run = makeRun("graveyard", false);
  const { session } = run;
  const { roster } = session.loadout;
  roster.reset();
  session.army.sync(roster, 0, 0);
  for (const type of soldiers) roster.recruit(type);
  session.army.sync(roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  run.swarm.clear();
  run.cues.clear();
  return run;
}

/** `n` of a faction, of as many kinds as it has (three of a kind would merge). */
function armyOf(faction: FactionId, n = 3): Run {
  const kinds = fighters(faction);
  return withArmy(...Array.from({ length: n }, (_, k) => kinds[k % kinds.length]));
}

/** A common enemy at (x, z) of the hero that stays there, unless `free`. */
function enemy(run: Run, x: number, z: number, { hp = 1e6, free = false, kind = "skeleton" } = {}): number {
  const { swarm, hero } = run;
  const i = swarm.spawnAt(0, 0, hp, ENEMY_INDEX[kind as keyof typeof ENEMY_INDEX]);
  place(swarm, i, hero.position.x + x, hero.position.z + z);
  if (!free) swarm.root(i, 1e9);
  return i;
}

/** Call it, and wait until it has risen. */
function call(run: Run): void {
  run.session.colossus.gauge = 1;
  expect(run.session.colossus.call()).toBe(true);
  wait(run, COLOSSUS.rise + DT);
  expect(run.session.colossus.phase).toBe("standing");
}

/** Its next blow is the great move, and it has just landed. */
function great(run: Run): void {
  const { colossus } = run.session;
  colossus["blows"] = COLOSSUS.great - 1;
  colossus["nextIn"] = 0;
  colossus.act = "none";
  const landed = () => (colossus.act as string) === "great" && colossus["landed"];
  for (let t = 0; t < 2 && !landed(); t += DT) step(run);
  expect(landed()).toBe(true);
}

const lost = (run: Run, i: number) => run.swarm.maxHp[i] - run.swarm.hp[i];

describe("軍勢", () => {
  it("fills from the soldiers' damage and kills, and never faster than its limit", () => {
    const run = armyOf("kingdom");
    const { colossus } = run.session;
    const worth = enemyHpAt(run.session.elapsed);
    expect(colossus.gauge).toBe(COLOSSUS.start);
    step(run);
    expect(colossus.gauge).toBe(COLOSSUS.start);
    colossus.feed(worth * 0.01);
    step(run);
    expect(colossus.gauge).toBeCloseTo(COLOSSUS.start + 0.01 * COLOSSUS.perHp, 6);
    // Far more than it can take: the limit holds, and only a little of the surplus is kept.
    for (let t = 0; t < 10; t += DT) {
      colossus.feed(worth * 1000);
      step(run);
    }
    expect(colossus.gauge).toBeCloseTo(COLOSSUS.start + 10 / COLOSSUS.fastest, 2);
    wait(run, 60);
    expect(colossus.gauge).toBeLessThan(COLOSSUS.start + 10 / COLOSSUS.fastest + COLOSSUS.reserve + 0.02);
  });

  it("needs two standing soldiers, to fill and to be called", () => {
    const run = withArmy(FIGHTER.kingdom);
    const { colossus } = run.session;
    colossus.feed(1e9);
    wait(run, 5);
    expect(colossus.gauge).toBe(COLOSSUS.start);
    expect(colossus.possible).toBe(false);
    colossus.gauge = 1;
    expect(colossus.call()).toBe(false);

    const two = armyOf("kingdom", 2);
    two.session.colossus.gauge = 1;
    two.army.hurt(two.army.list[0], 1e6, two.time.value);
    expect(two.session.colossus.call()).toBe(false);
  });

  it("is announced once a run when it is full, after whatever is being announced", () => {
    const run = armyOf("kingdom");
    const { session } = run;
    session["announce"]("前情");
    session.colossus.gauge = 1;
    step(run);
    expect(session.announcement).toBe("前情");
    wait(run, 6);
    expect(session.announcement).toContain("軍勢已滿");
    session["announcement"] = "";
    wait(run, 3);
    expect(session.announcement).toBe("");
  });
});

describe("whose giant it is", () => {
  it("is that of the faction most soldiers are of, then of the most stars, then the hero's own", () => {
    const { horde, sylvan, kingdom } = FIGHTER;
    expect(withArmy(horde, horde, kingdom).session.colossus.next).toBe("horde");
    const tied = withArmy(horde, sylvan);
    expect(tied.session.colossus.next).toBe("horde");
    const roster = tied.session.loadout.roster;
    roster.promote(sylvan, 1);
    tied.army.sync(roster, 0, 0);
    expect(tied.session.colossus.next).toBe("sylvan");
    // The commander is one of the kingdom.
    expect(withArmy(horde, kingdom).session.colossus.next).toBe("kingdom");
  });

  it("grows with the soldiers in it, and with those who join while it stands", () => {
    const small = armyOf("horde", 2);
    const large = armyOf("horde", 6);
    call(small);
    call(large);
    expect(large.session.colossus.size).toBeGreaterThan(small.session.colossus.size);
    expect(large.session.colossus.size).toBeLessThanOrEqual(COLOSSUS.size[1]);
    expect(large.session.colossus["strength"]).toBeGreaterThan(small.session.colossus["strength"]);

    const { session, army } = small;
    const before = session.colossus["strength"];
    session.loadout.roster.recruit(FIGHTER.dwarf);
    army.sync(session.loadout.roster, 0, 0);
    expect(session.colossus["strength"]).toBeGreaterThan(before);
    expect(army.list.every((s) => !s.object.visible)).toBe(true);
    wait(small, COLOSSUS.seconds + 1);
    expect(army.list).toHaveLength(3);
    expect(army.list.every((s) => s.object.visible && s.alive)).toBe(true);
  });
});

describe("while it stands", () => {
  it("the soldiers are in it: unseen, unhurt and idle; afterwards all are round the hero", () => {
    const run = armyOf("horde", 4);
    const { session, army, hero, time } = run;
    const [down, whole] = army.list;
    army.hurt(down, 1e6, time.value);
    expect(down.fallen).toBe(true);
    step(run);
    session.colossus.gauge = 1;
    expect(session.colossus.call()).toBe(true);
    expect(run.cues.count("colossusStreak")).toBe(3);
    // The fallen are back on their feet in it, at half HP, but lend it no strength.
    expect(down.alive).toBe(true);
    expect(down.hp).toBeCloseTo(down.maxHp * ARMY.reviveHp);
    const target = enemy(run, 1, 1);
    army.hurt(whole, 1e6, time.value);
    wait(run, 5);
    expect(whole.hp).toBe(whole.maxHp);
    expect(army.list.some((s) => s.object.visible)).toBe(false);
    expect(army.blockers.count).toBe(1);
    expect(army.blockers.bodies[0].radius).toBeCloseTo(session.colossus.radius);
    // Nothing but the giant has struck.
    expect(session.meter.list("soldier").reduce((n, r) => n + r.damage, 0)).toBe(0);
    expect(session.meter.list("colossus")[0]).toMatchObject({ id: "horde" });
    expect(lost(run, target)).toBeGreaterThan(0);

    wait(run, COLOSSUS.seconds - 4);
    expect(session.colossus.phase).toBe("none");
    expect(army.list.every((s) => s.alive && s.object.visible)).toBe(true);
    // Who had fallen has about half their HP now (a moment of rest has passed since).
    expect(down.hp / down.maxHp).toBeLessThan(ARMY.reviveHp + 0.1);
    for (const s of army.list)
      expect(Math.hypot(s.position.x - hero.position.x, s.position.z - hero.position.z)).toBeLessThan(5);
    expect(army.blockers.count).toBe(4);
    expect(army.blockers.bodies[0].radius).toBeCloseTo(ARMY.radius);
  });

  it("stands for its twelve seconds, behind the hero and never far from them", () => {
    const run = armyOf("dwarf");
    const { colossus } = run.session;
    const { position } = run.hero;
    enemy(run, 3, 4);
    call(run);
    let t = 0;
    for (; colossus.stands; t += DT) {
      step(run, { x: Math.cos(t), z: Math.sin(t) });
      expect(Math.hypot(colossus.x - position.x, colossus.z - position.z)).toBeLessThanOrEqual(
        COLOSSUS.leash + 1e-6,
      );
    }
    expect(t).toBeGreaterThan(COLOSSUS.seconds - 0.2);
    expect(t).toBeLessThan(COLOSSUS.seconds + 0.2);

    const still = armyOf("dwarf");
    enemy(still, 3, 4);
    call(still);
    wait(still, 2);
    expect(still.session.colossus.z).toBeLessThan(still.hero.position.z - 1);
  });

  it("strikes about every 1.3 seconds, and every third blow is its great move", () => {
    const run = armyOf("kingdom");
    enemy(run, 2, 0, { kind: "lichKing" });
    call(run);
    wait(run, COLOSSUS.seconds);
    expect(run.cues.count("colossusSweep")).toBe(6);
    expect(run.cues.count("colossusSword")).toBe(3);
  });

  it("strikes twice as often in the soldiers' fury (靜默)", () => {
    const run = armyOf("kingdom");
    enemy(run, 2, 0, { kind: "lichKing" });
    run.army.fury = 2;
    call(run);
    wait(run, COLOSSUS.seconds);
    expect(run.cues.count("colossusSweep") + run.cues.count("colossusSword")).toBeGreaterThanOrEqual(17);
  });

  it("sweeps the crowd aside, but bosses keep their ground", () => {
    const run = armyOf("kingdom");
    call(run);
    const common = enemy(run, 0.5, -3.5, { free: true });
    const boss = enemy(run, -0.5, -4, { free: true, kind: "lichKing" });
    const { swarm } = run;
    for (let t = 0; t < 3 && run.cues.count("colossusSweep") === 0; t += DT) step(run);
    expect(lost(run, common)).toBeGreaterThan(0);
    expect(lost(run, boss)).toBeGreaterThan(0);
    const pushed = (i: number) => Math.hypot(swarm["vx"][i], swarm["vz"][i]);
    expect(pushed(common)).toBeGreaterThan(5);
    expect(pushed(boss)).toBeLessThan(pushed(common) / 4);
  });

  it("does not outlast the run: death, retreat and a new run send the soldiers back", () => {
    const dead = armyOf("horde");
    call(dead);
    dead.hero.hp = 0.01;
    dead.hero.takeDamage(1e9, dead.time.value);
    dead.session.update(DT, STILL);
    dead.session.update(DT, STILL);
    expect(dead.session.state).toBe("dead");
    expect(dead.session.colossus.stands).toBe(false);
    expect(dead.army.list.every((s) => s.object.visible)).toBe(true);

    const away = armyOf("horde");
    call(away);
    away.session.retreat();
    away.session.update(DT, STILL);
    expect(away.session.colossus.stands).toBe(false);

    const again = armyOf("demon");
    enemy(again, 1, 1);
    call(again);
    great(again);
    again.session.restart();
    const { colossus } = again.session;
    expect(colossus.stands).toBe(false);
    expect(colossus.gauge).toBe(COLOSSUS.start);
    expect(colossus.called).toHaveLength(0);
    expect(colossus["fires"].count + colossus["pending"].length + colossus["rings"].length).toBe(0);
  });

  it("comes along into 通天塔 and out of it", () => {
    const run = makeRun("citadel", true);
    const { session, army, hero } = run;
    for (const type of fighters("kingdom")) session.loadout.roster.recruit(type);
    army.sync(session.loadout.roster, 0, 0);
    rise(run);
    call(run);
    goIn(run);
    const { tower, colossus } = session;
    expect(tower.inside).toBe(true);
    step(run);
    expect(colossus.stands).toBe(true);
    expect(Math.hypot(colossus.x - hero.position.x, colossus.z - hero.position.z)).toBeLessThan(3);
    wait(run, COLOSSUS.seconds + 1);
    expect(colossus.stands).toBe(false);
    expect(army.list.filter((s) => s.alive).every((s) => s.object.visible)).toBe(true);
  });

  it("keeps to the floor of 通天塔, and measures its blows by the floor", () => {
    const run = inTower();
    const { session, army, hero } = run;
    for (const type of fighters("lizard")) session.loadout.roster.recruit(type);
    army.sync(session.loadout.roster, hero.position.x, hero.position.z);
    call(run);
    const { tower, colossus } = session;
    for (let t = 0; t < 8; t += DT) {
      step(run, { x: 0, z: -1 });
      expect(Math.hypot(colossus.x - tower.x, colossus.z - tower.z)).toBeLessThan(tower.radius);
    }
    expect(colossus["power"]).toBeGreaterThan(0);
  });
});

describe("the great moves", () => {
  it("聖王像 cuts a long lane, and leaves those beside it alone", () => {
    const run = armyOf("kingdom");
    call(run);
    const near = enemy(run, 0, 3, { kind: "lichKing" });
    const far = enemy(run, 0, 8);
    const beside = enemy(run, 4, 5);
    great(run);
    const { colossus } = run.session;
    const cut = run.cues.list.findLast((c) => c.name === "colossusSword")!;
    expect(cut.size).toBeGreaterThan(BLOWS.kingdom.length * 0.9);
    expect(cut.value).toBeCloseTo(colossus.aim, 1);
    expect(lost(run, near)).toBeGreaterThan(0);
    expect(lost(run, far)).toBeCloseTo(lost(run, near), 0);
    expect(lost(run, beside)).toBe(0);
  });

  it("戰神像 spins: many cuts, and the last flings its victims out", () => {
    const run = armyOf("horde");
    call(run);
    const i = enemy(run, 1, -4);
    great(run);
    const before = lost(run, i);
    wait(run, BLOWS.horde.cuts * BLOWS.horde.every);
    const share = (lost(run, i) - before) / run.session.colossus["power"];
    expect(share).toBeGreaterThan(BLOWS.horde.damage * (BLOWS.horde.cuts - 1.5));
  });

  it("熔爐巨像 sends two rings out from where its hammer fell, each striking once", () => {
    const run = armyOf("dwarf");
    const { swarm } = run;
    call(run);
    const i = enemy(run, 0, 1, { kind: "lichKing" });
    great(run);
    const hammer = run.cues.list.findLast((c) => c.name === "colossusHammer")!;
    const { colossus } = run.session;
    // Out of the hammer's reach, on the way of the rings.
    place(swarm, i, hammer.x + 5, hammer.z);
    const before = lost(run, i);
    colossus["nextIn"] = 99;
    wait(run, 2 * BLOWS.dwarf.gap + BLOWS.dwarf.runs + 0.1);
    expect(run.cues.count("colossusRing")).toBe(2);
    expect((lost(run, i) - before) / colossus["power"]).toBeCloseTo(2 * BLOWS.dwarf.ring, 1);
  });

  it("古樹之王 holds everybody around, and heals the hero", () => {
    const run = armyOf("sylvan");
    const i = enemy(run, 2, 2, { free: true });
    call(run);
    const { hero, session, swarm } = run;
    for (let t = 0; t < 9 && run.cues.count("colossusRoots") === 0; t += DT) {
      session.update(DT, STILL);
      hero.hp = hero.maxHp / 2;
      place(swarm, i, hero.position.x + 2, hero.position.z + 2);
    }
    expect(run.cues.count("heal")).toBe(1);
    const { x, z } = { x: swarm.x[i], z: swarm.z[i] };
    wait(run, 0.5);
    expect(Math.hypot(swarm.x[i] - x, swarm.z[i] - z)).toBeLessThan(0.3);
  });

  it("深淵魔像 sets the ground on fire", () => {
    const run = armyOf("demon");
    call(run);
    const i = enemy(run, 0, 2);
    great(run);
    expect(run.cues.count("colossusEmber")).toBe(4);
    const fire = run.cues.list.findLast((c) => c.name === "colossusEmber")!;
    place(run.swarm, i, fire.x, fire.z);
    step(run);
    const before = lost(run, i);
    run.session.colossus["nextIn"] = 99;
    wait(run, 2);
    expect(lost(run, i)).toBeGreaterThan(before);
  });

  it("太陽巨蜥 leaps onto the crowd, and lands near the hero", () => {
    const run = armyOf("lizard");
    for (let k = 0; k < 6; k++) enemy(run, 4 + 0.3 * k, 1);
    call(run);
    const { colossus } = run.session;
    const { position } = run.hero;
    let highest = 0;
    for (let t = 0; t < 9 && run.cues.count("colossusLanding") === 0; t += DT) {
      step(run);
      highest = Math.max(highest, colossus.lift);
    }
    expect(highest).toBeGreaterThan(1);
    const landing = run.cues.list.findLast((c) => c.name === "colossusLanding")!;
    expect(landing.x).toBeGreaterThan(position.x + 2);
    expect(Math.hypot(landing.x - position.x, landing.z - position.z)).toBeLessThanOrEqual(
      BLOWS.lizard.leash + 0.01,
    );
    expect(colossus.lift).toBe(0);
    // Back at the hero's side in no time, but not from one frame to the next.
    const { x } = colossus;
    step(run);
    expect(Math.abs(colossus.x - x)).toBeLessThan(1);
    wait(run, 0.8);
    expect(Math.hypot(colossus.x - position.x, colossus.z - position.z)).toBeLessThanOrEqual(
      COLOSSUS.leash + 1e-6,
    );
  });

  it("光翼聖像 calls light on the strongest around", () => {
    const run = armyOf("heaven");
    call(run);
    const strong = enemy(run, 5, -5, { hp: 2e6 });
    for (let k = 0; k < 8; k++) enemy(run, -5 + k, 4, { hp: 1e5 });
    great(run);
    const before = lost(run, strong);
    wait(run, 0.7);
    expect(run.cues.count("colossusPillar")).toBe(BLOWS.heaven.pillars);
    expect(lost(run, strong)).toBeGreaterThan(before);
  });
});

/** What a run played by the bot has come to after a while. */
function played(seed: number) {
  const run = makeRun("graveyard", false, seed);
  const { session, swarm, gems } = run;
  const bot = new Bot(seed);
  const move = { x: 0, z: 0 };
  session.colossus.gauge = 0.9;
  while (session.elapsed < 90 && session.state !== "dead") {
    if (session.state === "levelup") {
      const recruit = session.offers.findIndex((o) => o.kind === "recruit");
      session.choose(Math.max(0, recruit));
      continue;
    }
    run.hero.hp = run.hero.maxHp;
    bot.steer(session, swarm, gems, move);
    session.update(DT, move);
  }
  return {
    called: [...session.colossus.called],
    kills: session.kills,
    total: session.meter.total,
    x: run.hero.position.x,
  };
}

describe("a run with it", () => {
  it("is called by the bot when a crowd is near, and plays out alike from the same seed", () => {
    const first = played(5);
    expect(first.called.length).toBeGreaterThan(0);
    expect(played(5)).toEqual(first);
  });

  it("has a name, a great move and words for it for every faction", () => {
    for (const id of COLOSSUS_IDS) {
      expect(COLOSSI[id].name.length).toBeGreaterThan(2);
      expect(COLOSSI[id].text.length).toBeGreaterThan(5);
    }
    expect("軍勢已滿，全軍可以合體！".length).toBeLessThanOrEqual(20);
  });
});
