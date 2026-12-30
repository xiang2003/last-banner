import { ARMY } from "../content/army";
import { ENEMY_IDS, ENEMY_INDEX, type EnemyId } from "../content/enemies";
import { BOSS_LOOKS } from "../content/enemyArts";
import type { Effects } from "../render/Effects";
import type { Army } from "./army/Army";
import type { Cues } from "./cues";
import { createBossBrain, type BossBrain, type BossContext } from "./enemies/bosses";
import { EnemyAI } from "./enemies/EnemyAI";
import { MODE, type EnemySwarm } from "./EnemySwarm";
import type { Hazards } from "./Hazards";
import type { Hero } from "./Hero";

/** What a ring needs of the run it is in; the session hands it over. */
export interface RingHost {
  hero: Hero;
  swarm: EnemySwarm;
  army: Army;
  hazards: Hazards;
  effects?: Effects;
  cues?: Cues;
  /** A boss has come: point at it, and note it for the codex. */
  met(enemy: EnemyId, uid: number): void;
}

/** The round floor the hero is on, if there is one: nobody leaves it. */
export interface Floor {
  readonly inside: boolean;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/** How close to the floor's edge the hero can stand, and a boss comes in (m). */
export const HERO_EDGE = 0.5;
const BOSS_EDGE = 2.5;

/**
 * A round floor that bosses are fought on and nobody leaves: a floor of 通天塔, or 鏡中擂台. The session hands
 * it the step while the hero is on it, in place of everything that goes on on a battlefield.
 */
export abstract class BossRing implements Floor {
  /** The middle of the floor. */
  x = 0;
  z = 0;
  /** What blows on the hero are multiplied by here. */
  hurt = 1;
  /** Uids of the bosses that have to fall. */
  readonly bosses: number[] = [];

  protected readonly ai: EnemyAI;
  protected readonly brains: BossBrain[] = [];
  /** Whoever comes stands still, and nothing can hurt it yet. */
  protected overture = false;
  protected abstract readonly ctx: BossContext;

  /** `radius`: how far from the middle one can stand now. */
  constructor(
    protected readonly ring: RingHost,
    public radius: number,
  ) {
    this.ai = new EnemyAI(ring.swarm, ring.hazards, ring.effects);
  }

  /** The hero is on the floor. */
  abstract get inside(): boolean;
  /** Bosses are up, or about to be. */
  abstract get fighting(): boolean;
  /** The HP of a common enemy here. */
  abstract get commonHp(): number;
  /** A step in here. */
  abstract update(dt: number, now: number, hx: number, hz: number): void;

  /** Is (x, z) off the floor, or about to be struck by something that is no hazard? (The bot asks.) */
  danger(x: number, z: number): boolean {
    return this.inside && Math.hypot(x - this.x, z - this.z) > this.radius - HERO_EDGE;
  }

  /** Keep the hero on the floor. */
  holdHero(): void {
    if (!this.inside) return;
    const p = this.ring.hero.position;
    const d = Math.hypot(p.x - this.x, p.z - this.z);
    const most = this.radius - HERO_EDGE;
    if (d <= most) return;
    p.x = this.x + ((p.x - this.x) / d) * most;
    p.z = this.z + ((p.z - this.z) / d) * most;
  }

  /** Keep everyone else on the floor. */
  confine(): void {
    if (!this.inside) return;
    const { swarm, army } = this.ring;
    for (let i = 0; i < swarm.count; i++) {
      const most = this.radius - swarm.kinds[swarm.kind[i]].radius;
      const dx = swarm.x[i] - this.x;
      const dz = swarm.z[i] - this.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= most * most) continue;
      const k = most / Math.sqrt(d2);
      swarm.x[i] = this.x + dx * k;
      swarm.z[i] = this.z + dz * k;
    }
    army.confine(this.x, this.z, this.radius - ARMY.radius);
  }

  /** The brain that moves boss `uid`, if it is one of the floor's. */
  brainOf(uid: number): BossBrain | undefined {
    return this.brains.find((b) => b.uid === uid);
  }

  /** The bosses have been seen: let them loose. */
  protected wake(): void {
    const { swarm } = this.ring;
    this.overture = false;
    for (const uid of this.bosses) {
      const i = swarm.indexOf(uid);
      if (i < 0) continue;
      swarm.mode[i] = MODE.chase;
      swarm.invulnerable[i] = 0;
    }
  }

  protected think(): void {
    const { swarm, hazards } = this.ring;
    for (let k = this.brains.length - 1; k >= 0; k--) {
      const { uid } = this.brains[k];
      const i = swarm.indexOf(uid);
      if (i < 0 || !swarm.isAlive(i)) {
        this.brains[k].fell?.(this.ctx);
        this.brains.splice(k, 1);
        continue;
      }
      hazards.mood = BOSS_LOOKS[ENEMY_IDS[swarm.kind[i]]] ?? "plain";
      hazards.actor = uid;
      this.brains[k].update(this.ctx, i);
    }
    hazards.mood = "plain";
    hazards.actor = 0;
  }

  protected stands(uid: number): boolean {
    const i = this.ring.swarm.indexOf(uid);
    return i >= 0 && this.ring.swarm.isAlive(i);
  }

  protected get standing(): boolean {
    return this.bosses.some((uid) => this.stands(uid));
  }

  /**
   * Put `enemy` on the floor at (x, z), or as near to it as there is room; `ways` moves it, its own unless
   * said. Its uid (-1: nobody came).
   */
  protected addBoss(
    enemy: EnemyId,
    x: number,
    z: number,
    hp: number,
    ways: (uid: number) => BossBrain | undefined = (uid) => createBossBrain(enemy, uid),
  ): number {
    const { swarm, cues } = this.ring;
    const d = Math.hypot(x - this.x, z - this.z);
    const k = Math.min(1, (this.radius - BOSS_EDGE) / (d || 1));
    x = this.x + (x - this.x) * k;
    z = this.z + (z - this.z) * k;
    const kind = ENEMY_INDEX[enemy];
    const i = swarm.spawnAt(x, z, hp, kind, this.ctx.hx, this.ctx.hz);
    if (i < 0) return -1;
    const uid = swarm.uid[i];
    if (this.overture) {
      swarm.mode[i] = MODE.hold;
      swarm.invulnerable[i] = 1;
    }
    this.bosses.push(uid);
    this.rebrain(uid, ways(uid));
    this.ring.met(enemy, uid);
    cues?.emit("bossArrive", x, z, 0, kind);
    return uid;
  }

  /** From now on `brain` moves boss `uid` (nobody does, if there is none). */
  protected rebrain(uid: number, brain?: BossBrain): void {
    const k = this.brains.findIndex((b) => b.uid === uid);
    if (k >= 0) this.brains.splice(k, 1);
    if (brain) this.brains.push(brain);
  }
}
