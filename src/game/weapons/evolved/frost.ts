import { EVOLUTIONS } from "../../../content/evolutions";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";
import { densest } from "./targeting";

const ICE = 0x8ae0ff;
const PALE = 0xd8f4ff;
const RETRY = 0.3;
/** The aura's big frost effect plays every this many ticks; the ring marks every tick. */
const AURA_CUE_EVERY = 10;

/**
 * 永凍領域: no bursts: the cold stays around the hero. Everything inside is slowed for as long as it
 * stays and keeps taking damage. A zone to stand your ground in.
 */
export class Permafrost implements Weapon {
  readonly id = "frost" as const;
  readonly form = "permafrost" as const;
  level = 5;
  private tick = 0.2;
  private ticks = 0;

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.frost.permafrost.stats;
    this.tick -= dt;
    if (this.tick > 0) return;
    const interval = s.tick * ctx.cooldownMul;
    this.tick += interval;
    const { swarm, heroX, heroZ, now } = ctx;
    const radius = s.radius * ctx.areaMul;
    // Slowed a little past the next tick, so an enemy inside never speeds up between ticks.
    const until = now + interval + 0.3;
    let bitten = -1;
    swarm.forEachAliveInRadius(heroX, heroZ, radius, (i) => {
      swarm.chill(i, until);
      swarm.damage(i, s.damage, heroX, heroZ);
      // A different enemy each tick shows the frost biting (a stride, so no RNG is needed).
      if (bitten < 0 || (i + this.ticks) % 5 === 0) bitten = i;
    });
    ctx.effects?.ring(heroX, heroZ, radius, ICE, interval);
    if (bitten >= 0) ctx.cues?.emit("permafrost", swarm.x[bitten], swarm.z[bitten]);
    if (this.ticks++ % AURA_CUE_EVERY === 0) ctx.cues?.emit("permafrostPulse", heroX, heroZ, radius);
  }

  clear(): void {
    this.tick = 0.2;
    this.ticks = 0;
  }
}

/**
 * 碎冰: a frost nova whose kills shatter into ice shards that hit their neighbours; shards that kill
 * shatter in turn. In a dense crowd one nova sets off a chain reaction.
 */
export class Shatter implements Weapon {
  readonly id = "frost" as const;
  readonly form = "shatter" as const;
  level = 5;
  /** Shatters set off by the last nova (for tests). */
  lastShatters = 0;
  private timer = 1;
  private queued = 0;
  private readonly qx: Float32Array;
  private readonly qz: Float32Array;

  constructor() {
    const cap = EVOLUTIONS.frost.shatter.stats.maxShatters;
    this.qx = new Float32Array(cap);
    this.qz = new Float32Array(cap);
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.frost.shatter.stats;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer += nextCooldown(ctx, s.cooldown);
    const { swarm, heroX, heroZ, now } = ctx;
    const radius = s.radius * ctx.areaMul;
    const until = now + s.chill;
    this.queued = 0;
    swarm.forEachAliveInRadius(heroX, heroZ, radius, (i) => {
      swarm.chill(i, until);
      if (swarm.damage(i, s.damage, heroX, heroZ)) this.queue(swarm.x[i], swarm.z[i]);
    });
    ctx.effects?.blast(heroX, heroZ, radius, ICE, 0.4);
    ctx.cues?.emit("frostNova", heroX, heroZ, radius);

    const shard = s.shardRadius * ctx.areaMul;
    // The queue grows while it is walked: shards that kill add their own shatters.
    for (let q = 0; q < this.queued; q++) {
      const x = this.qx[q];
      const z = this.qz[q];
      swarm.forEachAliveInRadius(x, z, shard, (i) => {
        swarm.chill(i, until);
        if (swarm.damage(i, s.shardDamage, x, z)) this.queue(swarm.x[i], swarm.z[i]);
      });
      ctx.effects?.blast(x, z, shard, PALE, 0.25);
      ctx.cues?.emit("shatter", x, z, shard);
    }
    this.lastShatters = this.queued;
  }

  clear(): void {
    this.timer = 1;
    this.queued = 0;
  }

  private queue(x: number, z: number): void {
    if (this.queued >= this.qx.length) return;
    this.qx[this.queued] = x;
    this.qz[this.queued] = z;
    this.queued++;
  }
}

/**
 * 暴風雪: calls a blizzard down on the thickest part of the crowd. For a few seconds everything in it
 * is slowed and ground down. Control at a distance, where the nova works around the hero.
 */
export class Blizzard implements Weapon {
  readonly id = "frost" as const;
  readonly form = "blizzard" as const;
  level = 5;
  private timer = 0.6;
  private storms = 0;
  private readonly sx: Float32Array;
  private readonly sz: Float32Array;
  private readonly until: Float32Array;
  private readonly next: Float32Array;

  constructor() {
    const cap = EVOLUTIONS.frost.blizzard.stats.maxStorms;
    this.sx = new Float32Array(cap);
    this.sz = new Float32Array(cap);
    this.until = new Float32Array(cap);
    this.next = new Float32Array(cap);
  }

  /** Storms raging now (for tests). */
  get active(): number {
    return this.storms;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.frost.blizzard.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    const radius = s.radius * ctx.areaMul;
    this.timer -= dt;
    if (this.timer <= 0) {
      const t = this.storms < s.maxStorms ? densest(swarm, heroX, heroZ, s.range) : -1;
      if (t < 0) this.timer = RETRY;
      else {
        this.timer += nextCooldown(ctx, s.cooldown);
        const k = this.storms++;
        this.sx[k] = swarm.x[t];
        this.sz[k] = swarm.z[t];
        this.until[k] = now + s.duration;
        this.next[k] = now;
        ctx.cues?.emit("blizzard", this.sx[k], this.sz[k], radius);
      }
    }
    for (let k = this.storms - 1; k >= 0; k--) {
      if (now >= this.until[k]) {
        const last = --this.storms;
        this.sx[k] = this.sx[last];
        this.sz[k] = this.sz[last];
        this.until[k] = this.until[last];
        this.next[k] = this.next[last];
        continue;
      }
      if (now < this.next[k]) continue;
      this.next[k] += s.tick;
      const x = this.sx[k];
      const z = this.sz[k];
      const chill = now + s.tick + 0.3;
      swarm.forEachAliveInRadius(x, z, radius, (i) => {
        swarm.chill(i, chill);
        swarm.damage(i, s.damage, x, z);
      });
      // Swirling rings of different sizes read as snow whirling inside the storm.
      const swirl = 0.45 + 0.55 * ((now * 2.3 + k) % 1);
      ctx.effects?.ring(x, z, radius * swirl, PALE, s.tick * 2);
    }
  }

  clear(): void {
    this.storms = 0;
    this.timer = 0.6;
  }
}
