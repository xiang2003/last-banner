import * as THREE from "three";
import type { PixelArt } from "../../content/icons";
import type { EnemySwarm } from "../../game/EnemySwarm";
import { signs } from "./artShape";
import { show, type SchoolScene, type Spot } from "./scene";

const Z: PixelArt = {
  rows: ["kkkkkkk", "kwwwwwk", "kkkkwwk", ".kkwwk.", "kkwwkk.", "kwwkkkk", "kwwwwwk", "kkkkkkk"],
  palette: { k: 0x1c2c5c, w: 0xd4e6ff },
};
/** So many signs at most, over whoever sleeps this near the hero (m). */
const MOST = 48;
const NEAR = 13;
/** One rises for so long (s), so far (m); between two there is as long nothing. */
const RISE = { seconds: 1.1, up: 0.75, aside: 0.28 } as const;
const HEAD = 1.45;

/** 安魂曲: a z rises now and then over whoever sleeps. */
export class SleepScene implements SchoolScene {
  readonly group = new THREE.Group();
  private readonly signs = signs(Z, MOST, 0.062);
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly swarm: EnemySwarm) {
    this.group.add(this.signs);
  }

  update(now: number, hero: Spot): void {
    const { swarm, dummy, signs: mesh } = this;
    let n = 0;
    for (let i = 0; i < swarm.count && n < MOST; i++) {
      if (!swarm.asleep(i) || !swarm.isAlive(i)) continue;
      const [x, z] = [swarm.x[i], swarm.z[i]];
      if (Math.abs(x - hero.x) > NEAR || Math.abs(z - hero.z) > NEAR) continue;
      const t = (now / RISE.seconds + swarm.uid[i] * 0.618) % 2;
      if (t > 1) continue;
      dummy.position.set(x + RISE.aside * t, HEAD + RISE.up * t, z);
      dummy.scale.setScalar(Math.min(1, t * 4, (1 - t) * 5) * (0.75 + 0.45 * t));
      dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
    show(mesh, n);
  }
}
