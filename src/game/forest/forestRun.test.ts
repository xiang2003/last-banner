import { describe, expect, it } from "vitest";
import { secretFor, secretSites } from "../../content/secrets";
import { STAGES } from "../../content/stages";
import { makeRun, step, STILL, wait, type Run } from "../../test-support/towerRun";
import { Bot } from "../Bot";
import { Secrets, type SecretEvent } from "../Secrets";
import { groundTaken } from "./taken";

const SECRET = secretFor("forest")!;
const SITES = secretSites(SECRET);
const DT = 1 / 60;

function stones(seed = 1) {
  const secrets = new Secrets();
  const events: [SecretEvent, number][] = [];
  secrets.onEvent = (event, _x, _z, value) => events.push([event, value]);
  secrets.use(SECRET, seed);
  const stand = (x: number, z: number, seconds: number) => {
    for (let t = 0; t < seconds; t += DT) secrets.update(DT, x, z);
  };
  const [mx, mz] = [7, -27];
  /** Step on the stone `k`, from the middle of the ring and back to it. */
  const tread = (k: number) => {
    stand(SITES[k][0], SITES[k][1], 0.1);
    stand(mx, mz, 0.1);
  };
  return { secrets, events, tread, listen: (seconds: number) => stand(mx, mz, seconds), stand };
}
const cries = (events: [SecretEvent, number][]) => events.filter(([e]) => e === "cry").map(([, k]) => k);

/** Walk the hero onto each stone in the order they cry. */
function solve(run: Run): void {
  for (const k of run.session.secrets.order) {
    run.hero.position.set(SITES[k][0], 0, SITES[k][1]);
    wait(run, 0.2);
    run.hero.position.set(7, 0, -27);
    wait(run, 0.2);
  }
}

describe("群獸石環", () => {
  it("cries once each while the hero is near, over and over in the same order", () => {
    const { events, listen, secrets, stand } = stones();
    stand(0, 0, 5);
    expect(events).toEqual([]);
    listen(16);
    const heard = cries(events);
    expect(heard.length).toBeGreaterThanOrEqual(10);
    expect(heard.slice(0, 5)).toEqual([...secrets.order]);
    expect(heard.slice(5, 10)).toEqual([...secrets.order]);
    expect([...secrets.order].toSorted()).toEqual([0, 1, 2, 3, 4]);
  });

  it("has another order from run to run", () => {
    const orders = new Set(Array.from({ length: 12 }, (_, k) => stones(k).secrets.order.join("")));
    expect(orders.size).toBeGreaterThan(6);
  });

  it("opens when they are walked in that order; a wrong one silences them all", () => {
    const { secrets, events, tread } = stones();
    const [a, b, c, d, e] = secrets.order;
    tread(b);
    expect(events.at(-1)).toEqual(["fail", 0]);
    tread(a);
    tread(b);
    expect(secrets.litCount).toBe(2);
    tread(e);
    expect(secrets.litCount).toBe(0);
    for (const k of [a, b, c, d]) tread(k);
    expect(secrets.solved).toBe(false);
    tread(e);
    expect(secrets.solved).toBe(true);
    expect(events.filter(([name]) => name === "solved")).toHaveLength(1);
  });

  it("brings the white stag once, for the rest of the run only", () => {
    const run = makeRun("forest", false);
    solve(run);
    expect(run.session.boons).toEqual(["forestFriend"]);
    solve(run);
    expect(run.session.boons).toEqual(["forestFriend"]);
    expect(run.session.friend.def).not.toBeNull();
    run.session.restart();
    expect(run.session.friend.def).toBeNull();
    expect(run.session.boons).toEqual([]);
  });
});

describe("a run in the forest", () => {
  it("has old trees and brambles; no other land has", () => {
    const forest = makeRun("forest", false).session;
    expect(forest.eldertrees.def).toBe(STAGES.forest.eldertrees);
    expect(forest.brambles.def).toBe(STAGES.forest.brambles);
    const { eldertrees, brambles } = makeRun("graveyard", false).session;
    expect([eldertrees.def, brambles.def]).toEqual([null, null]);
  });

  it("leaves the way round every tree free of brambles", () => {
    const { eldertrees, brambles } = makeRun("forest", false).session;
    let nearest = Infinity;
    let trees = 0;
    eldertrees.forEachTree(0, 0, 80, (x, z) => {
      trees++;
      brambles.forEachBush(x, z, 6, (bx, bz) => (nearest = Math.min(nearest, Math.hypot(bx - x, bz - z))));
    });
    expect(trees).toBeGreaterThan(40);
    expect(nearest).toBeGreaterThan(3.6);
    expect(nearest).toBeLessThan(6);
  });

  it("slows the hero in the brambles, and their own blows cut a way", () => {
    const run = makeRun("forest", false);
    const { session, hero } = run;
    let at = { x: 0, z: 0 };
    session.brambles.forEachBush(0, 0, 30, (x, z) => (at = { x, z }));
    hero.position.set(at.x, 0, at.z);
    step(run);
    expect(hero.slowMul).toBeCloseTo(STAGES.forest.brambles!.slow);
    // (The sword goes round by itself.)
    wait(run, 3);
    expect(session.brambles.slowAt(at.x, at.z)).toBe(1);
  });

  it("tells what an old tree and the stones want, once each", () => {
    const run = makeRun("forest", false);
    const { session, hero } = run;
    const heard: string[] = [];
    const stand = (x: number, z: number, seconds: number) => {
      hero.position.set(x, 0, z);
      for (let t = 0; t < seconds; t += 0.5) {
        wait(run, 0.5);
        if (heard.at(-1) !== session.announcement) heard.push(session.announcement);
      }
    };
    const { x, z } = session.eldertrees.nearestAsleep(0, 0, 20)!;
    stand(0, 0, 1);
    stand(x + 3, z, 1);
    stand(0, 0, 4);
    stand(x + 3, z, 1);
    stand(7, -27, 9);
    expect(heard.filter((text) => text.includes("繞古樹走一圈"))).toHaveLength(1);
    expect(heard.filter((text) => text.includes("記住先後"))).toHaveLength(1);
  });

  it("the crowd cannot wake a tree, whoever walks where", () => {
    const run = makeRun("forest", false);
    wait(run, 20);
    expect(run.session.eldertrees.woken).toBe(0);
  });

  it("the bot wakes trees on its way", () => {
    const run = makeRun("forest", false, 5);
    const bot = new Bot(5);
    const move = { ...STILL };
    for (let k = 0; k < 30 * 90; k++) {
      if (run.session.state === "levelup") run.session.choose(bot.pick(run.session));
      bot.steer(run.session, run.swarm, run.gems, move);
      step(run, move);
    }
    expect(run.session.eldertrees.woken).toBeGreaterThan(0);
  });
});

describe("the stones' clearing", () => {
  it("is far from the start, and clear of old trees and brambles", () => {
    const { eldertrees, brambles } = makeRun("forest", false).session;
    let near = 0;
    for (const [x, z] of SITES) {
      expect(Math.hypot(x, z)).toBeGreaterThan(20);
      eldertrees.forEachTree(x, z, 6, () => near++);
      brambles.forEachBush(x, z, 3, () => near++);
    }
    expect(near).toBe(0);
  });
});

describe("the ground taken", () => {
  it("leaves the rings and the brambles free of scenery; other lands grow it anywhere", () => {
    expect(groundTaken(STAGES.graveyard)).toBeUndefined();
    const taken = groundTaken(STAGES.forest)!;
    const { eldertrees, brambles } = makeRun("forest", false).session;
    const trees: boolean[] = [];
    eldertrees.forEachTree(0, 0, 40, (x, z) => trees.push(taken(x + 3, z, 3), taken(x + 3, z, 0)));
    expect(new Set(trees.filter((_, k) => k % 2 === 0))).toEqual(new Set([true]));
    const bushes: boolean[] = [];
    brambles.forEachBush(0, 0, 40, (x, z) => bushes.push(taken(x, z, 1)));
    expect(bushes.every(Boolean)).toBe(true);
    expect(taken(0, 0, 3)).toBe(false);
  });
});
