import * as THREE from "three";

/**
 * Simple pooled combat visuals: expanding rings, blasts and glowing orbs. They stand in for the
 * pixelfx effects planned for M5 and share one interface, so weapons will not change then.
 * All meshes are created up front; nothing is allocated during play.
 */

interface Burst {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  from: number;
  to: number;
  opacity: number;
}

const BURSTS = 64;
const ORBS = 48;
const BOLTS = 64;
const GROUND_Y = 0.05;

export class Effects {
  readonly group = new THREE.Group();
  private readonly bursts: Burst[] = [];
  private readonly orbs: THREE.Mesh[] = [];
  private readonly freeOrbs: THREE.Mesh[] = [];
  private readonly bolts: THREE.Mesh[] = [];
  private readonly freeBolts: THREE.Mesh[] = [];

  constructor() {
    const ring = new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2);
    const disc = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
    for (let i = 0; i < BURSTS; i++) {
      const material = new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(i % 2 === 0 ? ring : disc, material);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      this.bursts.push({ mesh, material, age: 0, duration: 0, from: 0, to: 0, opacity: 0 });
    }

    const orbGeometry = new THREE.IcosahedronGeometry(0.22, 0);
    const orbMaterial = new THREE.MeshBasicMaterial({ color: 0xffa040 });
    for (let i = 0; i < ORBS; i++) {
      const orb = new THREE.Mesh(orbGeometry, orbMaterial);
      orb.visible = false;
      this.group.add(orb);
      this.orbs.push(orb);
      this.freeOrbs.push(orb);
    }

    // Arrows and thrown axes: a thin stick pointing along its local −Z, like the units.
    const boltGeometry = new THREE.BoxGeometry(0.07, 0.07, 0.55);
    for (let i = 0; i < BOLTS; i++) {
      const bolt = new THREE.Mesh(boltGeometry, new THREE.MeshBasicMaterial());
      bolt.visible = false;
      this.group.add(bolt);
      this.bolts.push(bolt);
      this.freeBolts.push(bolt);
    }
  }

  /** A ring that expands from 30% to full `radius` and fades. */
  ring(x: number, z: number, radius: number, color: number, duration = 0.25): void {
    this.burst(0, x, z, radius * 0.3, radius, color, duration, 0.9);
  }

  /** A filled flash plus a ring: an explosion footprint of `radius`. */
  blast(x: number, z: number, radius: number, color: number, duration = 0.3): void {
    this.burst(1, x, z, radius * 0.2, radius, color, duration, 0.55);
    this.burst(0, x, z, radius * 0.5, radius * 1.05, color, duration * 1.2, 0.9);
  }

  /** Take a glowing orb from the pool (null if all are in flight). */
  acquireOrb(): THREE.Mesh | null {
    const orb = this.freeOrbs.pop() ?? null;
    if (orb) orb.visible = true;
    return orb;
  }

  /** Return an orb to the pool. Releasing one that is already free does nothing. */
  releaseOrb(orb: THREE.Mesh): void {
    if (!orb.visible) return;
    orb.visible = false;
    this.freeOrbs.push(orb);
  }

  /** Take a projectile stick from the pool (null if all are in flight). */
  acquireBolt(color: number): THREE.Mesh | null {
    const bolt = this.freeBolts.pop() ?? null;
    if (bolt) {
      (bolt.material as THREE.MeshBasicMaterial).color.setHex(color);
      bolt.visible = true;
    }
    return bolt;
  }

  /** Return a projectile stick to the pool. Releasing one that is already free does nothing. */
  releaseBolt(bolt: THREE.Mesh): void {
    if (!bolt.visible) return;
    bolt.visible = false;
    this.freeBolts.push(bolt);
  }

  update(dt: number): void {
    for (const b of this.bursts) {
      if (!b.mesh.visible) continue;
      b.age += dt;
      const t = b.age / b.duration;
      if (t >= 1) {
        b.mesh.visible = false;
        continue;
      }
      const ease = 1 - (1 - t) * (1 - t);
      const s = b.from + (b.to - b.from) * ease;
      b.mesh.scale.set(s, 1, s);
      b.material.opacity = b.opacity * (1 - t);
    }
  }

  clear(): void {
    for (const b of this.bursts) b.mesh.visible = false;
    this.freeOrbs.length = 0;
    for (const orb of this.orbs) {
      orb.visible = false;
      this.freeOrbs.push(orb);
    }
    this.freeBolts.length = 0;
    for (const bolt of this.bolts) {
      bolt.visible = false;
      this.freeBolts.push(bolt);
    }
  }

  /** `shape` 0 = ring, 1 = disc (bursts alternate shapes by index). */
  private burst(
    shape: 0 | 1,
    x: number,
    z: number,
    from: number,
    to: number,
    color: number,
    duration: number,
    opacity: number,
  ): void {
    // Oldest-first reuse: take a free burst of the right shape, else recycle the most advanced one.
    let pick: Burst | undefined;
    for (let i = shape; i < this.bursts.length; i += 2) {
      const b = this.bursts[i];
      if (!b.mesh.visible) {
        pick = b;
        break;
      }
      if (!pick || b.age / b.duration > pick.age / pick.duration) pick = b;
    }
    if (!pick) return;
    pick.mesh.position.set(x, GROUND_Y, z);
    pick.mesh.scale.set(from, 1, from);
    pick.material.color.setHex(color);
    pick.material.opacity = opacity;
    pick.age = 0;
    pick.duration = duration;
    pick.from = from;
    pick.to = to;
    pick.opacity = opacity;
    pick.mesh.visible = true;
  }
}
