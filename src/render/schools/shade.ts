import * as THREE from "three";
import { SHADE } from "../../content/schools";
import type { Shade } from "../../game/schools/Shade";
import type { HeroDouble } from "../HeroDouble";
import { RING, Rings } from "./rings";
import { TAU, type SchoolScene, type Spot } from "./scene";

/** What her shadow is made of. */
export const SHADOWY = {
  dress: (m: THREE.MeshToonMaterial) => {
    m.color.multiply(new THREE.Color(0.34, 0.2, 0.62));
    m.emissive.setRGB(0.15, 0.05, 0.34);
    m.transparent = true;
    m.opacity = 0.88;
  },
};
/** So long it turns when it strikes, and when they turn together (s). */
const SPIN = 0.32;

/** 影舞: her shadow on its way behind her, and the ring in which the two would turn. */
export class ShadeScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly rings = new Rings(1);
  private there = false;
  private last = 0;

  constructor(
    private readonly rule: Shade,
    private readonly double: HeroDouble,
  ) {
    double.hide();
    this.group.add(double.object, this.rings.mesh);
  }

  update(now: number, { x, z }: Spot): void {
    const { rule, double, rings } = this;
    const { shadow } = rule;
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    rings.begin(now);
    if (!shadow) {
      double.hide();
      this.there = false;
      return;
    }
    if (!this.there) double.appear(shadow.x, shadow.z, x, z);
    this.there = true;
    double.moveTo(shadow.x, shadow.z, dt);
    const spun = Math.min(rule.struck, rule.since);
    if (spun < SPIN) double.object.rotation.y += (1 - spun / SPIN) * TAU;
    rings.add(shadow.x, shadow.z, SHADE.meets * 1.25, RING.meet, rule.longs ? 1 : 0);
  }
}
