import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import { Effects } from "./Effects";
import { STRIDE } from "./vfx/InstanceRing";
import { MARK } from "./vfx/Marks";
import { TONES } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

const EMBER = sparkLook({ shape: SPARK.dot, color: 0xffaa44, life: 1 });

/** Instances each visible pool draws (flying shots aside), in the order the pools were made. */
function drawn(effects: Effects): number[] {
  return effects.group.children.flatMap((o) => {
    const mesh = o as THREE.Mesh<THREE.InstancedBufferGeometry>;
    return mesh.isMesh ? [mesh.visible ? mesh.geometry.instanceCount : 0] : [];
  });
}
const total = (effects: Effects) => drawn(effects).reduce((a, b) => a + b, 0);

/** The record of pool `k`'s first instance. */
function record(effects: Effects, k: number): Float32Array {
  const mesh = effects.group.children[k] as THREE.Mesh<THREE.InstancedBufferGeometry>;
  return (mesh.geometry.getAttribute("a0") as THREE.InterleavedBufferAttribute).data.array as Float32Array;
}
const LASTING = 0;
const HELD = 1;
const QUICK = 2;
const SPARKS = 4;

/** The quick marks on the ground now. */
function marksOf(effects: Effects) {
  return Array.from({ length: drawn(effects)[QUICK] }, (_, k) => {
    const at = record(effects, QUICK).subarray(k * STRIDE, (k + 1) * STRIDE);
    return { x: at[0], z: at[1], radius: at[4], shape: at[10], alpha: at[13] };
  });
}

/** What a burst of 100 sparks and one mark come to at `density`. */
function thrown(density: number): { sparks: number; marks: number } {
  const effects = new Effects();
  effects.density = density;
  effects.burst(EMBER, 100, 0, 0, 0, 1, 1);
  effects.mark(MARK.shock, 0, 0, 1, 0.3, TONES.steel);
  effects.update(0);
  const now = drawn(effects);
  return { sparks: now[SPARKS], marks: now[QUICK] };
}

describe("Effects", () => {
  it("draws nothing until asked, and nothing once all has faded", () => {
    const effects = new Effects();
    effects.update(0.016);
    expect(total(effects)).toBe(0);
    effects.blast(0, 0, 2, 0xff8844);
    effects.zap(0, 0, 3, 1, 0x88ccff);
    effects.update(0.016);
    expect(total(effects)).toBeGreaterThan(10);
    effects.update(5);
    expect(total(effects)).toBe(0);
  });

  it("never hides the field behind one flash, however much of it a strike covers", () => {
    const landings: Record<string, (fx: Effects) => void> = {
      blast: (fx) => fx.blast(0, 0, 9, 0x7fd8ff),
      lash: (fx) => fx.lash(0, 0, 1, 0, 16, 3, 0x7fd8ff),
      storm: (fx) => fx.storm(0, 0, 15, 0x7fd8ff, [3, 0], 3),
    };
    for (const [name, land] of Object.entries(landings)) {
      const effects = new Effects();
      land(effects);
      effects.update(0.016);
      const marks = marksOf(effects);
      const flashes = marks.filter((m) => m.shape === MARK.flash);
      expect({ name, flashes: flashes.length > 0 }).toEqual({ name, flashes: true });
      for (const f of flashes) expect(f.radius).toBeLessThanOrEqual(1.8);
      for (const glow of marks.filter((m) => m.shape === MARK.glow))
        expect(glow.alpha).toBeLessThanOrEqual(0.25);
    }
  });

  it("bursts nowhere the storm left safe", () => {
    const effects = new Effects();
    for (let k = 0; k < 3; k++) effects.storm(0, 0, 15, 0x7fd8ff, [3, 0, -4, 2], 3);
    effects.update(0.016);
    for (const f of marksOf(effects).filter((m) => m.shape === MARK.flash)) {
      expect(Math.hypot(f.x - 3, f.z)).toBeGreaterThanOrEqual(3 + f.radius - 1e-3);
      expect(Math.hypot(f.x + 4, f.z - 2)).toBeGreaterThanOrEqual(3 + f.radius - 1e-3);
    }
  });

  it("stands still while the game does", () => {
    const effects = new Effects();
    effects.ring(0, 0, 2, 0xffffff, 0.3);
    effects.update(0.016);
    const before = total(effects);
    // Paused, or choosing a card: any number of frames, no time.
    for (let k = 0; k < 600; k++) effects.update(0);
    expect(effects.now).toBeCloseTo(0.016);
    expect(total(effects)).toBe(before);
  });

  it("keeps long marks apart from quick ones, so a flurry cannot push them out", () => {
    const effects = new Effects();
    effects.mark(MARK.fire, 7, 8, 1, 6, TONES.fire);
    for (let k = 0; k < 1000; k++) effects.mark(MARK.shock, 0, 0, 1, 0.3, TONES.steel);
    effects.update(0.016);
    expect(Array.from(record(effects, LASTING).subarray(0, 2))).toEqual([7, 8]);
    expect(drawn(effects)[LASTING]).toBe(1);
    // A quick look that starts late lasts as long as its delay says.
    effects.mark(MARK.shock, 0, 0, 1, 0.3, TONES.steel, { delay: 2 });
    effects.update(0.016);
    expect(drawn(effects)[LASTING]).toBe(2);
  });

  it("places what follows the hero relative to them", () => {
    const effects = new Effects();
    effects.update(0.016, 10, 20);
    effects.mark(MARK.glow, 11, 18, 1, 0.5, TONES.holy, { follow: true });
    expect(Array.from(record(effects, QUICK).subarray(0, 2))).toEqual([1, -2]);
  });

  it("holds an aura for as long as it is asked for, then lets it fade", () => {
    const effects = new Effects();
    const alpha = () => record(effects, HELD)[13];
    const hold = () => effects.aura("frost", MARK.frost, 3, TONES.frost, { alpha: 0.6 });
    for (let k = 0; k < 60; k++) {
      hold();
      effects.update(1 / 60);
    }
    expect(drawn(effects)[HELD]).toBe(1);
    // Never stronger than it was asked to be.
    expect(alpha()).toBeCloseTo(0.6);
    for (let k = 0; k < 10; k++) effects.update(1 / 60);
    expect(alpha()).toBeLessThan(0.6);
    expect(alpha()).toBeGreaterThan(0);
    for (let k = 0; k < 30; k++) effects.update(1 / 60);
    expect(drawn(effects)[HELD]).toBe(0);
  });

  it("throws fewer sparks in the power saver, and as many marks", () => {
    expect(thrown(1)).toEqual({ sparks: expect.closeTo(100, -1), marks: 1 });
    expect(thrown(0.5)).toEqual({ sparks: expect.closeTo(50, -1), marks: 1 });
  });

  it("clears everything for a new run, twice over if need be", () => {
    const effects = new Effects();
    effects.acquireShot("fireball", 0xff8844)?.position.set(1, 1, 1);
    effects.aura("a", MARK.glow, 2, TONES.fire);
    effects.blast(0, 0, 2, 0xff8844);
    effects.update(0.1);
    effects.clear();
    effects.clear();
    expect(effects.now).toBe(0);
    effects.update(0);
    expect(total(effects)).toBe(0);
  });

  it("hands out flying shots until the pool is empty, and takes each back once", () => {
    const effects = new Effects();
    const shots = [];
    for (;;) {
      const shot = effects.acquireShot("missile", 0xaa66ff);
      if (!shot) break;
      shots.push(shot);
    }
    expect(shots.length).toBeGreaterThanOrEqual(100);
    effects.releaseShot(shots[0]);
    effects.releaseShot(shots[0]);
    expect(effects.acquireShot("arrow", 0xffffff)).toBe(shots[0]);
    expect(effects.acquireShot("arrow", 0xffffff)).toBeNull();
  });
});
