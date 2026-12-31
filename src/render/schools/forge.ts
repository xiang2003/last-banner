import * as THREE from "three";
import { FORGE } from "../../content/schools";
import { SCHOOL_ICONS } from "../../content/schoolIcons";
import type { Forge } from "../../game/schools/Forge";
import { box, cone, rod } from "../camp/solids";
import { merged } from "../den/kit";
import { signs } from "./artShape";
import { many, plain, popped, show, TAU, type SchoolScene, type Spot } from "./scene";

const [STEEL, STEEL_LIT, STEEL_DARK, STUMP] = [0x7a8698, 0xb4c0d0, 0x4a5464, 0x6a4428];
const [HOT, HOTTER, HOTTEST] = [0xff7a24, 0xffa83c, 0xffe48a];
/** The anvil's face is so high (m); the hammer turns about a point this far beside it. */
const FACE = 0.98;
const ARM = 1.25;
/** Its sign hangs so high over it (m), and an ingot blinks so long before it is gone (s). */
const SIGN = 2.35;
const BLINKS = 5;
/** What he carries goes round him this far out (m). */
const OUT = 0.85;

/** 鍛爐: hot iron on the field and round him, the anvil with its sign, and the hammer that works there. */
export class ForgeScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly ingots = many(
    merged([
      box(0.62, 0.13, 0.32, 0, 0.07, 0, HOT),
      box(0.54, 0.1, 0.26, 0, 0.17, 0, HOTTER),
      box(0.4, 0.03, 0.15, 0, 0.235, 0, HOTTEST),
    ]),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
    FORGE.lies + FORGE.carries,
  );
  private readonly anvil = many(
    merged([
      rod(0.52, 0.42, 0, 0, 0, STUMP, 9),
      rod(0.55, 0.08, 0, 0.12, 0, STEEL_DARK, 9),
      box(0.72, 0.14, 0.5, 0, 0.49, 0, STEEL_DARK),
      box(0.4, 0.2, 0.32, 0, 0.64, 0, STEEL),
      box(1.05, 0.24, 0.5, 0.06, 0.85, 0, STEEL),
      box(1.05, 0.04, 0.5, 0.06, 0.98, 0, STEEL_LIT),
      cone(0.2, 0.55, 0, 0, 0, STEEL, 6)
        .rotateZ(Math.PI / 2)
        .translate(-0.46, 0.86, 0),
    ]),
    plain(),
    1,
  );
  /** The iron that lies on it while he works. */
  private readonly hammer = many(
    merged([
      box(ARM, 0.1, 0.1, -ARM / 2, 0, 0, 0xffc870),
      box(0.34, 0.62, 0.36, -ARM, 0, 0, 0xffe2a0),
      box(0.38, 0.1, 0.4, -ARM, 0.26, 0, 0xff9a3c),
      box(0.38, 0.1, 0.4, -ARM, -0.26, 0, 0xff9a3c),
    ]),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92 }),
    1,
  );
  private readonly sign = signs(SCHOOL_ICONS.forge, 1, 0.085);
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly rule: Forge) {
    this.group.add(this.ingots, this.anvil, this.hammer, this.sign);
  }

  update(now: number, { x, z }: Spot): void {
    const { dummy, ingots, rule } = this;
    const { carried } = rule;
    let n = 0;
    for (const g of rule.ingots) {
      const left = FORGE.lasts - g.age;
      if (left < BLINKS && (left * 2.5) % 1 < 0.4) continue;
      dummy.position.set(g.x, 0.12 + 0.08 * Math.sin(now * 3.4 + g.x), g.z);
      dummy.rotation.set(0, now * 1.4 + g.z, 0);
      dummy.scale.setScalar(popped(g.age) * 1.1);
      dummy.updateMatrix();
      ingots.setMatrixAt(n++, dummy.matrix);
    }
    for (let k = 0; k < carried; k++) {
      const way = now * 1.7 + (k / carried) * TAU;
      dummy.position.set(
        x + Math.cos(way) * OUT,
        0.75 + 0.06 * Math.sin(now * 5 + k),
        z + Math.sin(way) * OUT,
      );
      dummy.rotation.set(0, -way + Math.PI / 2, 0);
      dummy.scale.setScalar(0.62);
      dummy.updateMatrix();
      ingots.setMatrixAt(n++, dummy.matrix);
    }
    show(ingots, n);
    this.work(now);
  }

  private work(now: number): void {
    const { dummy, anvil, hammer, sign, rule } = this;
    const at = rule.anvil;
    show(anvil, at ? 1 : 0);
    show(sign, at && !rule.works ? 1 : 0);
    show(hammer, at && rule.works ? 1 : 0);
    if (!at) return;
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(at.x, 0, at.z);
    // (Every stroke goes through the whole of it.)
    const rings = Math.max(0, 1 - rule.since / 0.12) * 0.08;
    dummy.scale.set(1 + rings, popped(at.age) - rings, 1 + rings);
    dummy.updateMatrix();
    anvil.setMatrixAt(0, dummy.matrix);
    // The sign calls louder once he has enough on his back.
    const calls = rule.carried >= FORGE.least;
    dummy.position.y = SIGN + (calls ? 0.2 : 0.09) * Math.abs(Math.sin(now * (calls ? 6 : 2.4)));
    dummy.scale.setScalar(popped(at.age) * (calls ? 1.2 : 0.85));
    dummy.updateMatrix();
    sign.setMatrixAt(0, dummy.matrix);
    dummy.scale.setScalar(1);
    dummy.position.set(at.x + ARM, FACE + 0.3, at.z);
    dummy.rotation.set(0, 0, -swing(rule.since / FORGE.stroke));
    dummy.updateMatrix();
    hammer.setMatrixAt(0, dummy.matrix);
  }
}

/** How far the hammer is raised (radians) between one stroke (0) and the next (1). */
function swing(k: number): number {
  if (k >= 1) return 0;
  return 1.25 * (k < 0.7 ? Math.sin((k / 0.7) * (Math.PI / 2)) : 1 - ((k - 0.7) / 0.3) ** 2);
}
