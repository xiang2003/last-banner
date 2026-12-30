import * as THREE from "three";
import type { Brambles } from "../../game/forest/Brambles";
import { castMaterial } from "../castShadow";

const DRAW_RADIUS = 22;
const REFRESH = 3;
const MAX_BUSHES = 220;
/** Height of what is left of a bush that was cut, as a share. */
const STUBBLE = 0.22;

const STEM = new THREE.Color(0x6a4a34);
const DARK = new THREE.Color(0x3f4a26);
const LEAF = new THREE.Color(0x68782f);
const BERRY = new THREE.Color(0x9a4a86);

/** A low tangle: arching thorny stems over a heap of leaves, half a metre high. */
export function tangle(): THREE.BufferGeometry {
  const at: number[] = [];
  const rgb: number[] = [];
  const tri = (p: readonly number[], color: THREE.Color) => {
    at.push(...p);
    for (let k = 0; k < 3; k++) rgb.push(color.r, color.g, color.b);
  };
  // Leaves: a heap of small blades lying every way.
  for (let k = 0; k < 26; k++) {
    const a = k * 2.399;
    const r = 0.72 * Math.sqrt((k + 0.5) / 26);
    const y = 0.3 * (1 - r * r) + 0.08;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const t = k * 1.7;
    const w = 0.17;
    tri(
      [
        x + Math.cos(t) * w,
        y,
        z + Math.sin(t) * w,
        x + Math.cos(t + 2.2) * w,
        y + 0.07,
        z + Math.sin(t + 2.2) * w,
        x + Math.cos(t + 4.3) * w,
        y - 0.05,
        z + Math.sin(t + 4.3) * w,
      ],
      k % 9 === 4 ? BERRY : k % 3 === 0 ? DARK : LEAF,
    );
  }
  // Stems: arches of three pieces, thorny where they bend.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.4 * Math.sin(k * 3.7);
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const high = 0.42 + 0.16 * Math.abs(Math.sin(k * 2.1));
    const line = [
      [-0.7, 0],
      [-0.3, high],
      [0.25, high * 0.9],
      [0.75, 0],
    ];
    for (let j = 0; j < 3; j++) {
      const [r1, y1] = line[j];
      const [r2, y2] = line[j + 1];
      const [sx, sz] = [-dz * 0.035, dx * 0.035];
      const from = [dx * r1, y1, dz * r1];
      const to = [dx * r2, y2, dz * r2];
      tri([from[0] - sx, from[1], from[2] - sz, from[0] + sx, from[1], from[2] + sz, ...to], STEM);
      tri([to[0] - sx, to[1], to[2] - sz, to[0] + sx, to[1], to[2] + sz, ...from], STEM);
      // A thorn.
      tri(
        [...to, to[0] + dx * 0.1, to[1] + 0.12, to[2] + dz * 0.1, to[0] + sx * 2, to[1], to[2] + sz * 2],
        STEM,
      );
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
  g.computeVertexNormals();
  return g;
}

/** The brambles: low tangled bushes in rows, stubble where the hero cut a way. Reads `Brambles` only. */
export class BrambleView {
  readonly group = new THREE.Group();
  private readonly bushes: THREE.InstancedMesh;
  private readonly shadows: THREE.InstancedMesh;
  private lastX = Infinity;
  private lastZ = Infinity;
  private version = -1;

  constructor(private readonly brambles: Brambles) {
    const shape = tangle();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.bushes = new THREE.InstancedMesh(shape, material, MAX_BUSHES);
    this.shadows = new THREE.InstancedMesh(shape, castMaterial, MAX_BUSHES);
    this.shadows.instanceMatrix = this.bushes.instanceMatrix;
    this.shadows.renderOrder = -1;
    for (const mesh of [this.bushes, this.shadows]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
    }
  }

  update(hx: number, hz: number): void {
    const { brambles } = this;
    this.group.visible = brambles.def !== null;
    if (!brambles.def) return;
    if (brambles.version === this.version && Math.hypot(hx - this.lastX, hz - this.lastZ) <= REFRESH) return;
    this.version = brambles.version;
    this.lastX = hx;
    this.lastZ = hz;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const at = new THREE.Vector3();
    const size = new THREE.Vector3();
    let n = 0;
    brambles.forEachBush(hx, hz, DRAW_RADIUS, (x, z, key, cut) => {
      if (n >= MAX_BUSHES) return;
      q.setFromAxisAngle(up, (key * 1.618) % (Math.PI * 2));
      const s = 0.9 + 0.3 * Math.abs(Math.sin(key * 7.3));
      m.compose(at.set(x, 0, z), q, size.set(s, cut ? s * STUBBLE : s, s));
      this.bushes.setMatrixAt(n++, m);
    });
    this.bushes.count = this.shadows.count = n;
    this.bushes.instanceMatrix.needsUpdate = true;
  }
}
