import * as THREE from "three";
import { SLEEPLESS } from "../../content/tales";
import type { Sleepless } from "../../game/tale/stories/sleepless";
import { ball, box, painted, type Parts } from "../camp/solids";
import { GhostCrowd } from "../GhostCrowd";
import { Gate } from "./gate";
import { Many, type SceneContext, type TaleScene } from "./kit";

const MOST = 90;
const STONE = 0x6a6f78;
const SOUL = new THREE.Color(0x59ffd0);
const WEARY = new THREE.Color(0x2c6e78);

const grave = (): Parts => [
  painted(
    new THREE.SphereGeometry(0.62, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(0.85, 0.34, 1.25)
      .translate(0, 0, 0.55),
    0x3b3036,
  ),
  box(0.62, 0.85, 0.17, 0, 0.42, -0.35, STONE),
  painted(
    new THREE.CylinderGeometry(0.31, 0.31, 0.17, 10, 1).rotateX(Math.PI / 2).translate(0, 0.85, -0.35),
    STONE,
  ),
  box(0.08, 0.42, 0.04, 0, 0.72, -0.25, 0x3a3c46),
  box(0.3, 0.08, 0.04, 0, 0.8, -0.25, 0x3a3c46),
];

/** 不眠: graves, a gate that is shut from without, and whoever gets up for him. */
export class SleeplessScene implements TaleScene {
  readonly group = new THREE.Group();
  private readonly graves = new Many(grave(), MOST);
  private readonly lights = new Many(
    [ball(0.13, 0, 0, 0, 0xffffff)],
    MOST,
    new THREE.MeshBasicMaterial({ color: 0x59ffd0 }),
  );
  private readonly gate = new Gate(-SLEEPLESS.gate, 0x545260, 0x4a3326);
  private readonly dead: GhostCrowd;
  private readonly color = new THREE.Color();
  private down = -1;
  private was = 1;

  constructor(
    private readonly story: Sleepless,
    { swarm }: SceneContext,
  ) {
    this.dead = new GhostCrowd(swarm, SLEEPLESS.most, false, [0.06, 2.5]);
    this.group.add(this.graves.mesh, this.lights.mesh, this.gate.group, this.dead.group);
  }

  update(t: number): void {
    const { story, graves, lights, dead, color } = this;
    graves.begin();
    lights.begin();
    for (const { x, z, open } of story.graves) {
      const shakes = open > 0 ? 0.05 * Math.sin(t * 60) : 0;
      const rise = Math.min(1, open < 0 ? 1 + open * 0.6 : 1);
      graves.put(
        x + shakes,
        0,
        z,
        0.3 * Math.sin(x * 7 + z),
        1,
        open > 0 ? -0.25 * open : 0,
        0,
        Math.max(0.2, rise),
      );
      if (open >= 0) lights.put(x, 1.35 + 0.1 * Math.sin(t * 2.6 + x), z - 0.3, 0, 0.7 + 0.8 * open);
    }
    graves.end();
    lights.end();
    if (story.gate <= 0 && this.was > 0) this.down = t;
    this.was = story.gate;
    this.gate.update(t, story.gate, story.struckAt, this.down < 0 ? -1 : t - this.down);

    const { pack, clock } = story;
    dead.begin();
    for (let k = 0; k < pack.count; k++) {
      const up = Math.min(1, pack.age(k, clock) / 0.5);
      const left = Math.min(1, Math.max(0, pack.until[k] - clock) / 8);
      color.copy(WEARY).lerp(SOUL, left);
      if (!dead.prepare(pack.kind[k]) && pack.scale[k] <= 0) continue;
      dead.add(
        pack.kind[k],
        pack.x[k],
        -1.7 * pack.scale[k] * (1 - up) ** 2 + 0.04,
        pack.z[k],
        pack.yaw[k],
        pack.scale[k] * 1.04,
        color,
        0.95,
        t * 1.3 + pack.seed(k),
      );
    }
    dead.commit();
  }
}
