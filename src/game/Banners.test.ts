import { describe, expect, it } from "vitest";
import { ENEMIES, ENEMY_INDEX } from "../content/enemies";
import { BOON, type Spot } from "../content/secrets";
import { STAGES } from "../content/stages";
import { NO_BOOSTS } from "../content/armory";
import { makeArmy, makeGems, makeHero, makeSwarm, place } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { Banners } from "./Banners";
import { CueLog } from "./cues";
import { Session } from "./Session";

const DT = 1 / 60;
const DEF = STAGES.citadel.banners!;

function field() {
  const { swarm, time } = makeSwarm();
  const banners = new Banners();
  const events: string[] = [];
  banners.onEvent = (e) => events.push(e);
  banners.use(DEF);
  const b = banners.nearestRed(0, 0, 60)!;
  const stand = (x: number, z: number, seconds: number) => {
    for (let t = 0; t < seconds; t += DT) {
      time.value += DT;
      banners.update(DT, time.value, x, z, swarm);
    }
  };
  return { swarm, time, banners, events, b, stand };
}

function spots(): number[] {
  const banners = new Banners();
  banners.use(DEF);
  const list: number[] = [];
  banners.forEachBanner(0, 0, 40, (x, z) => list.push(x, z));
  return list;
}

describe("war banners", () => {
  it("stand at the same spots every run, clear of the start, with some near it", () => {
    const list = spots();
    expect(list).toEqual(spots());
    expect(list.length).toBeGreaterThan(8);
    for (let k = 0; k < list.length; k += 2)
      expect(Math.hypot(list[k], list[k + 1])).toBeGreaterThanOrEqual(9);
  });

  it("a stage without them has none", () => {
    const banners = new Banners();
    banners.use(STAGES.heaven.banners);
    expect(banners.nearestRed(0, 0, 100)).toBeNull();
    expect(banners.guards(0, 0)).toBe(false);
  });

  it("are captured by standing beside them, and the progress drains slowly when left", () => {
    const { banners, events, b, stand } = field();
    stand(b.x, b.z, DEF.captureSeconds / 2);
    expect(banners.nearestRed(b.x, b.z, 1)!.progress).toBeCloseTo(0.5, 1);
    stand(b.x + 10, b.z, 1);
    expect(banners.nearestRed(b.x, b.z, 1)!.progress).toBeCloseTo(0.5 - DEF.drain / DEF.captureSeconds, 1);
    expect(banners.guards(b.x, b.z)).toBe(false);
    stand(b.x, b.z, DEF.captureSeconds);
    expect(events).toEqual(["captured"]);
    expect(banners.captures).toBe(1);
    expect(banners.guards(b.x + DEF.guard - 0.1, b.z)).toBe(true);
    expect(banners.guards(b.x + DEF.guard + 0.1, b.z)).toBe(false);
  });

  it("rouse the common crowd near a red one, not the elites, and stop once taken", () => {
    const { swarm, banners, b, stand } = field();
    const near = swarm.spawnAt(b.x + 3, b.z, 100, ENEMY_INDEX.peasant);
    const far = swarm.spawnAt(b.x + DEF.aura + 3, b.z, 100, ENEMY_INDEX.peasant);
    const giant = swarm.spawnAt(b.x, b.z + 3, 100, ENEMY_INDEX.armoredGiant);
    for (const [i, x, z] of [
      [near, b.x + 3, b.z],
      [far, b.x + DEF.aura + 3, b.z],
      [giant, b.x, b.z + 3],
    ])
      place(swarm, i, x, z);
    swarm.rouseDamage = DEF.damage;
    swarm.update(DT, b.x + 12, b.z, 0.5, 0.25);
    place(swarm, near, b.x + 3, b.z);
    stand(b.x + 12, b.z, 0.3);
    expect([near, far, giant].map((i) => swarm.isRoused(i))).toEqual([true, false, false]);
    expect(swarm.mightOf(near)).toBe(DEF.damage);
    expect(swarm.mightOf(giant)).toBe(1);
    stand(b.x, b.z, DEF.captureSeconds + 0.5);
    expect(banners.gold).toHaveLength(1);
    expect(swarm.isRoused(near)).toBe(false);
  });

  it("the usurper takes back the gold ones in reach; they can be captured again", () => {
    const { banners, events, b, stand } = field();
    stand(b.x, b.z, DEF.captureSeconds + 0.1);
    expect(banners.retake(b.x + 50, b.z, 20)).toBe(0);
    expect(banners.retake(b.x + 5, b.z, 20)).toBe(1);
    expect(events).toEqual(["captured", "lost"]);
    expect(banners.gold).toHaveLength(0);
    stand(b.x, b.z, DEF.captureSeconds + 0.1);
    expect(banners.captures).toBe(2);
  });
});

function run() {
  const { swarm, time } = makeSwarm({ capacity: 400 });
  const hero = makeHero();
  const cues = new CueLog();
  const army = makeArmy();
  const session = new Session({ hero, army, swarm, gems: makeGems(), time, cues, rng: seededRng(3) });
  session.restart(NO_BOOSTS, "commander", "citadel", false);
  const stand = (x: number, z: number, seconds: number) => {
    hero.position.set(x, 0, z);
    for (let t = 0; t < seconds && session.state === "playing"; t += DT) session.update(DT, { x: 0, z: 0 });
  };
  return { session, hero, swarm, cues, army, stand };
}

describe("war banners in a run", () => {
  it("a capture heals the hero, pushes the enemies away and guards the army", () => {
    const { session, hero, swarm, cues, army, stand } = run();
    const b = session.banners.nearestRed(0, 0, 60)!;
    hero.hp = hero.maxHp * 0.5;
    stand(b.x, b.z, DEF.captureSeconds - 0.2);
    const i = swarm.spawnAt(b.x, b.z + 4, 1e6, ENEMY_INDEX.halberdier);
    place(swarm, i, b.x, b.z + 4);
    const before = hero.hp;
    const uid = swarm.uid[i];
    const gap = () => {
      const k = swarm.indexOf(uid);
      return Math.hypot(swarm.x[k] - b.x, swarm.z[k] - b.z);
    };
    let closest = Infinity;
    while (session.banners.gold.length === 0) {
      closest = gap();
      stand(b.x, b.z, DT / 2);
    }
    stand(b.x, b.z, 0.2);
    expect(session.banners.gold).toHaveLength(1);
    expect(cues.count("bannerTouch")).toBe(1);
    expect(cues.count("bannerCapture")).toBe(1);
    expect(hero.hp - before).toBeGreaterThan(hero.maxHp * DEF.heal * 0.7);
    expect(gap()).toBeGreaterThan(closest + 0.5);
    expect(army.warBanners).toBe(session.banners);
  });

  it("the next stage starts without them, and nothing stays roused", () => {
    const { session, swarm } = run();
    expect(swarm.rouseHaste).toBe(DEF.haste);
    session.restart(NO_BOOSTS, "commander", "graveyard", false);
    expect(session.banners.def).toBeNull();
    expect(swarm.rouseHaste).toBe(1);
  });

  it("殘旗歸位 makes captures twice as fast", () => {
    const { session, stand } = run();
    const p = session.secrets.def!.puzzle as { from: Spot; home: Spot };
    stand(...p.home, 0.1);
    expect(session.secrets.solved).toBe(false);
    stand(...p.from, 0.1);
    expect(session.secrets.hasKey).toBe(true);
    stand(...p.home, 0.1);
    expect(session.boons).toEqual(["bannerHome"]);
    expect(session.banners.captureMul).toBe(BOON.bannerHome.captureMul);
    const b = session.banners.nearestRed(0, 0, 60)!;
    stand(b.x, b.z, DEF.captureSeconds / 2 + 0.1);
    expect(session.banners.captures).toBe(1);
  });
});

it("a tossed enemy flies to its spot, touches nobody on the way and gets up again", () => {
  const { swarm, time } = makeSwarm();
  const i = swarm.spawnAt(6, 0, 100, ENEMY_INDEX.peasant);
  place(swarm, i, 6, 0);
  let touched = 0;
  const step = (seconds: number) => {
    for (let t = 0; t < seconds; t += DT) {
      time.value += DT;
      touched = Math.max(touched, swarm.update(DT, 0, 0, 0.5, 0.25));
    }
  };
  step(DT);
  swarm.toss(i, 0, 0, 0.9, 0.5);
  step(0.45);
  expect(swarm.sinkOffset(i, time.value)).toBeGreaterThan(2);
  expect(touched).toBe(0);
  step(0.5);
  expect(Math.hypot(swarm.x[i], swarm.z[i])).toBeLessThan(1);
  expect(swarm.sinkOffset(i, time.value)).toBe(0);
  step(1);
  expect(touched).toBe(ENEMIES.peasant.contactDamage);
});
