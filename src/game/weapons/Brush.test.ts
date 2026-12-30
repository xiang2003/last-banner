import { describe, expect, it, vi } from "vitest";
import { ENEMY_INDEX } from "../../content/enemies";
import { EVOLUTIONS } from "../../content/evolutions";
import { WEAPONS, type BrushStats } from "../../content/upgrades";
import { Effects } from "../../render/Effects";
import { makeSwarm } from "../../test-support/fixtures";
import { seededRng } from "../../util/rng";
import { areaOf, circle, FLICK, INK, inside, InkBrush, LOOP, Stroke } from "./Brush";
import { CueLog, type CueName } from "../cues";
import type { EnemySwarm } from "../EnemySwarm";
import { DryBrush, InkDragon, InkLake } from "./evolved/brush";
import type { CombatContext, Weapon } from "./Weapon";

const STEP = 1 / 60;
const HP = 1e6;
const SPEED = 4;
type Spot = readonly [x: number, z: number];

function arena(spots: readonly Spot[]): EnemySwarm {
  const { swarm } = makeSwarm({ knockback: 0 });
  for (const [x, z] of spots) swarm.spawnAt(x, z, HP, ENEMY_INDEX.skeleton);
  swarm.update(0, 0, 0, 0.5, 0.25);
  return swarm;
}

type World = Omit<CombatContext, "cues"> & { cues: CueLog };
const world = (swarm: EnemySwarm): World => ({
  swarm,
  cues: new CueLog(),
  heroX: 0,
  heroZ: 0,
  now: 0,
  areaMul: 1,
  cooldownMul: 1,
  rng: seededRng(7),
});

type Runs = Pick<Weapon, "update">;
/** The hero stands for `seconds`. */
function stand(w: Runs, ctx: World, seconds: number): void {
  for (let t = 0; t < seconds; t += STEP) {
    ctx.now += STEP;
    w.update(STEP, ctx);
    ctx.swarm.update(0, 0, 0, 0.5, 0.25);
  }
}

/** The hero walks from where they are through `way`. */
function walk(w: Runs, ctx: World, way: readonly Spot[]): void {
  for (const [x, z] of way) {
    const steps = Math.ceil(Math.hypot(x - ctx.heroX, z - ctx.heroZ) / (SPEED * STEP));
    const [fromX, fromZ] = [ctx.heroX, ctx.heroZ];
    for (let k = 1; k <= steps; k++) {
      ctx.heroX = fromX + ((x - fromX) * k) / steps;
      ctx.heroZ = fromZ + ((z - fromZ) * k) / steps;
      stand(w, ctx, STEP);
    }
  }
}

/** Round a circle of radius `r` about (0, 0), and a little on; the hero has to be at (r, 0). */
const round = (r: number, share = 1.08): Spot[] =>
  Array.from({ length: 24 }, (_, k) => {
    const a = ((k + 1) / 24) * share * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });

const lost = (swarm: EnemySwarm, i: number) => Math.round((HP - swarm.hp[i]) * 10) / 10;
const of = (cues: CueLog, name: CueName) => cues.list.filter((c) => c.name === name);

/** One stroke only, and nothing but it. */
const PLAIN: BrushStats = { damage: 10, half: 1, cooldown: 1e6, splash: 0, strokes: 1, flick: 0 };
const painting = (spec: Partial<BrushStats> = {}, stroke = new Stroke()) => ({
  stroke,
  update: (dt: number, ctx: CombatContext) => stroke.update(dt, ctx, { ...PLAIN, ...spec }),
});

describe("潑墨揮毫", () => {
  it("leaves its ink where the hero has gone, and there it dries", () => {
    const ctx = world(arena([]));
    const { stroke, update } = painting();
    walk({ update }, ctx, [[4, 0]]);
    expect(stroke.places.length).toBeGreaterThanOrEqual(9);
    expect(stroke.places.every((p) => Math.abs(p.z) < 1e-6)).toBe(true);
    expect(ctx.cues.count("inkLaid")).toBe(stroke.places.length);
    // Only where the hero stands does the brush go on dripping.
    stand({ update }, ctx, INK.lasts + 0.5);
    expect(stroke.places).toHaveLength(1);
    expect(stroke.places[0].x).toBeCloseTo(4, 0);
  });

  it("slows whoever stands in the ink", () => {
    const ctx = world(
      arena([
        [2, 0],
        [2, 2.5],
      ]),
    );
    walk(painting({ damage: 0 }), ctx, [[4, 0]]);
    expect([0, 1].map((i) => ctx.swarm.isChilled(i))).toEqual([true, false]);
  });

  it("cuts everybody on the stroke, once each time its edge runs along it", () => {
    const spots: Spot[] = [
      [1, 0.4],
      [2, -0.5],
      [3, 0],
      [2, 2.2],
    ];
    for (const strokes of [1, 2]) {
      const ctx = world(arena(spots));
      const w = painting({ strokes });
      walk(w, ctx, [[4, 0]]);
      stand(w, ctx, 2);
      expect(spots.map((_, i) => lost(ctx.swarm, i))).toEqual([10 * strokes, 10 * strokes, 10 * strokes, 0]);
      expect(w.stroke.finished).toBe(1);
    }
  });

  it("fills a loop with ink, whoever is inside", () => {
    const ctx = world(
      arena([
        [0, 0],
        [0.8, -0.6],
        [4.5, 0],
      ]),
    );
    ctx.heroX = 2;
    walk(painting({ damage: 0, splash: 60 }), ctx, round(2));
    expect([0, 1, 2].map((i) => lost(ctx.swarm, i))).toEqual([60, 60, 0]);
    const [splash, ...more] = of(ctx.cues, "inkSplash");
    expect(more).toEqual([]);
    expect(Math.hypot(splash.x, splash.z)).toBeLessThan(0.5);
    // The blots cover the loop and keep to it.
    const blots = of(ctx.cues, "inkBlot");
    expect(blots.length).toBeGreaterThan(8);
    expect(blots.length).toBeLessThan(40);
    expect(blots.every((b) => Math.hypot(b.x, b.z) < 2.1)).toBe(true);
  });

  it("fills one loop after the other as the hero goes round and round", () => {
    const ctx = world(arena([[0, 0]]));
    ctx.heroX = 2;
    walk(painting({ damage: 0, splash: 60 }), ctx, round(2, 3.2));
    expect(ctx.cues.count("inkSplash")).toBe(3);
    expect(lost(ctx.swarm, 0)).toBe(180);
  });

  it("does not take a way there and back, or a jump, for a loop", () => {
    const there = world(arena([[3, 0]]));
    walk(painting({ damage: 0, splash: 60 }), there, [
      [6, 0],
      [0, 0.3],
    ]);
    expect(there.cues.count("inkSplash")).toBe(0);

    const jumping = world(arena([[1.5, 1]]));
    const w = painting({ damage: 0, splash: 60 });
    walk(w, jumping, [
      [3, 0],
      [3, 3],
    ]);
    [jumping.heroX, jumping.heroZ] = [0, 3];
    walk(w, jumping, [[0, -0.5]]);
    expect(jumping.cues.count("inkSplash")).toBe(0);
    expect(lost(jumping.swarm, 0)).toBe(0);
  });

  it("ends a stroke with a flick at the biggest about, whoever is nearer", () => {
    const { swarm } = makeSwarm({ knockback: 0 });
    swarm.spawnAt(4, 2, HP, ENEMY_INDEX.skeleton);
    swarm.spawnAt(4, -5, HP, ENEMY_INDEX.boneGolem);
    swarm.update(0, 0, 0, 0.5, 0.25);
    const ctx = world(swarm);
    const w = painting({ damage: 10, flick: 7.5 });
    walk(w, ctx, [[4, 0]]);
    stand(w, ctx, 2);
    expect([lost(swarm, 0), lost(swarm, 1)]).toEqual([0, 10 * FLICK.mul]);
    const [flick] = of(ctx.cues, "inkFlick");
    expect(flick.value).toBeCloseTo(-Math.PI / 2, 1);
  });

  it("ends where the hero is, however often the edge runs", () => {
    for (const strokes of [1, 2, 3]) {
      // (One as near to where the hero sets out, who must not be the one it flicks at.)
      const ctx = world(
        arena([
          [0, 2],
          [9, 0],
        ]),
      );
      const w = painting({ strokes, flick: 4, cooldown: 1.5 });
      walk(w, ctx, [[7, 0]]);
      ctx.cues.clear();
      const before = lost(ctx.swarm, 1);
      stand(w, ctx, 1.8);
      expect(of(ctx.cues, "inkEdge").at(-1)!.x).toBeCloseTo(7, 0);
      const flicks = of(ctx.cues, "inkFlick");
      expect(flicks).toHaveLength(1);
      expect(flicks[0].x).toBeCloseTo(7, 0);
      expect(lost(ctx.swarm, 0)).toBe(0);
      expect(lost(ctx.swarm, 1) - before).toBe(10 * FLICK.mul);
    }
  });

  it("learns the flick at level 3 and to come back at level 5", () => {
    const flicks = WEAPONS.brush.levels.map((_, k) => {
      const ctx = world(arena([[2.5, 0]]));
      const w = new InkBrush();
      w.level = k + 1;
      walk(w, ctx, [[4, 0]]);
      stand(w, ctx, 0.6);
      return ctx.cues.count("inkFlick") > 0;
    });
    expect(flicks).toEqual([false, false, true, true, true]);
    expect(WEAPONS.brush.levels.map((l) => l.strokes)).toEqual([1, 1, 1, 1, 2]);
  });

  it("knows what lies inside a loop, and how much ground that is", () => {
    const ring = circle(3, -2, 2);
    expect(inside(ring, 3, -2)).toBe(true);
    expect(inside(ring, 4.7, -2)).toBe(true);
    expect(inside(ring, 5.2, -2)).toBe(false);
    expect(areaOf(ring)).toBeCloseTo(12, 5);
    expect(areaOf(circle(0, 0, 0.8))).toBeLessThan(LOOP.area);
  });
});

describe("潑墨揮毫's forms", () => {
  it("飛白 throws hairs to both sides of the edge", () => {
    const { stats } = EVOLUTIONS.brush.dryBrush;
    const far = stats.half + 1.2;
    const beside = Array.from({ length: 9 }, (_, k): Spot => [k * 0.5, k % 2 === 0 ? far : -far]);
    const ctx = { ...world(arena([...beside, [2, 5.5]])), cooldownMul: 1e6 };
    const w = new DryBrush();
    // (Without the flick, which would reach them too.)
    const spec = stats as { flick: number };
    const flick = spec.flick;
    spec.flick = 0;
    walk(w, ctx, [[4, 0]]);
    stand(w, ctx, 1);
    spec.flick = flick;
    const hits = beside.map((_, i) => lost(ctx.swarm, i) / stats.hairDamage);
    expect(hits.every(Number.isInteger)).toBe(true);
    expect(hits.filter((n) => n > 0).length).toBeGreaterThan(3);
    expect(lost(ctx.swarm, beside.length)).toBe(0);
    const hairs = of(ctx.cues, "inkHair");
    expect(hairs.length % 2).toBe(0);
    expect(hairs.length).toBeGreaterThan(6);
  });

  it("潑墨成池 leaves a pond in the loop that holds and drowns, for as long as it says", () => {
    const { stats } = EVOLUTIONS.brush.inkLake;
    const w = new InkLake();
    const ctx = { ...world(arena([])), cooldownMul: 1e6 };
    ctx.heroX = 2;
    // (The first stroke is over before anybody is there, and there is no second.)
    stand(w, ctx, 1.5);
    ctx.swarm.spawnAt(0, 0, HP, ENEMY_INDEX.skeleton);
    walk(w, ctx, round(2));
    expect(w.ponds).toHaveLength(1);
    expect(ctx.cues.count("inkPond")).toBeGreaterThan(8);
    expect(ctx.cues.count("inkBlot")).toBe(0);
    stand(w, ctx, 0.5);
    expect(ctx.swarm.isRooted(0)).toBe(true);
    stand(w, ctx, stats.lasts);
    expect(w.ponds).toEqual([]);
    const drowned = lost(ctx.swarm, 0) - stats.splash;
    expect(drowned % stats.drown).toBeCloseTo(0);
    expect(drowned / stats.drown).toBeGreaterThanOrEqual(6);
    expect(drowned / stats.drown).toBeLessThanOrEqual(stats.lasts / stats.tick + 1);
  });

  it("潑墨成池 ends every stroke with a pond where most of them stand", () => {
    const w = new InkLake();
    const ctx = world(
      arena([
        [2, 5],
        [2.3, 5],
        [2, 5.4],
      ]),
    );
    walk(w, ctx, [[4, 0]]);
    stand(w, ctx, 1);
    expect(w.ponds.length).toBeGreaterThan(0);
    expect(inside(w.ponds[0].loop, 2.1, 5.1)).toBe(true);
    w.clear();
    expect([w.ponds.length, w.stroke.places.length]).toEqual([0, 0]);
  });

  it("筆走龍蛇: every third stroke rises, swims along itself, then goes for the biggest", () => {
    const { stats } = EVOLUTIONS.brush.inkDragon;
    const { swarm } = makeSwarm({ knockback: 0 });
    swarm.spawnAt(4, 6, HP, ENEMY_INDEX.boneGolem);
    swarm.update(0, 0, 0, 0.5, 0.25);
    const w = new InkDragon();
    const ctx = world(swarm);
    // Up and down the same line, so that the dragon has to keep to it.
    const line: Spot[] = Array.from({ length: 9 }, (_, k) => [k % 2 === 0 ? 4 : 0, 0]);
    for (const p of line) {
      if (w.left > 0) break;
      walk(w, ctx, [p]);
    }
    while (w.left === 0 && ctx.now < 20) stand(w, ctx, STEP);
    expect(w.stroke.finished).toBe(stats.every);
    expect(ctx.cues.count("dragonRise")).toBe(1);
    stand(w, ctx, 0.3);
    expect(Math.abs(w.z[0])).toBeLessThan(0.1);
    expect(ctx.cues.count("dragonBite")).toBe(0);
    stand(w, ctx, 3);
    expect(ctx.cues.count("dragonBite")).toBeGreaterThan(2);
    while (w.left > 0 && ctx.now < 30) stand(w, ctx, STEP);
    expect(ctx.cues.count("dragonSinks")).toBe(1);
  });

  it("筆走龍蛇 gives back what it drew", () => {
    const effects = new Effects();
    const taken = vi.spyOn(effects, "acquireShot");
    const given = vi.spyOn(effects, "releaseShot");
    const w = new InkDragon();
    const ctx = { ...world(arena([[3, 2]])), effects };
    for (let k = 0; k < 12 && w.left === 0; k++) walk(w, ctx, [[k % 2 === 0 ? 4 : 0, k * 0.1]]);
    stand(w, ctx, 0.2);
    expect(taken.mock.calls.length).toBeGreaterThan(8);
    expect(given).not.toHaveBeenCalled();
    w.clear(ctx);
    expect(given.mock.calls.length).toBe(taken.mock.calls.length);
  });
});
