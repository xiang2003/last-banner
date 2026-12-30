import { describe, expect, it } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { FROST_FIELD } from "../../content/lands/frost/terrain";
import { STAGES } from "../../content/stages";
import { place } from "../../test-support/fixtures";
import { snow } from "../../test-support/frostRun";
import { DT, makeRun, STILL, wait, type Run } from "../../test-support/towerRun";
import { seededRng } from "../../util/rng";
import { ANIM } from "../EnemySwarm";
import { Blizzard, type BlizzardEvent } from "./Blizzard";
import { Fires } from "./Fires";
import { Ice, shoreAt } from "./Ice";

const { fires: FIRE, blizzard: STORM, ice: ICE } = FROST_FIELD;
type Place = [x: number, z: number];

function land() {
  const fires = new Fires();
  const ice = new Ice(fires);
  fires.use(FIRE);
  ice.use(ICE);
  const braziers: Place[] = [];
  const lakes: [...Place, r: number, turn: number][] = [];
  fires.forEachFire(0, 0, 80, (x, z) => braziers.push([x, z]));
  ice.forEachLake(0, 0, 80, (...lake) => lakes.push(lake));
  return { fires, ice, braziers, lakes };
}
const { braziers, lakes } = land();
const near = ([ax, az]: readonly number[], [bx, bz]: readonly number[]) => Math.hypot(ax - bx, az - bz);
const byDistance = <T extends readonly number[]>(list: readonly T[]): T[] =>
  list.toSorted((a, b) => near(a, [0, 0]) - near(b, [0, 0]));
/** The nearest brazier, a place far from any, and the largest lake. */
const [BRAZIER] = byDistance(braziers);
const [LAKE] = lakes.toSorted((a, b) => b[2] - a[2]);

/** The blizzards' clock by itself. */
function clock() {
  const storm = new Blizzard();
  storm.use(STORM, seededRng(9));
  const seen: { at: number; what: BlizzardEvent }[] = [];
  let now = 0;
  const pass = (seconds: number, may = true) => {
    for (let t = 0; t < seconds; t += DT) {
      now += DT;
      const what = storm.update(DT, may);
      if (what) seen.push({ at: now, what });
    }
  };
  const times = (what: BlizzardEvent) => seen.filter((s) => s.what === what).map((s) => s.at);
  return { storm, pass, times };
}

/** One blizzard spent at a place: the shares of HP that are left, and what the hero's pace was. */
function weather(x: number, z: number, lit: boolean) {
  const run = snow();
  const { frost, stand, blow, enemy, hero, swarm, session } = run;
  if (lit) stand(x, z, FIRE.kindle + 0.1);
  session.loadout.weapons.clear();
  const foe = enemy(x + 3, z);
  blow();
  hero.hp = hero.maxHp;
  let slowest = 1;
  for (let t = 0; t < STORM.lasts + 0.2; t += DT) {
    // (The land's own crowd strikes: whoever else comes is sent away, so that only the weather counts.)
    for (let k = 0; k < swarm.count; k++) if (swarm.uid[k] !== foe) swarm.dismiss(k);
    stand(x, z, DT / 2);
    swarm.meek = true;
    const i = swarm.indexOf(foe);
    place(swarm, i, x + 3, z);
    slowest = Math.min(slowest, frost.slow);
  }
  return { ...run, hero: hero.hp / hero.maxHp, foe: swarm.hp[swarm.indexOf(foe)] / 1000, slowest };
}

/** The hero's speed at every step while he follows `move` from the middle of the lake. */
function glide(run: ReturnType<typeof snow>, seconds: number, move: { x: number; z: number }) {
  const speeds: number[] = [];
  const { hero, session } = run;
  for (let t = 0; t < seconds; t += DT) {
    const { x, z } = hero.position;
    session.update(DT, move);
    speeds.push(Math.hypot(hero.position.x - x, hero.position.z - z) / DT);
  }
  return speeds;
}

/** Somebody by the middle of the lake is shoved there. */
function shoved(kind: number, speed: number, on: Place) {
  const run = snow();
  const { stand, enemy, swarm, frost } = run;
  stand(...on, 0.1);
  const uid = enemy(on[0] + 1.2, on[1], kind);
  stand(...on, DT / 2);
  const i = swarm.indexOf(uid);
  swarm.shove(i, ...on, speed);
  return { run, uid, slips: frost.slips };
}

describe("the braziers of 霜嶺雪原", () => {
  it("stand at the same spots every run, clear of the start, and never far away", () => {
    expect(land().braziers).toEqual(braziers);
    expect(Math.min(...braziers.map((b) => near(b, [0, 0])))).toBeGreaterThanOrEqual(7);
    // Wherever the hero is, the next one is in reach of a run through the snow.
    const spots = Array.from({ length: 60 }, (_, k) => [Math.cos(k) * (k + 1), Math.sin(k) * (k + 1)]);
    const far = spots.map((s) => Math.min(...braziers.map((b) => near(b, s))));
    expect(Math.max(...far)).toBeLessThan(30);
  });

  it("light when somebody stands by them, burn down, and can be lit again", () => {
    const { fires } = land();
    const [x, z] = BRAZIER;
    const stand = (seconds: number, away = 0) => {
      for (let t = 0; t < seconds; t += DT) fires.update(DT, x + away, z, false);
    };
    stand(FIRE.kindle * 0.6);
    expect(fires.warms(x, z)).toBe(false);
    // Left too early, it cools again.
    stand(FIRE.kindle, 9);
    stand(FIRE.kindle * 0.6);
    expect(fires.warms(x, z)).toBe(false);
    stand(FIRE.kindle * 0.5);
    expect(fires.lit).toBe(1);
    expect(fires.warms(x + FIRE.warm - 0.1, z)).toBe(true);
    expect(fires.warms(x + FIRE.warm + 0.1, z)).toBe(false);
    stand(FIRE.burns - 1);
    expect(fires.warms(x, z)).toBe(true);
    stand(2);
    expect(fires.warms(x, z)).toBe(false);
    // In its ashes nothing catches yet.
    stand(FIRE.ashes - 3);
    expect(fires.lit).toBe(1);
    stand(FIRE.kindle + 4);
    expect(fires.lit).toBe(2);
  });

  it("catch at once from a hero who carries fire", () => {
    const { fires } = land();
    fires.update(DT, ...BRAZIER, true);
    expect(fires.warms(...BRAZIER)).toBe(true);
  });

  it("quicken the soldiers by them, and make the crowd hesitate, but nobody of rank", () => {
    const { frost, stand, enemy, swarm, cues } = snow();
    const [x, z] = BRAZIER;
    expect(frost.hasteAt(x, z)).toBe(1);
    stand(x, z, FIRE.kindle + 0.1);
    expect(cues.count("fireLit")).toBe(1);
    expect(frost.hasteAt(x + 2, z)).toBe(FIRE.haste);
    expect(frost.hasteAt(x + FIRE.warm + 1, z)).toBe(1);
    const common = enemy(x + 2, z);
    const brute = enemy(x - 2, z, ENEMY_INDEX.mountainBrute);
    stand(x, z, 0.5);
    expect(swarm.isChilled(swarm.indexOf(common))).toBe(true);
    expect(swarm.isChilled(swarm.indexOf(brute))).toBe(false);
  });
});

describe("the blizzards", () => {
  it("come about every minute, the wind before them", () => {
    const { pass, times } = clock();
    pass(400);
    const [begins, warned, ends] = [times("begin"), times("coming"), times("end")];
    expect(begins.length).toBeGreaterThanOrEqual(5);
    expect(begins.length).toBeLessThanOrEqual(7);
    for (const [k, at] of begins.entries()) expect(at - warned[k]).toBeCloseTo(STORM.warns, 1);
    for (const [k, at] of ends.entries()) expect(at - begins[k]).toBeCloseTo(STORM.lasts, 1);
    expect(times("gust").filter((at) => at < ends[0])).toHaveLength(Math.ceil(STORM.lasts / STORM.gust));
  });

  it("wait while something else rules the field, and leave it at once", () => {
    const { storm, pass, times } = clock();
    pass(STORM.first + 60, false);
    expect(times("coming")).toEqual([]);
    pass(3);
    expect(times("coming")).toEqual([]);
    pass(4 + STORM.warns);
    expect(storm.phase).toBe("blowing");
    pass(0.1, false);
    expect(storm.phase).toBe("calm");
    expect(times("end")).toHaveLength(1);
  });

  it("come when they are called", () => {
    const { storm, pass } = clock();
    storm.call();
    pass(STORM.warns + 0.1);
    expect(storm.phase).toBe("blowing");
  });

  it("slow and bite whoever has no fire near, the crowd as well", () => {
    // (The start has no brazier within its warm circle's reach.)
    const out = weather(0, 0, false);
    expect(out.hero).toBeLessThan(1 - STORM.bite * 6);
    expect(out.hero).toBeGreaterThan(1 - STORM.bite * 12);
    expect(out.foe).toBeLessThan(1 - STORM.crowdBite * 6);
    expect(out.slowest).toBe(STORM.slow);
    expect(out.cues.count("heroCold")).toBeGreaterThan(6);
    expect(out.cues.count("blizzardBegin")).toBe(1);
  });

  it("leave alone whoever stands by a fire", () => {
    const by = weather(...BRAZIER, true);
    expect(by.hero).toBe(1);
    expect(by.foe).toBe(1);
    expect(by.slowest).toBe(1);
    expect(by.cues.count("heroCold")).toBe(0);
  });

  it("wear the hero down to their floor, and never past it", () => {
    const { hero } = snow();
    for (let k = 0; k < 200; k++) hero.freeze(STORM.bite, STORM.floor, k);
    expect(hero.hp).toBeCloseTo(hero.maxHp * STORM.floor);
    hero.hp = 5;
    hero.freeze(STORM.bite, STORM.floor, 300);
    expect(hero.hp).toBe(5);
  });

  it("come by themselves in a run, and not while its master is on the field", { timeout: 60_000 }, () => {
    const run = snow();
    wait(run, STORM.first + STORM.warns + 2);
    expect(run.cues.count("blizzardComing")).toBe(1);
    expect(run.frost.blizzard.phase).toBe("blowing");
    const late = snow();
    late.session.elapsed = STAGES.frost.bossAt - 2;
    late.frost.blizzard.left = 0;
    wait(late, 20);
    expect(late.session.foe()).toBe("final");
    expect(late.cues.count("blizzardComing")).toBe(0);
  });
});

describe("the ice", () => {
  it("lies at the same spots every run, clear of the start and of every brazier", () => {
    expect(land().lakes).toEqual(lakes);
    expect(lakes.length).toBeGreaterThan(8);
    for (const [x, z, r] of lakes) {
      expect(Math.hypot(x, z) - r).toBeGreaterThanOrEqual(9);
      for (const b of braziers) expect(near(b, [x, z]) - r).toBeGreaterThan(1.9);
    }
  });

  it("is where it is drawn: inside its wavy shore, and nowhere else", () => {
    const { ice } = land();
    const [x, z, r, turn] = LAKE;
    ice.follow(x, z);
    expect(ice.holds(x, z)).toBe(true);
    for (let a = 0; a < 6.2; a += 0.3) {
      const shore = r * shoreAt(a, turn);
      expect(shore).toBeLessThanOrEqual(r + 1e-9);
      expect(ice.holds(x + Math.cos(a) * (shore - 0.05), z + Math.sin(a) * (shore - 0.05))).toBe(true);
      expect(ice.holds(x + Math.cos(a) * (shore + 0.05), z + Math.sin(a) * (shore + 0.05))).toBe(false);
    }
  });

  it("lets the hero glide: he starts and stops late, and is never faster than on his feet", () => {
    const run = snow();
    const { hero, stand } = run;
    const [x, z] = LAKE;
    stand(x, z, 0.1);
    const full = hero.speed * hero.speedMul;
    const starts = glide(run, 0.8, { x: 1, z: 0 });
    expect(starts[0]).toBeLessThan(full * 0.25);
    expect(Math.max(...starts)).toBeLessThanOrEqual(full * 1.01);
    expect(starts.at(-1)).toBeGreaterThan(full * 0.8);
    const back = glide(run, 0.2, { x: -1, z: 0 });
    // Turned round, he still goes the old way for a moment.
    expect(back[0]).toBeGreaterThan(full * 0.5);
    glide(run, 0.6, { x: -1, z: 0 });
    const stops = glide(run, 2.6, STILL);
    expect(stops[0]).toBeGreaterThan(full * 0.3);
    expect(stops.at(-1)).toBe(0);
    expect(Math.max(...stops)).toBeLessThanOrEqual(full * 1.01);
  });

  it("holds nobody's feet on the snow beside it", () => {
    const run = snow();
    run.stand(0, 0, 0.1);
    const full = run.hero.speed * run.hero.speedMul;
    expect(glide(run, 0.1, { x: 1, z: 0 })[0]).toBeCloseTo(full, 3);
    expect(glide(run, 0.1, STILL)[0]).toBe(0);
  });

  it("takes the feet from under whoever of the crowd is shoved on it, and he gets up again", () => {
    const on: Place = [LAKE[0], LAKE[1]];
    const { run, uid, slips } = shoved(ENEMY_INDEX.skeleton, 13, on);
    expect(slips).toBe(1);
    const { swarm, stand } = run;
    const at = () => swarm.indexOf(uid);
    expect(swarm.anim[at()]).toBe(ANIM.death);
    const from = swarm.x[at()];
    stand(...on, ICE.slip.air + 0.1);
    expect(swarm.x[at()] - from).toBeGreaterThan(ICE.slip.slide * 0.8);
    expect(swarm.isRooted(at())).toBe(true);
    stand(...on, ICE.slip.daze + 0.1);
    expect(swarm.isRooted(at())).toBe(false);
    expect(swarm.anim[at()]).not.toBe(ANIM.death);
  });

  it("does nothing to a mere nudge, to the great, or beside the lake", () => {
    const on: Place = [LAKE[0], LAKE[1]];
    expect(shoved(ENEMY_INDEX.skeleton, 3, on).slips).toBe(0);
    expect(shoved(ENEMY_INDEX.mountainBrute, 40, on).slips).toBe(0);
    expect(shoved(ENEMY_INDEX.skeleton, 13, [0, 0]).slips).toBe(0);
  });
});

it("every other battlefield is left as it was", () => {
  const run: Run = makeRun("graveyard", false, 4);
  const { frost } = run.session;
  expect(run.swarm.onPush).toBeNull();
  wait(run, 5);
  expect([frost.slow, frost.hasteAt(0, 0), frost.gliding, frost.warms(0, 0)]).toEqual([1, 1, 0, false]);
});
