import * as THREE from "three";
import type { EnemySwarm } from "../game/EnemySwarm";

/** Leaves drawn at most (three to everybody a seer looks after). */
const MOST = 72;
const TAU = Math.PI * 2;
/** How fast they go round (radians a second), and how far they rise and sink (m). */
const SPIN = 2.8;
const SWAY = 0.14;

/** Two halves folded along the rib, the tip toward +x. */
function leaf(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const corners = [-0.24, 0, 0, 0.02, 0.09, 0.15, 0.3, 0, 0, 0.02, 0.09, -0.15];
  g.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  g.setAttribute(
    "color",
    new THREE.Float32BufferAttribute([0.55, 0.8, 0.2, 0.75, 1, 0.35, 1, 1, 0.7, 0.35, 0.62, 0.14], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/**
 * 葉語者's leaves round whoever they protect: as many as there are blows they still take, so that one can
 * count them. Reads the swarm only.
 */
export class LeafView {
  readonly mesh = new THREE.InstancedMesh(
    leaf(),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    MOST,
  );
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly size = new THREE.Vector3();

  constructor(private readonly swarm: EnemySwarm) {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  update(now: number): void {
    const { swarm: s, mesh } = this;
    let n = 0;
    for (let i = 0; i < s.count && n < MOST; i++) {
      const left = s.leaves[i];
      if (left === 0 || !s.isAlive(i) || s.hidden(i)) continue;
      const big = s.scale[i];
      const round = s.kinds[s.kind[i]].radius * 0.8 + 0.42;
      for (let k = 0; k < left && n < MOST; k++) {
        const a = now * SPIN + s.uid[i] + (k * TAU) / left;
        const y = 0.85 * Math.max(1, big) + SWAY * Math.sin(now * 3.1 + k * 2.1) + s.sinkOffset(i, now);
        this.at.set(s.x[i] + Math.cos(a) * round, y, s.z[i] + Math.sin(a) * round);
        // Along its way round, leaning into the turn.
        this.turn.setFromEuler(this.euler.set(0.5, -a - Math.PI / 2, 0));
        this.matrix.compose(this.at, this.turn, this.size.setScalar(1.35));
        mesh.setMatrixAt(n++, this.matrix);
      }
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n > 0) mesh.instanceMatrix.needsUpdate = true;
  }
}
