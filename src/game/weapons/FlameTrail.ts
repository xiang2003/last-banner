import { WEAPONS } from "../../content/upgrades";
import type { CueName } from "../cues";
import { biggest } from "./evolved/targeting";
import type { CombatContext, Weapon } from "./Weapon";
import { GroundZones } from "./zones";

/** A new patch of fire every this many metres walked. */
const SPACING = 1;
/** Standing still, a patch at the hero's feet this often (seconds). */
const STILL_EVERY = 0.8;
/** The fire also catches under the nearest elite or boss within this reach, this often (seconds). */
const CATCH_REACH = 8;
const CATCH_EVERY = 2;

/** What the fire is like (the base weapon's levels, or an evolved form's stats). */
export interface TrailSpec {
  damage: number;
  radius: number;
  duration: number;
  tick: number;
}

/**
 * Patches of fire left where the hero walks; enemies standing in them take damage every tick.
 * Shared by 烈焰足跡 and its evolved forms.
 */
export class Trail {
  readonly zones: GroundZones;
  /** Metres walked since the run began (流星步 counts them). */
  walked = 0;
  private dropX = 0;
  private dropZ = 0;
  private prevX = 0;
  private prevZ = 0;
  private started = false;
  private still = 0;
  private tickTimer = 0;
  private catchTimer = 0;

  /** What a burning tick and a new patch look like (a form's own). */
  constructor(
    cap: number,
    private readonly flameCue: CueName = "flame",
    private readonly laidCue: CueName = "fireLaid",
  ) {
    this.zones = new GroundZones(cap);
  }

  update(dt: number, ctx: CombatContext, spec: TrailSpec): void {
    const { swarm, heroX, heroZ, now } = ctx;
    if (!this.started) {
      this.started = true;
      this.prevX = heroX;
      this.prevZ = heroZ;
      this.drop(spec, ctx);
    }
    this.walked += Math.hypot(heroX - this.prevX, heroZ - this.prevZ);
    this.prevX = heroX;
    this.prevZ = heroZ;
    this.still += dt;
    if (Math.hypot(heroX - this.dropX, heroZ - this.dropZ) >= SPACING || this.still >= STILL_EVERY)
      this.drop(spec, ctx);
    // A boss that keeps its distance never walks the trail: the fire goes to it.
    this.catchTimer -= dt;
    if (this.catchTimer <= 0) {
      const big = biggest(swarm, heroX, heroZ, CATCH_REACH);
      if (big >= 0) {
        this.catchTimer = CATCH_EVERY;
        this.lay(swarm.x[big], swarm.z[big], spec, ctx);
      }
    }

    this.zones.expire(now);
    this.tickTimer -= dt;
    if (this.tickTimer > 0) return;
    // The fire has no cooldown to shorten: 急速 makes it burn faster instead.
    this.tickTimer += spec.tick * ctx.cooldownMul;
    let burned = -1;
    this.zones.forEachInside(swarm, (i) => {
      burned = i;
      // Hit from where it stands: fire on the ground hurts without shoving.
      swarm.damage(i, spec.damage, swarm.x[i], swarm.z[i]);
    });
    // One crackle per tick, wherever something burned, however many did.
    if (burned >= 0) ctx.cues?.emit(this.flameCue, swarm.x[burned], swarm.z[burned]);
  }

  clear(): void {
    this.zones.clear();
    this.started = false;
    this.walked = 0;
    this.still = 0;
    this.tickTimer = 0;
    this.catchTimer = 0;
  }

  private drop(spec: TrailSpec, ctx: CombatContext): void {
    this.lay(ctx.heroX, ctx.heroZ, spec, ctx);
    this.dropX = ctx.heroX;
    this.dropZ = ctx.heroZ;
    this.still = 0;
  }

  private lay(x: number, z: number, spec: TrailSpec, ctx: CombatContext): void {
    const radius = spec.radius * ctx.areaMul;
    this.zones.add(x, z, radius, ctx.now + spec.duration);
    ctx.cues?.emit(this.laidCue, x, z, radius, spec.duration);
  }
}

/** 烈焰足跡: the hero leaves burning ground behind; whatever follows walks through fire. */
export class FlameTrail implements Weapon {
  readonly id = "trail" as const;
  level = 1;
  readonly trail = new Trail(40);

  update(dt: number, ctx: CombatContext): void {
    this.trail.update(dt, ctx, WEAPONS.trail.levels[this.level - 1]);
  }

  clear(): void {
    this.trail.clear();
  }
}
