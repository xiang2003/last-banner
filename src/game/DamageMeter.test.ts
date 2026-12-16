import { describe, expect, it } from "vitest";
import { xpToNext } from "../content/balance";
import { makeArmy, makeGems, makeHero, makeSwarm, place } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { DamageMeter, dps } from "./DamageMeter";
import type { MoveVector } from "./Input";
import { Session } from "./Session";

const STILL: MoveVector = { x: 0, z: 0 };

function makeSession() {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  const session = new Session({
    hero: makeHero(),
    army: makeArmy(),
    swarm,
    gems: makeGems(),
    time,
    rng: seededRng(3),
  });
  return { session, swarm };
}

function play(session: Session, seconds: number): void {
  for (let t = 0; t < seconds && session.state === "playing"; t += 1 / 60) session.update(1 / 60, STILL);
}

/** A tough enemy rooted at (x, z), so it soaks damage without walking off. */
function dummy(swarm: ReturnType<typeof makeSwarm>["swarm"], x: number, z: number): number {
  const i = swarm.spawn(0, 0, 1e6);
  place(swarm, i, x, z);
  swarm.root(i, 1e9);
  return i;
}

describe("DamageMeter", () => {
  it("sums time and damage per source and sorts by damage", () => {
    const m = new DamageMeter();
    m.tick("weapon", "whirl", 2);
    m.hit("weapon", "whirl", 30);
    m.hit("weapon", "fireball", 50);
    m.hit("soldier", "footman", 20);
    expect(m.list("weapon").map((r) => r.id)).toEqual(["fireball", "whirl"]);
    expect(dps(m.list("weapon")[1])).toBe(15);
    expect(dps(m.list("weapon")[0])).toBe(0);
    expect(m.total).toBe(100);
    m.clear();
    expect(m.total).toBe(0);
  });

  it("a run tallies the hero's weapon by the HP it took, and its time in play", () => {
    const { session, swarm } = makeSession();
    const i = dummy(swarm, 1, 0);
    play(session, 3);
    const [whirl] = session.meter.list("weapon");
    expect(whirl.id).toBe("whirl");
    expect(whirl.damage).toBeGreaterThan(0);
    // The commander's starting footman lands blows too: weapon and soldiers together took it all.
    expect(session.meter.total).toBeCloseTo(1e6 - swarm.hp[i], 3);
    expect(whirl.time).toBeCloseTo(3, 1);
  });

  it("overkill does not count", () => {
    const { session, swarm } = makeSession();
    const i = swarm.spawn(0, 0, 1);
    place(swarm, i, 1, 0);
    swarm.root(i, 1e9);
    play(session, 3);
    expect(session.meter.total).toBeCloseTo(1);
  });

  it("soldiers' hits count for their type, apart from the hero's", () => {
    const { session, swarm } = makeSession();
    swarm.update(0, 0, 0, 0.5, 0.25);
    const gems = session["parts"].gems;
    gems.drop(0.5, 0, xpToNext(1));
    session.update(1 / 60, STILL);
    session.offers = [{ kind: "recruit", id: "archer", star: 1, isNew: true }];
    session.choose(0);
    play(session, 1);
    const p = session.army.list[0].position;
    dummy(swarm, p.x + 4, p.z + 4);
    play(session, 5);
    const [archer] = session.meter.list("soldier");
    expect(archer.id).toBe("archer");
    expect(archer.damage).toBeGreaterThan(0);
    expect(archer.time).toBeCloseTo(6, 0);
    session.restart();
    expect(session.meter.total).toBe(0);
  });
});

/** Damage the starting whirl does to a dummy in 3 s, with `stacks` of 無盡之力. */
function whirlDamage(stacks: number): number {
  const { session, swarm } = makeSession();
  for (let k = 1; k <= stacks; k++) session.loadout.apply({ kind: "endless", id: "might", stacks: k });
  session["syncLoadout"]();
  dummy(swarm, 1, 0);
  play(session, 3);
  return session.meter.list("weapon")[0].damage;
}

describe("endless might", () => {
  it("raises the hero's weapon damage by 5% a stack", () => {
    expect(whirlDamage(5) / whirlDamage(0)).toBeCloseTo(1.05 ** 5, 2);
  });
});
