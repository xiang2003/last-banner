import * as THREE from "three";
import type { BloodFrenzy } from "../../game/schools/BloodFrenzy";
import type { Penance } from "../../game/schools/Penance";
import { TONES } from "../vfx/palette";
import { RING, Rings } from "./rings";
import { many, show, TAU, type SchoolScene, type Spot } from "./scene";

/** Round the feet (m). */
const THORNS = 1.2;
const BLOOD = 1.35;
/** So many drops go round him for each step he is in. */
const DROPS = 3;

/** 苦行: a crown of thorns that fills with light as he suffers. */
export class PenanceScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly rings = new Rings(1);

  constructor(private readonly rule: Penance) {
    this.group.add(this.rings.mesh);
  }

  update(now: number, { x, z }: Spot): void {
    this.rings.begin(now);
    this.rings.add(x, z, THORNS, RING.thorns, this.rule.full);
  }
}

/** 血戰: blood that beats round him, and drops that go with it, the more the deeper he is in. */
export class BloodScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly rings = new Rings(1);
  private readonly drops = many(
    new THREE.OctahedronGeometry(0.11, 0).scale(0.8, 1.5, 0.8),
    new THREE.MeshBasicMaterial({ color: TONES.blood.base }),
    DROPS * 3,
  );
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly rule: BloodFrenzy) {
    this.group.add(this.rings.mesh, this.drops);
  }

  update(now: number, { x, z }: Spot): void {
    const { rings, drops, dummy } = this;
    const { depth } = this.rule;
    rings.begin(now);
    rings.add(x, z, BLOOD, RING.blood, depth);
    const n = DROPS * depth;
    for (let k = 0; k < n; k++) {
      const way = (k / n) * TAU + now * (1.2 + 0.9 * depth);
      const r = 0.95 + 0.12 * Math.sin(now * 4 + k * 2.3);
      dummy.position.set(
        x + Math.cos(way) * r,
        0.75 + 0.25 * Math.sin(now * 3 + k * 1.9),
        z + Math.sin(way) * r,
      );
      dummy.rotation.set(0, way, 0.5);
      dummy.updateMatrix();
      drops.setMatrixAt(k, dummy.matrix);
    }
    show(drops, n);
  }
}
