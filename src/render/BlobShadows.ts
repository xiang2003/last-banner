import * as THREE from "three";
import type { EnemySwarm } from "../game/EnemySwarm";
import { uploadUsed } from "../util/upload";
import { castNow, lyingMaterial } from "./castShadow";

/** How much of its true length a body's shadow gets: a crowd's would cover the whole field. */
const STRETCH = 0.75;

/** The shadow of a body in the air is half as large when it is this high (m). */
const HALVES = 1.1;

/** Dark ellipses under units, pointing away from the light: grounding without a shadow map. One draw call. */
export class BlobShadows {
  readonly mesh: THREE.InstancedMesh;
  /** For a diameter of 1 m: the ellipse's axes (x to x, x to z, z to z), and how far it is shifted. */
  private xx = 1;
  private xz = 0;
  private zz = 1;
  private dx = 0;
  private dz = 0;

  constructor(capacity: number) {
    const geometry = new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geometry, lyingMaterial, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    this.mesh.count = 0;
    this.turn();
  }

  /** The way the light throws shadows now. */
  private turn(): void {
    const { x, y: z } = castNow();
    const long = Math.hypot(x, z);
    const dx = long > 0 ? x / long : 0;
    const dz = long > 0 ? z / long : 0;
    const more = long * STRETCH;
    this.xx = 1 + more * dx * dx;
    this.xz = more * dx * dz;
    this.zz = 1 + more * dz * dz;
    // The near end stays at the feet.
    this.dx = (more / 2) * dx;
    this.dz = (more / 2) * dz;
  }

  /** Place shadow `i` under a body at (x, z) that takes `size` metres of the ground. */
  set(i: number, x: number, z: number, size: number): void {
    const m = this.mesh.instanceMatrix.array as Float32Array;
    const o = i * 16;
    m.fill(0, o, o + 16);
    m[o] = size * this.xx;
    m[o + 2] = m[o + 8] = size * this.xz;
    m[o + 5] = 1;
    m[o + 10] = size * this.zz;
    m[o + 12] = x + size * this.dx;
    m[o + 13] = 0.02;
    m[o + 14] = z + size * this.dz;
    m[o + 15] = 1;
  }

  /**
   * The shadows of every enemy in sight, from slot `i` on; returns the next free slot. `shadows`: how many
   * one casts (0: it has no body); each one more is wider, and together they are darker.
   */
  crowd(i: number, swarm: EnemySwarm, now: number, shadows?: (k: number) => number): number {
    for (let k = 0; k < swarm.count; k++) {
      const casts = shadows?.(k) ?? 1;
      if (swarm.hidden(k) || casts === 0) continue;
      // A corpse takes its shadow along as it sinks into the ground; whoever flies or hops leaves it below.
      const up = swarm.sinkOffset(k, now);
      const whole = up > 0 ? HALVES / (HALVES + up) : 1 + 2 * up;
      const wide = swarm.kinds[swarm.kind[k]].radius * swarm.girth;
      if (whole <= 0) continue;
      for (let n = 0; n < casts; n++)
        this.set(i++, swarm.x[k], swarm.z[k], wide * 1.9 * whole * (1 + n * 0.1));
    }
    return i;
  }

  commit(count: number): void {
    this.mesh.count = count;
    uploadUsed(this.mesh.instanceMatrix, count * 16);
    // For the next frame's.
    this.turn();
  }
}
