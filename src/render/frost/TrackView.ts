import * as THREE from "three";
import type { Ice } from "../../game/frost/Ice";
import { flat, pool } from "./shapes";

/** Prints kept, the seconds one stays, and how far from one to the next (m). */
const PRINTS = 96;
const STAYS = 15;
const STEP = 0.55;
/** Half the way from the left foot to the right (m), and a print's half width and length. */
const APART = 0.16;
const FOOT = [0.1, 0.17] as const;
/** Farther than this in one frame is no step. */
const LEAP = 3;
/** A blizzard fills them up so many times as fast. */
const BLOWN = 5;

/** What a fresh print multiplies the snow under it by. */
const FRESH = new THREE.Color(0x9aa8c2);
const GONE = new THREE.Color(1, 1, 1);

/**
 * The hero's footprints in the snow: left, right, left, filling up behind him. None on the ice, which keeps
 * no tracks. One draw call.
 */
export class TrackView {
  readonly mesh: THREE.InstancedMesh;
  private readonly age = new Float32Array(PRINTS).fill(STAYS);
  private next = 0;
  private side = 1;
  private lastX = Infinity;
  private lastZ = Infinity;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly c = new THREE.Color();

  constructor(private readonly ice: Ice) {
    this.mesh = pool(
      flat(new THREE.CircleGeometry(1, 7)),
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        // It darkens what lies there; white leaves it as it is.
        blending: THREE.CustomBlending,
        blendSrc: THREE.DstColorFactor,
        blendDst: THREE.ZeroFactor,
      }),
      PRINTS,
      true,
    );
    for (let k = 0; k < PRINTS; k++) {
      this.mesh.setMatrixAt(k, this.m.makeScale(0, 0, 0));
      this.mesh.setColorAt(k, GONE);
    }
    this.mesh.count = PRINTS;
    this.mesh.renderOrder = -1.5;
  }

  /** `dt` seconds later, with the hero at (x, z); `size`: how large his feet are; `blows`: how hard the wind does. */
  update(dt: number, x: number, z: number, size: number, blows: number): void {
    const dx = x - this.lastX;
    const dz = z - this.lastZ;
    const d = Math.hypot(dx, dz);
    if (!(d < LEAP)) {
      this.lastX = x;
      this.lastZ = z;
    } else if (d >= STEP * size) {
      this.lastX = x;
      this.lastZ = z;
      if (!this.ice.holds(x, z)) this.print(x, z, dx / d, dz / d, size);
    }
    const older = dt * (1 + (BLOWN - 1) * blows);
    for (let k = 0; k < PRINTS; k++) {
      if (this.age[k] >= STAYS) continue;
      this.age[k] = Math.min(STAYS, this.age[k] + older);
      this.mesh.setColorAt(k, this.c.lerpColors(FRESH, GONE, this.age[k] / STAYS));
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }

  private print(x: number, z: number, ux: number, uz: number, size: number): void {
    const k = this.next;
    this.next = (k + 1) % PRINTS;
    this.side = -this.side;
    this.age[k] = 0;
    const off = this.side * APART * size;
    this.q.setFromAxisAngle(this.up, Math.atan2(ux, uz));
    this.p.set(x - uz * off, 0.012, z + ux * off);
    this.mesh.setMatrixAt(k, this.m.compose(this.p, this.q, this.s.set(FOOT[0] * size, 1, FOOT[1] * size)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
