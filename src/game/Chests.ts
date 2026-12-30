import * as THREE from "three";
import type { Cues } from "./cues";

export const MAX_CHESTS = 8;
const PICKUP_RADIUS = 1.0;
const SIZE = 0.55;

/** `n` chests as they stand on the field. */
export function chestMeshes(n: number): THREE.Mesh[] {
  const geometry = new THREE.BoxGeometry(SIZE, SIZE * 0.7, SIZE * 0.7);
  geometry.translate(0, SIZE * 0.35, 0);
  const material = new THREE.MeshToonMaterial({ color: 0xd8a63a, emissive: 0x4a2a00 });
  const lid = new THREE.BoxGeometry(SIZE * 1.05, SIZE * 0.18, SIZE * 0.75);
  lid.translate(0, SIZE * 0.75, 0);
  const lidMaterial = new THREE.MeshToonMaterial({ color: 0x8a4a20 });
  return Array.from({ length: n }, () => {
    const chest = new THREE.Mesh(geometry, material);
    chest.add(new THREE.Mesh(lid, lidMaterial));
    chest.visible = false;
    return chest;
  });
}

/**
 * Treasure chests dropped by elites. Walking onto one opens a free upgrade draft. A handful at
 * most, so each is its own mesh; pooled and allocation-free during play.
 */
export class Chests {
  readonly group = new THREE.Group();
  /** Where drops and openings are reported as moments to feel (set by the session). */
  cues?: Cues;
  private readonly meshes = chestMeshes(MAX_CHESTS);
  /** A number per slot, new for every drop, so views can tell a fresh chest from one moved by a removal. */
  private readonly serials = this.meshes.map(() => 0);
  private drops = 0;
  count = 0;
  /** The serials of those that bite: nothing is in them (換你當魔王's 假寶箱). */
  readonly baits = new Set<number>();
  onBite?: (x: number, z: number, serial: number) => void;

  constructor() {
    this.group.add(...this.meshes);
  }

  /** A chest at (x, z). Its serial, or 0 when there is no room for another. */
  drop(x: number, z: number): number {
    if (this.count >= MAX_CHESTS) return 0;
    this.cues?.emit("chestDrop", x, z);
    this.serials[this.count] = ++this.drops;
    const chest = this.meshes[this.count++];
    chest.position.set(x, 0, z);
    chest.visible = true;
    return this.drops;
  }

  /** Is the chest of this serial still there? */
  has(serial: number): boolean {
    return this.find(serial) >= 0;
  }

  /** The chest of this serial is gone, unopened (降將: it was the price of a life). */
  take(serial: number): void {
    const k = this.find(serial);
    if (k >= 0) this.remove(k);
  }

  /** Bob the chests and open those the hero reaches. Returns how many were opened. */
  update(now: number, hx: number, hz: number): number {
    let opened = 0;
    for (let k = this.count - 1; k >= 0; k--) {
      const chest = this.meshes[k];
      chest.rotation.y = now * 1.5;
      chest.position.y = 0.1 + Math.abs(Math.sin(now * 3)) * 0.15;
      if (Math.hypot(chest.position.x - hx, chest.position.z - hz) > PICKUP_RADIUS) continue;
      const { x, z } = chest.position;
      const serial = this.serials[k];
      this.remove(k);
      if (this.baits.delete(serial)) {
        this.onBite?.(x, z, serial);
        continue;
      }
      opened++;
      this.cues?.emit("chestOpen", x, z);
    }
    return opened;
  }

  /** Where chest `k` (below `count`) lies. */
  x(k: number): number {
    return this.meshes[k].position.x;
  }

  z(k: number): number {
    return this.meshes[k].position.z;
  }

  /** Which drop chest `k` came from (see `serials`). */
  serial(k: number): number {
    return this.serials[k];
  }

  clear(): void {
    for (const chest of this.meshes) chest.visible = false;
    this.count = 0;
    this.baits.clear();
  }

  /** They have come along to another field (遠征): all of them stand round (x, z), `r` away. */
  gather(x: number, z: number, r: number): void {
    for (let k = 0; k < this.count; k++) {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / this.count;
      this.meshes[k].position.set(x + Math.cos(a) * r, 0, z + Math.sin(a) * r);
    }
  }

  /** Take every chest off the field; the function returned puts them back (通天塔). */
  putAside(): () => void {
    const kept = Array.from({ length: this.count }, (_, k) => [this.x(k), this.z(k), this.serials[k]]);
    this.clear();
    return () => {
      this.clear();
      for (const [x, z, serial] of kept) {
        this.serials[this.count] = serial;
        const chest = this.meshes[this.count++];
        chest.position.set(x, 0, z);
        chest.visible = true;
      }
    };
  }

  private find(serial: number): number {
    for (let k = 0; k < this.count; k++) if (this.serials[k] === serial) return k;
    return -1;
  }

  private remove(k: number): void {
    const last = --this.count;
    const chest = this.meshes[k];
    chest.position.copy(this.meshes[last].position);
    this.serials[k] = this.serials[last];
    this.meshes[last].visible = false;
    chest.visible = this.count > k;
  }
}
