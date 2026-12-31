import * as THREE from "three";
import type { Resolve } from "../../game/schools/Resolve";
import { box, cone } from "../camp/solids";
import { merged } from "../den/kit";
import { many, show, type SchoolScene, type Spot } from "./scene";

const [LIGHT, GOLD, DEEP] = [0xfff6cc, 0xffd65a, 0xe89a24];
/** The sword gathers so high over him, and the light leaves a soldier this high (m). */
const HIGH = 3.5;
const FROM = 1.15;
/** So many beams at most. */
const BEAMS = 24;

/** 眾志: light runs from the soldiers into the sword over his head, until it is whole and falls. */
export class ResolveScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly sword = many(
    merged([
      box(0.26, 1.7, 0.08, 0, 0, 0, GOLD),
      box(0.1, 1.7, 0.1, 0, 0, 0, LIGHT),
      cone(0.16, 0.4, 0, 0, 0, LIGHT, 4).rotateX(Math.PI).translate(0, -0.84, 0),
      box(0.9, 0.14, 0.16, 0, 0.9, 0, DEEP),
      box(0.13, 0.42, 0.13, 0, 1.16, 0, 0x8a5a1c),
      box(0.22, 0.18, 0.2, 0, 1.42, 0, GOLD),
    ]),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
    1,
  );
  private readonly beams = many(
    new THREE.BoxGeometry(0.09, 0.09, 1),
    new THREE.MeshBasicMaterial({
      color: GOLD,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    BEAMS,
  );
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly rule: Resolve) {
    this.group.add(this.sword, this.beams);
  }

  update(now: number, { x, z }: Spot): void {
    const { rule, sword, beams, dummy } = this;
    const { gathered, lenders } = rule;
    show(sword, gathered > 0 ? 1 : 0);
    const n = gathered > 0 ? Math.min(BEAMS, lenders.length) : 0;
    show(beams, n);
    if (gathered === 0) return;
    const high = HIGH + 0.7 * gathered;
    dummy.position.set(x, high, z);
    // (It turns ever faster, and stands still once it is whole.)
    dummy.rotation.set(0, now * 9 * (1 - gathered), 0);
    dummy.scale.setScalar((0.5 + 0.8 * gathered) * (1 + 0.03 * Math.min(12, lenders.length)));
    dummy.updateMatrix();
    sword.setMatrixAt(0, dummy.matrix);
    for (let k = 0; k < n; k++) {
      const { position } = lenders[k];
      // The light starts at the soldier and grows up to the sword.
      const far = Math.min(1, gathered * 2.2);
      const [dx, dy, dz] = [x - position.x, high - FROM, z - position.z];
      dummy.position.set(position.x + (dx * far) / 2, FROM + (dy * far) / 2, position.z + (dz * far) / 2);
      dummy.scale.set(1, 1, Math.hypot(dx, dy, dz) * far);
      dummy.rotation.set(0, 0, 0);
      dummy.lookAt(x, high, z);
      dummy.updateMatrix();
      beams.setMatrixAt(k, dummy.matrix);
    }
  }
}
