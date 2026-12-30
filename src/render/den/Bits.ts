import * as THREE from "three";

interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  left: number;
  life: number;
  gravity: number;
  color: number;
}

export interface Burst {
  /** How fast they fly apart (m/s), and up besides. */
  speed: number;
  up?: number;
  /** m, s, m/s². */
  size: number;
  life: number;
  gravity?: number;
  /** How far apart they begin (m). */
  spread?: number;
}

const MOST = 220;

/** Little cubes that fly, fall and shrink away: sparks, dust, coloured paper. One draw call. */
export class Bits {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly bits: Bit[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly tint = new THREE.Color();

  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MOST);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    // (So that there is a colour for each from the first frame on.)
    this.mesh.setColorAt(0, this.tint);
  }

  /** `n` of them from (x, y, z), in any of `colors`. */
  burst(n: number, x: number, y: number, z: number, colors: readonly number[], how: Burst): void {
    const { speed, up = 0, size, life, gravity = 6, spread = 0 } = how;
    for (let k = 0; k < n && this.bits.length < MOST; k++) {
      const turn = Math.random() * Math.PI * 2;
      const out = speed * (0.4 + Math.random() * 0.6);
      const rise = Math.random() * 2 - 1;
      this.bits.push({
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread * 0.4,
        z: z + (Math.random() - 0.5) * spread,
        vx: Math.cos(turn) * out,
        vy: rise * out * 0.6 + up * (0.6 + Math.random() * 0.4),
        vz: Math.sin(turn) * out,
        size: size * (0.6 + Math.random() * 0.8),
        left: life * (0.6 + Math.random() * 0.4),
        life,
        gravity,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  clear(): void {
    this.bits.length = 0;
    this.mesh.count = 0;
  }

  update(dt: number): void {
    const { bits, mesh, m, tint } = this;
    if (bits.length === 0) return;
    for (let k = bits.length - 1; k >= 0; k--) {
      const b = bits[k];
      b.left -= dt;
      if (b.left <= 0) {
        bits[k] = bits[bits.length - 1];
        bits.pop();
        continue;
      }
      b.vy -= b.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
    }
    bits.forEach((b, k) => {
      const s = b.size * Math.min(1, (2.4 * b.left) / b.life);
      mesh.setMatrixAt(k, m.makeScale(s, s, s).setPosition(b.x, b.y, b.z));
      mesh.setColorAt(k, tint.setHex(b.color));
    });
    mesh.count = bits.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
