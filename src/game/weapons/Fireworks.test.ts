import { describe, expect, it } from "vitest";
import { EVOLUTIONS } from "../../content/evolutions";
import { GLYPHS, lit } from "../../content/glyphs";
import { WEAPONS } from "../../content/upgrades";
import { makeSwarm } from "../../test-support/fixtures";
import { seededRng } from "../../util/rng";
import { CueLog, type CueName } from "../cues";
import type { EnemySwarm } from "../EnemySwarm";
import { Longevity, SilverTree, Starfield } from "./evolved/fireworks";
import { Battery, Fireworks, MUM, SKY_COLORS, STAR, WILLOW, type Shape } from "./Fireworks";
import { starTurn, starValue } from "./skyCues";
import type { CombatContext, Weapon } from "./Weapon";

const STEP = 1 / 60;
const HP = 1e6;

function arena(spots: readonly (readonly [number, number])[]): EnemySwarm {
  const { swarm } = makeSwarm({ knockback: 0 });
  for (const [x, z] of spots) swarm.spawnAt(x, z, HP, 0);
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

function run(w: Pick<Weapon, "update">, ctx: World, seconds: number): void {
  for (let t = 0; t < seconds; t += STEP) {
    ctx.now += STEP;
    w.update(STEP, ctx);
    ctx.swarm.update(0, 0, 0, 0.5, 0.25);
  }
}

const lost = (swarm: EnemySwarm, i: number) => Math.round((HP - swarm.hp[i]) * 10) / 10;
const of = (cues: CueLog, name: CueName) => cues.list.filter((c) => c.name === name);

const R = 2;
const D = 100;
/** One burst among those who stand at `spots`, seen from its middle, and 3 seconds of what comes of it. */
function burstOf(shape: Shape, spots: readonly (readonly [number, number])[]) {
  const swarm = arena(spots);
  const ctx = world(swarm);
  const battery = new Battery();
  battery.explode(ctx, shape, 0, 0, R, D, 0);
  // (No rockets of its own meanwhile.)
  const spec = { damage: 0, count: 0, radius: 0, cooldown: 1e6, shapes: 1 };
  run({ update: (dt) => battery.update(dt, ctx, spec) }, ctx, 3);
  return { ctx, swarm };
}

describe("沖天煙火", () => {
  it("sends up as many rockets as its level says, one after the other, and the last is the biggest", () => {
    const sizes = WEAPONS.fireworks.levels.map(({ count }, k) => {
      const ctx = { ...world(arena([[5, 0]])), cooldownMul: 1e6 };
      const w = new Fireworks();
      w.level = k + 1;
      run(w, ctx, 0.7);
      expect(ctx.cues.count("rocketUp")).toBeLessThanOrEqual(count);
      run(w, ctx, 3);
      expect(ctx.cues.count("rocketUp")).toBe(count);
      const bursts = ctx.cues.list.filter((c) => SKY.has(c.name));
      expect(bursts).toHaveLength(count);
      expect(w.battery.inFlight).toBe(0);
      return bursts.map((b) => b.size);
    });
    const { radius } = WEAPONS.fireworks.levels[0];
    expect(sizes[0]).toEqual([radius, expect.closeTo(radius * 1.35)]);
  });

  it("learns its bursts one by one", () => {
    const seen = WEAPONS.fireworks.levels.map((_, k) => {
      const ctx = world(arena([[5, 0]]));
      const w = new Fireworks();
      w.level = k + 1;
      run(w, ctx, 12);
      return [...SKY].filter((name) => ctx.cues.count(name) > 0);
    });
    expect(seen).toEqual([
      ["skyPeony"],
      ["skyPeony", "skyStar"],
      ["skyPeony", "skyStar"],
      ["skyPeony", "skyStar", "skyWillow"],
      ["skyPeony", "skyStar", "skyWillow", "skyMum"],
    ]);
  });

  it("牡丹 hits a disc, all of it alike", () => {
    const { swarm } = burstOf("peony", [
      [0.2, 0],
      [R - 0.3, 0],
      [R + 0.8, 0],
    ]);
    expect([0, 1, 2].map((i) => lost(swarm, i))).toEqual([D, D, 0]);
  });

  it("星芒 hits along its five rays, far beyond its heart", () => {
    const around = Array.from({ length: 20 }, (_, k) => {
      const a = (k / 20) * Math.PI * 2;
      return [Math.cos(a) * R * 1.5, Math.sin(a) * R * 1.5] as const;
    });
    const { ctx, swarm } = burstOf("star", [[0.2, 0], ...around]);
    const [{ value }] = of(ctx.cues, "skyStar");
    const turn = starTurn(value);
    const step = (Math.PI * 2) / STAR.rays;
    around.forEach(([x, z], k) => {
      const a = Math.atan2(z, x) - turn;
      const off = Math.hypot(x, z) * Math.sin(Math.abs(a - Math.round(a / step) * step));
      expect(lost(swarm, k + 1) > 0).toBe(off <= STAR.half);
    });
    expect(lost(swarm, 0)).toBeCloseTo(D * STAR.mul, 0);
  });

  it("垂柳 goes on burning whoever stands under it", () => {
    // The one at the rim is only reached by the embers.
    const { swarm } = burstOf("willow", [
      [0.2, 0],
      [R * WILLOW.wide - 0.1, 0],
    ]);
    const ticks = lost(swarm, 1) / (D * WILLOW.burns);
    expect(ticks).toBeCloseTo(Math.round(ticks), 1);
    expect(Math.abs(ticks - WILLOW.seconds / WILLOW.tick)).toBeLessThanOrEqual(1);
    expect(lost(swarm, 0) - lost(swarm, 1)).toBeCloseTo(D * WILLOW.mul, 0);
  });

  it("秋菊 bursts a second time, round the first", () => {
    const { swarm } = burstOf("mum", [
      [0.2, 0],
      [R * 0.9, 0],
      [R * MUM.far - 0.3, 0],
      [R * MUM.far + 0.8, 0],
    ]);
    const blow = Math.round(D * MUM.mul * 10) / 10;
    expect([0, 1, 2, 3].map((i) => lost(swarm, i))).toEqual([blow, blow * 2, blow, 0]);
  });

  it("says a star's colour and turn in one number", () => {
    for (const hue of SKY_COLORS.keys())
      for (const turn of [0, 0.6, 1.25]) {
        expect(Math.floor(starValue(hue, turn))).toBe(hue);
        expect(starTurn(starValue(hue, turn))).toBeCloseTo(turn);
      }
  });

  it("waits for somebody to celebrate", () => {
    const ctx = world(arena([[30, 0]]));
    run(new Fireworks(), ctx, 6);
    expect(ctx.cues.list).toEqual([]);
  });
});

const SKY: ReadonlySet<CueName> = new Set(["skyPeony", "skyStar", "skyWillow", "skyMum"] as const);

describe("沖天煙火's forms", () => {
  it("滿天星 throws small ones out of every burst", () => {
    const w = new Starfield();
    const ctx = world(arena([[5, 0]]));
    run(w, ctx, 9);
    const bursts = ctx.cues.list.filter((c) => SKY.has(c.name)).length;
    const small = ctx.cues.count("skySmall");
    const { small: each } = EVOLUTIONS.fireworks.starfield.stats;
    expect(bursts).toBeGreaterThan(8);
    expect(small).toBeGreaterThan((bursts - 5) * each);
    expect(small).toBeLessThanOrEqual(bursts * each);
    w.clear({});
    const before = ctx.cues.list.length;
    ctx.swarm.clear();
    run(w, ctx, 1);
    expect(ctx.cues.list).toHaveLength(before);
  });

  it("火樹銀花 takes root, sprays, and sends sparks beyond its circle", () => {
    const { stats } = EVOLUTIONS.fireworks.silverTree;
    const w = new SilverTree();
    const swarm = arena([
      [5, 0],
      [5 + stats.sprayRadius + 1.5, 0],
    ]);
    // (One salvo and no more.)
    const ctx = { ...world(swarm), cooldownMul: 1e6 };
    run(w, ctx, 2);
    expect(w.trees.length).toBe(stats.count);
    expect(ctx.cues.count("treeSpark")).toBeGreaterThan(0);
    const hurt = lost(swarm, 0);
    run(w, ctx, 0.7);
    expect(lost(swarm, 0)).toBeGreaterThanOrEqual(hurt + stats.spray * 2);
    run(w, ctx, stats.lasts);
    expect(w.trees).toEqual([]);
    const after = lost(swarm, 0);
    run(w, ctx, 1);
    expect(lost(swarm, 0)).toBe(after);
  });

  it("萬壽無疆 writes a character with every third salvo, and only its strokes burn", () => {
    const { stats } = EVOLUTIONS.fireworks.longevity;
    const w = new Longevity();
    const ctx = world(arena([[5, 0]]));
    while (w.written.length === 0 && ctx.now < 30) run(w, ctx, STEP);
    expect(w.battery.salvos).toBe(stats.every);
    const [{ glyph, x, z, cell }] = w.written;
    expect(glyph).toBe(GLYPHS[0]);
    // One on a stroke, one in the middle of a gap (nothing lit about it), and the writing alone.
    const cells = Array.from({ length: 169 }, (_, k) => [k % 13, Math.floor(k / 13)] as const);
    const near = (c: number, r: number) =>
      [-1, 0, 1].some((dc) => [-1, 0, 1].some((dr) => lit(glyph, c + dc, r + dr)));
    const on = cells.find(([c, r]) => lit(glyph, c, r))!;
    const off = cells.find(([c, r]) => !near(c, r))!;
    const at = ([c, r]: readonly [number, number]) => [x + (c + 0.5) * cell, z + (r + 0.5) * cell] as const;
    const swarm = arena([at(on), at(off)]);
    // (No more rockets from here on.)
    Object.assign(w, { battery: { salvos: w.battery.salvos, update: () => {} } });
    const alone = { ...ctx, swarm };
    run(w, alone, 1.2);
    expect(lost(swarm, 0)).toBeGreaterThanOrEqual(stats.burn * 2);
    expect(lost(swarm, 1)).toBe(0);
    run(w, alone, stats.lasts);
    expect(w.written).toEqual([]);
  });

  it("writes every character on a grid of the same size, in strokes worth standing on", () => {
    for (const glyph of GLYPHS) {
      expect(glyph.rows).toHaveLength(13);
      expect(glyph.rows.every((row) => /^[#.]{13}$/.test(row))).toBe(true);
      const share = glyph.rows.join("").replaceAll(".", "").length / 169;
      expect(share).toBeGreaterThan(0.3);
      expect(share).toBeLessThan(0.6);
    }
  });
});
