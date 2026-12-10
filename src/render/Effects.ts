import * as THREE from "three";

/**
 * Simple pooled combat visuals: expanding rings, blasts, glowing orbs, projectiles and lightning. They stand in for the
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
const ORBS = 96;
const BOLTS = 64;
const ZAPS = 48;
/** Lasting ground patches: poison clouds, fire trails. */
const PATCHES = 96;
/** Seconds a patch takes to appear, and the share of its life spent fading out. */
const PATCH_FADE_IN = 0.15;
const PATCH_FADE_OUT = 0.3;
const ZAP_HEIGHT = 0.9;
const GROUND_Y = 0.05;
const PATCH_Y = 0.03;

export class Effects {
  readonly group = new THREE.Group();
  private readonly bursts: Burst[] = [];
  private readonly orbs: THREE.Mesh[] = [];
  private readonly freeOrbs: THREE.Mesh[] = [];
  private readonly bolts: THREE.Mesh[] = [];
  private readonly freeBolts: THREE.Mesh[] = [];
  private readonly zaps: {
    mesh: THREE.Mesh;
    material: THREE.MeshBasicMaterial;
    age: number;
    duration: number;
  }[] = [];
  private readonly patches: {
    mesh: THREE.Mesh;
    material: THREE.MeshBasicMaterial;
    age: number;
    duration: number;
    opacity: number;
  }[] = [];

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

    // Patches lie under everything else on the ground (bursts, and the enemies' danger markings,
    // which must stay readable) and blend normally: a stain on the ground, not a flash.
    const patchDisc = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
    for (let i = 0; i < PATCHES; i++) {
      const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
      const mesh = new THREE.Mesh(patchDisc, material);
      mesh.visible = false;
      mesh.renderOrder = 0;
      this.group.add(mesh);
      this.patches.push({ mesh, material, age: 0, duration: 0, opacity: 0 });
    }

    const orbGeometry = new THREE.IcosahedronGeometry(0.22, 0);
    for (let i = 0; i < ORBS; i++) {
      const orb = new THREE.Mesh(orbGeometry, new THREE.MeshBasicMaterial());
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
    // Lightning: a unit-long stick along local +Z, stretched between two points.
    const zapGeometry = new THREE.BoxGeometry(0.09, 0.09, 1).translate(0, 0, 0.5);
    for (let i = 0; i < ZAPS; i++) {
      const material = new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(zapGeometry, material);
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.zaps.push({ mesh, material, age: 0, duration: 0 });
    }
  }

  /** A short-lived streak of light from (x1, z1) to (x2, z2), like a lightning arc. */
  zap(x1: number, z1: number, x2: number, z2: number, color: number, duration = 0.18): void {
    let pick = this.zaps[0];
    for (const z of this.zaps) {
      if (!z.mesh.visible) {
        pick = z;
        break;
      }
      if (z.age / z.duration > pick.age / pick.duration) pick = z;
    }
    const len = Math.hypot(x2 - x1, z2 - z1);
    pick.mesh.position.set(x1, ZAP_HEIGHT, z1);
    pick.mesh.rotation.set(0, Math.atan2(x2 - x1, z2 - z1), 0);
    pick.mesh.scale.set(1, 1, Math.max(0.01, len));
    pick.material.color.setHex(color);
    pick.material.opacity = 1;
    pick.age = 0;
    pick.duration = duration;
    pick.mesh.visible = true;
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

  /**
   * A patch of ground (poison, fire) of `radius` that stays for `duration` seconds, fading in and
   * out. When all are in use, the one nearest its end makes room.
   */
  patch(x: number, z: number, radius: number, color: number, duration: number, opacity = 0.32): void {
    let pick = this.patches[0];
    for (const p of this.patches) {
      if (!p.mesh.visible) {
        pick = p;
        break;
      }
      if (p.age / p.duration > pick.age / pick.duration) pick = p;
    }
    pick.mesh.position.set(x, PATCH_Y, z);
    pick.mesh.scale.set(radius, 1, radius);
    pick.material.color.setHex(color);
    pick.material.opacity = 0;
    pick.age = 0;
    pick.duration = duration;
    pick.opacity = opacity;
    pick.mesh.visible = true;
  }

  /** Patches showing right now (for tests). */
  get patchesShown(): number {
    let n = 0;
    for (const p of this.patches) if (p.mesh.visible) n++;
    return n;
  }

  /** Take a glowing orb from the pool (null if all are in flight). */
  acquireOrb(color = 0xffa040): THREE.Mesh | null {
    const orb = this.freeOrbs.pop() ?? null;
    if (orb) {
      // Some weapons resize their orbs; every new user starts from the plain size.
      orb.scale.set(1, 1, 1);
      (orb.material as THREE.MeshBasicMaterial).color.setHex(color);
      orb.visible = true;
    }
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
      bolt.scale.set(1, 1, 1);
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
    for (const z of this.zaps) {
      if (!z.mesh.visible) continue;
      z.age += dt;
      if (z.age >= z.duration) z.mesh.visible = false;
      else z.material.opacity = 1 - z.age / z.duration;
    }
    for (const p of this.patches) {
      if (!p.mesh.visible) continue;
      p.age += dt;
      if (p.age >= p.duration) {
        p.mesh.visible = false;
        continue;
      }
      const fadeIn = Math.min(1, p.age / PATCH_FADE_IN);
      const fadeOut = Math.min(1, (p.duration - p.age) / (p.duration * PATCH_FADE_OUT));
      p.material.opacity = p.opacity * Math.min(fadeIn, fadeOut);
    }
  }

  clear(): void {
    for (const b of this.bursts) b.mesh.visible = false;
    for (const z of this.zaps) z.mesh.visible = false;
    for (const p of this.patches) p.mesh.visible = false;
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
