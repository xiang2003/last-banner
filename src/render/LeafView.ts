import * as THREE from "three";
import type { Army } from "../game/army/Army";
import type { EnemySwarm } from "../game/EnemySwarm";

/** Leaves drawn at most (three to everybody a seer looks after). */
const MOST = 108;
/** The enemy's are sap green, ours the wind's green. */
const THEIRS = new THREE.Color(1, 1, 1);
const OURS = new THREE.Color(0.5, 1.15, 1.5);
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
 * 葉語者's leaves round whoever they protect, among the enemies or in the army: as many as are left, so that
 * one can count them. Reads the swarm and the army only.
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
  private drawn = 0;

  constructor(
    private readonly swarm: EnemySwarm,
    private readonly army?: Pick<Army, "list">,
  ) {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    // (There from the start: a mesh that gets its colours later has to be compiled again.)
    this.mesh.setColorAt(0, THEIRS);
  }

  update(now: number): void {
    const { swarm: s, army, mesh } = this;
    this.drawn = 0;
    for (let i = 0; i < s.count && this.drawn < MOST; i++) {
      const left = s.leaves[i];
      if (left === 0 || !s.isAlive(i) || s.hidden(i)) continue;
      const round = s.kinds[s.kind[i]].radius * 0.8 + 0.42;
      const high = 0.85 * Math.max(1, s.scale[i]) + s.sinkOffset(i, now);
      this.wreath(now, s.x[i], high, s.z[i], round, left, s.uid[i], THEIRS);
    }
    for (const o of army?.list ?? []) {
      if (o.leaves === 0 || !o.object.visible) continue;
      const { x, y, z } = o.position;
      this.wreath(now, x, y + 0.95, z, 0.78, o.leaves, o.uid, OURS);
    }
    const n = this.drawn;
    mesh.count = n;
    mesh.visible = n > 0;
    if (n === 0) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }

  /** `count` leaves going round (x, z), `round` metres off and `high` above the ground. */
  private wreath(
    now: number,
    x: number,
    high: number,
    z: number,
    round: number,
    count: number,
    seed: number,
    color: THREE.Color,
  ): void {
    for (let k = 0; k < count && this.drawn < MOST; k++) {
      const a = now * SPIN + seed + (k * TAU) / count;
      const y = high + SWAY * Math.sin(now * 3.1 + k * 2.1);
      this.at.set(x + Math.cos(a) * round, y, z + Math.sin(a) * round);
      // Along its way round, leaning into the turn.
      this.turn.setFromEuler(this.euler.set(0.5, -a - Math.PI / 2, 0));
      this.matrix.compose(this.at, this.turn, this.size.setScalar(1.35));
      this.mesh.setMatrixAt(this.drawn, this.matrix);
      this.mesh.setColorAt(this.drawn++, color);
    }
  }
}
