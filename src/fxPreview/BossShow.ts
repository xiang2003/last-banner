import * as THREE from "three";
import { ENEMIES, ENEMY_INDEX, type EnemyId } from "../content/enemies";
import type { Cues } from "../game/cues";
import { createBossBrain, type BossBrain } from "../game/enemies/bosses";
import type { EnemySwarm } from "../game/EnemySwarm";
import { Hazards } from "../game/Hazards";
import type { Hero } from "../game/Hero";
import type { Effects } from "../render/Effects";
import { EnemyModels } from "../render/EnemyModels";
import { FrostWorksView } from "../render/FrostWorksView";
import { HazardView } from "../render/HazardView";
import { seededRng } from "../util/rng";
import type { FoeLook } from "./FoeShow";

/** He comes on from here (m), and never dies. */
const FROM = 7;
const LIFE = 1e9;

/** Does a brain of its own lead this enemy? Then BossShow shows it, and FoeShow everybody else. */
export const isLed = (id: EnemyId): boolean => ENEMIES[id].behavior === "scripted";

/** A boss who fights the hero as his brain bids him, on and on. Nobody is hurt here, and nobody is called. */
export class BossShow {
  readonly group = new THREE.Group();
  readonly hazards = new Hazards();
  private readonly view = new HazardView(this.hazards);
  private readonly models = new EnemyModels();
  private readonly works: FrostWorksView;
  private readonly rng = seededRng(1);
  private brain: BossBrain | null = null;

  /** `share`: how much of his HP he has left (what he does by turns hangs on it). */
  constructor(
    private readonly id: EnemyId,
    look: FoeLook,
    private readonly parts: { hero: Hero; swarm: EnemySwarm; effects: Effects; cues: Cues },
    private readonly share = 1,
  ) {
    this.hazards.cues = parts.cues;
    if (!look.vat) this.models.add(id, look.source);
    this.works = new FrostWorksView(this.hazards.frost, { models: this.models, effects: parts.effects });
    this.group.add(this.view.group, this.models.group, this.works.group);
  }

  /** Is anything of what he does to be seen? */
  get begun(): boolean {
    return this.hazards.list.length + this.hazards.shotCount > 0 || this.hazards.frost.busy;
  }

  update(dt: number, now: number): void {
    const { hazards, parts } = this;
    const { swarm, hero, effects } = parts;
    const { x, z } = hero.position;
    let i = this.brain ? swarm.indexOf(this.brain.uid) : -1;
    if (i < 0) {
      swarm.clear();
      swarm.summonCap = 0;
      i = swarm.spawnAt(x + FROM, z - 1, LIFE, ENEMY_INDEX[this.id], x, z);
      if (i < 0) return;
      swarm.hp[i] = swarm.maxHp[i] * this.share;
      this.brain = createBossBrain(this.id, swarm.uid[i]) ?? null;
    }
    this.brain?.update({ swarm, hazards, effects, dt, now, hx: x, hz: z, baseHp: 1, rng: this.rng }, i);
    hazards.update(dt, now, hero, undefined, false, effects);
    this.models.update(swarm, dt, now);
    this.view.update(now);
    this.works.update(dt, now, x, z);
  }
}
