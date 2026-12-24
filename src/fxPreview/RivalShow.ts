import * as THREE from "three";
import { ENEMY_INDEX } from "../content/enemies";
import type { Rival } from "../content/rivals";
import { Hazards } from "../game/Hazards";
import type { Hero } from "../game/Hero";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Cues } from "../game/cues";
import { grownOf, RivalBrain } from "../game/rival/Vendetta";
import { seededRng } from "../util/rng";
import type { Effects } from "../render/Effects";
import { HazardView } from "../render/HazardView";
import { RivalView } from "../render/RivalView";

/** He comes on from here (m), and never dies. */
const FROM = 6;
const LIFE = 1e9;

/** 宿敵, who goes for the hero over and over with what he took from them. Nobody is hurt here. */
export class RivalShow {
  readonly group = new THREE.Group();
  readonly phase = "fights";
  private readonly hazards = new Hazards();
  private readonly view = new HazardView(this.hazards);
  private readonly look: RivalView;
  private readonly rng = seededRng(1);
  private brain: RivalBrain | null = null;

  constructor(
    readonly rival: Rival,
    private readonly parts: { hero: Hero; swarm: EnemySwarm; effects: Effects; cues: Cues },
  ) {
    this.hazards.cues = parts.cues;
    this.look = new RivalView(this, parts.swarm);
    this.group.add(this.view.group, this.look.group);
  }

  get index(): number {
    return this.brain ? this.parts.swarm.indexOf(this.brain.uid) : -1;
  }

  /** Is anything of his attack to be seen? */
  get begun(): boolean {
    return this.hazards.list.length + this.hazards.waves.length + this.hazards.shotCount > 0;
  }

  update(dt: number, now: number): void {
    const { hazards, rival } = this;
    const { swarm, hero, effects, cues } = this.parts;
    const { x, z } = hero.position;
    let i = this.index;
    if (i < 0) {
      swarm.clear();
      const kind = ENEMY_INDEX[rival.enemy];
      i = swarm.spawnAt(x + FROM, z - 1, LIFE, kind, x, z);
      if (i < 0) return;
      swarm.named[i] = 1;
      swarm.scale[i] = swarm.kinds[kind].scale * grownOf(rival.enemy);
      this.brain = new RivalBrain(swarm.uid[i], rival);
      cues.emit("rivalWakes", swarm.x[i], swarm.z[i], rival.level);
    }
    this.brain?.update({ swarm, hazards, dt, now, hx: x, hz: z, baseHp: 1, rng: this.rng }, i);
    hazards.update(dt, now, hero, undefined, false, effects);
    this.look.update(now);
    this.view.update(now);
  }
}
