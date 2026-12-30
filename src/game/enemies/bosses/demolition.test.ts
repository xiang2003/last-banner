import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../../content/enemies";
import { DEMOLITION_MASTER } from "../../../content/lands/frost/bosses";
import { BARREL, FIGURES, FIGURE_ORDER, FUSE, MINE, RIDE } from "../../../content/lands/frost/works";
import { bossBench } from "../../../test-support/bossBench";
import { angleFrom } from "../../angles";
import type { DemolitionMasterBrain } from "./demolition";

const GRUNT = ENEMY_INDEX.frostGrunt;

/** He has set out his first figure, and its fuse has just caught. */
function lit(options?: Parameters<typeof bossBench>[1]) {
  const bench = bossBench<DemolitionMasterBrain>("demolitionMaster", { x: 9, hp: 1e5, ...options });
  const { powder } = bench.hazards.frost;
  bench.hero.maxHp = bench.hero.hp = 1e6;
  bench.until(() => powder.fuse !== null && powder.fuse.waits <= 0, 6);
  /** The hero stands `ahead` metres before the spark (or behind it). */
  const standBy = (ahead: number, aside = 0) => {
    const spot = { x: 0, z: 0 };
    powder.pointAt(powder.fuse!, powder.fuse!.spark + ahead, spot);
    bench.hero.position.x = spot.x + aside;
    bench.hero.position.z = spot.z;
  };
  /** He does nothing more, but what he has set out goes on. */
  const rest = () => (bench.brain.dazed = 1e3);
  return { ...bench, powder, standBy, rest };
}

/** …and is about to jump onto his barrel. */
function riding(options?: Parameters<typeof bossBench>[1]) {
  const bench = bossBench<DemolitionMasterBrain>("demolitionMaster", { x: 6, hp: 1e5, ...options });
  bench.hero.maxHp = bench.hero.hp = 1e6;
  const i = bench.at();
  bench.swarm.hp[i] = bench.swarm.maxHp[i] * DEMOLITION_MASTER.angryAt;
  bench.until(() => bench.brain.rides > 0, 4);
  return { ...bench, powder: bench.hazards.frost.powder };
}

describe("爆破大師's fuse", () => {
  it("a figure of barrels comes down round the hero, and the fuse runs from him through all of them", () => {
    const { powder, cues, swarm, at } = lit();
    const count = FIGURES[FIGURE_ORDER[0]].places.length / 2;
    expect(powder.barrels.map((b) => b.state)).toEqual(Array.from({ length: count }, () => "stands"));
    expect(cues.count("frostBarrel")).toBe(count);
    const { points, along } = powder.fuse!;
    expect(points.length).toBe((count + 1) * 2);
    expect(Math.hypot(points[0] - swarm.x[at()], points[1] - swarm.z[at()])).toBeLessThan(2);
    expect(along).toEqual(along.toSorted((a, b) => a - b));
    expect(powder.barrels.map((b) => b.at)).toEqual(along.slice(1));
  });

  it("left alone it sets off one after the other, each announced before it goes up", () => {
    const { powder, cues, until, time, hero, rest } = lit();
    rest();
    hero.position.x = 40;
    const count = powder.barrels.length;
    const hissed: number[] = [];
    const blown: number[] = [];
    until(() => {
      if (cues.count("frostHiss") > hissed.length) hissed.push(time.value);
      if (cues.count("frostBlast") > blown.length) blown.push(time.value);
      return blown.length === count;
    }, 14);
    expect(blown).toHaveLength(count);
    for (const [k, at] of blown.entries()) expect(at - hissed[k]).toBeGreaterThan(BARREL.warn - 0.05);
    expect(hissed[1] - hissed[0]).toBeGreaterThan(0.5);
    expect(powder.busy).toBe(false);
  });

  it("a foot on it before the spark puts it out, and nothing goes up any more", () => {
    const { powder, cues, until, standBy, rest, hero, step } = lit();
    rest();
    until(() => powder.fuse!.spark > 0.5, 2);
    standBy(FUSE.before * 0.5);
    step();
    expect(powder.fuse).toBeNull();
    expect(cues.count("frostStamp")).toBe(1);
    expect(powder.barrels.every((b) => b.state === "dud")).toBe(true);
    hero.position.x = 40;
    until(() => false, BARREL.lies + 0.5);
    expect(cues.count("frostBlast")).toBe(0);
    expect(powder.barrels).toHaveLength(0);
  });

  it("too far ahead, beside it or behind the spark, a foot changes nothing", () => {
    const { powder, until, standBy, rest, step } = lit();
    rest();
    until(() => powder.fuse!.spark > 1.5, 2);
    const wrong = [
      [FUSE.before + 0.8, 0],
      [1, FUSE.foot + 1.5],
      [-1.2, 0],
    ];
    for (const [ahead, aside] of wrong) {
      standBy(ahead, aside);
      step();
      expect(powder.fuse).not.toBeNull();
    }
  });

  it("whoever stands beside a barrel that goes up is hit; the crowd as well, but not he himself", () => {
    const { powder, hero, swarm, until, rest, lost, at, cues } = lit();
    rest();
    const [first] = powder.barrels;
    swarm.moveTo(at(), first.x + 1, first.z);
    const grunt = swarm.uid[swarm.spawnAt(first.x - 0.5, first.z, 10, GRUNT)];
    const his = swarm.hp[at()];
    let most = 0;
    until(() => {
      hero.position.set(first.x, 0, first.z + 1.4);
      most = Math.max(most, lost());
      return cues.count("frostBlast") > 0 && most > 0;
    }, 8);
    expect(most).toBeCloseTo(BARREL.damage, 5);
    const k = swarm.indexOf(grunt);
    expect(k < 0 || !swarm.isAlive(k)).toBe(true);
    expect(swarm.hp[at()]).toBe(his);
  });

  it("a barrel that is left over can be kicked: it runs at him, hurts him, dazes him and lays him open", () => {
    const { powder, hero, swarm, until, standBy, step, at, brain, cues, time } = lit();
    until(() => powder.fuse!.spark > 0.5, 2);
    standBy(1);
    step();
    hero.position.set(-30, 0, 0);
    const [dud] = powder.barrels;
    const before = swarm.hp[at()];
    until(() => dud.of - dud.left >= BARREL.tips, 1);
    hero.position.set(dud.x + 0.4, 0, dud.z);
    step();
    expect(dud.state).toBe("rolls");
    hero.position.set(-30, 0, 0);
    expect(until(() => cues.count("frostBackfire") > 0, BARREL.runs)).toBe(true);
    expect(before - swarm.hp[at()]).toBeCloseTo(swarm.maxHp[at()] * BARREL.share, 0);
    expect(swarm.isExposed(at())).toBe(true);
    step();
    expect(brain.dazed).toBeGreaterThan(BARREL.daze - 0.1);
    expect(brain.status).toBe("炸昏了");
    const began = time.value;
    until(() => brain.dazed <= 0, 4);
    expect(time.value - began).toBeCloseTo(BARREL.daze, 1);
  });

  it("a kicked barrel may be his end: the others go with him, and the field goes on", () => {
    const { powder, hazards, hero, swarm, until, standBy, step, at, cues } = lit();
    until(() => powder.fuse!.spark > 0.5, 2);
    standBy(1);
    step();
    hero.position.set(-30, 0, 0);
    const dud = powder.barrels.at(-1)!;
    until(() => dud.of - dud.left >= BARREL.tips, 1);
    hero.position.set(dud.x + 0.4, 0, dud.z);
    step();
    expect(dud.state).toBe("rolls");
    hero.position.set(-30, 0, 0);
    expect(powder.barrels.length).toBeGreaterThan(2);
    swarm.hp[at()] = 1;
    // (He yields, or his duel is over: whoever hears of it takes back at once what he has set up.)
    swarm.onDeath = (_x, _z, _kind, i) => hazards.withdraw(swarm.uid[i]);
    expect(until(() => cues.count("frostBackfire") > 0, BARREL.runs)).toBe(true);
    expect(powder.barrels).toEqual([]);
  });

  it("the figures follow one another, inside an arena every barrel of theirs", () => {
    const { hazards, brain, until, hero } = lit({ x: 4 });
    hazards.bounds = { x: 0, z: 0, radius: 7 };
    hero.position.set(5.5, 0, 0);
    hazards.frost.clear();
    const seen: number[] = [];
    let far = 0;
    until(() => {
      const { barrels } = hazards.frost.powder;
      if (barrels.length > 0 && barrels.every((b) => b.state === "falls")) {
        far = Math.max(far, ...barrels.map((b) => Math.hypot(b.x, b.z)));
        seen.push(barrels.length);
        hazards.frost.clear();
      }
      return seen.length === 3;
    }, 60);
    expect(far).toBeGreaterThan(5);
    expect(far).toBeLessThanOrEqual(6.01);
    const order = [1, 2, 3].map((k) => FIGURES[FIGURE_ORDER[k % FIGURE_ORDER.length]].places.length / 2);
    expect(seen).toEqual(order);
    expect(brain.angry).toBe(false);
  });
});

describe("爆破大師 on his barrel", () => {
  it("past half his HP he rides at the hero in curves no tighter than a barrel's, and jumps off at the end", () => {
    const { brain, powder, step, until, hero, swarm, at, cues } = riding();
    expect(cues.count("bossPhase")).toBe(1);
    expect(cues.count("frostRide")).toBe(1);
    // He finds his balance first.
    const [x, z] = [swarm.x[at()], swarm.z[at()]];
    until(() => brain.rides <= RIDE.seconds, 2);
    expect(Math.hypot(swarm.x[at()] - x, swarm.z[at()] - z)).toBeLessThan(0.3);
    hero.position.set(0, 0, 9);
    let { way } = powder.ride!;
    let most = 0;
    until(() => {
      const now = powder.ride?.way ?? way;
      most = Math.max(most, Math.abs(angleFrom(way, now)));
      way = now;
      return brain.rides <= 0;
    }, RIDE.seconds + 1);
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(RIDE.turns / 60 + 1e-6);
    expect(powder.ride).toBeNull();
    expect(brain.dazed).toBeGreaterThan(0);
    expect(swarm.isExposed(at())).toBe(true);
    step();
    expect(powder.barrels.some((b) => b.state === "lit")).toBe(true);
  });

  it("drops mines, and one hisses before it goes up under the hero", () => {
    const { powder, until, hero, cues, brain, step, lost } = riding();
    hero.position.set(0, 0, 30);
    until(() => powder.mines.some((m) => m.state === "lies"), RIDE.seconds);
    brain.dazed = 1e3;
    powder.ride = null;
    const mine = powder.mines.find((m) => m.state === "lies")!;
    hero.position.set(mine.x + MINE.near * 0.8, 0, mine.z);
    step();
    expect(mine.state).toBe("hisses");
    expect(cues.count("frostHiss")).toBe(1);
    let most = 0;
    until(() => {
      most = Math.max(most, lost());
      return cues.count("frostBlast") > 0 && most > 0;
    }, MINE.warn + 0.2);
    expect(most).toBeCloseTo(MINE.damage, 5);
  });

  it("a kicked barrel throws him off it", () => {
    const { powder, brain, until, hero } = riding();
    until(() => brain.rides <= RIDE.seconds - 1, 3);
    hero.position.set(0, 0, 30);
    powder.light(brain.maker, 0, 28, 0);
    const [b] = powder.barrels.slice(-1);
    b.state = "rolls";
    b.left = BARREL.runs;
    expect(until(() => brain.dazed > 0, BARREL.runs)).toBe(true);
    expect([brain.rides, powder.ride, brain.status]).toEqual([0, null, "炸昏了"]);
  });

  it("stays inside an arena", () => {
    const { hazards, until, swarm, at, brain, hero } = riding({ x: 3 });
    hazards.bounds = { x: 0, z: 0, radius: 7 };
    hero.position.set(-5, 0, 3);
    let far = 0;
    until(() => {
      far = Math.max(far, Math.hypot(swarm.x[at()], swarm.z[at()]));
      return brain.rides <= 0;
    }, RIDE.seconds + 2);
    expect(far).toBeLessThan(7);
  });

  it("copes with a field that was cleared under him, and lifts no hand while others fight", () => {
    const cleared = riding();
    cleared.hazards.clear();
    cleared.step();
    expect(cleared.brain.rides).toBe(0);
    const { ctx, step, powder, brain, until, hazards } = lit();
    ctx.watching = true;
    step();
    expect([powder.busy, hazards.list.length, brain.status]).toEqual([false, 0, ""]);
    until(() => hazards.frost.busy || hazards.list.length > 0, 10);
    expect([powder.busy, hazards.list.length]).toEqual([false, 0]);
  });

  it("takes everything with him when he falls", () => {
    const { ctx, brain, powder, hazards } = lit();
    powder.drop(brain.maker, 1, 1);
    brain.fell(ctx);
    expect([powder.busy, hazards.list.length]).toEqual([false, 0]);
  });
});
