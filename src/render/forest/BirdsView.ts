import * as THREE from "three";
import { cellHash } from "../../game/Eruptions";

/** One flock at most in each cell of this size (m), in this share of them. */
const CELL = 17;
const DENSITY = 0.6;
/** Birds of a flock, and how far from its middle they sit (m). */
const MOST = 6;
const SPREAD = 1.5;
/** They fly up when the hero is this near (m), and are gone after so long (s). */
const SHY = 3.6;
const GONE = 2.3;
/** They sit there again once the hero has been this far (m). */
const BACK = 45;
/** Flocks within this distance of the hero are drawn; looked up anew after so many metres. */
const REACH = 20;
const REFRESH = 3;
const CAPACITY = 48;

const COATS = [0xe4dccc, 0x7c8cb4, 0xc87850, 0xe8c060].map((hex) => new THREE.Color(hex));

export interface Bird {
  x: number;
  z: number;
  /** Which way it looks, and how it differs from the others (0..1). */
  yaw: number;
  own: number;
  flock: number;
}

/** Where nothing sits: on an old tree, in the brambles (game/forest/taken). */
type Taken = (x: number, z: number, spacing: number) => boolean;

/** The birds on the ground within `reach` of (x, z): the same ones in every run. */
export function birdsNear(x: number, z: number, reach: number, taken: Taken): Bird[] {
  const list: Bird[] = [];
  const [x0, x1] = [Math.floor((x - reach) / CELL), Math.floor((x + reach) / CELL)];
  const [z0, z1] = [Math.floor((z - reach) / CELL), Math.floor((z + reach) / CELL)];
  for (let cx = x0; cx <= x1; cx++)
    for (let cz = z0; cz <= z1; cz++) {
      if (cellHash(cx, cz, 61) > DENSITY) continue;
      const mx = (cx + 0.15 + 0.7 * cellHash(cx, cz, 62)) * CELL;
      const mz = (cz + 0.15 + 0.7 * cellHash(cx, cz, 63)) * CELL;
      // (None right where a run begins.)
      if (Math.hypot(mx, mz) < SHY + SPREAD || Math.hypot(mx - x, mz - z) > reach) continue;
      const n = 3 + Math.floor(cellHash(cx, cz, 64) * (MOST - 2));
      for (let k = 0; k < n; k++) {
        const a = cellHash(cx, cz, 65 + k) * Math.PI * 2;
        const r = SPREAD * Math.sqrt((k + 0.4) / n);
        const at = [mx + Math.cos(a) * r, mz + Math.sin(a) * r] as const;
        if (taken(at[0], at[1], 1)) continue;
        const own = cellHash(cx, cz, 75 + k);
        list.push({ x: at[0], z: at[1], yaw: own * 40, own, flock: cx * 4096 + cz });
      }
    }
  return list;
}

/** A small body that looks along +x, tail and beak included. */
function body(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.12, 6, 4).scale(1.7, 1, 0.9).toNonIndexed();
  const p = g.getAttribute("position");
  // Drawn out to a beak in front and a tail behind.
  for (let k = 0; k < p.count; k++) {
    if (p.getX(k) > 0.17) p.setX(k, 0.29);
    if (p.getX(k) < -0.17) p.setXYZ(k, -0.36, 0.03, p.getZ(k) * 2);
  }
  g.computeVertexNormals();
  return g;
}

/** The wing on its right side; the left one is its mirror. */
function wing(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const at = [0.13, 0, 0, -0.15, 0, 0, -0.02, 0, 0.44, -0.15, 0, 0, -0.17, 0, 0.3, -0.02, 0, 0.44];
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
}

const feathers = () =>
  new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: true, emissive: 0x20201c });

/** Small birds that peck between the old trees and fly up as the hero comes near. Only to be looked at. */
export class BirdsView {
  readonly group = new THREE.Group();
  private readonly bodies: THREE.InstancedMesh;
  private readonly wings: THREE.InstancedMesh;
  private birds: Bird[] = [];
  /** Flocks that have flown up: when, and from where the hero came. */
  private readonly flown = new Map<number, { at: number; x: number; z: number }>();
  private lastX = Infinity;
  private lastZ = Infinity;
  private readonly at = new THREE.Object3D();
  private readonly flap = new THREE.Object3D();

  private taken: Taken | undefined;

  constructor() {
    this.bodies = new THREE.InstancedMesh(body(), feathers(), CAPACITY);
    this.wings = new THREE.InstancedMesh(wing(), feathers(), CAPACITY * 2);
    for (const mesh of [this.bodies, this.wings]) {
      mesh.setColorAt(0, COATS[0]);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.at.add(this.flap);
  }

  /** Another land: `taken` tells where nothing sits; none has no birds. */
  use(taken: Taken | undefined): void {
    this.taken = taken;
    this.birds = [];
    this.flown.clear();
    this.lastX = Infinity;
  }

  /** `here`: the hero is on the field itself (not in 通天塔 or a rift). */
  update(hx: number, hz: number, now: number, here: boolean): void {
    this.group.visible = here && this.taken !== undefined;
    if (!this.group.visible) return;
    if (Math.hypot(hx - this.lastX, hz - this.lastZ) > REFRESH) this.look(hx, hz);
    let n = 0;
    for (const bird of this.birds) {
      if (n >= CAPACITY) break;
      let flight = this.flown.get(bird.flock);
      if (!flight && Math.hypot(bird.x - hx, bird.z - hz) < SHY) {
        flight = { at: now, x: hx, z: hz };
        this.flown.set(bird.flock, flight);
      }
      // One after the other, not all at once.
      const t = flight ? now - flight.at - bird.own * 0.25 : 0;
      if (t > GONE) continue;
      this.draw(n++, bird, t > 0 ? flight! : null, t, now);
    }
    this.bodies.count = n;
    this.wings.count = n * 2;
    for (const mesh of [this.bodies, this.wings]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  private look(hx: number, hz: number): void {
    this.lastX = hx;
    this.lastZ = hz;
    this.birds = birdsNear(hx, hz, REACH, this.taken!);
    for (const [flock, from] of this.flown)
      if (Math.hypot(from.x - hx, from.z - hz) > BACK) this.flown.delete(flock);
  }

  private draw(n: number, b: Bird, from: { x: number; z: number } | null, t: number, now: number): void {
    const { at, flap } = this;
    let beat = -0.2;
    if (from) {
      // Away from the hero, each a little to its own side, and up over the crowns.
      const away = Math.atan2(b.z - from.z, b.x - from.x) + (b.own - 0.5) * 1.1;
      const far = t * (3.4 + t * 1.2);
      at.position.set(b.x + Math.cos(away) * far, 0.12 + t * (2.4 + t * 0.6), b.z + Math.sin(away) * far);
      at.rotation.set(0, -away, 0.35, "YXZ");
      at.scale.setScalar(Math.min(1, (GONE - t) * 3));
      beat = Math.sin(now * 34 + b.own * 20) * 1.05 + 0.2;
    } else {
      // It pecks now and then.
      const peck = Math.max(0, Math.sin(now * 2.3 + b.own * 30)) ** 6 * Math.sin(now * 17);
      at.position.set(b.x, 0.12, b.z);
      at.rotation.set(0, b.yaw, -0.5 * Math.abs(peck), "YXZ");
      at.scale.setScalar(1);
    }
    at.updateMatrix();
    this.bodies.setMatrixAt(n, at.matrix);
    const coat = COATS[Math.floor(b.own * 97) % COATS.length];
    this.bodies.setColorAt(n, coat);
    for (const side of [1, -1]) {
      flap.position.set(0, 0.05, 0);
      flap.rotation.set(-beat * side, from ? 0 : side * 1.15, 0);
      flap.scale.set(1, 1, from ? side : side * 0.55);
      flap.updateMatrix();
      flap.matrix.premultiply(at.matrix);
      const slot = n * 2 + (side > 0 ? 0 : 1);
      this.wings.setMatrixAt(slot, flap.matrix);
      this.wings.setColorAt(slot, coat);
    }
  }
}
