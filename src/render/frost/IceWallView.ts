import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MELTS, type Block } from "../../game/enemies/frost/IceWalls";

/** Blocks drawn at most (IceWalls lets no more stand). */
const MOST = 24;
/** It breaks out of the ground in so long (s). */
const RISES = 0.2;

const FOOT = new THREE.Color(0x3f74b4);
const TOP = new THREE.Color(0xd8f0ff);

/** One crystal: six-sided, narrower on top, its foot at (x, z), leaning. */
function crystal(r: number, high: number, x: number, z: number, lean: number, way: number) {
  const g = new THREE.CylinderGeometry(r * 0.55, r, high, 6, 1).toNonIndexed();
  g.translate(0, high / 2, 0)
    .rotateZ(-lean)
    .rotateY(way)
    .translate(x, -0.04, z);
  const { position } = g.attributes;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  for (let v = 0; v < position.count; v += 3) {
    // One colour a face; now and then one that catches the light.
    const y = (position.getY(v) + position.getY(v + 1) + position.getY(v + 2)) / 3;
    const glint = Math.sin(v * 12.9898 + x * 40) > 0.55 ? 0.35 : 0;
    color.copy(FOOT).lerp(TOP, Math.min(1, y / high + glint));
    for (let k = v; k < v + 3; k++) color.toArray(colors, k * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute("uv");
  return g;
}

function block(): THREE.BufferGeometry {
  const merged = mergeGeometries([
    crystal(0.36, 1.2, 0, 0, 0.06, 0.4),
    crystal(0.27, 0.86, 0.27, 0.1, 0.24, -0.3),
    crystal(0.25, 0.72, -0.27, -0.06, 0.26, 2.8),
    crystal(0.16, 0.44, 0.06, -0.32, 0.4, 1.7),
  ]);
  if (!merged) throw new Error("ice: could not merge the block");
  merged.computeVertexNormals();
  return merged;
}

/** 霜語薩滿's walls of ice: they break out of the ground, and sink into it as they melt. */
export class IceWallView {
  readonly mesh = new THREE.InstancedMesh(
    block(),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x16324e }),
    MOST,
  );
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly size = new THREE.Vector3();

  constructor(private readonly source: { readonly blocks: readonly Block[] }) {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  update(now: number): void {
    const { mesh } = this;
    let n = 0;
    for (const b of this.source.blocks) {
      if (n >= MOST) break;
      if (now >= b.until) continue;
      const t = Math.min(1, (now - b.born) / RISES);
      const left = Math.min(1, (b.until - now) / MELTS);
      // No two of them alike, but each always the same.
      const own = Math.sin(b.x * 12.9898 + b.z * 78.233);
      const high = (1 + 0.16 * own) * (t * (2.4 - 1.4 * t)) * left;
      const wide = (0.98 + 0.08 * own) * (0.6 + 0.4 * left);
      this.at.set(b.x, 0, b.z);
      this.turn.setFromEuler(this.euler.set(0, own * 9, 0));
      mesh.setMatrixAt(
        n++,
        this.matrix.compose(this.at, this.turn, this.size.set(wide, Math.max(0.02, high), wide)),
      );
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n > 0) mesh.instanceMatrix.needsUpdate = true;
  }
}
