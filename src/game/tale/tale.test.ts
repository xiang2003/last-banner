import { describe, expect, it } from "vitest";
import { ENEMY_IDS, ENEMY_INDEX } from "../../content/enemies";
import { HERO_IDS, HEROES, type HeroId } from "../../content/heroes";
import {
  BRIDGE,
  DUELS,
  FORGE,
  FUSE,
  medalMerit,
  medalsFor,
  PETALS,
  ROAD,
  SLEEPLESS,
  STRINGS,
  TALE,
  TALES,
  VIGIL,
  WAGER,
} from "../../content/tales";
import { inTale, opened, stand, stay, storyOf, type TaleRun } from "../../test-support/taleRun";
import { DT, makeRun, step, STILL, wait } from "../../test-support/towerRun";
import { Bridge } from "./stories/bridge";
import { Duels } from "./stories/duels";
import { Forge } from "./stories/forge";
import { Fuse } from "./stories/fuse";
import { Petals } from "./stories/petals";
import { Road } from "./stories/road";
import { Sleepless } from "./stories/sleepless";
import { Strings } from "./stories/strings";
import { Vigil } from "./stories/vigil";
import { Wager } from "./stories/wager";

const men = ({ army }: TaleRun) => army.list.reduce((n, s) => n + (s.fallen ? 0 : 3 ** (s.star - 1)), 0);
/** Everybody who came is gone. */
const clear = ({ swarm }: TaleRun) => {
  for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i)) swarm.dismiss(i);
};
/** Steps until `what` has happened (at most `most` seconds). */
const until = (run: TaleRun, what: () => boolean, most = 20, each?: () => void) => {
  for (let t = 0; t < most && !what(); t += DT) {
    each?.();
    step(run);
  }
  expect(what()).toBe(true);
};

describe("the stories' numbers", () => {
  it("there is one for every hero, with marks that go one way and somebody to come", () => {
    for (const id of HERO_IDS) {
      const { marks, fewer, cast, before, goal, after, seconds, troops } = TALES[id];
      const order = marks.toSorted((a, b) => (fewer ? b - a : a - b));
      expect({ id, order }).toEqual({ id, order: [...marks] });
      expect(cast.every((enemy) => ENEMY_IDS.includes(enemy))).toBe(true);
      expect([before, goal, after].every((words) => words.length > 12 && words.length < 60)).toBe(true);
      expect(seconds).toBeLessThanOrEqual(240);
      // (At most twelve soldiers can be led.)
      expect(troops.reduce((n, [, k]) => n + k, 0)).toBeLessThanOrEqual(12);
    }
  });

  it("counts medals up, or down where less is better", () => {
    expect([5, 6, 9, 12, 20].map((n) => medalsFor("commander", n))).toEqual([0, 1, 2, 3, 3]);
    expect([0, 90, 95, 96, 125, 170, 171].map((s) => medalsFor("lich", s))).toEqual([0, 3, 3, 2, 2, 1, 0]);
    expect([0, 1, 2, 3].map(medalMerit)).toEqual([...TALE.merit, 0]);
  });
});

const where = (seed: number) => storyOf(inTale("sapper", seed), Fuse).path.map(({ x }) => x);

describe("英雄外傳", () => {
  it.each(HERO_IDS)("%s: words first, then the clock; no cards, no finds and no boss", (id) => {
    const run = inTale(id);
    wait(run, TALE.overture - 0.2);
    expect([run.tale.phase, run.tale.u]).toEqual(["told", 0]);
    for (let t = 0; t < 9; t += DT) {
      step(run);
      expect(run.session.state).not.toBe("levelup");
    }
    expect(run.tale.u).toBeGreaterThan(0);
    expect([run.gems.count, run.session.xp.level, run.session.foe()]).toEqual([0, 1, "none"]);
    expect(run.cues.count("taleBegin")).toBe(1);
  });

  it("gives one what the hero had that day, and no more", () => {
    const commander = inTale("commander");
    expect(men(commander)).toBe(8);
    expect([...commander.session.weaponLevels()]).toEqual([[HEROES.commander.weapon, 5]]);
    const banner = inTale("banner");
    expect(men(banner)).toBe(1);
    // (A third of their life is all they have left.)
    const fresh = makeRun("frost", false);
    fresh.army.sync(fresh.session.loadout.roster, 0, 0);
    expect(banner.army.list[0].maxHp).toBeCloseTo(fresh.army.list[0].maxHp * TALES.banner.frail!, 0);
  });

  it("lets nobody call the giant, and changes no formation where there is nobody to lead", () => {
    const led = opened("commander");
    expect(led.session.colossus.possible).toBe(false);
    const { formation } = led.army;
    led.session.toggleFormation();
    expect(led.army.formation).not.toBe(formation);
    const alone = opened("paladin");
    const before = alone.army.formation;
    alone.session.toggleFormation();
    expect(alone.army.formation).toBe(before);
    // (And on a battlefield it is as it was.)
    const field = makeRun("citadel", false);
    for (let k = 0; k < 2; k++) field.session.loadout.roster.recruit("shieldbearer");
    field.army.sync(field.session.loadout.roster, 0, 0);
    expect(field.session.colossus.possible).toBe(true);
  });

  it("has an end: everybody falls, the last picture stands, and it is booked", () => {
    const run = opened("paladin");
    for (const lamp of storyOf(run, Vigil).lamps) lamp.oil = 0;
    // (Nobody tends them.)
    stand(run, { x: 0, z: 14 });
    step(run);
    expect([run.tale.phase, run.tale.won, run.session.state]).toEqual(["over", false, "playing"]);
    expect(run.swarm.alive).toBe(0);
    wait(run, TALE.epilogue + 0.1);
    expect(run.session.state).toBe("dead");
    expect(run.session.report().tale).toMatchObject({ id: "paladin", won: false, medals: 0 });
    expect(run.session.report().won).toBe(false);
  });

  it("is lost with the hero", () => {
    const run = opened("sapper");
    run.hero.takeDamage(1e9, run.time.value);
    run.session.update(DT, STILL);
    expect([run.session.state, run.session.report().tale?.won]).toEqual(["dead", false]);
  });

  it("leaves nothing behind for the next run", () => {
    const run = opened("sapper");
    run.session.restart(undefined, "sapper", "citadel", false);
    wait(run, 1);
    expect([run.tale.on, run.tale.story, run.swarm.heading]).toEqual([false, null, undefined]);
    expect(run.session.report().tale).toBeUndefined();
  });

  it("goes the same way twice with the same number, and another way with another", () => {
    expect(where(5)).toEqual(where(5));
    expect(where(5)).not.toEqual(where(6));
  });
});

const atBridge = () => {
  const run = opened("commander");
  return { run, bridge: storyOf(run, Bridge) };
};

describe("斷橋", () => {
  it("lets the carts go one by one, and loses those that are torn at", () => {
    const { run, bridge } = atBridge();
    const [first, second] = bridge.carts;
    for (let k = 0; k < 3; k++) run.swarm.spawnAt(second.x + 0.3 * k, second.z, 1e6, 0);
    wait(run, 14);
    expect(first.state).toBe("away");
    expect([bridge.score > 0, second.state]).toEqual([true, "lost"]);
    expect(run.cues.count("cartLost")).toBeGreaterThan(0);
  });

  it("lets nobody stand in the river", () => {
    const { run } = atBridge();
    const i = run.swarm.spawnAt(8, 0.4, 1e6, 0);
    stand(run, { x: -6, z: 1 });
    step(run);
    expect(Math.abs(run.swarm.z[i])).toBeGreaterThanOrEqual(BRIDGE.bank - 1e-3);
    expect(Math.abs(run.hero.position.z)).toBeGreaterThanOrEqual(BRIDGE.bank - 1e-3);
  });

  it("falls with both ropes cut, and whoever is on it falls as well", () => {
    const { run, bridge } = atBridge();
    clear(run);
    Object.assign(bridge, { next: BRIDGE.carts, score: 9 });
    for (const cart of bridge.carts) cart.state = "away";
    expect(bridge.clear).toBe(true);
    stay(run, bridge.post(0), BRIDGE.cut + 0.2);
    expect([bridge.ropes[0], bridge.fellAt]).toEqual([1, -1]);
    const on = run.swarm.uid[run.swarm.spawnAt(0, 0, 1e6, 0)];
    until(
      run,
      () => bridge.fellAt >= 0,
      4,
      () => stand(run, bridge.post(1)),
    );
    expect(run.swarm.indexOf(on) < 0 || !run.swarm.isAlive(run.swarm.indexOf(on))).toBe(true);
    expect(run.tale.record()).toMatchObject({ won: true, medals: 2, score: 9 });
  });

  it("is lost once too many carts are", () => {
    const { run, bridge } = atBridge();
    Object.assign(bridge, { lost: BRIDGE.carts - TALES.commander.marks[0] + 1 });
    step(run);
    expect([run.tale.phase, run.tale.won]).toEqual(["over", false]);
  });
});

const atLamps = () => {
  const run = opened("paladin");
  return { run, vigil: storyOf(run, Vigil) };
};

describe("守夜", () => {
  it("burns down where nobody is, and is filled where the hero stands", () => {
    const { run, vigil } = atLamps();
    const [middle, other] = vigil.lamps;
    middle.oil = other.oil = 0.5;
    const before = run.cues.count("lampFull");
    stay(run, { x: middle.x, z: middle.z + 1 }, 1);
    expect(middle.oil).toBeGreaterThan(0.95);
    expect(other.oil).toBeLessThan(0.5);
    // It was not low: no burst for that.
    expect(run.cues.count("lampFull")).toBe(before);
  });

  it("sends its light out when one that was low is full again", () => {
    const { run, vigil } = atLamps();
    const [lamp] = vigil.lamps;
    lamp.oil = 0.1;
    const i = run.swarm.spawnAt(lamp.x + 4, lamp.z, 30, 0);
    stay(run, { x: lamp.x, z: lamp.z + 1.2 }, VIGIL.fills + 0.3);
    expect(run.cues.count("lampFull")).toBe(1);
    expect(run.swarm.isAlive(i) && run.swarm.hp[i] >= 30).toBe(false);
  });

  it("can light one again, and counts the light there was", () => {
    const { run, vigil } = atLamps();
    const [lamp] = vigil.lamps;
    lamp.oil = 0;
    clear(run);
    wait(run, 3);
    const dim = vigil.score;
    expect(dim).toBeLessThan(100);
    stay(run, { x: lamp.x, z: lamp.z + 1 }, 0.6);
    expect(vigil.burning).toBe(VIGIL.lamps);
    expect(vigil.score).toBeGreaterThanOrEqual(dim);
  });

  it("is dimmed by whoever throws himself at it, and he is gone", () => {
    const { run, vigil } = atLamps();
    const [, lamp] = vigil.lamps;
    lamp.oil = 0.8;
    const uid = run.swarm.uid[run.swarm.spawnAt(lamp.x + 0.2, lamp.z, 1e6, 0)];
    step(run);
    expect(lamp.oil).toBeCloseTo(0.8 - VIGIL.bite / VIGIL.burns, 1);
    const i = run.swarm.indexOf(uid);
    expect(i < 0 || !run.swarm.isAlive(i)).toBe(true);
  });
});

const facing = () => {
  const run = opened("blademaster");
  const duels = storyOf(run, Duels);
  until(run, () => duels.phase === "line", 12);
  return { run, duels };
};

describe("一閃", () => {
  it("cuts whoever stands on the line, and nobody beside it", () => {
    const stays = facing();
    until(stays.run, () => stays.duels.phase === "flash", 3);
    expect(stays.duels.wounds).toBe(1);
    const steps = facing();
    const { fromX, fromZ, toX, toZ } = steps.duels;
    const long = Math.hypot(toX - fromX, toZ - fromZ);
    const { x, z } = steps.run.hero.position;
    stand(steps.run, { x: x + ((toZ - fromZ) / long) * 2, z: z - ((toX - fromX) / long) * 2 });
    until(steps.run, () => steps.duels.phase === "flash", 3);
    expect(steps.duels.wounds).toBe(0);
  });

  it("stands open after it: coming by is enough, and the next one comes", () => {
    const { run, duels } = facing();
    until(run, () => duels.phase === "open", 4);
    stand(run, { x: duels.x + 1, z: duels.z });
    step(run);
    expect([duels.score, duels.phase]).toEqual([1, "falls"]);
    until(run, () => duels.phase === "comes", 5);
    expect(duels.foe).toBe(1);
  });

  it("is over with the third wound, and costs a medal for every one before it", () => {
    const { run, duels } = facing();
    Object.assign(duels, { score: DUELS.foes.length, wounds: 1 });
    expect(duels.medals).toBe(2);
    Object.assign(duels, { score: 3, wounds: DUELS.wounds - 1 });
    until(run, () => run.tale.phase === "over", 3);
    expect([duels.wounds, run.tale.won]).toEqual([DUELS.wounds, false]);
  });

  it("is won by the seventh, who looks like the hero", () => {
    const { run, duels } = facing();
    clear(run);
    Object.assign(duels, { foe: 6, score: 6, phase: "open", x: 0, z: 0, uid: 0 });
    stand(run, { x: 1, z: 0 });
    expect(duels.mirrored).toBe(true);
    until(run, () => run.tale.phase === "over", 3);
    expect(run.tale.record()).toMatchObject({ won: true, score: 7, medals: DUELS.wounds - duels.wounds });
  });
});

const atForge = () => {
  const run = opened("thane");
  const forge = storyOf(run, Forge);
  forge.coal.length = 0;
  return { run, forge };
};

describe("爐火", () => {
  it("takes coal up to a load, which slows, and throws it in at the fire", () => {
    const { run, forge } = atForge();
    for (let k = 0; k < FORGE.carry + 3; k++) forge.coal.push({ x: 7, z: 7 });
    stand(run, { x: 7, z: 7 });
    step(run);
    expect([forge.carried, forge.coal.length]).toEqual([FORGE.carry, 3]);
    expect(run.tale.pace).toBeCloseTo(1 - FORGE.carry * FORGE.heavy, 5);
    clear(run);
    forge.heat = 20;
    stay(run, { x: 2, z: 1 }, 1.2);
    expect(forge.carried).toBe(0);
    expect(forge.heat).toBeGreaterThan(20 + FORGE.coal * FORGE.carry - 8);
  });

  it("strikes at full heat, and the field feels it; a cold one undoes the last blow", () => {
    const { run, forge } = atForge();
    clear(run);
    const uid = run.swarm.uid[run.swarm.spawnAt(5, 0, 5, 0)];
    step(run);
    forge.heat = 101;
    step(run);
    expect([forge.score, forge.heat]).toEqual([1, FORGE.left]);
    const i = run.swarm.indexOf(uid);
    expect(i < 0 || !run.swarm.isAlive(i)).toBe(true);
    forge.heat = 0.001;
    step(run);
    expect([forge.score, run.cues.count("forgeCold")]).toEqual([0, 1]);
  });

  it("is done with the last piece", () => {
    const { run, forge } = atForge();
    Object.assign(forge, { score: FORGE.pieces - 1, heat: 120 });
    step(run);
    expect(run.tale.record()).toMatchObject({ won: true, medals: 3, score: FORGE.pieces });
  });
});

const onRoad = () => {
  const run = opened("banner");
  return { run, road: storyOf(run, Road) };
};

describe("向前", () => {
  it("has the men at a fire get up when the flag comes by, once", () => {
    const { run, road } = onRoad();
    const [camp] = road.camps;
    expect([men(run), run.tale.pace]).toEqual([1, ROAD.pace]);
    stand(run, { x: camp.x + 1, z: camp.z });
    wait(run, 0.1);
    expect(men(run)).toBe(1 + camp.men.length);
    stand(run, { x: camp.x - 1, z: camp.z });
    wait(run, 0.1);
    expect([run.cues.count("fireJoined"), road.score]).toEqual([1, men(run)]);
  });

  it("buries whoever stays behind: the snow comes closer, and nobody gets up again", () => {
    const { run, road } = onRoad();
    const { storm } = road;
    wait(run, 2);
    expect(road.storm).toBeLessThan(storm);
    const [soldier] = run.army.list;
    run.army.hurt(soldier, 1e9, run.time.value);
    wait(run, 12);
    expect([soldier.fallen || !run.army.list.includes(soldier), road.score]).toEqual([true, 0]);
  });

  it("is won at the gate with enough of them, and lost there with too few", () => {
    const few = onRoad();
    stand(few.run, { x: 0, z: -ROAD.length - 1 });
    few.road.storm = -ROAD.length + 20;
    step(few.run);
    expect([few.run.tale.phase, few.run.tale.won]).toEqual(["over", false]);
    const many = onRoad();
    const { roster } = many.run.session.loadout;
    for (let k = 0; k < 9; k++) roster.recruit("footman");
    many.run.army.sync(roster, 0, 0);
    many.road.storm = -ROAD.length + 20;
    stand(many.run, { x: 0, z: -ROAD.length - 1 });
    step(many.run);
    expect(many.run.tale.record()).toMatchObject({ won: true });
  });
});

const atGraves = () => {
  const run = opened("lich");
  return { run, tomb: storyOf(run, Sleepless) };
};

describe("不眠", () => {
  it("has the dead get up where he stands at their graves", () => {
    const { run, tomb } = atGraves();
    const before = tomb.graves.length;
    const [grave] = tomb.graves;
    stay(run, grave, 0.6);
    expect(tomb.pack.count).toBeGreaterThan(0);
    expect(tomb.graves.length).toBe(before - tomb.pack.count);
    expect(run.cues.count("graveOpens")).toBe(tomb.pack.count);
  });

  it("gives way to the dead alone", () => {
    const { run, tomb } = atGraves();
    const before = { x: 0, z: -SLEEPLESS.gate + 4 };
    stay(run, before, 2);
    expect(tomb.gate).toBe(1);
    for (let k = 0; k < 8; k++)
      tomb.pack.enter(run.swarm, ENEMY_INDEX.skeleton, k - 4, before.z, 0, tomb.clock);
    stay(run, before, 2);
    expect(tomb.gate).toBeLessThan(1);
    tomb.gate = 0.0001;
    until(
      run,
      () => run.tale.phase === "over",
      4,
      () => stand(run, before),
    );
    expect(run.tale.won).toBe(true);
  });

  it("is lost when its time is over", () => {
    const { run } = atGraves();
    run.tale.clock = TALE.overture + TALES.lich.seconds;
    step(run);
    expect([run.tale.phase, run.tale.won]).toEqual(["over", false]);
  });
});

const atTable = () => {
  const run = opened("gambler");
  const wager = storyOf(run, Wager);
  return { run, wager };
};
const toPlates = (run: TaleRun, wager: Wager) =>
  until(run, () => wager.phase === "plates" || run.tale.phase === "over", WAGER.round + 2);

describe("再一把", () => {
  it("lays the first coins down after a round, and ends with them when he takes them", () => {
    const { run, wager } = atTable();
    toPlates(run, wager);
    expect([wager.pot, run.swarm.alive]).toEqual([WAGER.first, 0]);
    until(
      run,
      () => run.tale.phase === "over",
      3,
      () => stand(run, wager.plates[0]),
    );
    expect([wager.score, run.cues.count("wagerTaken")]).toEqual([WAGER.first, 1]);
    // (Too little for a medal.)
    expect(run.tale.won).toBe(false);
  });

  it("doubles with every round, and a wound is paid from the table", () => {
    const { run, wager } = atTable();
    toPlates(run, wager);
    until(
      run,
      () => wager.phase === "round",
      3,
      () => stand(run, wager.plates[1]),
    );
    wager.pot = 40;
    run.session.update(DT, STILL);
    run.hero.hp -= 12;
    run.session.update(DT, STILL);
    expect(wager.pot).toBe(40 * (1 - WAGER.loses));
    toPlates(run, wager);
    expect([wager.rounds, wager.pot % 2]).toEqual([2, 0]);
  });

  it("empties the house in the end", () => {
    const { run, wager } = atTable();
    Object.assign(wager, { rounds: WAGER.rounds - 1, pot: 640, clock: WAGER.round });
    step(run);
    expect(run.tale.record()).toMatchObject({ won: true, score: 1280, medals: 3 });
  });
});

const atFuse = () => {
  const run = opened("sapper");
  return { run, fuse: storyOf(run, Fuse) };
};
const burns = (run: TaleRun, fuse: Fuse, near: boolean) => {
  const from = fuse.burnt;
  for (let t = 0; t < 1; t += DT) {
    clear(run);
    stand(run, near ? fuse.spark : { x: fuse.spark.x + 12, z: fuse.spark.z + 6 });
    step(run);
  }
  return fuse.burnt - from;
};

describe("引信", () => {
  it("runs beside the hero, and creeps without", () => {
    const { run, fuse } = atFuse();
    expect(burns(run, fuse, true)).toBeCloseTo(FUSE.pace, 0);
    expect(burns(run, fuse, false)).toBeCloseTo(FUSE.pace * FUSE.alone, 0);
  });

  it("dims under their feet, goes out, and is lit again by standing there", () => {
    const { run, fuse } = atFuse();
    clear(run);
    fuse.life = 0.02;
    const { spark } = fuse;
    for (let k = 0; k < 3; k++) run.swarm.spawnAt(spark.x + 0.2 * k, spark.z, 1e6, 0);
    stand(run, { x: spark.x + 9, z: spark.z + 9 });
    step(run);
    step(run);
    expect([fuse.out, run.cues.count("sparkOut")]).toEqual([true, 1]);
    const { burnt } = fuse;
    clear(run);
    until(
      run,
      () => !fuse.out,
      3,
      () => stand(run, fuse.spark),
    );
    expect([fuse.burnt, run.cues.count("sparkLit")]).toEqual([burnt, 1]);
  });

  it("sets off the kegs by the way, and the gate at its end", () => {
    const { run, fuse } = atFuse();
    const [keg] = fuse.kegs;
    fuse.burnt = keg.at - 0.01;
    clear(run);
    stand(run, fuse.spark);
    wait(run, 0.2);
    expect([keg.blown, run.cues.count("trailKeg")]).toEqual([true, 1]);
    fuse.burnt = FUSE.length - 0.01;
    stand(run, fuse.spark);
    wait(run, 0.2);
    expect([run.tale.phase, run.tale.won, run.cues.count("fuseEnd")]).toEqual(["over", true, 1]);
  });
});

const dance = (run: TaleRun, petals: Petals, n: number) => {
  for (let k = 0; k < n; k++) {
    const due = petals.steps[petals.due];
    until(
      run,
      () => due.hit !== null,
      4,
      () => stand(run, due),
    );
  }
};

describe("花步", () => {
  it("counts every step in time, and opens a ring of blades after eight in a row", () => {
    const run = opened("dancer");
    const petals = storyOf(run, Petals);
    dance(run, petals, PETALS.ring - 1);
    expect([petals.score, petals.row, run.cues.count("petalRing")]).toEqual([7, 7, 0]);
    dance(run, petals, 1);
    expect([petals.score, run.cues.count("petalRing")]).toEqual([PETALS.ring, 1]);
    // (Off the flower when its time comes.)
    const due = petals.steps[petals.due];
    until(
      run,
      () => due.hit !== null,
      4,
      () => stand(run, { x: due.x + 4, z: due.z }),
    );
    expect([petals.score, petals.row, run.cues.count("petalMissed")]).toEqual([PETALS.ring, 0, 1]);
  });

  it("goes faster and faster, and stays on the floor", () => {
    const { steps } = storyOf(inTale("dancer"), Petals);
    const gaps = steps.slice(1).map(({ at }, k) => at - steps[k].at);
    expect(Math.min(...gaps.slice(-8))).toBeLessThan(Math.min(...gaps.slice(0, 8)));
    expect(steps.every(({ x, z }) => Math.hypot(x, z) <= PETALS.field + 0.01)).toBe(true);
    expect(steps.at(-1)!.at).toBeLessThan(TALES.dancer.seconds);
  });
});

const atStones = () => {
  const run = opened("harpist");
  const strings = storyOf(run, Strings);
  stand(run, { x: 0, z: 0 });
  return { run, strings };
};
const listen = (run: TaleRun, strings: Strings) =>
  until(
    run,
    () => strings.phase === "plays",
    12,
    () => clear(run),
  );
const touch = (run: TaleRun, strings: Strings, k: number) => {
  stand(run, strings.stones[k]);
  step(run);
  stand(run, { x: 0, z: 0 });
  step(run);
};

describe("五弦", () => {
  it("plays a tune and has it walked back; the next one is longer", () => {
    const { run, strings } = atStones();
    listen(run, strings);
    const tune = [...strings.tune];
    expect(tune).toHaveLength(STRINGS.first);
    const i = run.swarm.spawnAt(8, 0, 60, 0);
    for (const k of tune) touch(run, strings, k);
    expect([strings.score, run.cues.count("tuneDone")]).toEqual([STRINGS.first, 1]);
    // (Whoever heard it falls asleep.)
    expect(run.swarm.isAlive(i)).toBe(true);
    listen(run, strings);
    expect(strings.tune).toHaveLength(STRINGS.first + 1);
  });

  it("has the same tune again after a wrong stone, or when one of them comes up to her", () => {
    const { run, strings } = atStones();
    listen(run, strings);
    const tune = [...strings.tune];
    touch(run, strings, tune[0]);
    const wrong = strings.stones.findIndex((_, k) => k !== tune[1] && k !== tune[0]);
    touch(run, strings, wrong);
    expect([strings.phase, run.cues.count("stoneWrong")]).toEqual(["rests", 1]);
    listen(run, strings);
    expect(strings.tune).toEqual(tune);
    run.swarm.spawnAt(0.3, 0, 60, 0);
    step(run);
    expect([strings.phase, run.cues.count("stoneWrong")]).toEqual(["rests", 2]);
    listen(run, strings);
    expect([strings.tune, strings.score]).toEqual([tune, 0]);
  });
});

describe("the bot", () => {
  it.each<HeroId>(["commander", "thane", "dancer"])("knows what to do in the story of %s", (id) => {
    const run = opened(id);
    wait(run, 1);
    const to = run.tale.lure();
    expect(to && Math.hypot(to.x, to.z) < 30).toBe(true);
  });
});
