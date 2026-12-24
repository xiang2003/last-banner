import * as THREE from "three";
import { readBlazon } from "../content/heraldry";
import { dyesOf } from "./bannerCloth";

/** So many scraps at most; each is this large (m), and gone after so long (s). */
const SCRAPS = 14;
const SIZE = { x: 0.13, y: 0.09 } as const;
const LASTS = 1.15;
/** One comes loose every so many metres; whoever walks slower than this (m/s) leaves none. */
const EVERY = 1.7;
const SLOW = 2;
/** A step longer than this was no step: the hero was put somewhere else (m). */
const LEAP = 2.5;
/** From how high they fall (m), how far they drift apart (m), and how fast they come down (m/s). */
const FROM = 2;
const DRIFT = 0.45;
const FALLS = 0.75;

interface Place {
  x: number;
  z: number;
}

/**
 * Scraps of the banner in its three colours, one now and then: they come loose while the hero runs, and
 * flutter to the ground behind. Only for a banner sewn in the camp.
 */
export class BannerTrail {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(SIZE.x, SIZE.y),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    SCRAPS,
  );
  private readonly colours: THREE.Color[] = [];
  /** Where and when each came loose (x, y, z, s). */
  private readonly loose = new Float32Array(SCRAPS * 4).fill(-99);
  private next = 0;
  private walked = 0;
  private last = 0;
  private x = 0;
  private z = 0;
  private readonly dummy = new THREE.Object3D();

  constructor() {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    for (let k = 0; k < SCRAPS; k++) this.mesh.setColorAt(k, new THREE.Color());
  }

  /** From now on scraps of the banner `code` stands for (null: none at all). */
  fly(code: string | null): void {
    const blazon = readBlazon(code);
    this.colours.length = 0;
    if (!blazon) return;
    // (More of the cloth than of what is sewn on it.)
    const [field, second, mark] = dyesOf(blazon).map(([r, g, b]) =>
      new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace),
    );
    this.colours.push(field, second, field, mark);
  }

  /** `up` is how high the hero sits (m). */
  update(now: number, { x, z }: Place, up: number): void {
    const { colours, loose, mesh, dummy } = this;
    const step = Math.hypot(x - this.x, z - this.z);
    const dt = now - this.last;
    this.x = x;
    this.z = z;
    this.last = now;
    if (colours.length > 0 && dt > 0 && step < LEAP && step / dt > SLOW) this.walked += step;
    if (this.walked > EVERY) {
      this.walked = 0;
      const k = this.next;
      this.next = (k + 1) % SCRAPS;
      loose.set([x, FROM + up, z, now], k * 4);
      mesh.setColorAt(k, colours[k % colours.length]);
      mesh.instanceColor!.needsUpdate = true;
    }
    let seen = false;
    for (let k = 0; k < SCRAPS; k++) {
      const age = now - loose[k * 4 + 3];
      const there = age >= 0 && age < LASTS;
      seen ||= there;
      const t = there ? age / LASTS : 0;
      const to = k * 2.4;
      dummy.position.set(
        loose[k * 4] + Math.cos(to) * DRIFT * t + 0.08 * Math.sin(now * 7 + k),
        Math.max(0.05, loose[k * 4 + 1] - FALLS * age * (1 + t)),
        loose[k * 4 + 2] + Math.sin(to) * DRIFT * t,
      );
      dummy.rotation.set(now * 5 + k, now * 3.4 + k * 2, k);
      dummy.scale.setScalar(there ? Math.min(1, (1 - t) * 3) : 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    }
    mesh.count = seen ? SCRAPS : 0;
    mesh.instanceMatrix.needsUpdate = seen;
  }
}
