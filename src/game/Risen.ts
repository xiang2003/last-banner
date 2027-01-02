import { RISEN, risenMost } from "../content/risen";
import type { Cues } from "./cues";
import type { DamageMeter } from "./DamageMeter";
import type { EnemySwarm, Heading } from "./EnemySwarm";
import type { Hero } from "./Hero";
import { Pack } from "./Pack";

/** What the risen need of the run; the session hands it over. */
export interface RisenHost {
  hero: Hero;
  swarm: EnemySwarm;
  cues?: Cues;
  meter: DamageMeter;
  /** HP of a common (1×) enemy now. */
  baseHp(): number;
  level(): number;
  /** They may fight here and now (not in a duel). */
  open(): boolean;
}

/** Closer to one of them than this (m), an enemy stands and fights it. */
const THERE = 0.5;

/**
 * 亡者大軍: of the common crowd that falls near the lich king, every so many gets up again on his
 * side. The risen run at the enemies, who turn on them; whoever crowds round one wears it down. When
 * its time is up it bursts, and tears at those about it.
 */
export class Risen {
  /** The risen, by a clock of their own that stands still with them. */
  readonly pack = new Pack(RISEN.room, {
    wake: RISEN.climb,
    seconds: RISEN.seconds,
    sight: RISEN.sight,
    reach: RISEN.near,
    speed: RISEN.speed,
    every: RISEN.pace,
    apart: RISEN.apart,
  });
  t = 0;
  /** This run's hero raises them. */
  raises = false;
  /** Whose damage it is on the meter. */
  private source = "";
  /** Those who have fallen since the last one rose. */
  private due = 0;
  private inTower = false;
  /** What the last one was who rose (the swarm's kind; −1: nobody yet), and the wait for the tower's next. */
  last = -1;
  private bones = 0;
  /** No more at once than this, whatever his level. */
  private few = Infinity;
  /** How many enemies have each of them by the throat, this step. */
  private readonly held = new Uint8Array(RISEN.room);
  private readonly home = { x: 0, z: 0 };

  constructor(private readonly host: RisenHost) {}

  /**
   * A new run, with a hero who raises the fallen or not. `bones`: whose bones lie under the floor (where
   * nobody has fallen yet; the swarm's kind). `few`: no more of them at once.
   */
  reset(raises: boolean, source: string, bones = -1, few = Infinity): void {
    this.few = few;
    this.raises = raises;
    this.source = source;
    this.t = 0;
    this.due = 0;
    this.inTower = false;
    this.last = bones;
    this.bones = 0;
    this.clear();
  }

  /** They fall to dust. */
  clear(): void {
    this.pack.count = 0;
    this.host.swarm.lure = undefined;
  }

  /** How many may stand at once now. */
  get most(): number {
    return Math.min(this.few, risenMost(this.host.level()));
  }

  /** Enemy `i` has fallen at (x, z). */
  fell(x: number, z: number, i: number): void {
    if (!this.raises) return;
    const { hero, swarm, cues } = this.host;
    if (i < 0 || !swarm.common(i) || !this.host.open()) return;
    if (Math.hypot(x - hero.position.x, z - hero.position.z) > RISEN.reach) return;
    // (Full: the next one gets up as soon as there is room for it.)
    if (++this.due < RISEN.every || this.pack.count >= this.most) return;
    if (!this.pack.join(swarm, i, x, z, this.t)) return;
    this.due = 0;
    this.last = swarm.kind[i];
    swarm.lure = this.lure;
    cues?.emit("risen", x, z);
  }

  /** The tower (and the ring) is built on bones: one more like the last climbs out of its floor beside him. */
  private climbOut(dt: number): void {
    const { hero, swarm, cues } = this.host;
    if (this.last < 0 || swarm.alive === 0 || this.pack.count >= this.most) return;
    this.bones += dt;
    if (this.bones < RISEN.bones) return;
    this.bones -= RISEN.bones;
    const a = this.t * 2.4 + this.pack.count;
    const x = hero.position.x + Math.cos(a) * RISEN.beside;
    const z = hero.position.z + Math.sin(a) * RISEN.beside;
    if (!this.pack.enter(swarm, this.last, x, z, hero.object.rotation.y, this.t)) return;
    swarm.lure = this.lure;
    cues?.emit("risen", x, z);
  }

  /** A step of the run; into 通天塔 and out of it nobody follows the hero. */
  update(dt: number, inTower: boolean): void {
    if (!this.raises) return;
    this.host.meter.tick("risen", this.source, dt);
    if (inTower !== this.inTower) this.clear();
    this.inTower = inTower;
    if (inTower) this.climbOut(dt);
    const { pack, held } = this;
    if (pack.count === 0) return;
    this.t += dt;
    const { hero, swarm } = this.host;
    const { x: hx, z: hz } = hero.position;
    const over = !this.host.open();
    const damage = RISEN.damage * this.host.baseHp();
    pack.spread();
    for (let k = pack.count - 1; k >= 0; k--) {
      pack.until[k] -= dt * RISEN.wear * held[k];
      held[k] = 0;
      const left = Math.hypot(pack.x[k] - hx, pack.z[k] - hz) > RISEN.leash;
      if (over || left || this.t >= pack.until[k]) {
        this.burst(pack.x[k], pack.z[k]);
        pack.leave(k);
        continue;
      }
      // Each has a place of its own beside him.
      const a = k * 2.4;
      this.home.x = hx + Math.cos(a) * RISEN.beside;
      this.home.z = hz + Math.sin(a) * RISEN.beside;
      if (!pack.hunt(swarm, k, this.t, dt, this.home)) continue;
      const i = pack.target(k);
      this.strike(i, swarm.common(i) ? damage : damage * RISEN.big, pack.x[k], pack.z[k]);
    }
    if (pack.count === 0) swarm.lure = undefined;
  }

  /** Whoever is near one of them turns on it instead of on the hero. */
  private readonly lure = (i: number, way: Heading): void => {
    const { pack, held } = this;
    const { x, z } = this.host.swarm;
    let best: number = RISEN.lure;
    let at = -1;
    for (let k = 0; k < pack.count; k++) {
      const d = Math.hypot(pack.x[k] - x[i], pack.z[k] - z[i]);
      if (d >= best) continue;
      best = d;
      at = k;
    }
    if (at < 0) return;
    if (best < RISEN.grip) held[at]++;
    way.x = best < THERE ? 0 : (pack.x[at] - x[i]) / best;
    way.z = best < THERE ? 0 : (pack.z[at] - z[i]) / best;
  };

  private burst(x: number, z: number): void {
    const { swarm, cues } = this.host;
    const { radius, damage, shove } = RISEN.burst;
    const amount = damage * this.host.baseHp();
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      this.strike(i, swarm.common(i) ? amount : amount * RISEN.big, x, z);
      swarm.shove(i, x, z, shove);
    });
    cues?.emit("risenBurst", x, z, radius);
  }

  private strike(i: number, amount: number, x: number, z: number): void {
    const { swarm } = this.host;
    swarm.sourceKind = "risen";
    swarm.source = this.source;
    swarm.damage(i, amount, x, z);
    swarm.sourceKind = "weapon";
    swarm.source = "";
  }
}
