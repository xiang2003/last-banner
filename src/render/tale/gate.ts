import * as THREE from "three";
import { box, painted, type Parts } from "../camp/solids";
import { solid } from "./kit";

const IRON = 0x3c3a46;

/** A wall across the way with a great double door in it: shut, shaken, and down in the end. */
export class Gate {
  readonly group = new THREE.Group();
  private readonly doors = [new THREE.Group(), new THREE.Group()];
  private shaken = -Infinity;
  private life = 1;

  constructor(z: number, stone: number, wood: number, wide = 46) {
    const wall: Parts = [];
    for (const side of [-1, 1]) {
      const long = (wide - 5.4) / 2;
      wall.push(
        box(long, 3.1, 1.3, side * (2.7 + long / 2), 1.55, -0.5, stone),
        box(1.5, 4.6, 1.9, side * 3.2, 2.3, -0.4, stone),
        painted(
          new THREE.ConeGeometry(1.25, 1.2, 4).rotateY(Math.PI / 4).translate(side * 3.2, 5.2, -0.4),
          IRON,
        ),
      );
      for (let k = 0; k * 1.5 < long; k++)
        wall.push(box(0.8, 0.6, 1.4, side * (4.4 + k * 1.5), 3.4, -0.5, stone));
    }
    wall.push(box(5.2, 0.9, 1.4, 0, 4, -0.4, stone));
    this.group.add(solid(wall));
    this.doors.forEach((door, k) => {
      const side = k ? 1 : -1;
      // (Hung at its outer edge.)
      const leaf: Parts = [
        box(2.35, 3.5, 0.26, -side * 1.18, 1.75, 0, wood),
        box(2.35, 0.22, 0.34, -side * 1.18, 0.7, 0, IRON),
        box(2.35, 0.22, 0.34, -side * 1.18, 2.7, 0, IRON),
        box(0.26, 0.26, 0.42, -side * 2.1, 1.7, 0.02, 0xb08a40),
      ];
      door.add(solid(leaf));
      door.position.set(side * 2.36, 0, 0);
      this.group.add(door);
    });
    this.group.position.z = z;
  }

  /** What is left of it (1: whole), and when it was last struck. `down`: seconds since it gave way (below 0: it stands). */
  update(t: number, life: number, struckAt: number, down = -1, open = 0): void {
    if (life < this.life) this.shaken = struckAt;
    this.life = life;
    const shake = Math.max(0, 1 - (t - this.shaken) * 5) * 0.06;
    this.doors.forEach((door, k) => {
      const side = k ? 1 : -1;
      const gives = 0.34 * (1 - life);
      door.rotation.y = side * (gives + open * 1.5) + shake * Math.sin(t * 70);
      door.rotation.x = down > 0 ? -Math.min(Math.PI / 2, 3.4 * down * down * (1 + 0.2 * k)) : 0;
    });
  }
}
