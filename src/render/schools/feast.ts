import * as THREE from "three";
import { FEAST } from "../../content/schools";
import { SCHOOL_ICONS } from "../../content/schoolIcons";
import type { Feast } from "../../game/schools/Feast";
import { ball, box, rod } from "../camp/solids";
import { merged } from "../den/kit";
import { signs } from "./artShape";
import { RING, Rings } from "./rings";
import { many, plain, popped, show, type SchoolScene, type Spot } from "./scene";

const [OAK, OAK_DARK, IRON, FOAM, BRASS] = [0xa8683a, 0x7e4a26, 0x464c5a, 0xfff8e4, 0xffc83a];
/** The sign hangs so high over the barrel (m), and blinks for so long before the barrel is taken away (s). */
const SIGN = { height: 1.95, blinks: 5 } as const;
/** The ring that tells how long he is drunk (m). */
const ROUND = 0.9;

/** 酒宴: barrels with a mug on the lid and a sign over them, and how much of his cups is left. */
export class FeastScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly barrels = many(
    merged([
      rod(0.44, 0.8, 0, 0, 0, OAK, 10),
      rod(0.49, 0.1, 0, 0.14, 0, IRON, 10),
      rod(0.47, 0.1, 0, 0.56, 0, IRON, 10),
      rod(0.36, 0.03, 0, 0.79, 0, OAK_DARK, 10),
      box(0.1, 0.1, 0.22, 0, 0.3, 0.5, BRASS),
      rod(0.15, 0.24, 0.02, 0.8, 0.02, BRASS, 7),
      box(0.12, 0.12, 0.06, 0.2, 0.88, 0.02, BRASS),
      ball(0.17, 0.02, 1.08, 0.02, FOAM),
      ball(0.1, 0.14, 1.02, 0.12, FOAM, 0),
    ]),
    plain(),
    FEAST.most + 1,
  );
  private readonly mugs = signs(SCHOOL_ICONS.feast, FEAST.most + 1, 0.075);
  private readonly rings = new Rings(1);
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly rule: Feast) {
    this.group.add(this.barrels, this.mugs, this.rings.mesh);
  }

  update(now: number, { x, z }: Spot): void {
    const { barrels, mugs, rings, rule, dummy } = this;
    let shown = 0;
    rule.barrels.forEach((b, k) => {
      const pop = popped(b.age);
      dummy.rotation.set(0, b.x * 2.1, 0);
      dummy.scale.setScalar(pop);
      dummy.position.set(b.x, 0, b.z);
      dummy.updateMatrix();
      barrels.setMatrixAt(k, dummy.matrix);
      const left = FEAST.lasts - b.age;
      if (left < SIGN.blinks && (left * 2.5) % 1 < 0.4) return;
      dummy.rotation.set(0, 0, 0);
      dummy.position.y = SIGN.height * pop + 0.09 * Math.sin(now * 3.6 + b.z);
      dummy.updateMatrix();
      mugs.setMatrixAt(shown++, dummy.matrix);
    });
    show(barrels, rule.barrels.length);
    show(mugs, shown);
    rings.begin(now);
    if (rule.drunk > 0) rings.add(x, z, ROUND, RING.time, Math.min(1, rule.drunk / FEAST.seconds));
  }
}
