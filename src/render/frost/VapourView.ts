import * as THREE from "three";
import { ENEMY_IDS, type EnemyId } from "../../content/enemies";
import type { EnemySwarm } from "../../game/EnemySwarm";

/** Clouds drawn at most. */
const MOST = 48;
/** Everybody breathes out every so often, and one can see it for so long (s). */
const EVERY = 3.4;
const LASTS = 0.85;
/** It drifts so far from the mouth, rises so far, and grows from … to … (m). */
const DRIFTS = 0.42;
const RISES = 0.14;
const [SMALL, WIDE] = [0.06, 0.17];
/** From this share of its time on it dissolves. */
const FADES = 0.6;

/** Where whose mouth is: how high, and how far before the middle (m). */
const MOUTHS: Partial<Record<EnemyId, readonly [high: number, ahead: number]>> = {
  frostGrunt: [1.5, 0.35],
  dwarfMiner: [1.1, 0.32],
  iceAxer: [1.55, 0.32],
  frostShaman: [1.45, 0.35],
  boarRider: [0.85, 0.95],
  ramRider: [1.2, 0.9],
  mountainBrute: [1.8, 0.5],
};
const BY_KIND = ENEMY_IDS.map((id) => MOUTHS[id]);

/** It is cold up there: the breath of 霜嶺雪原's people stands before their mouths. Reads the swarm only. */
export class VapourView {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshLambertMaterial({ color: 0xf0f6ff, transparent: true, opacity: 0.4, depthWrite: false }),
    MOST,
  );

  constructor(private readonly swarm: EnemySwarm) {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  update(now: number): void {
    const { swarm: s, mesh } = this;
    const m = mesh.instanceMatrix.array as Float32Array;
    let n = 0;
    for (let i = 0; i < s.count && n < MOST; i++) {
      const mouth = BY_KIND[s.kind[i]];
      if (!mouth) continue;
      // Each at a moment of its own.
      const t = ((now + s.uid[i] * 2.1) % EVERY) / LASTS;
      if (t >= 1 || !s.isAlive(i) || s.hidden(i)) continue;
      const big = s.scale[i];
      const far = (mouth[1] + DRIFTS * t) * big;
      const r = (SMALL + (WIDE - SMALL) * t) * (t < FADES ? 1 : (1 - t) / (1 - FADES)) * big;
      // (A model faces −z.)
      const o = n++ * 16;
      m.fill(0, o, o + 16);
      m[o] = m[o + 5] = m[o + 10] = r;
      m[o + 12] = s.x[i] - Math.sin(s.yaw[i]) * far;
      m[o + 13] = (mouth[0] + RISES * t) * big;
      m[o + 14] = s.z[i] - Math.cos(s.yaw[i]) * far;
      m[o + 15] = 1;
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n > 0) mesh.instanceMatrix.needsUpdate = true;
  }
}
