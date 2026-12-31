import * as THREE from "three";
import { DRAW, OATH } from "../../content/schools";
import type { DrawnSword } from "../../game/schools/DrawnSword";
import type { Sanctuary } from "../../game/schools/Sanctuary";
import { RING, Rings } from "./rings";
import type { SchoolScene, Spot } from "./scene";

/** 守誓: the holy grounds. */
export class GroundsScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly rings = new Rings(OATH.most);

  constructor(private readonly rule: Sanctuary) {
    this.group.add(this.rings.mesh);
  }

  update(now: number): void {
    this.rings.begin(now);
    for (const { x, z, r, left } of this.rule.grounds)
      this.rings.add(x, z, r, RING.holy, Math.min(1, left / 1.2));
  }
}

/** Round the feet (m). */
const NOTCHES = 0.95;

/** 居合: how many notches the sword has. */
export class NotchesScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly rings = new Rings(1);

  constructor(private readonly rule: DrawnSword) {
    this.group.add(this.rings.mesh);
  }

  update(now: number, { x, z }: Spot): void {
    const { rush, notches, charge } = this.rule;
    this.rings.begin(now);
    if (!rush) this.rings.add(x, z, NOTCHES, RING.notches, Math.min(DRAW.most, notches + charge));
  }
}
