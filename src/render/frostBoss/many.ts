import * as THREE from "three";
import { castMaterial } from "../castShadow";

/** So many of one thing in one draw, set out anew every frame: `add` each of them, then `close`. */
export class Many {
  readonly mesh: THREE.InstancedMesh;
  private readonly shadow: THREE.InstancedMesh | null = null;
  private n = 0;

  constructor(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    private readonly most: number,
    { order = 0, casts = false }: { order?: number; casts?: boolean } = {},
  ) {
    const mesh = new THREE.InstancedMesh(geometry, material, most);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3);
    mesh.renderOrder = order;
    this.mesh = mesh;
    if (casts) {
      // Its shadow is the same thing pressed flat: it stands where the thing does.
      const shadow = new THREE.InstancedMesh(geometry, castMaterial, most);
      shadow.instanceMatrix = mesh.instanceMatrix;
      shadow.renderOrder = -1;
      shadow.frustumCulled = false;
      mesh.add(shadow);
      this.shadow = shadow;
    }
    mesh.frustumCulled = false;
    this.close();
  }

  /** How many are shown. */
  get count(): number {
    return this.mesh.count;
  }

  /** One more. `r`, `g`, `b`: what its colours are multiplied with, or what its shader is told. */
  add(matrix: THREE.Matrix4, r = 1, g = r, b = g): void {
    if (this.n >= this.most) return;
    this.mesh.setMatrixAt(this.n, matrix);
    this.mesh.instanceColor!.setXYZ(this.n, r, g, b);
    this.n++;
  }

  /** The frame is complete. */
  close(): void {
    const { mesh, shadow, n } = this;
    mesh.count = n;
    if (shadow) shadow.count = n;
    mesh.visible = n > 0;
    this.n = 0;
    if (n === 0) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }
}

const UP = new THREE.Vector3(0, 1, 0);

/** Where one thing is and how it stands, as a matrix for `Many.add` (always the same one: use it at once). */
export class Pose {
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly more = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly off = new THREE.Matrix4();

  /** Upright (or flat) at (x, y, z), its +x along the heading `way`. */
  stand(x: number, y: number, z: number, way: number, size = 1, high = size, wide = size): THREE.Matrix4 {
    this.turn.setFromAxisAngle(UP, -way);
    return this.matrix.compose(this.at.set(x, y, z), this.turn, this.size.set(size, high, wide));
  }

  /** The same, leaning by `angle` toward the heading `to` (its foot stays). */
  lean(x: number, y: number, z: number, way: number, to: number, angle: number, size = 1): THREE.Matrix4 {
    this.turn.setFromAxisAngle(UP, -way);
    this.tip(to, angle);
    this.turn.premultiply(this.more);
    return this.matrix.compose(this.at.set(x, y, z), this.turn, this.size.set(size, size, size));
  }

  /**
   * On its side, rolling along `way`, its middle at (x, y, z): `rolled` radians so far. `half`: how high its
   * middle is when it stands on its foot (m, before `size`).
   */
  roll(x: number, y: number, z: number, way: number, rolled: number, half: number, size = 1): THREE.Matrix4 {
    this.turn.identity();
    this.tip(way + Math.PI / 2, Math.PI / 2);
    this.turn.premultiply(this.more);
    this.tip(way, rolled);
    this.turn.premultiply(this.more);
    this.matrix.compose(this.at.set(x, y, z), this.turn, this.size.set(size, size, size));
    return this.matrix.multiply(this.off.makeTranslation(0, -half, 0));
  }

  private tip(to: number, angle: number): void {
    this.more.setFromAxisAngle(this.axis.set(Math.sin(to), 0, -Math.cos(to)), angle);
  }
}
