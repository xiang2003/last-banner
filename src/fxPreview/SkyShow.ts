import * as THREE from "three";
import { STAGES, type StageId } from "../content/stages";
import { frostTaken } from "../game/frost/taken";
import type { WorldLight } from "../render/OmenView";
import { SkyView } from "../render/SkyView";
import { seededRng } from "../util/rng";
import { createGround } from "../world/Ground";
import { buildScenery, planScenery } from "../world/Scenery";

/** Seconds from a stage's evening to the hour its master comes, and how long the morning is shown. */
const NIGHT = 22;
const MORNING = 5;
/** Half the side of the square the woods stand on (m). */
const WOODS = 60;

/** A stage's evening, night and morning on a gallery's battlefield, over and over. */
export class SkyShow {
  readonly group = new THREE.Group();
  private readonly view: SkyView;
  private t = 0;

  constructor(
    private readonly id: StageId,
    /** The light all the page's battlefields share: turned for this one's picture, and back again. */
    private readonly world: WorldLight,
    models: Map<string, THREE.BufferGeometry> | null,
  ) {
    const { look, scenery } = STAGES[id];
    this.view = new SkyView(world);
    const ground = createGround(look).object;
    // (Over the one the page's battlefields share.)
    ground.position.y = 0.004;
    this.group.add(ground, this.view.group);
    const taken = frostTaken(STAGES[id]);
    const plan = planScenery(scenery, seededRng(2024), WOODS, [], taken);
    if (models) this.group.add(buildScenery(models, plan, scenery));
  }

  /** The hour it is there. */
  get hour(): number {
    return this.view.hour;
  }

  /** The light of this moment, `dt` seconds later, with the hero at (`x`, `z`). */
  on(dt: number, x: number, z: number): void {
    this.t = (this.t + dt) % (NIGHT + MORNING);
    const { bossAt } = STAGES[this.id];
    const elapsed = Math.min(1, this.t / NIGHT) * bossAt;
    this.view.update(dt, { stage: this.id, elapsed, endless: false, won: this.t > NIGHT }, x, z);
  }

  /** The page's own light again. */
  off(plain: { sky: number; ambient: readonly [number, number]; sun: number }): void {
    const { world, view } = this;
    view.rest();
    world.sky.setHex(plain.sky);
    world.ambient.color.setHex(plain.ambient[0]);
    world.ambient.groundColor.setHex(plain.ambient[1]);
    world.sun.color.setHex(plain.sun);
  }
}
