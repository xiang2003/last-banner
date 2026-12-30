import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { EnemySwarm } from "../../game/EnemySwarm";
import type { Wedge } from "../../game/enemies/frost/Wedges";

/** Pennants drawn at most. */
const MOST = 48;
const POLE = 0x6a5138;
const CLOTH = 0x2f6f9f;
const HEM = 0xe6eef6;

function tinted(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  const color = new THREE.Color(hex);
  const { count } = flat.attributes.position;
  const colors = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) color.toArray(colors, v * 3);
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  flat.deleteAttribute("uv");
  return flat;
}

/** A strip of cloth between two heights at the pole, `long` metres back, coming to a point. */
function strip(top: number, bottom: number, long: number, off: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const mid = (top + bottom) / 2;
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([off, top, 0, off, bottom, 0, off, mid - 0.05, long], 3),
  );
  g.computeVertexNormals();
  return g;
}

/** Tied to his back: a pole, and a long pennant that streams out behind him. */
function pennant(): THREE.BufferGeometry {
  const merged = mergeGeometries([
    tinted(new THREE.CylinderGeometry(0.028, 0.034, 1.55, 5).translate(0, 1.85, 0.16), POLE),
    tinted(new THREE.ConeGeometry(0.07, 0.2, 4).translate(0, 2.7, 0.16), HEM),
    tinted(strip(2.56, 2.0, 1.05, 0).translate(0, 0, 0.18), CLOTH),
    tinted(strip(2.6, 2.44, 1.2, 0.012).translate(0, 0, 0.18), HEM),
  ]);
  if (!merged) throw new Error("pennant: could not merge it");
  return merged;
}

/** Whoever leads a wedge carries a pennant: strike him first. Reads the rules only. */
export class PennantView {
  readonly mesh = new THREE.InstancedMesh(
    pennant(),
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    MOST,
  );
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly size = new THREE.Vector3();

  constructor(
    private readonly swarm: EnemySwarm,
    private readonly source: { readonly wedges: readonly Wedge[] },
  ) {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  update(now: number): void {
    const { swarm: s, mesh } = this;
    let n = 0;
    for (const { uids, lead } of this.source.wedges) {
      if (n >= MOST) break;
      // (He may have another place in the swarm by now.)
      const i = s.uid[lead] === uids[0] && lead < s.count ? lead : s.indexOf(uids[0]);
      if (i < 0 || !s.isAlive(i) || s.hidden(i)) continue;
      const sway = Math.sin(now * 5.3 + uids[0]);
      this.at.set(s.x[i], s.sinkOffset(i, now), s.z[i]);
      this.turn.setFromEuler(this.euler.set(0.12 + 0.05 * sway, s.yaw[i] + 0.14 * sway, 0.05 * sway));
      mesh.setMatrixAt(n++, this.matrix.compose(this.at, this.turn, this.size.setScalar(s.scale[i])));
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n > 0) mesh.instanceMatrix.needsUpdate = true;
  }
}
