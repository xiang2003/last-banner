import * as THREE from "three";
import { uploadUsed } from "../util/upload";

export interface GemOptions {
  capacity: number;
  magnetSpeed: number;
  collectRadius: number;
}

const BOB_HEIGHT = 0.35;
const BOB_AMPLITUDE = 0.08;
const SPIN = 2.5;
const SIZE = 0.2;

/**
 * Experience gems dropped by enemies. Inside the hero's pickup radius a gem becomes magnetised and
 * flies to the hero; it keeps flying even if the hero walks away. One InstancedMesh, no per-frame
 * allocation. When the pool is full, new drops are added to an existing gem's value.
 */
export class Gems {
  readonly mesh: THREE.InstancedMesh;
  readonly x: Float32Array;
  readonly z: Float32Array;
  private readonly value: Float32Array;
  private readonly magnet: Uint8Array;
  private readonly phase: Float32Array;
  /** Rotates through gems that absorb drops while the pool is full. */
  private overflow = 0;
  count = 0;

  constructor(private readonly opts: GemOptions) {
    const cap = opts.capacity;
    this.x = new Float32Array(cap);
    this.z = new Float32Array(cap);
    this.value = new Float32Array(cap);
    this.magnet = new Uint8Array(cap);
    this.phase = new Float32Array(cap);
    this.mesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(SIZE, 0).scale(0.8, 1.2, 0.8),
      new THREE.MeshBasicMaterial({ color: 0x5ee8ff }),
      cap,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  drop(x: number, z: number, value: number): void {
    if (this.count >= this.opts.capacity) {
      // Pool full: fold the value into a gem instead of losing it.
      this.value[this.overflow++ % this.count] += value;
      return;
    }
    const i = this.count++;
    this.x[i] = x;
    this.z[i] = z;
    this.value[i] = value;
    this.magnet[i] = 0;
    this.phase[i] = (x * 1.7 + z * 2.3) % (Math.PI * 2);
    this.mesh.count = this.count;
  }

  clear(): void {
    this.overflow = 0;
    this.count = 0;
    this.mesh.count = 0;
  }

  /** Take every gem off the field; the function returned lays them out again (通天塔). */
  putAside(): () => void {
    const { count } = this;
    const columns = [this.x, this.z, this.value, this.magnet, this.phase];
    const kept = columns.map((column) => column.slice(0, count));
    this.clear();
    return () => {
      columns.forEach((column, k) => column.set(kept[k]));
      this.count = this.mesh.count = count;
    };
  }

  /** Take up every gem on the field at once. Returns the XP in them all. */
  collect(): number {
    let gained = 0;
    for (let i = 0; i < this.count; i++) gained += this.value[i];
    this.clear();
    return gained;
  }

  /** Magnetise every gem on the field (they all fly to the hero). */
  magnetAll(): void {
    this.magnet.fill(1, 0, this.count);
  }

  /** Move magnetised gems and collect those that reach the hero. Returns the XP collected. */
  update(dt: number, now: number, hx: number, hz: number, pickupRadius: number): number {
    const pick2 = pickupRadius * pickupRadius;
    const collect2 = this.opts.collectRadius ** 2;
    const step = this.opts.magnetSpeed * dt;
    let gained = 0;
    for (let i = this.count - 1; i >= 0; i--) {
      let dx = hx - this.x[i];
      let dz = hz - this.z[i];
      const d2 = dx * dx + dz * dz;
      if (d2 <= collect2) {
        gained += this.value[i];
        this.remove(i);
        continue;
      }
      if (!this.magnet[i] && d2 <= pick2) this.magnet[i] = 1;
      if (this.magnet[i]) {
        const d = Math.sqrt(d2);
        dx /= d;
        dz /= d;
        const s = Math.min(step, d);
        this.x[i] += dx * s;
        this.z[i] += dz * s;
      }
    }
    this.writeMatrices(now);
    return gained;
  }

  private remove(i: number): void {
    const last = --this.count;
    this.x[i] = this.x[last];
    this.z[i] = this.z[last];
    this.value[i] = this.value[last];
    this.magnet[i] = this.magnet[last];
    this.phase[i] = this.phase[last];
    this.mesh.count = this.count;
  }

  private writeMatrices(now: number): void {
    const m = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < this.count; i++) {
      const a = now * SPIN + this.phase[i];
      const c = Math.cos(a);
      const s = Math.sin(a);
      const o = i * 16;
      m[o] = c;
      m[o + 1] = 0;
      m[o + 2] = -s;
      m[o + 3] = 0;
      m[o + 4] = 0;
      m[o + 5] = 1;
      m[o + 6] = 0;
      m[o + 7] = 0;
      m[o + 8] = s;
      m[o + 9] = 0;
      m[o + 10] = c;
      m[o + 11] = 0;
      m[o + 12] = this.x[i];
      m[o + 13] = BOB_HEIGHT + Math.sin(now * 4 + this.phase[i]) * BOB_AMPLITUDE;
      m[o + 14] = this.z[i];
      m[o + 15] = 1;
    }
    uploadUsed(this.mesh.instanceMatrix, this.count * 16);
  }
}
