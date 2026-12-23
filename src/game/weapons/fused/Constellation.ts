import { FUSIONS } from "../../../content/fusions";
import type { Shot } from "../../../render/vfx/Shots";
import { biggest } from "../evolved/targeting";
import { nextCooldown, shots, type CombatContext, type Weapon } from "../Weapon";
import { inOutline } from "./outline";

const S = FUSIONS.constellation.stats;
const COLOR = FUSIONS.constellation.color;
const MAX_MISSILES = 24;
const MAX_STARS = 8;
/** How quickly a missile's heading swings toward its target (per second). */
const HOMING = 7;
const LIFETIME = 3;
const HIT_RADIUS = 1;
const HEIGHT = 1.1;
/** The stars hang higher than the missiles fly. */
const STAR_HEIGHT = 1.7;
/** Two stars are at least this far apart. */
const APART = 1.3;
/** Enemies this near a star count as inside the figure. */
const MARGIN = 1.2;
/** How often the lines between the stars are drawn anew (seconds). */
const LINES_EVERY = 0.4;

/**
 * 星座審判 (奧術飛彈＋聖光審判＋學識): a missile goes through the enemy it strikes and stays behind it as
 * a star. The stars join into a constellation; when the figure closes, judgement falls on everything
 * inside.
 */
export class Constellation implements Weapon {
  readonly id = "arcane" as const;
  readonly fusion = "constellation" as const;
  level = 5;
  /** Stars lit so far, and where. */
  stars = 0;
  readonly sx = new Float32Array(MAX_STARS);
  readonly sz = new Float32Array(MAX_STARS);
  private readonly lights: (Shot | null)[] = Array.from({ length: MAX_STARS }, () => null);
  /** On which side of an elite or boss the next star stands. */
  private round = 0;
  private fadeAt = 0;
  private lines = 0;
  private timer = 0.6;
  private readonly targets = new Int32Array(8);
  private readonly one = new Int32Array(1);
  /** Missiles in flight. */
  count = 0;
  private readonly x = new Float32Array(MAX_MISSILES);
  private readonly z = new Float32Array(MAX_MISSILES);
  private readonly vx = new Float32Array(MAX_MISSILES);
  private readonly vz = new Float32Array(MAX_MISSILES);
  private readonly life = new Float32Array(MAX_MISSILES);
  private readonly target = new Uint32Array(MAX_MISSILES);
  private readonly orbs: (Shot | null)[] = Array.from({ length: MAX_MISSILES }, () => null);

  update(dt: number, ctx: CombatContext): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, S.cooldown);
      this.volley(ctx);
    }
    for (let m = this.count - 1; m >= 0; m--) this.fly(m, dt, ctx);
    if (this.stars === 0) return;
    if (this.stars >= S.figure) this.judge(ctx);
    else if (ctx.now >= this.fadeAt) this.putOut(ctx);
    else this.draw(dt, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let m = 0; m < this.count; m++) this.release(this.orbs, m, ctx);
    this.count = 0;
    this.timer = 0.6;
    this.round = 0;
    this.putOut(ctx);
  }

  private volley(ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    const found = swarm.nearestAlive(heroX, heroZ, this.targets.length, S.range, this.targets);
    const big = biggest(swarm, heroX, heroZ, S.range);
    if (found === 0 && big < 0) return;
    const n = shots(ctx, S.count);
    for (let k = 0; k < n && this.count < MAX_MISSILES; k++) {
      const t = big >= 0 && k % 2 === 0 ? big : found > 0 ? this.targets[k % found] : big;
      // Out to all sides, then home in: the stars end up round the target, not in a row behind it.
      const a = Math.atan2(swarm.z[t] - heroZ, swarm.x[t] - heroX) + (k / n - 0.5) * 4.4;
      const m = this.count++;
      this.x[m] = heroX;
      this.z[m] = heroZ;
      this.vx[m] = Math.cos(a) * S.speed;
      this.vz[m] = Math.sin(a) * S.speed;
      this.life[m] = LIFETIME;
      this.target[m] = swarm.uid[t];
      this.orbs[m] = ctx.effects?.acquireShot("missile", COLOR) ?? null;
    }
  }

  private fly(m: number, dt: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    let t = swarm.indexOf(this.target[m]);
    if (t < 0 || !swarm.isAlive(t)) {
      t = swarm.nearestAlive(this.x[m], this.z[m], 1, S.range, this.one) > 0 ? this.one[0] : -1;
      if (t >= 0) this.target[m] = swarm.uid[t];
    }
    this.life[m] -= dt;
    if (t < 0 || this.life[m] <= 0) {
      this.release(this.orbs, m, ctx);
      this.drop(m);
      return;
    }
    const dx = swarm.x[t] - this.x[m];
    const dz = swarm.z[t] - this.z[m];
    const d = Math.hypot(dx, dz) || 1;
    const turn = 1 - Math.exp(-dt * HOMING);
    this.vx[m] += ((dx / d) * S.speed - this.vx[m]) * turn;
    this.vz[m] += ((dz / d) * S.speed - this.vz[m]) * turn;
    this.x[m] += this.vx[m] * dt;
    this.z[m] += this.vz[m] * dt;
    this.orbs[m]?.position.set(this.x[m], HEIGHT, this.z[m]);
    if (Math.hypot(swarm.x[t] - this.x[m], swarm.z[t] - this.z[m]) > HIT_RADIUS) return;
    swarm.damage(t, S.damage, this.x[m], this.z[m]);
    ctx.cues?.emit("arcaneHit", this.x[m], this.z[m]);
    // Behind the enemy struck; round an elite or a boss, so that the figure closes about it.
    let side = Math.atan2(this.vz[m], this.vx[m]);
    if (!swarm.kinds[swarm.kind[t]].raisable) side = this.round += (Math.PI * 2) / S.figure;
    const lit = this.light(
      swarm.x[t] + Math.cos(side) * S.beyond,
      swarm.z[t] + Math.sin(side) * S.beyond,
      this.orbs[m],
      ctx,
    );
    if (lit) this.orbs[m] = null;
    else this.release(this.orbs, m, ctx);
    this.drop(m);
  }

  /** A star at (x, z), if none is near: `orb` stays there as its light. Returns whether it was lit. */
  private light(x: number, z: number, orb: Shot | null, ctx: CombatContext): boolean {
    if (this.stars >= Math.min(S.figure, MAX_STARS)) return false;
    for (let s = 0; s < this.stars; s++) {
      if (Math.hypot(this.sx[s] - x, this.sz[s] - z) < APART) return false;
    }
    const s = this.stars++;
    this.sx[s] = x;
    this.sz[s] = z;
    this.lights[s] = orb;
    orb?.position.set(x, STAR_HEIGHT, z);
    this.fadeAt = ctx.now + S.fade;
    this.lines = 0;
    ctx.cues?.emit("starLit", x, z, this.stars);
    return true;
  }

  /** Lines from each star to the next. */
  private draw(dt: number, ctx: CombatContext): void {
    this.lines -= dt;
    if (this.lines > 0) return;
    this.lines = LINES_EVERY;
    for (let s = 1; s < this.stars; s++) this.line(s - 1, s, ctx);
  }

  private line(a: number, b: number, ctx: CombatContext): void {
    const dx = this.sx[b] - this.sx[a];
    const dz = this.sz[b] - this.sz[a];
    ctx.cues?.emit("starLine", this.sx[a], this.sz[a], Math.hypot(dx, dz), Math.atan2(dz, dx));
  }

  /** The figure closes: its stars in the order they stand round their middle, judgement inside. */
  private judge(ctx: CombatContext): void {
    const { swarm } = ctx;
    const { sx, sz, stars } = this;
    let x = 0;
    let z = 0;
    for (let s = 0; s < stars; s++) {
      x += sx[s] / stars;
      z += sz[s] / stars;
    }
    this.sortAround(x, z);
    let far = 0;
    for (let s = 0; s < stars; s++) far = Math.max(far, Math.hypot(sx[s] - x, sz[s] - z));
    swarm.forEachAliveInRadius(x, z, far + MARGIN, (i) => {
      if (!inOutline(sx, sz, 0, stars - 1, swarm.x[i], swarm.z[i], MARGIN)) return;
      swarm.damage(i, S.judgement * (swarm.kinds[swarm.kind[i]].raisable ? 1 : S.eliteMul), x, z);
    });
    for (let s = 0; s < stars; s++) {
      this.line(s, (s + 1) % stars, ctx);
      ctx.cues?.emit("starFall", sx[s], sz[s]);
    }
    ctx.cues?.emit("starJudgement", x, z, far);
    this.putOut(ctx);
  }

  /** Insertion sort of the stars by their angle round (x, z). */
  private sortAround(x: number, z: number): void {
    const { sx, sz } = this;
    const angle = (s: number) => Math.atan2(sz[s] - z, sx[s] - x);
    for (let a = 1; a < this.stars; a++) {
      for (let b = a; b > 0 && angle(b) < angle(b - 1); b--) {
        [sx[b], sx[b - 1]] = [sx[b - 1], sx[b]];
        [sz[b], sz[b - 1]] = [sz[b - 1], sz[b]];
      }
    }
  }

  private putOut(ctx: Pick<CombatContext, "effects">): void {
    for (let s = 0; s < this.stars; s++) this.release(this.lights, s, ctx);
    this.stars = 0;
  }

  private drop(m: number): void {
    const last = --this.count;
    for (const a of [this.x, this.z, this.vx, this.vz, this.life, this.target]) a[m] = a[last];
    this.orbs[m] = this.orbs[last];
    this.orbs[last] = null;
  }

  private release(from: (Shot | null)[], k: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = from[k];
    if (orb) ctx.effects?.releaseShot(orb);
    from[k] = null;
  }
}
