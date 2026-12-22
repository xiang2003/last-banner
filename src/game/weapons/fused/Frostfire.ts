import { FUSIONS } from "../../../content/fusions";
import type { Shot } from "../../../render/vfx/Shots";
import { biggest } from "../evolved/targeting";
import { nextCooldown, shots, type CombatContext, type Weapon } from "../Weapon";

const S = FUSIONS.frostfire.stats;
const COLOR = 0xff8a3a;
const MAX_BALLS = 16;
/** Shards waiting to burst, and enemies that have shattered in one cycle. */
const MAX_SHARDS = 192;
/** Seconds between one shattering and the next it sets off. */
const LINK = 0.13;
const HEIGHT = 0.9;

/**
 * 冰火輪迴 (火球投擲＋冰霜新星＋多重施放): cold and heat take turns. A nova freezes the crowd, then
 * fireballs fly at the frozen: whoever is hit shatters, the shards freeze the neighbours, and those
 * shatter in their turn. A boss does not freeze, but the shock of heat on cold hurts it far more.
 */
export class Frostfire implements Weapon {
  readonly id = "fireball" as const;
  readonly fusion = "frostfire" as const;
  level = 5;
  /** Enemies shattered since the last nova (for tests). */
  shattered = 0;
  private timer = 0.6;
  /** When the fireballs of this cycle fly (0: they have). */
  private heatAt = 0;
  private readonly targets = new Int32Array(8);
  private balls = 0;
  private readonly x = new Float32Array(MAX_BALLS);
  private readonly z = new Float32Array(MAX_BALLS);
  private readonly tx = new Float32Array(MAX_BALLS);
  private readonly tz = new Float32Array(MAX_BALLS);
  private readonly orbs: (Shot | null)[] = Array.from({ length: MAX_BALLS }, () => null);
  private shards = 0;
  private readonly sx = new Float32Array(MAX_SHARDS);
  private readonly sz = new Float32Array(MAX_SHARDS);
  private readonly sAt = new Float32Array(MAX_SHARDS);
  private readonly sLink = new Uint8Array(MAX_SHARDS);
  private readonly broken = new Uint32Array(MAX_SHARDS);

  update(dt: number, ctx: CombatContext): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, S.cooldown);
      this.cold(ctx);
    }
    if (this.heatAt > 0 && ctx.now >= this.heatAt) this.heat(ctx);
    for (let b = this.balls - 1; b >= 0; b--) this.fly(b, dt, ctx);
    // Shards that burst may line up new ones behind them; those wait for their own time.
    for (let s = this.shards - 1; s >= 0; s--) if (ctx.now >= this.sAt[s]) this.burst(s, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let b = 0; b < this.balls; b++) this.release(b, ctx);
    this.balls = 0;
    this.shards = 0;
    this.shattered = 0;
    this.heatAt = 0;
    this.timer = 0.6;
  }

  private cold(ctx: CombatContext): void {
    const { swarm, heroX, heroZ, now } = ctx;
    const radius = S.radius * ctx.areaMul;
    this.shattered = 0;
    this.heatAt = now + S.heatAfter;
    swarm.forEachAliveInRadius(heroX, heroZ, radius, (i) => {
      swarm.damage(i, S.damage, swarm.x[i], swarm.z[i]);
      swarm.root(i, now + S.freeze);
      swarm.chill(i, now + S.freeze);
    });
    ctx.cues?.emit("frostfireCold", heroX, heroZ, radius);
  }

  /** The fireballs: at an elite or boss first, the rest spread over the nearest of the crowd. */
  private heat(ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    this.heatAt = 0;
    const n = Math.min(shots(ctx, S.count), MAX_BALLS);
    const found = swarm.nearestAlive(heroX, heroZ, this.targets.length, S.range, this.targets);
    const big = biggest(swarm, heroX, heroZ, S.range);
    if (found === 0 && big < 0) return;
    for (let k = 0; k < n && this.balls < MAX_BALLS; k++) {
      const t = big >= 0 && k % 2 === 0 ? big : found > 0 ? this.targets[(k * 3) % found] : big;
      const b = this.balls++;
      this.x[b] = heroX;
      this.z[b] = heroZ;
      this.tx[b] = swarm.x[t];
      this.tz[b] = swarm.z[t];
      this.orbs[b] = ctx.effects?.acquireShot("fireball", COLOR) ?? null;
    }
    ctx.cues?.emit("frostfireHeat", heroX, heroZ);
  }

  private fly(b: number, dt: number, ctx: CombatContext): void {
    const dx = this.tx[b] - this.x[b];
    const dz = this.tz[b] - this.z[b];
    const d = Math.hypot(dx, dz);
    const step = S.speed * dt;
    if (d > step) {
      this.x[b] += (dx / d) * step;
      this.z[b] += (dz / d) * step;
      this.orbs[b]?.position.set(this.x[b], HEIGHT, this.z[b]);
      return;
    }
    const { swarm, now } = ctx;
    const x = this.tx[b];
    const z = this.tz[b];
    const radius = S.blast * ctx.areaMul;
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      const crowd = swarm.kinds[swarm.kind[i]].raisable;
      const frozen = crowd ? swarm.isRooted(i) : swarm.isChilled(i);
      swarm.damage(i, S.heat * (frozen && !crowd ? S.shock : 1), x, z);
      if (frozen && crowd) this.shatter(i, 0, now, ctx);
    });
    ctx.cues?.emit("fireballBlast", x, z, radius * 0.8);
    this.release(b, ctx);
    const last = --this.balls;
    for (const a of [this.x, this.z, this.tx, this.tz]) a[b] = a[last];
    this.orbs[b] = this.orbs[last];
    this.orbs[last] = null;
  }

  /** Enemy `i` breaks (once a cycle): its shards burst a moment later, `link` steps down the chain. */
  private shatter(i: number, link: number, at: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    const uid = swarm.uid[i];
    for (let k = 0; k < this.shattered; k++) if (this.broken[k] === uid) return;
    if (this.shattered >= MAX_SHARDS || this.shards >= MAX_SHARDS) return;
    this.broken[this.shattered++] = uid;
    const s = this.shards++;
    this.sx[s] = swarm.x[i];
    this.sz[s] = swarm.z[i];
    this.sAt[s] = at + LINK;
    this.sLink[s] = link;
  }

  private burst(s: number, ctx: CombatContext): void {
    const { swarm, now } = ctx;
    const x = this.sx[s];
    const z = this.sz[s];
    const link = this.sLink[s];
    const last = --this.shards;
    for (const a of [this.sx, this.sz, this.sAt, this.sLink]) a[s] = a[last];
    const radius = S.shardReach * ctx.areaMul;
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      swarm.damage(i, S.shard, swarm.x[i], swarm.z[i]);
      if (!swarm.kinds[swarm.kind[i]].raisable) return;
      swarm.root(i, now + S.refreeze);
      swarm.chill(i, now + S.refreeze);
      if (link < S.links) this.shatter(i, link + 1, now, ctx);
    });
    ctx.cues?.emit("frostfireShatter", x, z, radius, link);
  }

  private release(b: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[b];
    if (orb) ctx.effects?.releaseShot(orb);
    this.orbs[b] = null;
  }
}
