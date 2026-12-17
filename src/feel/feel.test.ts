import { describe, expect, it } from "vitest";
import type { FxOptions } from "pixelfx";
import { VoiceLimiter } from "../audio/VoiceLimiter";
import type { PlayOptions } from "../audio/Sfx";
import type { SoundId } from "../audio/sounds";
import { FxPool, type FxPlacement } from "../render/FxPool";
import type { FxId } from "../render/fxLibrary";
import { seededRng } from "../util/rng";
import { Feel, type FxSink, type SoundSink } from "./Feel";
import { HitStop } from "./HitStop";
import { Shake } from "./Shake";

class FakeFx implements FxSink {
  readonly spawned: {
    id: FxId;
    x: number;
    z: number;
    options?: FxOptions;
    priority?: number;
    place?: FxPlacement;
  }[] = [];
  spawn(
    id: FxId,
    x: number,
    z: number,
    options?: FxOptions,
    priority?: number,
    place?: FxPlacement,
  ): boolean {
    this.spawned.push({ id, x, z, options, priority, place });
    return true;
  }
}

/** A frame for drawing into in tests. */
function testFrame(size = 64) {
  return {
    w: size,
    h: size,
    ox: 0,
    oy: 0,
    color: new Uint32Array(size * size),
    light: new Uint32Array(size * size),
  };
}

class FakeSound implements SoundSink {
  readonly played: { id: SoundId; opts?: PlayOptions }[] = [];
  play(id: SoundId, opts?: PlayOptions): void {
    this.played.push({ id, opts });
  }
}

function feelWithFakes() {
  const fx = new FakeFx();
  const sound = new FakeSound();
  const shake = new Shake(5, 1.8, seededRng(1));
  const hitStop = new HitStop();
  const feel = new Feel({ fx, sound, shake, hitStop, pixelsPerMeter: 20 });
  return { feel, fx, sound, shake, hitStop };
}

const noProject = (_x: number, _z: number, out: { x: number; y: number }) => {
  out.x = 10;
  out.y = 10;
};

describe("HitStop", () => {
  it("freezes for the asked time, then lets time through", () => {
    const stop = new HitStop(0.25);
    stop.trigger(0.1);
    expect(stop.step(0.05)).toBe(0);
    expect(stop.step(0.06)).toBe(0);
    expect(stop.frozen).toBe(false);
    expect(stop.step(0.016)).toBeCloseTo(0.016);
  });

  it("ignores new stops during its cooldown, so a crowd of kills is one stop", () => {
    const stop = new HitStop(0.25);
    stop.trigger(0.1);
    stop.step(0.11);
    stop.trigger(0.1);
    expect(stop.step(0.016)).toBeCloseTo(0.016);
    stop.step(0.3);
    stop.trigger(0.1);
    expect(stop.step(0.016)).toBe(0);
  });
});

describe("Shake", () => {
  it("throws the picture by whole pixels, harder with more trauma, and settles", () => {
    const shake = new Shake(5, 1.8, seededRng(2));
    shake.add(0.2);
    let small = 0;
    for (let k = 0; k < 10; k++) {
      shake.update(0);
      small = Math.max(small, Math.abs(shake.x), Math.abs(shake.y));
    }
    shake.add(0.8);
    let big = 0;
    for (let k = 0; k < 10; k++) {
      shake.update(0);
      big = Math.max(big, Math.abs(shake.x), Math.abs(shake.y));
      expect(Number.isInteger(shake.x) && Number.isInteger(shake.y)).toBe(true);
    }
    expect(big).toBeGreaterThan(small);
    shake.update(1);
    expect([shake.x, shake.y, shake.level]).toEqual([0, 0, 0]);
  });

  it("stays still when turned off", () => {
    const shake = new Shake(5, 1.8, seededRng(2));
    shake.enabled = false;
    shake.add(1);
    shake.update(0.01);
    expect([shake.x, shake.y]).toEqual([0, 0]);
  });
});

describe("VoiceLimiter", () => {
  it("keeps a minimum gap between starts and a cap on copies playing", () => {
    const v = new VoiceLimiter();
    expect(v.tryStart("crunch", 0, 0.1, 2, 0.03)).toBe(true);
    expect(v.tryStart("crunch", 0.01, 0.1, 2, 0.03)).toBe(false);
    expect(v.tryStart("crunch", 0.04, 0.1, 2, 0.03)).toBe(true);
    expect(v.tryStart("crunch", 0.08, 0.1, 2, 0.03)).toBe(false);
    // The first copy has ended.
    expect(v.tryStart("crunch", 0.11, 0.1, 2, 0.03)).toBe(true);
    expect(v.tryStart("boom", 0.11, 1, 1, 0)).toBe(true);
  });
});

describe("FxPool", () => {
  it("plays real pixelfx effects and lets them finish", () => {
    const pool = new FxPool(10);
    expect(pool.spawn("hitSpark", 0, 0)).toBe(true);
    pool.update(0.1);
    expect(pool.count).toBe(1);
    pool.update(1);
    expect(pool.count).toBe(0);
    expect(pool.cost).toBe(0);
  });

  it("caps each effect and skips unimportant ones when full", () => {
    const pool = new FxPool(10);
    for (let k = 0; k < 10; k++) pool.spawn("poof", k, 0);
    expect(pool.countOf("poof")).toBe(6);
  });

  it("keeps the summed cost under budget, letting important effects push out lesser ones", () => {
    const pool = new FxPool(0.5);
    for (let k = 0; k < 5; k++) pool.spawn("poof", k, 0);
    expect(pool.cost).toBeLessThanOrEqual(0.5);
    const before = pool.count;
    expect(pool.spawn("smite", 0, 0, {}, 0)).toBe(false);
    expect(pool.spawn("smite", 0, 0, {}, 3)).toBe(true);
    expect(pool.count).toBeLessThan(before + 1);
    expect(pool.cost).toBeLessThanOrEqual(0.5);
  });

  it("learns this machine's speed from measured draw times and keeps the budget in real milliseconds", () => {
    const pool = new FxPool(1);
    pool.spawn("poof", 0, 0);
    pool.spawn("poof", 1, 0);
    // Drawing takes twice what the library says.
    for (let k = 0; k < 200; k++) pool.measured(pool.cost * 2);
    expect(pool.scale).toBeCloseTo(2, 1);
    pool.clear();
    for (let k = 0; k < 10; k++) pool.spawn("poof", k, 0);
    expect(pool.cost * pool.scale).toBeLessThanOrEqual(1);
    // A wild reading (a GC pause) moves the estimate only a little: it counts as the upper limit
    // (8), learnt at 5%.
    pool.measured(1000);
    expect(pool.scale).toBeLessThan(2.35);
  });

  it("draws effects where the projection puts them", () => {
    const pool = new FxPool(10);
    pool.spawn("hitSpark", 3, 4);
    pool.update(0.05);
    const frame = {
      w: 64,
      h: 64,
      ox: 0,
      oy: 0,
      color: new Uint32Array(64 * 64),
      light: new Uint32Array(64 * 64),
    };
    pool.draw(frame, noProject);
    expect(frame.color.some((c) => c !== 0) || frame.light.some((c) => c !== 0)).toBe(true);
  });

  it("turns a directional effect to its ground heading as the camera sees it", () => {
    const pool = new FxPool(10);
    pool.spawn("thrust", 0, 0, {}, 0, { heading: Math.PI / 4 });
    pool.spawn("thrust", 0, 0);
    pool.update(0.05);
    // A camera looking down at a slant: a metre along z is half as many pixels as one along x.
    pool.draw(testFrame(), (x, z, out) => {
      out.x = 32 + x * 10;
      out.y = 32 + z * 5;
    });
    const [turned, plain] = (pool as unknown as { live: { fx: { options: { angle?: number } } }[] }).live;
    expect(turned.fx.options.angle).toBeCloseTo(Math.atan2(5, 10));
    expect(plain.fx.options.angle).toBeUndefined();
  });

  it("tells an effect to end once its life is up, and lets it fade out", () => {
    const pool = new FxPool(10);
    pool.spawn("sunburst", 0, 0, {}, 0, { life: 0.5 });
    pool.update(0.4);
    expect(pool.count).toBe(1);
    pool.update(0.2);
    expect(pool.count).toBe(1);
    pool.update(0.4);
    expect(pool.count).toBe(0);
    expect(pool.cost).toBe(0);
  });

  it("starts an effect partway in, past its wind-up", () => {
    const pool = new FxPool(10);
    pool.spawn("lightningStrike", 0, 0, {}, 0, { start: 0.6 });
    const [live] = (pool as unknown as { live: { fx: { t: number } }[] }).live;
    expect(live.fx.t).toBeCloseTo(0.6);
  });

  it("refuses positions that are not numbers, which would hang pixelfx's drawing", () => {
    const pool = new FxPool(10);
    expect(pool.spawn("poof", Number.NaN, 0)).toBe(false);
    expect(pool.spawn("poof", 0, Number.POSITIVE_INFINITY)).toBe(false);
    expect(pool.count).toBe(0);
  });
});

describe("Feel", () => {
  it("answers a cue with its effect, sound, shake and hit-stop", () => {
    const { feel, fx, sound, shake, hitStop } = feelWithFakes();
    feel.emit("eliteDeath", 2, 3);
    expect(fx.spawned.map((s) => s.id)).toEqual(["darkExplosion"]);
    expect(fx.spawned[0]).toMatchObject({ x: 2, z: 3 });
    expect(sound.played.map((s) => s.id)).toEqual(["eliteDeath"]);
    expect(shake.level).toBeGreaterThan(0);
    expect(hitStop.step(0.016)).toBe(0);
  });

  it("every soldier skill plays a pixel effect", () => {
    const cues = [
      "soldierHit",
      "shotHit",
      "soldierBlast",
      "warDrum",
      "runePulse",
      "curse",
      "dread",
      "burningGround",
      "thornGround",
      "hellfire",
      "shieldUp",
    ] as const;
    const { feel, fx } = feelWithFakes();
    for (const cue of cues) feel.emit(cue, 0, 0, 2);
    expect(fx.spawned).toHaveLength(cues.length);
    // Melee blows: a spark on one target, a slash across a splash.
    feel.update(1, 0, 0);
    feel.emit("soldierHit", 0, 0, 0);
    expect(fx.spawned.at(-1)!.id).toBe("hitSpark");
  });

  it("points a directed effect along the cue's heading, and cuts long ones short", () => {
    const { feel, fx } = feelWithFakes();
    feel.emit("lanceThrust", 1, 2, 6, 0.7);
    expect(fx.spawned[0]).toMatchObject({ id: "thrust", x: 1, z: 2, place: { heading: 0.7 } });
    expect(fx.spawned[0].options?.reach).toBe(120);
    feel.emit("dragonTip", 0, 0);
    expect(fx.spawned[1].place).toEqual({ life: 1.2 });
    feel.emit("frostNova", 0, 0, 3);
    expect(fx.spawned[2].place).toEqual({});
  });

  it("the second batch: own effects, turned, started past their wind-up", () => {
    const { feel, fx } = feelWithFakes();
    feel.emit("stormBolt", 1, 1, 1.4);
    expect(fx.spawned[0]).toMatchObject({ id: "lightningStrike", place: { start: 0.6, life: 0.9 } });
    feel.emit("heroDodge", 0, 0, 0, 1.2);
    expect(fx.spawned[1]).toMatchObject({ id: "haste", place: { heading: 1.2 } });
    feel.emit("flamethrower", 0, 0, 4, -0.5);
    expect(fx.spawned[2]).toMatchObject({ id: "flamethrower", place: { heading: -0.5 } });
    expect(fx.spawned[2].options?.reach).toBe(80);
    // 隕石's rock falls from the call; its landing only shakes and sounds.
    feel.emit("meteor", 0, 0, 3);
    expect(fx.spawned).toHaveLength(3);
  });

  it("every awakening that shows has its own effect, none of the generic ones", () => {
    const cues = [
      "heroDodge",
      "heroRally",
      "gravity",
      "echo",
      "thorns",
      "wellspring",
      "brace",
      "drillStrike",
      "firstAid",
      "bloodRite",
      "deadlyCrit",
      "warhorn",
    ] as const;
    const { feel, fx } = feelWithFakes();
    for (const cue of cues) feel.emit(cue, 0, 0, 2);
    const ids = fx.spawned.map((s) => s.id);
    expect(ids).toHaveLength(cues.length);
    expect(new Set(ids).size).toBe(cues.length);
    for (const generic of ["manaBurst", "critHit", "smite", "groundSlam", "collectBurst", "heal"])
      expect(ids).not.toContain(generic);
  });

  it("sizes effects from the cue's size in game pixels", () => {
    const { feel, fx } = feelWithFakes();
    feel.emit("frostNova", 0, 0, 3);
    expect(fx.spawned[0].options?.reach).toBe(60);
  });

  it("picks the strike variant that fits the strike's size", () => {
    const { feel, fx } = feelWithFakes();
    feel.emit("strike", 0, 0, 1, 10);
    feel.emit("strike", 0, 0, 4, 10);
    feel.emit("strike", 0, 0, 12, 10);
    expect(fx.spawned.map((s) => s.id)).toEqual(["bluntHit", "groundSlam", "snowflakeBurst"]);
  });

  it("only shakes and stops for hero hits that hurt", () => {
    const { feel, shake } = feelWithFakes();
    feel.emit("heroHurt", 0, 0, 0, 3);
    expect(shake.level).toBe(0);
    feel.emit("heroHurt", 0, 0, 0, 20);
    expect(shake.level).toBeGreaterThan(0);
  });

  it("rate-limits the crowd's death puffs", () => {
    const { feel, fx } = feelWithFakes();
    for (let k = 0; k < 20; k++) feel.emit("enemyDeath", k, 0);
    expect(fx.spawned).toHaveLength(1);
    feel.update(0.06, 0, 0);
    feel.emit("enemyDeath", 0, 0);
    expect(fx.spawned).toHaveLength(2);
  });

  it("sums hits on one elite into a single damage number", () => {
    const { feel, fx } = feelWithFakes();
    feel.emit("bigHit", 1, 1, 42, 30);
    feel.emit("bigHit", 1, 1, 42, 12);
    feel.emit("bigHit", 5, 5, 7, 9);
    feel.update(0.1, 0, 0);
    expect(fx.spawned).toHaveLength(0);
    feel.update(0.3, 0, 0);
    const numbers = fx.spawned.filter((s) => s.id === "damageNumber").map((s) => s.options?.text);
    expect(numbers.toSorted()).toEqual(["-42", "-9"]);
  });

  it("climbs a pitch ladder for gems picked up in a row, and starts over after a pause", () => {
    const { feel, sound } = feelWithFakes();
    for (let k = 0; k < 4; k++) {
      feel.emit("gemPickup", 0, 0, 0, 1);
      feel.update(0.1, 0, 0);
    }
    feel.update(1, 0, 0);
    feel.emit("gemPickup", 0, 0, 0, 1);
    expect(sound.played.map((s) => s.opts?.semitones)).toEqual([0, 1, 2, 3, 0]);
  });

  it("pans and quiets sounds by where they happen relative to the hero", () => {
    const { feel, sound } = feelWithFakes();
    feel.update(0, 0, 0);
    feel.emit("eliteDeath", 6, 0);
    feel.emit("eliteDeath", -30, 0);
    const [near, far] = sound.played;
    expect(near.opts?.pan).toBeGreaterThan(0);
    expect(near.opts?.gain).toBe(1);
    expect(far.opts?.pan).toBeLessThan(0);
    expect(far.opts?.gain).toBeLessThan(0.5);
  });
});
