import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Effects } from "./Effects";
import { HOSTILE_ORDER } from "./teamColor";
import { STRIDE, type VfxUniforms } from "./vfx/InstanceRing";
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

/** What every shader of theirs reads. */
const uniformsOf = (effects: Effects) => (effects as unknown as { uniforms: VfxUniforms }).uniforms;
const meshes = (effects: Effects) => {
  const found: THREE.Mesh[] = [];
  effects.group.traverse((o) => o instanceof THREE.Mesh && found.push(o));
  return found;
};

describe("Effects in the way of what matters", () => {
  it("shows no light that is merely added: piled up, that is white", () => {
    const shaders = meshes(new Effects()).flatMap(({ material }) =>
      material instanceof THREE.ShaderMaterial ? [material] : [],
    );
    expect(shaders.length).toBeGreaterThan(8);
    for (const { fragmentShader } of shaders) {
      const main = fragmentShader.slice(fragmentShader.indexOf("void main()"));
      // (Something solid may leave out dots of itself instead.)
      expect(main).toMatch(/gl_FragColor = shown\(|thinned\(/);
    }
  });

  it("is drawn under the enemy's warnings, all of it", () => {
    for (const mesh of meshes(new Effects())) expect(mesh.renderOrder).toBeLessThan(HOSTILE_ORDER);
  });

  it("thins out while the air is full of it, and only then", () => {
    const effects = new Effects();
    const { uCrowd } = uniformsOf(effects);
    const sweep = () => effects.slash(0, 0, 0, Math.PI, 3, 1.2, TONES.steel, 0.35);
    // One sweep every half second: nothing out of the ordinary.
    for (let k = 0; k < 120; k++) {
      if (k % 30 === 0) sweep();
      effects.update(1 / 60);
    }
    expect(uCrowd.value).toBe(0);
    for (let k = 0; k < 120; k++) {
      sweep();
      effects.update(1 / 60);
    }
    expect(uCrowd.value).toBe(1);
    for (let k = 0; k < 180; k++) effects.update(1 / 60);
    expect(uCrowd.value).toBe(0);
  });

  it("lets the ground show where much of it burns, however many fires lie on one place", () => {
    const effects = new Effects();
    const { uFloor } = uniformsOf(effects);
    const wait = (seconds: number) => {
      for (let t = 0; t < seconds; t += 1 / 60) effects.update(1 / 60, 40, -20);
    };
    for (let k = 0; k < 40; k++) effects.mark(MARK.fire, 40, -20, 2, 9, TONES.fire);
    wait(2);
    expect(uFloor.value).toBe(0);
    for (let k = 0; k < 40; k++)
      effects.mark(MARK.bog, 31 + (k % 8) * 2.6, -26 + Math.floor(k / 8) * 3, 2.4, 4, TONES.venom);
    // Not all at once: the gaps open as one looks.
    wait(0.1);
    expect(uFloor.value).toBeGreaterThan(0);
    expect(uFloor.value).toBeLessThan(0.5);
    wait(2);
    expect(uFloor.value).toBeGreaterThan(0.95);
    wait(5);
    expect(uFloor.value).toBeLessThan(0.05);
  });

  it("keeps a place clear where the hero stands on the screen", () => {
    const effects = new Effects();
    const camera = new THREE.OrthographicCamera(-10, 10, 5, -5, 0.1, 100);
    camera.position.set(4, 50, 2);
    camera.lookAt(4, 0, 2);
    camera.updateMatrixWorld();
    const { uClear } = uniformsOf(effects);
    // Two metres right of the middle of the picture, ten pixels a metre.
    effects.update(1 / 60, 6, 2);
    effects.keepClear(camera, 200, 100, 10, 1);
    expect(uClear.value.x).toBeCloseTo(120);
    expect(uClear.value.y).toBeCloseTo(50, 0);
    expect(uClear.value.z).toBeGreaterThan(4);
    const onFoot = uClear.value.w;
    effects.keepClear(camera, 200, 100, 10, 1.8);
    expect(uClear.value.w).toBeGreaterThan(onFoot);
    // Nobody is there: nothing is kept clear.
    effects.keepClear(camera, 200, 100, 10, 0);
    expect(uClear.value.z).toBe(0);
  });
});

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

  it("keeps a long stroke of ink out of everybody else's way, and under it", () => {
    const effects = new Effects();
    effects.mark(MARK.fire, 7, 8, 1, 6, TONES.fire);
    for (let k = 0; k < 300; k++) effects.mark(k % 2 === 0 ? MARK.ink : MARK.blot, k, 0, 1, 5, TONES.steel);
    effects.update(0.016);
    expect(Array.from(record(effects, LASTING).subarray(0, 2))).toEqual([7, 8]);
    const counts = drawn(effects);
    expect([counts[LASTING], counts[QUICK], counts.at(-1)]).toEqual([1, 0, 300]);
    const orders = effects.group.children.map((o) => o.renderOrder);
    expect(orders[counts.length - 1]).toBe(Math.min(...orders));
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
