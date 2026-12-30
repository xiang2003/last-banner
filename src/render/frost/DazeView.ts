import * as THREE from "three";
import { ENEMY_IDS, type EnemyId } from "../../content/enemies";
import { isStuck } from "../../game/enemies/frost/boarRider";
import { isDazed } from "../../game/enemies/frost/dwarfMiner";
import type { Dizzy } from "../../game/enemies/frost/Snowballs";
import type { EnemySwarm } from "../../game/EnemySwarm";

/** Stars drawn at most, and how many go round one head. */
const MOST = 48;
const EACH = 3;
const TAU = Math.PI * 2;
/** How fast they go round (radians a second), and how far from the middle (m). */
const SPIN = 5.2;
const ROUND = 0.34;

/** Who can be dazed: in which of its steps, and how high its head is (m). */
const DAZED: Partial<Record<EnemyId, { in: (phase: number) => boolean; high: number }>> = {
  dwarfMiner: { in: isDazed, high: 1.45 },
  boarRider: { in: isStuck, high: 2.05 },
};
const BY_KIND = ENEMY_IDS.map((id) => DAZED[id]);
/** Whoever lies in the snow has it so high (m). */
const LYING = 1.35;

/** A star of five points, lying flat. */
function star(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = (k * TAU) / 10;
    const r = k % 2 === 0 ? 0.17 : 0.075;
    if (k === 0) shape.moveTo(r, 0);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

/** Stars round the head of whoever is dazed: strike now. Reads the swarm only. */
export class DazeView {
  readonly mesh = new THREE.InstancedMesh(
    star(),
    new THREE.MeshBasicMaterial({ color: 0xffd34d, side: THREE.DoubleSide }),
    MOST,
  );
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly size = new THREE.Vector3(1, 1, 1);
  private n = 0;

  constructor(
    private readonly swarm: EnemySwarm,
    private readonly source: { readonly dizzy: readonly Dizzy[] },
  ) {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  update(now: number): void {
    const { swarm: s, mesh } = this;
    this.n = 0;
    for (let i = 0; i < s.count; i++) {
      const kind = BY_KIND[s.kind[i]];
      if (kind?.in(s.phase[i])) this.stars(i, kind.high, now);
    }
    for (const { uid, from, until } of this.source.dizzy) {
      const i = now < from || now >= until ? -1 : s.indexOf(uid);
      if (i >= 0) this.stars(i, LYING, now);
    }
    mesh.count = this.n;
    mesh.visible = this.n > 0;
    if (this.n > 0) mesh.instanceMatrix.needsUpdate = true;
  }

  private stars(i: number, high: number, now: number): void {
    const { swarm: s, mesh } = this;
    if (this.n + EACH > MOST || !s.isAlive(i)) return;
    const big = s.scale[i];
    for (let k = 0; k < EACH; k++) {
      const a = now * SPIN + s.uid[i] + (k * TAU) / EACH;
      this.at.set(
        s.x[i] + Math.cos(a) * ROUND * big,
        high * big + 0.05 * Math.sin(now * 7 + k * 2),
        s.z[i] + Math.sin(a) * ROUND * big,
      );
      // Tilted toward whoever looks down on them, turning as they go.
      this.turn.setFromEuler(this.euler.set(0.45, -a * 1.5, 0));
      mesh.setMatrixAt(this.n++, this.matrix.compose(this.at, this.turn, this.size));
    }
  }
}
