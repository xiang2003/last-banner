import * as THREE from "three";
import { MINES } from "../../content/schools";
import type { Mines } from "../../game/schools/Mines";
import { box, rod } from "../camp/solids";
import { merged } from "../den/kit";
import { many, plain, popped, show, type SchoolScene } from "./scene";

const EYE = { lit: new THREE.Color(0xff5a3a), dark: new THREE.Color(0x4a1a14) };

/** 佈雷: the mines on the way; an eye of theirs blinks once they are ready. */
export class MinesScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly mines = many(
    merged([
      rod(0.34, 0.07, 0, 0, 0, 0x5c4026),
      rod(0.26, 0.13, 0, 0.05, 0, 0x7c8794),
      rod(0.15, 0.08, 0, 0.17, 0, 0xa8b4c0),
      box(0.72, 0.05, 0.1, 0, 0.03, 0, 0x3c444e),
      box(0.1, 0.05, 0.72, 0, 0.03, 0, 0x3c444e),
    ]),
    plain(),
    MINES.more + 1,
  );
  private readonly eyes = many(
    new THREE.BoxGeometry(0.13, 0.09, 0.13),
    new THREE.MeshBasicMaterial(),
    MINES.more + 1,
  );
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly rule: Mines) {
    this.group.add(this.mines, this.eyes);
    this.eyes.setColorAt(0, EYE.dark);
  }

  update(): void {
    const { mines, eyes, dummy } = this;
    const all = this.rule.mines;
    all.forEach(({ x, z, age, fuse }, k) => {
      const armed = age >= MINES.arms;
      const pop = popped(age);
      dummy.rotation.set(0, k * 1.3, 0);
      dummy.scale.setScalar(pop);
      dummy.position.set(x, 0, z);
      dummy.updateMatrix();
      mines.setMatrixAt(k, dummy.matrix);
      dummy.position.y = 0.27 * pop;
      dummy.updateMatrix();
      eyes.setMatrixAt(k, dummy.matrix);
      eyes.setColorAt(k, armed && (fuse !== Infinity || (age * 1.6 + x) % 1 < 0.55) ? EYE.lit : EYE.dark);
    });
    show(mines, all.length);
    show(eyes, all.length);
  }
}
