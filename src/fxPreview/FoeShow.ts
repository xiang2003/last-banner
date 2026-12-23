import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import type { VatData } from "../render/vat";
import { ENEMY_INDEX, type EnemyId } from "../content/enemies";
import { ENEMY_ARTS } from "../content/enemyArts";
import { EnemyAI } from "../game/enemies/EnemyAI";
import type { EnemySwarm } from "../game/EnemySwarm";
import { Hazards } from "../game/Hazards";
import type { Hero } from "../game/Hero";
import type { Cues } from "../game/cues";
import type { Effects } from "../render/Effects";
import { EnemyModels } from "../render/EnemyModels";
import { HazardView } from "../render/HazardView";

/** An enemy's own look: a crowd animation, or a model of its own. */
export interface FoeLook {
  source: UnitSource;
  vat: VatData | null;
}

/** It comes on from here (m), and never dies. */
const FROM = 5.2;
const LIFE = 1e9;

/** One enemy that attacks the hero over and over. Nobody is hurt here: the hero stands in for the player. */
export class FoeShow {
  readonly group = new THREE.Group();
  private readonly hazards = new Hazards();
  private readonly view = new HazardView(this.hazards);
  private readonly ai: EnemyAI;
  private readonly models = new EnemyModels();
  private uid = -1;

  constructor(
    private readonly id: EnemyId,
    look: FoeLook,
    private readonly parts: { hero: Hero; swarm: EnemySwarm; effects: Effects; cues: Cues },
  ) {
    const { swarm, effects, cues } = parts;
    this.hazards.cues = cues;
    this.ai = new EnemyAI(swarm, this.hazards, effects);
    if (!look.vat) this.models.add(id, look.source);
    this.group.add(this.view.group, this.models.group);
  }

  /** Is anything of its attack to be seen? */
  get begun(): boolean {
    return this.hazards.list.length + this.hazards.waves.length + this.hazards.shotCount > 0;
  }

  update(dt: number, now: number): void {
    const { swarm, hero, effects } = this.parts;
    const { x, z } = hero.position;
    let i = swarm.indexOf(this.uid);
    if (i < 0) {
      // Not all of its kind may know it: one whose number does is let in.
      const share = ENEMY_ARTS[this.id]?.share ?? 1;
      do {
        swarm.clear();
        i = swarm.spawnAt(x + FROM, z - 0.8, LIFE, ENEMY_INDEX[this.id], x, z);
      } while (i >= 0 && swarm.uid[i] % share !== 0);
      if (i < 0) return;
      this.uid = swarm.uid[i];
    }
    // Always the turn of its own attack, never that of the charge or the spell.
    swarm.turns[i] |= 1;
    this.ai.update(dt, now, x, z, 1);
    this.hazards.update(dt, now, hero, undefined, false, effects);
    this.models.update(swarm, dt, now);
    this.view.update(now);
  }
}
