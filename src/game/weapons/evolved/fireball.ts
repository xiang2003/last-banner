import type * as THREE from "three";
import { EVOLUTIONS } from "../../../content/evolutions";
import { nextCooldown, shots, type CombatContext, type Weapon } from "../Weapon";
import { densest, turnToward } from "./targeting";

const FIRE = 0xff7a2a;
const EMBER = 0xff4a1a;
const SPARK = 0xffc23d;
/** With nobody in range, look again this soon instead of waiting a whole cooldown. */
const RETRY = 0.3;

const MAX_METEORS = 4;
const MAX_BURNS = 6;

/**
 * 隕石: picks the thickest part of the crowd, marks it, and drops a meteor there a moment later.
 * The crater keeps burning. Slow and heavy, where the base fireball is quick and light.
 */
export class Meteor implements Weapon {
  readonly id = "fireball" as const;
  readonly form = "meteor" as const;
  level = 5;
  private timer = 0.6;
  private meteors = 0;
  private readonly mx = new Float32Array(MAX_METEORS);
  private readonly mz = new Float32Array(MAX_METEORS);
  private readonly landAt = new Float32Array(MAX_METEORS);
  private burns = 0;
  private readonly bx = new Float32Array(MAX_BURNS);
  private readonly bz = new Float32Array(MAX_BURNS);
  private readonly burnUntil = new Float32Array(MAX_BURNS);
  private readonly burnNext = new Float32Array(MAX_BURNS);

  /** Burning craters on the ground (for tests). */
  get burning(): number {
    return this.burns;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.fireball.meteor.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    const radius = s.radius * ctx.areaMul;
    this.timer -= dt;
    if (this.timer <= 0) {
      const t = densest(swarm, heroX, heroZ, s.range);
      if (t < 0 || this.meteors >= MAX_METEORS) this.timer = RETRY;
      else {
        this.timer += nextCooldown(ctx, s.cooldown);
        const m = this.meteors++;
        this.mx[m] = swarm.x[t];
        this.mz[m] = swarm.z[t];
        this.landAt[m] = now + s.delay;
        ctx.effects?.ring(this.mx[m], this.mz[m], radius, FIRE, s.delay);
        // Called down now: the falling rock takes about the warning to land.
        ctx.cues?.emit("meteorFall", this.mx[m], this.mz[m], radius);
      }
    }
    for (let m = this.meteors - 1; m >= 0; m--) {
      if (now < this.landAt[m]) continue;
      const x = this.mx[m];
      const z = this.mz[m];
      swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.damage(i, s.damage, x, z));
      ctx.effects?.blast(x, z, radius, FIRE, 0.5);
      ctx.cues?.emit("meteor", x, z, radius);
      this.ignite(x, z, now);
      const last = --this.meteors;
      this.mx[m] = this.mx[last];
      this.mz[m] = this.mz[last];
      this.landAt[m] = this.landAt[last];
    }
    this.burn(ctx);
  }

  clear(): void {
    this.meteors = 0;
    this.burns = 0;
    this.timer = 0.6;
  }

  private ignite(x: number, z: number, now: number): void {
    const s = EVOLUTIONS.fireball.meteor.stats;
    // Full: the oldest crater goes out first.
    const b = this.burns < MAX_BURNS ? this.burns++ : this.oldestBurn();
    this.bx[b] = x;
    this.bz[b] = z;
    this.burnUntil[b] = now + s.burnTime;
    this.burnNext[b] = now + s.burnTick;
  }

  private oldestBurn(): number {
    let pick = 0;
    for (let b = 1; b < this.burns; b++) if (this.burnUntil[b] < this.burnUntil[pick]) pick = b;
    return pick;
  }

  private burn(ctx: CombatContext): void {
    const s = EVOLUTIONS.fireball.meteor.stats;
    const { swarm, now } = ctx;
    const radius = s.burnRadius * ctx.areaMul;
    for (let b = this.burns - 1; b >= 0; b--) {
      if (now >= this.burnUntil[b]) {
        const last = --this.burns;
        this.bx[b] = this.bx[last];
        this.bz[b] = this.bz[last];
        this.burnUntil[b] = this.burnUntil[last];
        this.burnNext[b] = this.burnNext[last];
        continue;
      }
      if (now < this.burnNext[b]) continue;
      this.burnNext[b] += s.burnTick;
      const x = this.bx[b];
      const z = this.bz[b];
      swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.damage(i, s.burnDamage, x, z));
      ctx.effects?.blast(x, z, radius, EMBER, s.burnTick);
    }
  }
}

const MAX_BALLS = 64;
const RANGE = 14;
const HIT_RADIUS = 0.5;
const HEIGHT = 0.9;

/**
 * 連環爆: fireballs as before, but each blast throws a ring of small fireballs that blow up again.
 * Explosions chain across the crowd.
 */
export class ClusterBomb implements Weapon {
  readonly id = "fireball" as const;
  readonly form = "clusterBomb" as const;
  level = 5;
  private timer = 0.6;
  private readonly targets = new Int32Array(8);
  private turn = 0;
  private count = 0;
  private readonly x = new Float32Array(MAX_BALLS);
  private readonly z = new Float32Array(MAX_BALLS);
  private readonly dx = new Float32Array(MAX_BALLS);
  private readonly dz = new Float32Array(MAX_BALLS);
  private readonly left = new Float32Array(MAX_BALLS);
  /** 0 = a thrown fireball, 1 = a bomblet from its blast (does not split again). */
  private readonly small = new Uint8Array(MAX_BALLS);
  private readonly orbs: (THREE.Mesh | null)[] = Array.from({ length: MAX_BALLS }, () => null);

  get inFlight(): number {
    return this.count;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.fireball.clusterBomb.stats;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, s.cooldown);
      const { swarm, heroX, heroZ } = ctx;
      const found = swarm.nearestAlive(heroX, heroZ, shots(ctx, s.count), RANGE, this.targets);
      for (let k = 0; k < found; k++) {
        const t = this.targets[k];
        this.launch(heroX, heroZ, swarm.x[t] - heroX, swarm.z[t] - heroZ, 0, ctx);
      }
    }
    this.fly(dt, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let b = 0; b < this.count; b++) this.releaseOrb(b, ctx);
    this.count = 0;
    this.timer = 0.6;
  }

  private launch(x: number, z: number, ox: number, oz: number, small: number, ctx: CombatContext): void {
    if (this.count >= MAX_BALLS) return;
    const d = Math.hypot(ox, oz) || 1;
    const b = this.count++;
    this.x[b] = x;
    this.z[b] = z;
    this.dx[b] = ox / d;
    this.dz[b] = oz / d;
    this.left[b] = d;
    this.small[b] = small;
    this.orbs[b] = ctx.effects?.acquireOrb(small ? SPARK : FIRE) ?? null;
  }

  private fly(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.fireball.clusterBomb.stats;
    const { swarm } = ctx;
    for (let b = this.count - 1; b >= 0; b--) {
      const step = Math.min(s.speed * dt, this.left[b]);
      this.x[b] += this.dx[b] * step;
      this.z[b] += this.dz[b] * step;
      this.left[b] -= step;
      this.orbs[b]?.position.set(this.x[b], HEIGHT, this.z[b]);
      // Bomblets are lobbed: they burst where they land. (Born beside the enemy that set off their
      // parent, they would otherwise burst on the spot.)
      const touching = !this.small[b] && swarm.anyAliveInRadius(this.x[b], this.z[b], HIT_RADIUS);
      if (this.left[b] > 0 && !touching) continue;

      const x = this.x[b];
      const z = this.z[b];
      const small = this.small[b];
      const radius = (small ? s.bombletRadius : s.blastRadius) * ctx.areaMul;
      const damage = small ? s.bombletDamage : s.damage;
      swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.damage(i, damage, x, z));
      ctx.effects?.blast(x, z, radius, small ? SPARK : FIRE);
      ctx.cues?.emit(small ? "fireballBlast" : "clusterBlast", x, z, radius);
      this.remove(b, ctx);
      if (small) continue;
      const reach = s.bombletReach * ctx.areaMul;
      for (let k = 0; k < s.bomblets; k++) {
        const a = this.turn + (k * Math.PI * 2) / s.bomblets;
        this.launch(x, z, Math.cos(a) * reach, Math.sin(a) * reach, 1, ctx);
      }
      this.turn += 0.7;
    }
  }

  private remove(b: number, ctx: Pick<CombatContext, "effects">): void {
    this.releaseOrb(b, ctx);
    const last = --this.count;
    this.x[b] = this.x[last];
    this.z[b] = this.z[last];
    this.dx[b] = this.dx[last];
    this.dz[b] = this.dz[last];
    this.left[b] = this.left[last];
    this.small[b] = this.small[last];
    this.orbs[b] = this.orbs[last];
    this.orbs[last] = null;
  }

  private releaseOrb(b: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[b];
    if (orb) ctx.effects?.releaseOrb(orb);
    this.orbs[b] = null;
  }
}

/**
 * 烈焰噴射: no more throwing: a cone of fire sprays at the nearest enemy, turning to follow it.
 * Burns everything in the cone several times a second. Close and constant.
 */
export class Flamethrower implements Weapon {
  readonly id = "fireball" as const;
  readonly form = "flamethrower" as const;
  level = 5;
  /** Where the flame points (radians, atan2(z, x)). */
  heading = 0;
  private tick = 0;
  private readonly one = new Int32Array(1);

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.fireball.flamethrower.stats;
    const { swarm, heroX, heroZ } = ctx;
    const length = s.length * ctx.areaMul;
    if (swarm.nearestAlive(heroX, heroZ, 1, length + 1, this.one) === 0) return;
    const t = this.one[0];
    this.heading = turnToward(
      this.heading,
      Math.atan2(swarm.z[t] - heroZ, swarm.x[t] - heroX),
      s.turnRate * dt,
    );
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick += s.tick * ctx.cooldownMul;
    const cos = Math.cos(this.heading);
    const sin = Math.sin(this.heading);
    const limit = Math.cos(s.halfAngle);
    swarm.forEachAliveInRadius(heroX, heroZ, length, (i) => {
      const ox = swarm.x[i] - heroX;
      const oz = swarm.z[i] - heroZ;
      const d = Math.hypot(ox, oz);
      // Enemies pressed against the hero count as in the cone, whichever side they are on.
      if (d > 0.8 && (ox * cos + oz * sin) / d < limit) return;
      swarm.damage(i, s.damage, heroX, heroZ);
    });
    for (const f of [0.35, 0.7]) {
      const x = heroX + cos * length * f;
      const z = heroZ + sin * length * f;
      ctx.effects?.blast(x, z, length * f * Math.tan(s.halfAngle), FIRE, 0.15);
    }
    ctx.cues?.emit("flamethrower", heroX, heroZ, length, this.heading);
  }

  clear(): void {
    this.tick = 0;
  }
}
