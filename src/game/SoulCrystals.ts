import * as THREE from "three";
import { SOUL, WEAPON_COLORS } from "../content/evolutions";
import type { WeaponId } from "../content/upgrades";
import type { Cues } from "./cues";

const SIZE = 0.32;
const MAGNET_SPEED = 12;
const COLLECT_RADIUS = 0.6;

/**
 * Soul crystals: each is bound to one max-level weapon and evolves it when picked up. Like gems,
 * a crystal inside the pickup radius flies to the hero and keeps flying. A handful at most, so each
 * is its own mesh, coloured like its weapon; pooled and allocation-free during play.
 */
export class SoulCrystals {
  readonly group = new THREE.Group();
  /** Where drops and pickups are reported as moments to feel (set by the session). */
  cues?: Cues;
  count = 0;
  private readonly meshes: THREE.Mesh[] = [];
  private readonly weapon: WeaponId[] = [];
  private readonly magnet = new Uint8Array(SOUL.maxOnField);
  /** Reused by `update` for the weapons whose crystals were picked up this frame. */
  private readonly picked: WeaponId[] = [];

  constructor() {
    const geometry = new THREE.OctahedronGeometry(SIZE, 0).scale(0.7, 1.3, 0.7);
    for (let k = 0; k < SOUL.maxOnField; k++) {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
      mesh.visible = false;
      this.group.add(mesh);
      this.meshes.push(mesh);
      this.weapon.push("whirl");
    }
  }

  /** Where crystal `k` (0 ≤ k < count) lies. */
  positionOf(k: number): THREE.Vector3 {
    return this.meshes[k].position;
  }

  /** Pull every crystal on the field in (引力場, a chest opening), wherever it lies. */
  magnetAll(): void {
    this.magnet.fill(1, 0, this.count);
  }

  /** Whether a crystal for `weapon` is already on the ground. */
  has(weapon: WeaponId): boolean {
    for (let k = 0; k < this.count; k++) if (this.weapon[k] === weapon) return true;
    return false;
  }

  /** Drop a crystal for `weapon` at (x, z). Returns false when the pool is full. */
  drop(x: number, z: number, weapon: WeaponId): boolean {
    if (this.count >= SOUL.maxOnField) return false;
    this.lay(x, z, weapon);
    this.cues?.emit("soulDrop", x, z);
    return true;
  }

  private lay(x: number, z: number, weapon: WeaponId): void {
    const k = this.count++;
    const mesh = this.meshes[k];
    mesh.position.set(x, 0.5, z);
    (mesh.material as THREE.MeshBasicMaterial).color.setHex(WEAPON_COLORS[weapon]);
    mesh.visible = true;
    this.weapon[k] = weapon;
    this.magnet[k] = 0;
  }

  /** They have come along to another field (遠征): all of them lie at (x, z). */
  gather(x: number, z: number): void {
    for (let k = 0; k < this.count; k++) this.meshes[k].position.set(x, 0.5, z);
  }

  /** Take every crystal off the field; the function returned puts them back (通天塔). */
  putAside(): () => void {
    const kept = this.meshes
      .slice(0, this.count)
      .map(({ position: { x, z } }, k) => ({ x, z, weapon: this.weapon[k] }));
    this.clear();
    return () => {
      this.clear();
      for (const c of kept) this.lay(c.x, c.z, c.weapon);
    };
  }

  /**
   * Spin the crystals, pull in those inside `pickupRadius` and collect those that reach the hero.
   * Returns the weapons whose crystals were collected (a reused array: read it before the next call).
   */
  update(dt: number, now: number, hx: number, hz: number, pickupRadius: number): readonly WeaponId[] {
    this.picked.length = 0;
    for (let k = this.count - 1; k >= 0; k--) {
      const mesh = this.meshes[k];
      mesh.rotation.y = now * 2;
      const dx = hx - mesh.position.x;
      const dz = hz - mesh.position.z;
      const d = Math.hypot(dx, dz);
      if (d <= pickupRadius) this.magnet[k] = 1;
      if (this.magnet[k] && d > 0) {
        const step = Math.min(d, MAGNET_SPEED * dt);
        mesh.position.x += (dx / d) * step;
        mesh.position.z += (dz / d) * step;
      }
      mesh.position.y = 0.5 + Math.sin(now * 3 + k) * 0.1;
      if (d - (this.magnet[k] ? MAGNET_SPEED * dt : 0) > COLLECT_RADIUS) continue;
      this.picked.push(this.weapon[k]);
      this.cues?.emit("soulPickup", mesh.position.x, mesh.position.z);
      this.remove(k);
    }
    return this.picked;
  }

  clear(): void {
    for (const mesh of this.meshes) mesh.visible = false;
    this.count = 0;
  }

  private remove(k: number): void {
    const last = --this.count;
    const mesh = this.meshes[k];
    const from = this.meshes[last];
    mesh.position.copy(from.position);
    (mesh.material as THREE.MeshBasicMaterial).color.copy((from.material as THREE.MeshBasicMaterial).color);
    this.weapon[k] = this.weapon[last];
    this.magnet[k] = this.magnet[last];
    from.visible = false;
    mesh.visible = this.count > k;
  }
}
