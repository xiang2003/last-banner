import * as THREE from "three";
import type { EnemySwarm } from "../game/EnemySwarm";

/** Soft dark ellipses under units: cheap grounding without a shadow map. One draw call. */
export class BlobShadows {
  readonly mesh: THREE.InstancedMesh;

  constructor(capacity: number) {
    const geometry = new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    this.mesh.count = 0;
  }

  /** Place shadow `i` at (x, z) with diameter `size` metres. */
  set(i: number, x: number, z: number, size: number): void {
    const m = this.mesh.instanceMatrix.array as Float32Array;
    const o = i * 16;
    m.fill(0, o, o + 16);
    m[o] = size;
    m[o + 5] = 1;
    m[o + 10] = size;
    m[o + 12] = x;
    m[o + 13] = 0.02;
    m[o + 14] = z;
    m[o + 15] = 1;
  }

  /** The shadows of every enemy in sight, from slot `i` on; returns the next free slot. */
  crowd(i: number, swarm: EnemySwarm, now: number): number {
    for (let k = 0; k < swarm.count; k++) {
      if (swarm.hidden(k)) continue;
      // A corpse takes its shadow along as it sinks into the ground.
      const whole = Math.min(1, 1 + 2 * swarm.sinkOffset(k, now));
      const wide = swarm.kinds[swarm.kind[k]].radius * swarm.girth;
      if (whole > 0) this.set(i++, swarm.x[k], swarm.z[k], wide * 1.9 * whole);
    }
    return i;
  }

  commit(count: number): void {
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
