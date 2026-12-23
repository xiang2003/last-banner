import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { DREAM, HUNT, LILLIPUT, RIFT, RIFT_IDS, RIFTS, type RiftId } from "../../content/rifts";
import { DT, makeRun, step, STILL, type Run } from "../../test-support/towerRun";
import { Dream, type Hunt } from "./worlds";

const UP = { x: 0, z: -1 };

/** A run whose hero does no harm of its own, with a few enemies about. */
function quiet(seed = 3, endless = false): Run {
  const run = makeRun("graveyard", endless, seed);
  const { session, swarm } = run;
  session.loadout.roster.reset();
  session.army.sync(session.loadout.roster, 0, 0);
  session["weapons"].clear();
  session["director"].update = () => undefined;
  session["seen"].add("skeleton");
  for (let k = 0; k < 5; k++) swarm.spawnAt(12 + k, 9, 40, ENEMY_INDEX.skeleton);
  return run;
}

function play(run: Run, seconds: number, move: () => { x: number; z: number } = () => STILL): void {
  for (let t = 0; t < seconds; t += DT) {
    step(run, move());
    if (run.session.state === "levelup") run.session.choose(0);
  }
}

/** The hero stands in the rift to `id`; whatever is there may begin to count. */
function through(id: RiftId, run = quiet()): Run {
  const { session, hero } = run;
  session.rift.summon(id);
  hero.position.x = session.rift.x;
  hero.position.z = session.rift.z;
  step(run, STILL);
  return run;
}

/** Run to where a player would. */
const chase = ({ session, hero }: Run) => {
  const spot = session.rift.lure();
  if (!spot) return UP;
  const dx = spot.x - hero.position.x;
  const dz = spot.z - hero.position.z;
  const d = Math.hypot(dx, dz) || 1;
  return { x: dx / d, z: dz / d };
};

describe("異界裂縫", () => {
  it("tears open once a run, beside the hero, and closes if nobody comes", () => {
    const run = quiet();
    const { session, hero } = run;
    session.elapsed = RIFT.at - RIFT.jitter - 1;
    const distances: number[] = [];
    let before = "none";
    for (let t = 0; t < 2 * RIFT.jitter + RIFT.waits + 60; t += DT) {
      hero.hp = hero.maxHp;
      step(run, STILL);
      const { phase, x, z } = session.rift;
      if (phase === "open" && before === "none")
        distances.push(Math.hypot(x - hero.position.x, z - hero.position.z));
      before = phase;
    }
    expect(distances).toHaveLength(1);
    expect(distances[0]).toBeCloseTo(RIFT.away, 3);
    expect(before).toBe("none");
  });

  it("none opens in a calm run, nor while the hero rides", () => {
    const calm = quiet();
    calm.session.rift.reset(1, false, true);
    calm.session.elapsed = RIFT.at + RIFT.jitter + 1;
    play(calm, 5);
    expect(calm.session.rift.phase).toBe("none");

    const riding = quiet();
    riding.session.rift.summon("hunt");
    Object.defineProperty(riding.session.mounts, "riding", {
      value: { id: "boneGolem" },
      configurable: true,
    });
    const { rift } = riding.session;
    rift["watch"](riding.time.value, 400, rift.x, rift.z);
    expect(rift.phase).toBe("open");
  });

  it("the battlefield stands still meanwhile, and is laid out again as it was", () => {
    const run = quiet();
    const { session, swarm, gems, hero } = run;
    session.chests.drop(30, 30);
    gems.drop(-30, 30, 1);
    const uids = () => Array.from({ length: swarm.count }, (_, i) => swarm.uid[i]).toSorted((a, b) => a - b);
    const before = uids();
    const { elapsed, kills } = session;
    through("lilliput", run);
    const { rift } = session;
    const { x, z } = rift;
    expect(rift.inside).toBe(true);
    expect(hero.position.x).toBeGreaterThan(RIFT.place.x - 10);
    expect(session.chests.count + gems.count).toBe(0);
    play(run, RIFT.seconds / 2, () => UP);
    expect(uids().some((uid) => before.includes(uid))).toBe(false);
    while (rift.inside) step(run, UP);
    expect(rift.phase).toBe("none");
    // (The one that lay there, and what whoever only tried comes home with.)
    expect(gems.count).toBe(1 + RIFT.gems);
    expect(Math.hypot(hero.position.x - x, hero.position.z - z)).toBeLessThan(3);
    expect(session.elapsed - elapsed).toBeLessThan(0.5);
    // Whoever was flattened there is nobody's kill here.
    expect(session.kills).toBe(kills);
    expect(uids()).toEqual(before);
    expect(swarm.girth).toBe(1);
    expect(swarm.heading).toBeUndefined();
  });

  it("the soldiers wait outside, and nobody gets up for it", () => {
    const run = quiet();
    const { session, army } = run;
    session.loadout.roster.recruit("footman");
    army.sync(session.loadout.roster, 0, 0);
    const [soldier] = army.list;
    army.hurt(soldier, 1e6, run.time.value);
    expect(soldier.alive).toBe(false);
    session.rift.summon("hunt");
    run.hero.position.x = session.rift.x;
    run.hero.position.z = session.rift.z;
    step(run, STILL);
    expect(soldier.alive).toBe(false);
    expect(soldier.object.visible).toBe(false);
    expect(Math.abs(soldier.position.x - run.hero.position.x)).toBeGreaterThan(1000);
  });

  it("an omen that rules lets go in there, and takes hold again afterwards", () => {
    const run = quiet();
    const { session, swarm } = run;
    session.omens.summon("echo");
    play(run, 1);
    const held = swarm.heading;
    expect(held).toBeDefined();
    const { left } = session.omens;
    through("dream", run);
    play(run, 2);
    expect(session.omens.showing).toBe(false);
    expect(swarm.heading).toBeUndefined();
    expect(session.omens.left).toBeCloseTo(left, 0);
    play(run, RIFT.seconds);
    expect(session.omens.ruling).toBe("echo");
    expect(swarm.heading).toBe(held);
  });

  it("小人國: they gather round the giant, run from its feet, and are flat after them", () => {
    const run = through("lilliput");
    const { session, swarm, hero } = run;
    const { rift } = session;
    expect(swarm.alive).toBe(LILLIPUT.crowd);
    expect(swarm.scale[0]).toBeLessThan(0.7);
    play(run, 5);
    // Standing still flattens nobody, and nobody comes too close.
    expect(rift.score).toBe(0);
    let near = Infinity;
    for (let i = 0; i < swarm.count; i++)
      near = Math.min(near, Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z));
    expect(near).toBeGreaterThan(LILLIPUT.foot);
    play(run, 6, () => UP);
    expect(rift.score).toBeGreaterThan(15);
    expect(session["meter"].total).toBe(0);
  });

  it("倒轉獵場: they flee, tire, and are caught by a touch; gold counts for more", () => {
    const run = through("hunt");
    const { session, swarm } = run;
    const { rift } = session;
    play(run, RIFT.overture + 0.1);
    const world = rift.world as Hunt;
    let gold = 0;
    for (let t = 0; t < RIFT.seconds - RIFT.overture - 1; t += DT) {
      const { size } = world.golden;
      const { score } = rift;
      step(run, chase(run));
      if (world.golden.size < size && rift.score - score >= HUNT.gold) gold++;
    }
    expect(rift.score).toBeGreaterThanOrEqual(RIFTS.hunt.marks[0]);
    expect(gold).toBeGreaterThan(0);
    // Nobody in there does any harm.
    expect(swarm.alive).toBeGreaterThan(0);
  });

  it("王的夢境: nothing hurts him, three blows wake the hero, and nobody dies of it", () => {
    const run = through("dream");
    const { session, swarm, hero } = run;
    const { rift } = session;
    const world = rift.world as Dream;
    const i = swarm.indexOf(world.uid);
    expect(swarm.kind[i]).toBe(ENEMY_INDEX.lichKing);
    swarm.damage(i, 1e12, 0, 0);
    expect(swarm.isAlive(i)).toBe(true);
    let low = hero.hp;
    let t = 0;
    for (; rift.inside && t < RIFT.seconds + 1; t += DT) {
      session.update(DT, STILL);
      low = Math.min(low, hero.hp);
    }
    expect(world.blows).toBe(DREAM.wakes);
    expect(t).toBeLessThan(RIFT.seconds - 3);
    expect(low).toBeGreaterThan(0);
    expect(low).toBeLessThan(hero.maxHp * 0.7);
  });

  it("every flame stolen in his dream weakens the battlefield's master when he comes", () => {
    const run = through("dream");
    const { session, swarm } = run;
    for (let t = 0; t < RIFT.seconds + 1 && session.rift.inside; t += DT) step(run, chase(run));
    const { score } = session.rift.past[0];
    expect(score).toBeGreaterThan(2);
    const share = 1 - Math.min(DREAM.most, score * DREAM.weakens);
    expect(session.rift.weakened).toBeCloseTo(share, 6);
    swarm.clear();
    session["arrive"]({ at: 600, enemy: "lichKing", count: 1, announce: "" }, 1000);
    expect(swarm.hp[0]).toBeCloseTo(1000 * share, 0);
  });

  it.each([0, 1, 2, 3])("%i stars are worth so much", (stars) => {
    const run = through("hunt");
    const { session, gems } = run;
    const { rift } = session;
    play(run, RIFT.overture + 0.1);
    if (stars > 0) rift["count"](RIFTS.hunt.marks[stars - 1] - rift.score);
    expect(rift.stars).toBe(stars);
    rift.clock = RIFT.seconds;
    step(run, STILL);
    expect(session.chests.count).toBe([0, 1, 1, 2][stars]);
    expect(session.relics.count).toBe(stars > 1 ? 1 : 0);
    expect(gems.count).toBeGreaterThanOrEqual(RIFT.gems + RIFT.gemsPerStar * stars - 4);
    expect(session["report"]().rifts).toEqual([{ id: "hunt", score: rift.score, stars }]);
  });

  it("whoever gives the run up in there is back on the field, and what was done counts", () => {
    const run = through("hunt");
    const { session, hero } = run;
    play(run, RIFT.overture + 0.1);
    session.rift["count"](RIFTS.hunt.marks[0]);
    const said = session.announcement;
    session.retreat();
    expect(session.rift.inside).toBe(false);
    // The record says how it went; nothing is written across it.
    expect(session.announcement).toBe(said);
    expect(hero.position.x).toBeLessThan(RIFT.place.x / 2);
    expect(session["report"]().rifts).toHaveLength(1);
    expect(session["report"]().rifts![0].stars).toBeGreaterThan(0);
  });

  it("every world comes once before one comes again, and none that cannot be drawn yet", () => {
    const run = quiet();
    const { rift } = run.session;
    rift.ready = (id) => id !== "dream";
    const others = RIFT_IDS.slice(1).map(() => rift["draw"]());
    expect(others).not.toContain("dream");
    rift.ready = () => true;
    expect(rift["draw"]()).toBe("dream");
    const next = RIFT_IDS.map(() => rift["draw"]());
    expect(new Set(next).size).toBe(RIFT_IDS.length);
  });
});
