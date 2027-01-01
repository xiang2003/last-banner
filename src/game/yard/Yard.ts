import { enemyHpAt } from "../../content/balance";
import { ENEMIES, ENEMY_INDEX, type EnemyDef, type EnemyId } from "../../content/enemies";
import { YARD } from "../../content/yard";
import { seededRng, type Rng } from "../../util/rng";
import type { EnemySwarm, Heading } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import type { Hero } from "../Hero";

export interface YardHost {
  swarm: EnemySwarm;
  hazards: Hazards;
  hero: Hero;
  /** One of `id` has been put on the field as enemy `i`. */
  enter(id: EnemyId, i: number): void;
}

/** Who stands against the hero in the yard. */
export interface Drill {
  foe: EnemyId;
  /** How many at a time. */
  crowd: number;
  /** Men of straw: they stand where they are put, and no blow ever fells them. */
  straw: boolean;
}

/** How many of `foe` come when `crowd` are asked for. */
export function crowdOf(foe: EnemyId, crowd: number): number {
  const def: EnemyDef = ENEMIES[foe];
  if (def.boss) return 1;
  return def.elite ? Math.min(YARD.elites, crowd) : crowd;
}

/**
 * 練武場: a field without an end on which the hero tries out what lies in the racks (./racks), against whom
 * they like. Nothing is dropped there, nothing is learnt, and the hero comes to no harm. Simulation only.
 */
export class Yard {
  on = false;
  drill: Drill = { foe: "skeleton", crowd: 12, straw: true };
  private rng: Rng = seededRng(1);
  private dueAt = 0;
  /** Where each man of straw belongs, by the number he bears. */
  private readonly places = new Map<number, { x: number; z: number }>();

  constructor(private readonly host: YardHost) {}

  /** They do nothing of their own accord, and nobody is hurt by merely being touched. */
  get tame(): boolean {
    return this.on && this.drill.straw;
  }

  get commonHp(): number {
    return enemyHpAt(YARD.minute * 60);
  }

  reset(seed: number, on: boolean): void {
    const { swarm, hero } = this.host;
    if (this.on) {
      swarm.heading = undefined;
      // (Outside they can fall like anybody else.)
      hero.immortal = false;
    }
    this.on = on;
    this.places.clear();
    this.dueAt = 0;
    if (!on) return;
    this.rng = seededRng(seed);
    hero.immortal = true;
  }

  /** Others take the field: whoever is on it goes. */
  call(drill: Drill): void {
    const { swarm, hazards } = this.host;
    this.drill = { ...drill, crowd: crowdOf(drill.foe, drill.crowd) };
    this.places.clear();
    this.dueAt = 0;
    hazards.clear();
    swarm.crumble(true);
  }

  /** In place of the director: a step, before the enemies move. */
  update(dt: number, now: number): void {
    const { host, drill, places } = this;
    const { swarm, hero } = host;
    hero.heal(hero.maxHp * YARD.mends * dt);
    swarm.heading = drill.straw ? this.stay : undefined;
    const missing = drill.crowd - swarm.alive;
    if (drill.straw) {
      for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i)) swarm.hp[i] = swarm.maxHp[i];
      if (swarm.alive === 0) this.line();
    } else if (missing > 0 && now >= this.dueAt) {
      places.clear();
      // (The first of them all at once, then the faster the more are missing.)
      this.dueAt = now + YARD.live.every;
      const { x, z } = hero.position;
      for (let k = missing === drill.crowd ? missing : Math.ceil(missing / 8); k > 0; k--) {
        const way = this.rng() * Math.PI * 2;
        this.send(x + Math.cos(way) * YARD.live.off, z + Math.sin(way) * YARD.live.off);
      }
    }
  }

  /** In rows before the hero, up the picture. */
  private line(): void {
    const { off, gap, across } = YARD.straw;
    const { crowd } = this.drill;
    const { x, z } = this.host.hero.position;
    for (let k = 0; k < crowd; k++) {
      const row = Math.floor(k / across);
      const inRow = Math.min(across, crowd - row * across);
      const spot = { x: x + ((k % across) - (inRow - 1) / 2) * gap, z: z - off - row * gap };
      const i = this.send(spot.x, spot.z);
      if (i >= 0) this.places.set(this.host.swarm.uid[i], spot);
    }
  }

  private send(x: number, z: number): number {
    const { swarm, hero } = this.host;
    const { foe, straw } = this.drill;
    const def: EnemyDef = ENEMIES[foe];
    // (Nothing that is done to straw in one blow is its end.)
    const hp = this.commonHp * def.hpMul * (straw ? 1000 : 1);
    const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX[foe], hero.position.x, hero.position.z);
    if (i >= 0) this.host.enter(foe, i);
    return i;
  }

  /** Back to the place a blow has thrown them from. */
  private readonly stay = (i: number, way: Heading): void => {
    const { swarm } = this.host;
    const home = this.places.get(swarm.uid[i]);
    const dx = home ? home.x - swarm.x[i] : 0;
    const dz = home ? home.z - swarm.z[i] : 0;
    const d = Math.hypot(dx, dz);
    way.x = d > 0.15 ? dx / d : 0;
    way.z = d > 0.15 ? dz / d : 0;
  };
}
