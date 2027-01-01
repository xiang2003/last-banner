import { BLACK, rankRules, type RankRule } from "../content/ranks";
import { ENEMIES, ENEMY_INDEX, type EnemyId } from "../content/enemies";
import type { Stage } from "../content/stages";
import type { Cues } from "./cues";
import type { EnemySwarm } from "./EnemySwarm";

export interface BlackBannerHost {
  swarm: EnemySwarm;
  cues?: Cues;
  /** The HP an enemy of 1× has now, and the toughest kind of the crowd that comes at present. */
  baseHp: () => number;
  toughest: () => EnemyId;
  now: () => number;
  /** Puts an elite on the field at the spawn ring; its uid (-1: there was no room). */
  enter: (id: EnemyId, hp: number) => number;
}

/**
 * 黑旗: what the banner ranks above the fifth do. Each is a rule of the battlefield, not a number: the
 * elites bring guards who take the blows for them (六階), the heavens change twice as often (七階, in Omens),
 * the dead do not stay down (八階), whoever is hurt fights in a fury (九階), and the stage's master has
 * everyone who came before at his side (十階).
 */
export class BlackBanner {
  private rules: ReadonlySet<RankRule> = new Set();
  /** Whoever has guards: their uids. */
  private readonly escorts = new Map<number, number[]>();
  private readonly furious = new Set<number>();
  /** Those who came back for their master. They have knelt once, and will not again. */
  private readonly returned = new Set<number>();
  private readonly risen = new Set<number>();
  private riseAt = 0;
  /** Guards near enough, by whom they guard: asked with every blow, counted anew when anything has changed. */
  private readonly near = new Map<number, number>();
  private countedAt = -1;
  private countedOf = -1;

  constructor(private readonly host: BlackBannerHost) {}

  reset(rank: number): void {
    this.rules = rankRules(rank);
    this.escorts.clear();
    this.furious.clear();
    this.returned.clear();
    this.risen.clear();
    this.riseAt = 0;
    this.countedAt = this.countedOf = -1;
    this.host.swarm.cover = this.rules.has("guards") ? this.cover : undefined;
  }

  has(rule: RankRule): boolean {
    return this.rules.has(rule);
  }

  /** An elite has come to the battlefield: whoever is not its master brings guards. */
  arrived(uid: number): void {
    const { swarm, cues } = this.host;
    const i = swarm.indexOf(uid);
    if (i < 0 || !this.rules.has("guards")) return;
    const id = this.host.toughest();
    const { count, hp, at } = BLACK.guards;
    const guards: number[] = [];
    for (let k = 0; k < count; k++) {
      const a = (k / count + 1 / 8) * Math.PI * 2;
      const [x, z] = [swarm.x[i] + Math.cos(a) * at, swarm.z[i] + Math.sin(a) * at];
      const g = swarm.spawnAt(x, z, this.host.baseHp() * ENEMIES[id].hpMul * hp, ENEMY_INDEX[id], x, z + 1);
      if (g < 0) break;
      // They keep step with whom they guard.
      swarm.hasten(g, swarm.speedOf(i) / Math.max(0.1, swarm.speedOf(g)));
      guards.push(swarm.uid[g]);
    }
    this.escorts.set(uid, guards);
    cues?.emit("escort", swarm.x[i], swarm.z[i], at);
  }

  /** The master is here, and so is everyone else that belongs to his battlefield. */
  court(stage: Stage): void {
    if (!this.rules.has("court")) return;
    const hp = this.host.baseHp() * BLACK.court.hp;
    for (const id of new Set(stage.events.map((e) => e.enemy))) {
      if (id === stage.finalBoss) continue;
      const uid = this.host.enter(id, hp * ENEMIES[id].hpMul);
      if (uid < 0) continue;
      this.returned.add(uid);
      this.arrived(uid);
    }
  }

  /** Has this one been beaten before, and come back? */
  cameBack(uid: number): boolean {
    return this.returned.has(uid);
  }

  /** Has this one stood up from the dead? It has nothing left to give. */
  rose(uid: number): boolean {
    return this.risen.has(uid);
  }

  /** How many of its guards are still near enough to stand in for `uid`. */
  guardsOf(uid: number): number {
    const guards = this.escorts.get(uid);
    if (!guards) return 0;
    const { swarm } = this.host;
    if (this.countedAt !== this.host.now() || this.countedOf !== swarm.alive) {
      this.near.clear();
      this.countedAt = this.host.now();
      this.countedOf = swarm.alive;
    }
    const known = this.near.get(uid);
    if (known !== undefined) return known;
    const i = swarm.indexOf(uid);
    let n = 0;
    for (const guard of guards) {
      const g = swarm.indexOf(guard);
      if (g < 0 || !swarm.isAlive(g)) continue;
      if (Math.hypot(swarm.x[g] - swarm.x[i], swarm.z[g] - swarm.z[i]) <= BLACK.guards.reach) n++;
    }
    this.near.set(uid, n);
    return n;
  }

  /** Every guard alive, for the view: calls back with its place. */
  forEachGuard(cb: (x: number, z: number, uid: number) => void): void {
    const { swarm } = this.host;
    for (const guards of this.escorts.values())
      for (const uid of guards) {
        const i = swarm.indexOf(uid);
        if (i >= 0 && swarm.isAlive(i)) cb(swarm.x[i], swarm.z[i], uid);
      }
  }

  /** How fast `uid` strikes (1: as ever). */
  paceOf(uid: number): number {
    return this.furious.has(uid) ? BLACK.fury.pace : 1;
  }

  /** `elites`: the uids of every elite and boss on the battlefield. */
  update(now: number, hx: number, hz: number, elites: readonly number[]): void {
    const { swarm, cues } = this.host;
    if (this.rules.has("fury"))
      for (const uid of elites) {
        const i = swarm.indexOf(uid);
        if (i < 0 || this.furious.has(uid) || !swarm.isAlive(i)) continue;
        if (swarm.hp[i] > swarm.maxHp[i] * BLACK.fury.below) continue;
        this.furious.add(uid);
        swarm.hasten(i, BLACK.fury.speed);
        cues?.emit("fury", swarm.x[i], swarm.z[i], BLACK.fury.ring);
      }
    if (!this.rules.has("restless") || now < this.riseAt) return;
    const { every, radius, most, hp } = BLACK.restless;
    // (The first ones have the time to fall.)
    const first = this.riseAt === 0;
    this.riseAt = now + every;
    if (!first && swarm.raise(hx, hz, radius, most, this.host.baseHp() * hp, this.rouse) > 0)
      cues?.emit("restless", hx, hz, radius);
  }

  /** A fallen one stands up as a shade, once. */
  private readonly rouse = (i: number): boolean => {
    const { swarm } = this.host;
    if (swarm.shade[i]) return false;
    swarm.shade[i] = 1;
    swarm.hasten(i, BLACK.restless.speed);
    this.risen.add(swarm.uid[i]);
    return true;
  };

  private readonly cover = (i: number): number => {
    const { swarm } = this.host;
    return !swarm.common(i) && this.guardsOf(swarm.uid[i]) > 0 ? BLACK.guards.through : 1;
  };
}
