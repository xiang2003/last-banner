import * as THREE from "three";
import { BONES } from "../../content/schools";
import type { BonePlates } from "../../game/schools/BonePlates";
import { box } from "../camp/solids";
import { merged } from "../den/kit";
import { many, plain, show, TAU, type SchoolScene, type Spot } from "./scene";

const [BONE, SHADE] = [0xf4ecd4, 0xb8a988];
/** They circle so far out (m), once round in so many seconds. */
const OUT = 0.98;
const ROUND = 5.5;
/** Within so long a plate finds its place among the others (s). */
const SETTLES = 0.22;

/** 骨甲: ribs that go round him like the halves of a breastplate. */
export class PlatesScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly plates = many(
    merged([
      box(0.11, 0.62, 0.1, 0, 0, 0.01, SHADE),
      box(0.5, 0.11, 0.09, 0, 0.21, 0, BONE),
      box(0.56, 0.11, 0.09, 0, 0.04, 0, BONE),
      box(0.46, 0.11, 0.09, 0, -0.13, 0, BONE),
      box(0.3, 0.09, 0.09, 0, -0.28, 0, SHADE),
    ]),
    plain(),
    BONES.more,
  );
  /** Where each of them is on the round (turns), and how large yet. */
  private readonly at = new Float32Array(BONES.more);
  private readonly grown = new Float32Array(BONES.more);
  private last = 0;
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly rule: BonePlates) {
    this.group.add(this.plates);
  }

  update(now: number, { x, z }: Spot): void {
    const { plates, at, grown, dummy } = this;
    const n = this.rule.plates;
    const step = Math.min(1, Math.max(0, now - this.last) / SETTLES);
    this.last = now;
    for (let k = 0; k < BONES.more; k++) {
      if (k >= n) {
        grown[k] = 0;
        continue;
      }
      if (grown[k] === 0) at[k] = k / n;
      at[k] += (k / n - at[k]) * step;
      grown[k] = Math.min(1, grown[k] + step * 0.6 + 0.01);
      const way = (at[k] + now / ROUND) * TAU;
      dummy.position.set(
        x + Math.cos(way) * OUT,
        0.82 + 0.05 * Math.sin(now * 2.6 + k * 1.9),
        z + Math.sin(way) * OUT,
      );
      dummy.rotation.set(0, Math.PI / 2 - way, 0);
      dummy.scale.setScalar(grown[k]);
      dummy.updateMatrix();
      plates.setMatrixAt(k, dummy.matrix);
    }
    show(plates, n);
  }
}
