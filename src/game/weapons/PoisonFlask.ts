import { WEAPONS } from "../../content/upgrades";
import type { Shot } from "../../render/vfx/Shots";
import type { CueName } from "../cues";
import { biggest } from "./evolved/targeting";
import { nextCooldown, shots, type CombatContext, type Weapon } from "./Weapon";
import { GroundZones } from "./zones";

const MAX_FLASKS = 12;
const RANGE = 10;
const SPEED = 11;
const HEIGHT = 0.9;

/** What one throw of clouds looks like (the base weapon's levels, or an evolved form's stats). */
export interface CloudSpec {
  damage: number;
  count: number;
  radius: number;
  duration: number;
  cooldown: number;
  tick: number;
}

/** How the clouds look: the flask's colour, and what is announced when it bursts and spreads. */
export interface CloudLook {
  color: number;
  burst: CueName;
  cloud: CueName;
}
const GREEN: CloudLook = { color: 0x7ad03a, burst: "flask", cloud: "cloudLaid" };

/** What an evolved form adds to the clouds. */
export interface CloudHooks {
  /** An enemy inside a cloud, on each tick, before it is hurt. */
  inside?: (i: number, ctx: CombatContext) => void;
  /** An enemy the clouds killed, where it fell. */
  killed?: (x: number, z: number, ctx: CombatContext) => void;
}

/**
 * Flasks thrown at the nearest enemies that burst into lingering clouds; everything inside takes
 * damage every tick. Shared by 毒霧瓶 and its evolved forms.
 */
export class Clouds {
  readonly zones: GroundZones;
  private timer = 0.8;
  private tickTimer = 0;
  private readonly targets = new Int32Array(8);
  private flasks = 0;
  private readonly fx = new Float32Array(MAX_FLASKS);
  private readonly fz = new Float32Array(MAX_FLASKS);
  private readonly dx = new Float32Array(MAX_FLASKS);
  private readonly dz = new Float32Array(MAX_FLASKS);
  private readonly left = new Float32Array(MAX_FLASKS);
  private readonly orbs: (Shot | null)[] = Array.from({ length: MAX_FLASKS }, () => null);

  constructor(
    cap: number,
    private readonly look = GREEN,
  ) {
    this.zones = new GroundZones(cap);
  }

  /** Flasks in the air (for tests). */
  get inFlight(): number {
    return this.flasks;
  }

  update(dt: number, ctx: CombatContext, spec: CloudSpec, hooks: CloudHooks = {}): void {
    const { swarm, now } = ctx;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, spec.cooldown);
      this.throw(shots(ctx, spec.count), ctx);
    }
    this.fly(dt, spec, ctx);
    this.zones.expire(now);
    this.tickTimer -= dt;
    if (this.tickTimer > 0) return;
    this.tickTimer += spec.tick;
    this.zones.forEachInside(swarm, (i) => {
      hooks.inside?.(i, ctx);
      const x = swarm.x[i];
      const z = swarm.z[i];
      // Hit from where it stands: lingering ground hurts without shoving.
      if (swarm.damage(i, spec.damage, x, z)) hooks.killed?.(x, z, ctx);
    });
  }

  /** Lay a cloud at (x, z): a flask's burst, or a spreading plague. False if there was no room. */
  cloud(x: number, z: number, radius: number, duration: number, ctx: CombatContext, evict = true): boolean {
    if (!this.zones.add(x, z, radius, ctx.now + duration, evict)) return false;
    ctx.cues?.emit(this.look.cloud, x, z, radius, duration);
    return true;
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let b = 0; b < this.flasks; b++) this.releaseOrb(b, ctx);
    this.flasks = 0;
    this.zones.clear();
    this.timer = 0.8;
    this.tickTimer = 0;
  }

  /**
   * One flask at each of the `n` nearest enemies; but with an elite or boss in range, the first
   * flask is always for it, so the cloud's damage does not stay with the crowd.
   */
  private throw(n: number, ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    const big = biggest(swarm, heroX, heroZ, RANGE);
    let found = swarm.nearestAlive(heroX, heroZ, n, RANGE, this.targets);
    if (big >= 0 && !this.targets.subarray(0, found).includes(big)) {
      this.targets.copyWithin(1, 0, Math.min(found, n - 1));
      this.targets[0] = big;
      found = Math.min(found + 1, n);
    }
    for (let k = 0; k < found && this.flasks < MAX_FLASKS; k++) {
      const t = this.targets[k];
      const tx = swarm.x[t] - heroX;
      const tz = swarm.z[t] - heroZ;
      const d = Math.hypot(tx, tz) || 1;
      const b = this.flasks++;
      this.fx[b] = heroX;
      this.fz[b] = heroZ;
      this.dx[b] = tx / d;
      this.dz[b] = tz / d;
      this.left[b] = d;
      this.orbs[b] = ctx.effects?.acquireShot("flask", this.look.color) ?? null;
    }
  }

  /** Flasks are lobbed: they burst where their target stood, not on whatever they pass over. */
  private fly(dt: number, spec: CloudSpec, ctx: CombatContext): void {
    for (let b = this.flasks - 1; b >= 0; b--) {
      const step = Math.min(SPEED * dt, this.left[b]);
      this.fx[b] += this.dx[b] * step;
      this.fz[b] += this.dz[b] * step;
      this.left[b] -= step;
      this.orbs[b]?.position.set(this.fx[b], HEIGHT, this.fz[b]);
      if (this.left[b] > 0) continue;
      const x = this.fx[b];
      const z = this.fz[b];
      const radius = spec.radius * ctx.areaMul;
      this.cloud(x, z, radius, spec.duration, ctx);
      ctx.cues?.emit(this.look.burst, x, z, radius);
      this.remove(b, ctx);
    }
  }

  private remove(b: number, ctx: Pick<CombatContext, "effects">): void {
    this.releaseOrb(b, ctx);
    const last = --this.flasks;
    this.fx[b] = this.fx[last];
    this.fz[b] = this.fz[last];
    this.dx[b] = this.dx[last];
    this.dz[b] = this.dz[last];
    this.left[b] = this.left[last];
    this.orbs[b] = this.orbs[last];
    this.orbs[last] = null;
  }

  private releaseOrb(b: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[b];
    if (orb) ctx.effects?.releaseShot(orb);
    this.orbs[b] = null;
  }
}

/** 毒霧瓶: throws flasks at the nearest enemies; each bursts into a cloud that hurts whatever stays in it. */
export class PoisonFlask implements Weapon {
  readonly id = "poison" as const;
  level = 1;
  readonly clouds = new Clouds(16);

  update(dt: number, ctx: CombatContext): void {
    this.clouds.update(dt, ctx, WEAPONS.poison.levels[this.level - 1]);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.clouds.clear(ctx);
  }
}
