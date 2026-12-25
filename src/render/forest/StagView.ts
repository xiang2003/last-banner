import * as THREE from "three";
import type { ForestFriend } from "../../game/forest/ForestFriend";

/** It shows this far (m) after setting out, and is gone as far before it stops. */
const FADES = 3;
/** One stride (m), how high it bounds (m), and how far its legs reach (radians). */
const STRIDE = 3.4;
const BOUND = 0.4;
const REACH = 0.95;

const COAT = 0xf4f8ec;
const HORN = 0xffe9a8;

/** A limb from `from` to `to`, `r1` thick at the one end and `r2` at the other. */
function limb(
  from: THREE.Vector3,
  to: THREE.Vector3,
  r1: number,
  r2: number,
  sides = 6,
): THREE.BufferGeometry {
  const along = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r2, r1, along.length(), sides);
  g.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize()),
  );
  const mid = from.clone().add(to).multiplyScalar(0.5);
  return g.translate(mid.x, mid.y, mid.z);
}

const at = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

/**
 * 森林之友: a white stag of light, twice as large as life, that bounds through the crowd and is gone. It is
 * made here (there is no model of one without its rider). Reads `ForestFriend` only.
 */
export class StagView {
  readonly group = new THREE.Group();
  /** Its shadow, for whoever draws the shadows. */
  readonly shadow = { x: 0, z: 0, size: 0 };
  private readonly body = new THREE.Group();
  private readonly legs: THREE.Group[] = [];
  private readonly neck = new THREE.Group();
  private readonly coat = new THREE.MeshLambertMaterial({
    color: COAT,
    emissive: 0x8fae88,
    flatShading: true,
    transparent: true,
  });
  private readonly horn = new THREE.MeshBasicMaterial({ color: HORN, transparent: true });

  constructor(private readonly friend: ForestFriend) {
    const add = (to: THREE.Object3D, g: THREE.BufferGeometry, material: THREE.Material = this.coat) =>
      void to.add(new THREE.Mesh(g, material));
    // It looks along +x. The barrel, chest and haunches; a short tail.
    add(this.body, limb(at(-0.62, 1.3), at(0.5, 1.36), 0.34, 0.4, 8));
    add(this.body, new THREE.SphereGeometry(0.41, 8, 6).scale(1, 1.05, 0.85).translate(0.5, 1.36, 0));
    add(this.body, new THREE.SphereGeometry(0.38, 8, 6).scale(1, 1.05, 0.9).translate(-0.62, 1.32, 0));
    add(this.body, limb(at(-0.95, 1.45), at(-1.2, 1.62), 0.1, 0.02, 5));
    // Neck and head lean forward from the chest; the antlers sweep back and up.
    this.neck.position.set(0.68, 1.55, 0);
    add(this.neck, limb(at(-0.12, -0.12), at(0.42, 0.72), 0.25, 0.14, 7));
    add(this.neck, limb(at(0.34, 0.78), at(0.88, 0.6), 0.17, 0.08, 7));
    for (const side of [-1, 1]) {
      add(this.neck, limb(at(0.36, 0.86, side * 0.1), at(0.2, 0.98, side * 0.34), 0.07, 0.01, 4));
      const base = at(0.38, 0.88, side * 0.08);
      const bend = at(0.12, 1.36, side * 0.42);
      const tip = at(0.34, 1.86, side * 0.56);
      add(this.neck, limb(base, bend, 0.05, 0.045, 5), this.horn);
      add(this.neck, limb(bend, tip, 0.045, 0.015, 5), this.horn);
      add(this.neck, limb(at(0.26, 1.1, side * 0.24), at(0.62, 1.36, side * 0.3), 0.04, 0.012, 4), this.horn);
      add(this.neck, limb(bend, at(0.5, 1.6, side * 0.36), 0.04, 0.012, 4), this.horn);
      add(
        this.neck,
        limb(at(0.22, 1.6, side * 0.49), at(-0.06, 1.88, side * 0.66), 0.035, 0.01, 4),
        this.horn,
      );
    }
    for (const [x, side] of [
      [0.5, -1],
      [0.5, 1],
      [-0.66, -1],
      [-0.66, 1],
    ]) {
      const leg = new THREE.Group();
      leg.position.set(x, 1.2, side * 0.2);
      add(leg, limb(at(0, 0.05), at(x > 0 ? 0.03 : -0.1, -0.6), 0.13, 0.07, 5));
      add(leg, limb(at(x > 0 ? 0.03 : -0.1, -0.6), at(0.02, -1.18), 0.065, 0.045, 5));
      this.legs.push(leg);
      this.body.add(leg);
    }
    this.body.add(this.neck);
    this.group.add(this.body);
    this.group.traverse((o) => (o.frustumCulled = false));
    this.group.visible = false;
  }

  update(): void {
    const { friend } = this;
    this.group.visible = friend.running;
    this.shadow.size = 0;
    if (!friend.running) return;
    const gone = friend.def!.length - friend.left;
    const beat = (gone / STRIDE) * Math.PI * 2;
    const shows = Math.min(1, gone / FADES, friend.left / FADES);
    this.group.position.set(friend.x, Math.max(0, Math.sin(beat)) * BOUND, friend.z);
    this.group.rotation.y = -friend.heading;
    // Forelegs and hindlegs reach out and gather in turn; the head nods against them.
    for (const [k, leg] of this.legs.entries())
      leg.rotation.z = Math.sin(beat + (k < 2 ? 0 : 2.4) + (k % 2) * 0.35) * REACH;
    this.body.rotation.z = Math.cos(beat) * 0.12;
    this.neck.rotation.z = -Math.cos(beat) * 0.16;
    this.coat.opacity = this.horn.opacity = 0.95 * shows;
    this.shadow.x = friend.x;
    this.shadow.z = friend.z;
    this.shadow.size = 1.1 * shows;
  }
}
