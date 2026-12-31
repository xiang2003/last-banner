import * as THREE from "three";
import type { Stakes } from "../../game/schools/Stakes";
import { box } from "../camp/solids";
import { merged } from "../den/kit";
import { many, plain, show, type SchoolScene } from "./scene";

const [PAPER, RED, BACK] = [0xfff4d8, 0xe0323c, 0x7a56c8];
const MOST = 24;

/** 加注: the cards he has won, on their way. */
export class CardsScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly cards = many(
    merged([
      box(0.6, 0.03, 0.84, 0, 0, 0, BACK),
      box(0.5, 0.03, 0.74, 0, 0.02, 0, PAPER),
      box(0.25, 0.03, 0.25, 0, 0.035, 0, RED).rotateY(Math.PI / 4),
    ]),
    plain(),
    MOST,
  );
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly rule: Stakes) {
    this.group.add(this.cards);
  }

  update(now: number): void {
    const { cards, dummy } = this;
    const n = Math.min(MOST, this.rule.cards.length);
    for (let k = 0; k < n; k++) {
      const { x, z, left } = this.rule.cards[k];
      dummy.position.set(x, 0.85, z);
      dummy.rotation.set(0.25 * Math.sin(left * 3), now * 19 + k, 0);
      dummy.updateMatrix();
      cards.setMatrixAt(k, dummy.matrix);
    }
    show(cards, n);
  }
}
