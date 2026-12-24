import { describe, expect, it } from "vitest";
import { NO_BOOSTS } from "../content/armory";
import { ENEMY_INDEX } from "../content/enemies";
import type { HeroId } from "../content/heroes";
import { RISEN, risenMost } from "../content/risen";
import { makeArmy, makeGems, makeHero, makeSwarm, place } from "../test-support/fixtures";
import { goIn, makeRun, rise, wait, type Run } from "../test-support/towerRun";
import { seededRng } from "../util/rng";
import { CueLog } from "./cues";
import { Session } from "./Session";

const DT = 1 / 60;
const STILL = { x: 0, z: 0 };

/** A run on an empty field: nobody comes, and the hero's own weapons stay quiet. */
function field(hero: HeroId = "lich") {
  const { swarm, time } = makeSwarm({ capacity: 400, knockback: 0 });
  const cues = new CueLog();
  const leader = makeHero();
  const gems = makeGems();
  // Nobody levels up in the middle of it.
  gems.drop = () => undefined;
  const session = new Session({
    hero: leader,
    army: makeArmy(),
    swarm,
    gems,
    time,
    cues,
    rng: seededRng(3),
  });
  session.restart(NO_BOOSTS, hero, "graveyard", false);
  session["director"].update = () => undefined;
  session["weapons"].clear();
  const { risen } = session;
  return { session, swarm, hero: leader, cues, risen, pack: risen.pack };
}
type Field = ReturnType<typeof field>;

function step({ session, hero }: Field, seconds = DT): void {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    hero.hp = hero.maxHp;
    session.update(DT, STILL);
  }
}

/** An enemy that stays where it is put. */
function enemy({ swarm }: Field, x: number, z: number, hp = 1e6): number {
  const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX.skeleton);
  place(swarm, i, x, z);
  swarm.root(i, 1e9);
  return i;
}

/** `n` of the crowd fall at (x, z), one after another. */
function fall(run: Field, n: number, x = 3, z = 0): void {
  for (let k = 0; k < n; k++) run.swarm.damage(enemy(run, x, z, 1), 10, 0, 0);
}

/** A run of the lich king's, before 通天塔. */
function atTheTower(): Run {
  const run = makeRun("citadel", true);
  run.session.restart(NO_BOOSTS, "lich", "citadel", true);
  rise(run);
  return run;
}

/** So many of the crowd fall beside him that one gets up. */
function raiseOne({ swarm, hero }: Run): void {
  const { x, z } = hero.position;
  for (let k = 0; k < RISEN.every; k++) {
    swarm.damage(swarm.spawnAt(x + 2, z, 1, ENEMY_INDEX.skeleton), 10, x, z);
  }
}

describe("亡者大軍", () => {
  it("raises one for every so many who fall near the lich king", () => {
    const run = field();
    fall(run, RISEN.every - 1);
    expect(run.pack.count).toBe(0);
    fall(run, 1);
    expect(run.pack.count).toBe(1);
    expect(run.cues.count("risen")).toBe(1);
    // Those who fall far from him stay down.
    fall(run, RISEN.every * 2, RISEN.reach + 1);
    expect(run.pack.count).toBe(1);
  });

  it("does nothing for the other heroes", () => {
    const run = field("commander");
    fall(run, RISEN.every * 3);
    step(run, 0.2);
    expect(run.pack.count).toBe(0);
    expect(run.session.meter.list("risen")).toEqual([]);
  });

  it("holds them to a number that grows with the level, and calls the next as soon as there is room", () => {
    const run = field();
    fall(run, RISEN.every * (RISEN.most + 4));
    expect(run.pack.count).toBe(RISEN.most);
    run.pack.leave(0);
    fall(run, 1);
    expect(run.pack.count).toBe(RISEN.most);
    expect([risenMost(1), risenMost(RISEN.levels), risenMost(999)]).toEqual([
      RISEN.most,
      RISEN.most + 1,
      RISEN.room,
    ]);
  });

  it("sends them at the enemies, and counts what they do as his own trait's", () => {
    const run = field();
    const foe = enemy(run, 6, 0);
    fall(run, RISEN.every);
    step(run, RISEN.climb - 0.1);
    expect(run.swarm.hp[foe]).toBe(1e6);
    step(run, 3);
    expect(run.swarm.hp[foe]).toBeLessThan(1e6);
    const [row] = run.session.meter.list("risen");
    expect(row.id).toBe("lich");
    expect(row.damage).toBeCloseTo(1e6 - run.swarm.hp[foe], 0);
  });

  it("turns the enemies near one of them away from the hero", () => {
    const run = field();
    fall(run, RISEN.every, 4, 0);
    const near = run.swarm.spawnAt(5.4, 0, 1e6, ENEMY_INDEX.skeleton);
    const far = run.swarm.spawnAt(-6, 0, 1e6, ENEMY_INDEX.skeleton);
    place(run.swarm, near, 5.4, 0.2);
    place(run.swarm, far, -6, 0);
    step(run, 2);
    // It stops at the one in its way; the other comes for the hero.
    expect(run.swarm.x[near]).toBeGreaterThan(2.5);
    expect(run.swarm.x[far]).toBeGreaterThan(-5);
  });

  it("bursts when its time is up, and hurts those about it", () => {
    const run = field();
    fall(run, RISEN.every);
    step(run, RISEN.seconds - 0.2);
    expect([run.pack.count, run.cues.count("risenBurst")]).toEqual([1, 0]);
    const foe = enemy(run, run.pack.x[0] + 1, run.pack.z[0]);
    run.pack.until[0] = run.risen.t;
    step(run);
    expect([run.pack.count, run.cues.count("risenBurst")]).toEqual([0, 1]);
    expect(run.swarm.hp[foe]).toBeLessThan(1e6);
    expect(run.swarm.lure).toBeUndefined();
  });

  it("is worn down by those who crowd round it", () => {
    const run = field();
    fall(run, RISEN.every, 5, 0);
    for (let k = 0; k < 6; k++) {
      const i = run.swarm.spawnAt(5, 0, 1e6, ENEMY_INDEX.skeleton);
      place(run.swarm, i, 5 + Math.cos(k) * 0.7, Math.sin(k) * 0.7);
    }
    step(run, RISEN.seconds * 0.75);
    expect(run.pack.count).toBe(0);
  });

  it("does not let them trail far behind", () => {
    const run = field();
    fall(run, RISEN.every);
    run.hero.position.x = -RISEN.leash;
    step(run);
    expect([run.pack.count, run.cues.count("risenBurst")]).toEqual([0, 1]);
  });

  it("goes into 通天塔 without them, and comes out alone", () => {
    const run = atTheTower();
    const { session } = run;
    const { pack } = session.risen;
    raiseOne(run);
    expect(pack.count).toBeGreaterThan(0);
    goIn(run);
    session.update(DT, STILL);
    expect([session.tower.inside, pack.count]).toEqual([true, 0]);
    raiseOne(run);
    expect(pack.count).toBeGreaterThan(0);
  });

  it("calls them out of the tower's floor, where none but bosses fall", () => {
    const run = atTheTower();
    const { pack } = run.session.risen;
    // (Somebody has to have risen before: more like that one come.)
    raiseOne(run);
    goIn(run);
    wait(run, RISEN.bones * 0.8);
    expect(pack.count).toBe(0);
    wait(run, RISEN.bones * 1.5);
    expect(pack.count).toBe(2);
    expect(pack.kind[1]).toBe(ENEMY_INDEX.skeleton);
  });

  it("starts every run without them", () => {
    const run = field();
    fall(run, RISEN.every * 2);
    run.session.restart(NO_BOOSTS, "lich", "graveyard", false);
    expect([run.pack.count, run.risen.raises, run.swarm.lure]).toEqual([0, true, undefined]);
    run.session.restart(NO_BOOSTS, "thane", "graveyard", false);
    expect(run.risen.raises).toBe(false);
  });
});
