import * as THREE from "three";
import { PETALS } from "../../content/schools";
import type { Petals } from "../../game/schools/Petals";
import { many, show, TAU, type SchoolScene, type Spot } from "./scene";

const PINKS = [0xff9ac8, 0xffd0e6, 0xff7ab4].map((hex) => new THREE.Color(hex));

/** 飛花: the petals round her. */
export class PetalsScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly petals = many(
    petalShape(),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    PETALS.more,
  );
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly rule: Petals) {
    this.group.add(this.petals);
    for (let k = 0; k < PETALS.more; k++) this.petals.setColorAt(k, PINKS[k % PINKS.length]);
  }

  update(now: number, { x, z }: Spot): void {
    const { petals, dummy, rule } = this;
    const { count } = rule;
    for (let k = 0; k < count; k++) {
      const way = now * 2.8 + (k / count) * TAU;
      const r = PETALS.ring + 0.22 * Math.sin(now * 5 + k * 2.1);
      dummy.position.set(
        x + Math.cos(way) * r,
        0.8 + 0.28 * Math.sin(now * 3.4 + k * 1.7),
        z + Math.sin(way) * r,
      );
      dummy.rotation.set(0.5 * Math.sin(now * 7 + k), -way - Math.PI / 2, 0.6 * Math.cos(now * 6 + k * 1.3));
      dummy.updateMatrix();
      petals.setMatrixAt(k, dummy.matrix);
    }
    show(petals, count);
  }
}

/** A petal lying along x, a little hollow. */
function petalShape(): THREE.BufferGeometry {
  const shape = new THREE.BufferGeometry();
  const points = [-0.27, 0, 0, 0.02, 0.07, 0.15, 0.27, 0, 0, 0.02, 0.07, -0.15];
  shape.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  shape.setIndex([0, 1, 2, 0, 2, 3]);
  shape.computeVertexNormals();
  return shape;
}
