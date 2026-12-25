import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { STAGES } from "../../content/stages";
import { makeSwarm, place } from "../../test-support/fixtures";
import { CueLog } from "../cues";
import { Hazards } from "../Hazards";
import { Eldertrees, turned } from "./Eldertrees";

const DT = 1 / 60;
const DEF = STAGES.forest.eldertrees!;
const TAU = Math.PI * 2;

interface Spot {
  x: number;
  z: number;
  golden: boolean;
}

function spots(seed = 0, reach = 50): Spot[] {
  const trees = new Eldertrees();
  trees.use(DEF, seed);
  const list: Spot[] = [];
  trees.forEachTree(0, 0, reach, (x, z, _state, _key, golden) => list.push({ x, z, golden }));
  return list;
}

const places = (list: Spot[]) => list.map(({ x, z }) => [x, z]);

function wood(seed = 0, tree = spots(seed)[0]) {
  const { swarm, time } = makeSwarm();
  const cues = new CueLog();
  const hazards = new Hazards();
  hazards.cues = cues;
  const trees = new Eldertrees();
  trees.use(DEF, seed);
  const chests: boolean[] = [];
  trees.onWake = (_x, _z, golden) => chests.push(golden);
  const { x, z } = tree;
  const stand = (hx: number, hz: number) => {
    time.value += DT;
    trees.update(DT, time.value, hx, hz, 100, swarm, hazards, cues);
  };
  /** Walk `turns` round the tree from the angle `from`, at `r` metres; four seconds for a whole turn. */
  const round = (turns: number, from = 0, r = 2.5, seconds = Math.abs(turns) * 4) => {
    const steps = Math.ceil(seconds / DT);
    for (let k = 1; k <= steps; k++) {
      const a = from + (turns * TAU * k) / steps;
      stand(x + Math.cos(a) * r, z + Math.sin(a) * r);
    }
  };
  /** Let `seconds` pass with the hero far away. */
  const away = (seconds: number) => {
    for (let t = 0; t < seconds; t += DT) stand(x + 20, z);
  };
  /** An enemy that stays where it is put. */
  const enemy = (dx: number, dz: number, kind: keyof typeof ENEMY_INDEX = "skeleton") => {
    const i = swarm.spawnAt(x + dx, z + dz, 1e6, ENEMY_INDEX[kind]);
    place(swarm, i, x + dx, z + dz);
    // (Who is near is looked up as of the swarm's last step.)
    swarm.update(DT, x + 25, z, 0.5, 0.25);
    place(swarm, i, x + dx, z + dz);
    return i;
  };
  const state = () => [...trees.touched.values()].find((t) => t.x === x && t.z === z);
  return { trees, swarm, time, cues, hazards, x, z, round, stand, away, enemy, state, chests };
}

describe("the way round", () => {
  it("is the short one, also across ±π", () => {
    expect(turned(0, 0.5)).toBeCloseTo(0.5);
    expect(turned(3, -3)).toBeCloseTo(TAU - 6);
    expect(turned(-3, 3)).toBeCloseTo(6 - TAU);
  });
});

describe("where they stand", () => {
  it("is the same every run, clear of the start, with some near it", () => {
    const list = spots();
    expect(list).toEqual(spots());
    expect(list.length).toBeGreaterThan(20);
    const far = list.map(({ x, z }) => Math.hypot(x, z));
    expect(Math.min(...far)).toBeGreaterThanOrEqual(7);
    expect(Math.min(...far)).toBeLessThan(16);
  });

  it("does not change with the run, only which of them are golden: a few", () => {
    const a = spots(11, 160);
    const b = spots(4711, 160);
    expect(places(a)).toEqual(places(b));
    const golden = a.filter((t) => t.golden);
    expect(golden).not.toEqual(b.filter((t) => t.golden));
    expect(golden.length / a.length).toBeGreaterThan(DEF.golden / 3);
    expect(golden.length / a.length).toBeLessThan(DEF.golden * 3);
  });
});

describe("walking round one", () => {
  it("counts the way in both directions, across ±π, and going back empties the ring", () => {
    const { round, state, trees } = wood();
    round(0.5);
    expect(state()!.turn).toBeCloseTo(0.5, 1);
    round(-0.25, Math.PI);
    expect(state()!.turn).toBeCloseTo(0.25, 1);
    round(-0.75, Math.PI / 2);
    expect(state()!.turn).toBeCloseTo(-0.5, 1);
    expect(trees.woken).toBe(0);
    round(-0.55, Math.PI);
    expect(trees.woken).toBe(1);
  });

  it("wakes it only once the ring is full", () => {
    const { round, trees } = wood();
    round(0.97, 2);
    expect(trees.woken).toBe(0);
    round(0.06, 2 + 0.97 * TAU);
    expect(trees.woken).toBe(1);
  });

  it("does not count standing, nor stepping away and back in elsewhere", () => {
    const { round, stand, state, x, z } = wood();
    round(0.4);
    const before = state()!.turn;
    for (let k = 0; k < 60; k++) stand(x + Math.cos(0.4 * TAU) * 2.5, z + Math.sin(0.4 * TAU) * 2.5);
    expect(state()!.turn).toBeCloseTo(before, 5);
    stand(x + 9, z);
    stand(x + 2.5, z);
    expect(state()!.turn).toBeLessThan(before);
    expect(state()!.turn).toBeGreaterThan(before - 0.05);
  });

  it("is forgotten after a while away", () => {
    const { round, away, state } = wood();
    round(0.5);
    away(1);
    expect(state()!.turn).toBeCloseTo(0.5 - DEF.drain, 1);
    away(2);
    expect(state()).toBeUndefined();
  });
});

describe("awake", () => {
  it("strikes the common crowd within its roots, again and again, then sleeps a minute", () => {
    const { round, away, trees, swarm, enemy, cues } = wood();
    const near = enemy(4, 0);
    const far = enemy(DEF.roots + 2, 0);
    const giant = enemy(0, 4, "armoredGiant");
    round(1.02);
    expect(trees.woken).toBe(1);
    away(DEF.seconds + 1);
    expect(cues.count("treeRoots")).toBeGreaterThan(DEF.seconds / DEF.every - 3);
    expect(1e6 - swarm.hp[near]).toBeCloseTo(cues.count("treeRoots") * 100 * DEF.strike, -1);
    expect(swarm.hp[far]).toBe(1e6);
    expect(swarm.hp[giant]).toBe(1e6);
    round(1.1);
    expect(trees.woken).toBe(1);
    away(DEF.sleeps);
    round(1.02);
    expect(trees.woken).toBe(2);
  });

  it("heals the soldiers under its crown, not the ones outside, nor past their full health", () => {
    const { round, trees, x, z } = wood();
    const soldier = (dx: number, hp: number) => ({
      alive: true,
      maxHp: 100,
      hp,
      position: { x: x + dx, z },
    });
    const [under, outside, whole] = [soldier(3, 50), soldier(DEF.crown + 1, 50), soldier(2, 99.99)];
    trees.mend(1, [under, outside, whole]);
    expect(under.hp).toBe(50);
    round(1.02);
    trees.mend(1, [under, outside, whole]);
    expect(under.hp).toBeCloseTo(50 + 100 * DEF.heal);
    expect(outside.hp).toBe(50);
    expect(whole.hp).toBe(100);
    expect(trees.shelters(x + 3, z)).toBe(true);
    expect(trees.shelters(x + DEF.crown + 1, z)).toBe(false);
  });

  it("gives a chest if it is golden, to so many of them in a run", () => {
    const seed = 11;
    const golden = spots(seed, 200).filter((t) => t.golden);
    expect(golden.length).toBeGreaterThan(DEF.chests);
    const { trees, chests } = wood(seed);
    let t = 0;
    const { swarm } = makeSwarm();
    for (const { x, z } of golden.slice(0, DEF.chests + 1))
      for (let k = 0; k <= 130; k++) {
        t += DT;
        trees.update(DT, t, x + Math.cos(k / 20) * 2, z + Math.sin(k / 20) * 2, 100, swarm);
      }
    expect(chests).toEqual([true, true, false]);
  });
});

describe("turned against the hero", () => {
  it("announces its roots under them, until they walk round it", () => {
    const { trees, hazards, stand, round, x, z } = wood();
    expect(trees.rouse(x, z, 3)).toHaveLength(1);
    expect(trees.shelters(x, z)).toBe(false);
    for (let k = 0; k < 60; k++) stand(x + 3, z);
    const mark = hazards.list.find((h) => h.role === "strike")!;
    expect([mark.x, mark.z, mark.radius]).toEqual([x + 3, z, DEF.foe.radius]);
    round(1.05);
    expect(trees.woken).toBe(1);
    expect(trees.shelters(x + 3, z)).toBe(true);
  });

  it("only so many of the nearest, and none that is awake for the hero", () => {
    const { trees, round, x, z } = wood();
    round(1.02);
    const woken = trees.rouse(x, z, 40, 3);
    expect(woken).toHaveLength(3);
    expect(woken.some((t) => t.x === x && t.z === z)).toBe(false);
  });
});

describe("its trunk", () => {
  it("lets nobody through: neither the hero nor the common crowd", () => {
    const { trees, swarm, stand, enemy, x, z } = wood();
    const at = { x: x + 0.3, z };
    trees.keepOut(at, 0.4);
    expect(Math.hypot(at.x - x, at.z - z)).toBeCloseTo(DEF.trunk + 0.4);
    const middle = { x, z };
    trees.keepOut(middle, 0.4);
    expect(Math.hypot(middle.x - x, middle.z - z)).toBeCloseTo(DEF.trunk + 0.4);
    const i = enemy(0.4, 0.1);
    stand(x + 6, z);
    expect(Math.hypot(swarm.x[i] - x, swarm.z[i] - z)).toBeGreaterThan(DEF.trunk * 0.95);
  });

  it("is not there while the field is put aside, and the clock of the trees stands still", () => {
    const { trees, round, away, x, z } = wood();
    round(1.02);
    const back = trees.putAside();
    away(DEF.seconds + 1);
    const at = { x, z };
    trees.keepOut(at, 0.4);
    expect(at).toEqual({ x, z });
    back();
    expect(trees.shelters(x + 1, z)).toBe(true);
  });
});
