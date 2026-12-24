import { describe, expect, it } from "vitest";
import type { FxOptions } from "pixelfx";
import { VoiceLimiter } from "../audio/VoiceLimiter";
import type { PlayOptions } from "../audio/Sfx";
import type { SoundId } from "../audio/sounds";
import { FxPool, type FxPlacement } from "../render/FxPool";
import { FX_LIBRARY, type FxId } from "../render/fxLibrary";
import type { CueName } from "../game/cues";
import { Feel, type FxSink, type SoundSink } from "./Feel";
import { HitStop } from "./HitStop";
import { RESPONSES } from "./responses";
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
  const shake = new Shake();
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
    // A bigger moment breaks through.
    stop.trigger(0.2);
    expect(stop.step(0.21)).toBe(0);
    stop.step(0.3);
    stop.trigger(0.1);
    expect(stop.step(0.016)).toBe(0);
  });
});

/** How far off the picture is, frame by frame, over so many seconds. */
const watch = (shake: Shake, seconds: number, each?: (frame: number) => void) =>
  Array.from({ length: Math.round(seconds * 60) }, (_, k) => {
    each?.(k);
    shake.update(1 / 60);
    expect(Number.isInteger(shake.x) && Number.isInteger(shake.y)).toBe(true);
    return Math.max(Math.abs(shake.x), Math.abs(shake.y));
  });

describe("Shake", () => {
  it("throws the picture once by whole pixels, farther for a bigger blow, and settles", () => {
    const shake = new Shake(4, 0.3, 1);
    shake.add(0.3);
    const small = Math.max(...watch(shake, 2));
    shake.add(1);
    const big = watch(shake, 1);
    expect(small).toBeGreaterThan(0);
    expect(Math.max(...big)).toBe(4);
    expect(Math.max(...big.slice(18))).toBe(0);
    expect([shake.x, shake.y, shake.level]).toEqual([0, 0, 0]);
  });

  it("does not add blows up, and rests after one unless a stronger one lands", () => {
    const shake = new Shake(4, 0.3, 1);
    // Ten blows a second: one short throw, then quiet until the rest is over.
    const off = watch(shake, 1.2, (k) => k % 6 === 0 && shake.add(0.5));
    expect(Math.max(...off)).toBe(2);
    expect(Math.max(...off.slice(18))).toBe(0);
    shake.add(1);
    expect(watch(shake, 0.1)[0]).toBe(4);
  });

  it("stays still when turned off, and at once when cleared", () => {
    const shake = new Shake();
    shake.enabled = false;
    shake.add(1);
    expect(Math.max(...watch(shake, 0.3))).toBe(0);
    const paused = new Shake();
    paused.add(1);
    paused.update(1 / 60);
    paused.clear();
    expect(Math.max(...watch(paused, 0.3))).toBe(0);
  });

  it("is for rare, big moments: no skill, no strike and no common hit shakes the picture", () => {
    const shaking = (Object.keys(RESPONSES) as CueName[]).filter((name) => RESPONSES[name]?.shake);
    expect(shaking.toSorted()).toEqual(
      [
        "awaken",
        "bannerCapture",
        "bossArrive",
        "bossDeath",
        "bossPhase",
        "colossusRise",
        "eliteDeath",
        "evolve",
        "fuse",
        "heroDeath",
        "heroRally",
        "heroWings",
        "lastStand",
        "legacyRaised",
        "secretSolve",
        "towerRise",
        "ultimate",
      ].toSorted(),
    );
  });

  it("leaves the picture at rest through the fiercest fight", () => {
    const { feel, shake } = feelWithFakes();
    // Times a second, as in a late boss fight with evolved skills.
    const rates: [CueName, number][] = [
      ["thunder", 10],
      ["strike", 8],
      ["fireballBlast", 4],
      ["heroHurt", 1],
      ["meteor", 1],
      ["eliteDeath", 0.5],
      ["ultimate", 0.1],
    ];
    const off = watch(shake, 60, (k) => {
      for (const [name, rate] of rates) if (k % Math.round(60 / rate) === 0) feel.emit(name, 0, 0, 1, 30);
    });
    expect(off.filter((d) => d > 0).length / off.length).toBeLessThan(0.06);
    expect(Math.max(...off)).toBeLessThanOrEqual(1);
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
    pool.spawn("poof", 0, 0, {}, 0, { heading: Math.PI / 4 });
    pool.spawn("poof", 0, 0);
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
    pool.spawn("haste", 0, 0, {}, 0, { life: 0.5 });
    pool.update(0.4);
    expect(pool.count).toBe(1);
    pool.update(0.2);
    expect(pool.count).toBe(1);
    pool.update(0.4);
    expect(pool.count).toBe(0);
    expect(pool.cost).toBe(0);
  });

  it("no effect draws pixelfx's stand-in character", () => {
    // A heal is an aura: the body it heals is the game's own, never the library's dummy.
    type Actor = { mask: { data: Uint8Array }; pixels: Uint32Array };
    for (const id of Object.keys(FX_LIBRARY) as FxId[]) {
      const pool = new FxPool(1000);
      pool.spawn(id, 0, 0);
      const [live] = (pool as unknown as { live: { fx: { options: { actor?: Actor } } }[] }).live;
      const actor = live.fx.options.actor!;
      expect({ id, body: actor.mask.data.some((v) => v !== 0) }).toEqual({ id, body: false });
      expect({ id, body: actor.pixels.some((v) => v !== 0) }).toEqual({ id, body: false });
      // Drawn from start to end without its body.
      for (let t = 0; t < 3; t += 0.1) {
        pool.update(0.1);
        pool.draw(testFrame(), noProject);
      }
    }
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
    feel.emit("bossPhase", 2, 3);
    expect(fx.spawned.map((s) => s.id)).toEqual(["darkExplosion"]);
    expect(fx.spawned[0]).toMatchObject({ x: 2, z: 3 });
    expect(sound.played.map((s) => s.id)).toEqual(["bossPhase"]);
    expect(shake.level).toBeGreaterThan(0);
    expect(hitStop.step(0.016)).toBe(0);
  });

  it("points a directed effect along the cue's heading and cuts long ones short", () => {
    const { feel, fx } = feelWithFakes();
    feel.emit("heroDodge", 1, 2, 0, 0.7);
    expect(fx.spawned[0]).toMatchObject({ id: "haste", x: 1, z: 2, place: { heading: 0.7, life: 0.8 } });
    feel.emit("heroRally", 0, 0);
    expect(fx.spawned[1].place).toEqual({ life: 2.5 });
    feel.emit("firstAid", 0, 0, 4);
    expect(fx.spawned[2].place).toEqual({});
  });

  it("draws no weapon's blows on the CPU", () => {
    // They land many times a second: pixel effects on them ate the layer's whole budget.
    const blows: CueName[] = [
      "whirl",
      "fireballBlast",
      "flask",
      "crit",
      "deadlyCrit",
      "axeHit",
      "shieldHit",
      "lancePierce",
      "dragonTip",
      "crossLances",
      "clusterBlast",
      "blizzard",
      "stormBolt",
      "chainHit",
      "arcaneHit",
      "holyStrike",
      "galeSlash",
      "frenzySlash",
      "frenzyStack",
      "quake",
      "firestorm",
      "hellfire",
      "thornGround",
      "brace",
      "drillStrike",
    ];
    for (const cue of blows) expect({ cue, fx: RESPONSES[cue]?.fx }).toEqual({ cue, fx: undefined });
  });

  it("leaves to the field what the field shows, and only sounds it", () => {
    const cues = ["whirl", "frostNova", "stormBolt", "flamethrower", "quake", "holyStrike"] as const;
    const { feel, fx, sound } = feelWithFakes();
    for (const cue of cues) feel.emit(cue, 0, 0, 3);
    expect(fx.spawned).toEqual([]);
    expect(sound.played).toHaveLength(cues.length);
  });

  it("the awakenings' pixel effects are their own, none of the generic ones", () => {
    const cues = ["heroDodge", "heroRally", "gravity", "wellspring", "firstAid"] as const;
    const { feel, fx } = feelWithFakes();
    for (const cue of cues) feel.emit(cue, 0, 0, 2);
    const ids = fx.spawned.map((s) => s.id);
    expect(ids).toHaveLength(cues.length);
    expect(new Set(ids).size).toBe(cues.length);
    for (const generic of ["manaBurst", "smite", "collectBurst", "heal"]) expect(ids).not.toContain(generic);
  });

  it("what comes every other moment writes nothing over the hero", () => {
    const { feel, fx } = feelWithFakes();
    for (const cue of ["echo", "crit", "deadlyCrit"] as const) feel.emit(cue, 0, 0, 2);
    expect(fx.spawned).toEqual([]);
  });

  it("sizes effects from the cue's size in game pixels", () => {
    const { feel, fx } = feelWithFakes();
    feel.emit("firstAid", 0, 0, 4);
    expect(fx.spawned[0].options?.reach).toBe(80);
  });

  it("only stops for hero hits that hurt", () => {
    const { feel, hitStop } = feelWithFakes();
    feel.emit("heroHurt", 0, 0, 0, 3);
    expect(hitStop.frozen).toBe(false);
    feel.emit("heroHurt", 0, 0, 0, 30);
    expect(hitStop.frozen).toBe(true);
  });

  it("rate-limits what comes in crowds", () => {
    const { feel, fx } = feelWithFakes();
    for (let k = 0; k < 20; k++) feel.emit("heal", k, 0);
    expect(fx.spawned).toHaveLength(1);
    feel.update(0.35, 0, 0);
    feel.emit("heal", 0, 0);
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
