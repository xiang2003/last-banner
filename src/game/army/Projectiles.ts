import type { Effects } from "../../render/Effects";
import type { Shot } from "../../render/vfx/Shots";
import type { EnemySwarm } from "../EnemySwarm";
import type { Soldier } from "./Soldier";

const MAX_SHOTS = 64;
const HIT_RADIUS = 0.45;
const HEIGHT = 1.0;

/** A shot's star traits, decided when it is fired. */
export interface ShotTraits {
  /** Enemies it may still pass through after the first. */
  pierce: number;
  /** Times it may still bounce on to another enemy after landing. */
  bounce: number;
  /** An empowered shot (the mage's every-third orb): the army decides what that means on impact. */
  big: boolean;
  /** An enemy it must not hit first (the one a bouncing axe just left), or −1. */
  skip: number;
  /** It has split off another: it does its damage, and nothing else. */
  small?: boolean;
}

/** A shot as it strikes or comes down (the same object every time). */
export interface ShotState {
  big: boolean;
  small: boolean;
  /** How many it has struck before this one. */
  nth: number;
  /** The way it flies (radians). */
  way: number;
}

/** How the army hears about shots: it owns the damage (credit, statuses) and what a landing leaves. */
export interface ShotHooks {
  /** Shot from `owner` hits enemy `i` for `damage`, from (fromX, fromZ). */
  hit(
    owner: Soldier,
    i: number,
    damage: number,
    fromX: number,
    fromZ: number,
    shot: Readonly<ShotState>,
  ): void;
  /** The shot is done at (x, z); `last` is the enemy it hit last (−1 if none). */
  landed(owner: Soldier, x: number, z: number, last: number, bounce: number, shot: Readonly<ShotState>): void;
}

const PLAIN: ShotTraits = { pierce: 0, bounce: 0, big: false, skip: -1 };

/**
 * Arrows and axes in flight. Each flies straight at where its target stood; it hits the first
 * enemy it touches, or lands where it was aimed. A piercing shot keeps flying through enemies until
 * it runs out of pierce or range. Positions are a structure of arrays; the shooter is kept so the
 * army can credit kills and apply its traits.
 */
export class Projectiles {
  count = 0;
  private readonly x = new Float32Array(MAX_SHOTS);
  private readonly z = new Float32Array(MAX_SHOTS);
  private readonly dx = new Float32Array(MAX_SHOTS);
  private readonly dz = new Float32Array(MAX_SHOTS);
  private readonly left = new Float32Array(MAX_SHOTS);
  private readonly speed = new Float32Array(MAX_SHOTS);
  private readonly damage = new Float32Array(MAX_SHOTS);
  private readonly splash = new Float32Array(MAX_SHOTS);
  private readonly pierce = new Uint8Array(MAX_SHOTS);
  private readonly bounce = new Uint8Array(MAX_SHOTS);
  private readonly big = new Uint8Array(MAX_SHOTS);
  private readonly small = new Uint8Array(MAX_SHOTS);
  /** How many each has struck. */
  private readonly struck = new Uint8Array(MAX_SHOTS);
  private readonly shot: ShotState = { big: false, small: false, nth: 0, way: 0 };
  private readonly last = new Int32Array(MAX_SHOTS);
  private readonly owner: (Soldier | null)[] = Array.from({ length: MAX_SHOTS }, () => null);
  private readonly mesh: (Shot | null)[] = Array.from({ length: MAX_SHOTS }, () => null);
  private readonly one = new Int32Array(2);
  // Splash hits run through one bound callback so impacts do not allocate closures.
  private hitB = 0;
  private hitX = 0;
  private hitZ = 0;
  private hooks?: ShotHooks;
  private readonly hitOne = (i: number): void => {
    const b = this.hitB;
    this.hooks!.hit(this.owner[b]!, i, this.damage[b], this.hitX, this.hitZ, this.stateOf(b));
    this.last[b] = i;
  };

  constructor(private readonly effects?: Effects) {}

  /**
   * Fire a shot from (x, z) toward (tx, tz). It lands after `travel` metres (default: at the
   * target), or on the first enemy it touches.
   */
  fire(
    owner: Soldier,
    x: number,
    z: number,
    tx: number,
    tz: number,
    speed: number,
    damage: number,
    splash: number,
    color: number,
    traits: ShotTraits = PLAIN,
    travel = 0,
  ): void {
    if (this.count >= MAX_SHOTS) return;
    const ax = tx - x;
    const az = tz - z;
    const d = Math.hypot(ax, az) || 1;
    const b = this.count++;
    this.x[b] = x;
    this.z[b] = z;
    this.dx[b] = ax / d;
    this.dz[b] = az / d;
    this.left[b] = Math.max(d, travel);
    this.speed[b] = speed;
    this.damage[b] = damage;
    this.splash[b] = splash;
    this.pierce[b] = traits.pierce;
    this.bounce[b] = traits.bounce;
    this.big[b] = traits.big ? 1 : 0;
    this.small[b] = traits.small ? 1 : 0;
    this.struck[b] = 0;
    this.last[b] = traits.skip;
    this.owner[b] = owner;
    const heavy = traits.small ? 1 : (owner.def.heavy ?? 1);
    const mesh = this.effects?.acquireShot(heavy > 1 ? "heavyArrow" : "arrow", color) ?? null;
    if (mesh) {
      mesh.rotation.set(0, Math.atan2(-ax, -az), 0);
      mesh.scale.setScalar(heavy);
    }
    this.mesh[b] = mesh;
  }

  /** Move every shot; damage and landings go to `hooks`. */
  update(dt: number, swarm: EnemySwarm, hooks: ShotHooks): void {
    this.hooks = hooks;
    for (let b = this.count - 1; b >= 0; b--) {
      const step = Math.min(this.speed[b] * dt, this.left[b]);
      this.x[b] += this.dx[b] * step;
      this.z[b] += this.dz[b] * step;
      this.left[b] -= step;
      this.mesh[b]?.position.set(this.x[b], HEIGHT, this.z[b]);

      const touching = swarm.anyAliveInRadius(this.x[b], this.z[b], HIT_RADIUS);
      if (!touching && this.left[b] > 0) continue;
      const fresh = this.freshTarget(b, swarm);
      // Still passing through the enemy it just pierced (or bounced off): fly on.
      if (fresh < 0 && this.last[b] >= 0 && this.left[b] > 0) continue;
      const owner = this.owner[b]!;
      if (this.splash[b] > 0) this.blast(b, swarm);
      else if (fresh >= 0) {
        this.last[b] = fresh;
        const fromX = this.x[b] - this.dx[b];
        const fromZ = this.z[b] - this.dz[b];
        hooks.hit(owner, fresh, this.damage[b], fromX, fromZ, this.stateOf(b));
        if (this.struck[b] < 255) this.struck[b]++;
        // A piercing shot flies on through.
        if (this.pierce[b] > 0 && this.left[b] > 0) {
          this.pierce[b]--;
          continue;
        }
      }
      hooks.landed(owner, this.x[b], this.z[b], this.last[b], this.bounce[b], this.stateOf(b));
      this.remove(b);
    }
  }

  clear(): void {
    for (let b = 0; b < this.count; b++) this.release(b);
    this.count = 0;
  }

  private stateOf(b: number): Readonly<ShotState> {
    const { shot } = this;
    shot.big = this.big[b] === 1;
    shot.small = this.small[b] === 1;
    shot.nth = this.struck[b];
    shot.way = Math.atan2(this.dz[b], this.dx[b]);
    return shot;
  }

  /** The nearest enemy touching shot `b` that it has not just hit, or −1 (run only on contact). */
  private freshTarget(b: number, swarm: EnemySwarm): number {
    const found = swarm.nearestAlive(this.x[b], this.z[b], 2, HIT_RADIUS + 0.2, this.one);
    for (let k = 0; k < found; k++) if (this.one[k] !== this.last[b]) return this.one[k];
    return -1;
  }

  private blast(b: number, swarm: EnemySwarm): void {
    const x = this.x[b];
    const z = this.z[b];
    this.hitB = b;
    this.hitX = x - this.dx[b];
    this.hitZ = z - this.dz[b];
    swarm.forEachAliveInRadius(x, z, this.splash[b], this.hitOne);
    this.effects?.ring(x, z, this.splash[b], 0xc8f070, 0.2);
  }

  private remove(b: number): void {
    this.release(b);
    const last = --this.count;
    if (b === last) return;
    this.x[b] = this.x[last];
    this.z[b] = this.z[last];
    this.dx[b] = this.dx[last];
    this.dz[b] = this.dz[last];
    this.left[b] = this.left[last];
    this.speed[b] = this.speed[last];
    this.damage[b] = this.damage[last];
    this.splash[b] = this.splash[last];
    this.pierce[b] = this.pierce[last];
    this.bounce[b] = this.bounce[last];
    this.big[b] = this.big[last];
    this.small[b] = this.small[last];
    this.struck[b] = this.struck[last];
    this.last[b] = this.last[last];
    this.owner[b] = this.owner[last];
    this.mesh[b] = this.mesh[last];
    this.owner[last] = null;
    this.mesh[last] = null;
  }

  private release(b: number): void {
    const mesh = this.mesh[b];
    if (mesh) this.effects?.releaseShot(mesh);
    this.mesh[b] = null;
    this.owner[b] = null;
  }
}
