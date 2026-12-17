import type * as THREE from "three";
import { EVOLUTIONS } from "../../../content/evolutions";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";

const BOLT = 0x9ad8ff;
const BRIGHT = 0xe8f6ff;
const RETRY = 0.2;

/**
 * 雷暴: no chain: bolts fall from the sky every fraction of a second, each on a different nearby
 * enemy, and splash a little. Steady, scattered damage over the whole area.
 */
export class Thunderstorm implements Weapon {
  readonly id = "chain" as const;
  readonly form = "thunderstorm" as const;
  level = 5;
  private timer = 0.3;
  private strikes = 0;
  private readonly near = new Int32Array(12);

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.chain.thunderstorm.stats;
    this.timer -= dt;
    if (this.timer > 0) return;
    const { swarm, heroX, heroZ } = ctx;
    const found = swarm.nearestAlive(heroX, heroZ, this.near.length, s.range * ctx.areaMul, this.near);
    if (found === 0) {
      this.timer = RETRY;
      return;
    }
    this.timer += nextCooldown(ctx, s.interval);
    // Step through the candidates by a stride coprime to most counts: scattered, but no RNG needed.
    const t = this.near[(this.strikes++ * 7) % found];
    const x = swarm.x[t];
    const z = swarm.z[t];
    const splash = s.splash * ctx.areaMul;
    swarm.forEachAliveInRadius(x, z, splash, (i) => swarm.damage(i, s.damage, x, z));
    // From high up and a little behind: reads as a bolt from the sky on the tilted camera.
    ctx.effects?.zap(x + 0.6, z - 4, x, z, BRIGHT, 0.15);
    ctx.effects?.blast(x, z, splash, BOLT, 0.2);
    ctx.cues?.emit("stormBolt", x, z, splash);
  }

  clear(): void {
    this.timer = 0.3;
  }
}

const MAX_BALLS = 8;
const BALL_HEIGHT = 0.9;

/**
 * 球狀閃電: slow balls of lightning roll out toward the enemy and arc into everything around them as
 * they go. Damage that sweeps through the crowd instead of jumping across it.
 */
export class BallLightning implements Weapon {
  readonly id = "chain" as const;
  readonly form = "ballLightning" as const;
  level = 5;
  private timer = 0.5;
  private count = 0;
  private readonly targets = new Int32Array(4);
  private readonly near = new Int32Array(8);
  private readonly x = new Float32Array(MAX_BALLS);
  private readonly z = new Float32Array(MAX_BALLS);
  private readonly dx = new Float32Array(MAX_BALLS);
  private readonly dz = new Float32Array(MAX_BALLS);
  private readonly life = new Float32Array(MAX_BALLS);
  private readonly tick = new Float32Array(MAX_BALLS);
  private readonly orbs: (THREE.Mesh | null)[] = Array.from({ length: MAX_BALLS }, () => null);

  get inFlight(): number {
    return this.count;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.chain.ballLightning.stats;
    const { swarm, heroX, heroZ } = ctx;
    this.timer -= dt;
    if (this.timer <= 0) {
      const found = swarm.nearestAlive(heroX, heroZ, s.count, 12, this.targets);
      if (found === 0) this.timer = RETRY;
      else {
        this.timer += nextCooldown(ctx, s.cooldown);
        for (let k = 0; k < s.count && this.count < MAX_BALLS; k++) {
          const t = this.targets[k % found];
          // A second ball at the same target veers off so the two sweep different ground.
          const a = Math.atan2(swarm.z[t] - heroZ, swarm.x[t] - heroX) + (k >= found ? 0.5 * k : 0);
          const b = this.count++;
          this.x[b] = heroX;
          this.z[b] = heroZ;
          this.dx[b] = Math.cos(a);
          this.dz[b] = Math.sin(a);
          this.life[b] = s.life;
          this.tick[b] = 0;
          this.orbs[b] = ctx.effects?.acquireOrb(BRIGHT) ?? null;
        }
      }
    }
    const reach = s.reach * ctx.areaMul;
    for (let b = this.count - 1; b >= 0; b--) {
      this.x[b] += this.dx[b] * s.speed * dt;
      this.z[b] += this.dz[b] * s.speed * dt;
      this.orbs[b]?.position.set(this.x[b], BALL_HEIGHT, this.z[b]);
      this.tick[b] -= dt;
      if (this.tick[b] <= 0) {
        this.tick[b] += s.tick;
        const x = this.x[b];
        const z = this.z[b];
        const found = swarm.nearestAlive(x, z, s.zaps, reach, this.near);
        if (found > 0) ctx.cues?.emit("ballLightning", x, z);
        for (let k = 0; k < found; k++) {
          const i = this.near[k];
          ctx.effects?.zap(x, z, swarm.x[i], swarm.z[i], BOLT, 0.1);
          ctx.cues?.emit("chainHit", swarm.x[i], swarm.z[i]);
          swarm.damage(i, s.damage, x, z);
        }
      }
      this.life[b] -= dt;
      if (this.life[b] <= 0) this.remove(b, ctx);
    }
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let b = 0; b < this.count; b++) this.releaseOrb(b, ctx);
    this.count = 0;
    this.timer = 0.5;
  }

  private remove(b: number, ctx: Pick<CombatContext, "effects">): void {
    this.releaseOrb(b, ctx);
    const last = --this.count;
    this.x[b] = this.x[last];
    this.z[b] = this.z[last];
    this.dx[b] = this.dx[last];
    this.dz[b] = this.dz[last];
    this.life[b] = this.life[last];
    this.tick[b] = this.tick[last];
    this.orbs[b] = this.orbs[last];
    this.orbs[last] = null;
  }

  private releaseOrb(b: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[b];
    if (orb) ctx.effects?.releaseOrb(orb);
    this.orbs[b] = null;
  }
}

const MAX_HITS = 16;

/**
 * 超載: a chain that jumps twelve times, and every enemy it strikes bursts with electricity,
 * hitting those around it. Turns a line through the crowd into a string of explosions.
 */
export class Overload implements Weapon {
  readonly id = "chain" as const;
  readonly form = "overload" as const;
  level = 5;
  private timer = 0.6;
  private readonly hit = new Int32Array(MAX_HITS);
  private readonly near = new Int32Array(MAX_HITS + 1);

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.chain.overload.stats;
    this.timer -= dt;
    if (this.timer > 0) return;
    const { swarm, heroX, heroZ } = ctx;
    if (swarm.nearestAlive(heroX, heroZ, 1, s.range * ctx.areaMul, this.near) === 0) {
      this.timer = RETRY;
      return;
    }
    this.timer += nextCooldown(ctx, s.cooldown);
    const burst = s.burstRadius * ctx.areaMul;
    let px = heroX;
    let pz = heroZ;
    let target = this.near[0];
    let n = 0;
    while (target >= 0 && n <= s.jumps && n < MAX_HITS) {
      const tx = swarm.x[target];
      const tz = swarm.z[target];
      ctx.effects?.zap(px, pz, tx, tz, BOLT);
      swarm.damage(target, s.damage, px, pz);
      swarm.forEachAliveInRadius(tx, tz, burst, (i) => swarm.damage(i, s.burstDamage, tx, tz));
      ctx.effects?.blast(tx, tz, burst, BRIGHT, 0.2);
      ctx.cues?.emit("overload", tx, tz, burst);
      this.hit[n++] = target;
      px = tx;
      pz = tz;
      target = this.nextTarget(ctx, px, pz, s.jumpRange * ctx.areaMul, n);
    }
  }

  clear(): void {
    this.timer = 0.6;
  }

  private nextTarget(ctx: CombatContext, x: number, z: number, range: number, hits: number): number {
    const found = ctx.swarm.nearestAlive(x, z, Math.min(hits + 1, this.near.length), range, this.near);
    for (let k = 0; k < found; k++) {
      const c = this.near[k];
      let seen = false;
      for (let h = 0; h < hits && !seen; h++) seen = this.hit[h] === c;
      if (!seen) return c;
    }
    return -1;
  }
}
