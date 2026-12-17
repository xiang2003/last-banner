import { EVOLUTIONS } from "../../../content/evolutions";
import { nextCooldown, shots, type CombatContext, type Weapon } from "../Weapon";
import { toughest } from "./targeting";

const GOLD = 0xffe08a;
const WHITE = 0xfff4d0;
const RANGE = 10;
const MAX_MARKS = 8;
const RETRY = 0.3;

/**
 * 聖光十字: pillars as before, but each one lands as a cross: blades of light run out along both
 * axes and hit everything on them. Covers lines instead of spots.
 */
export class HolyCross implements Weapon {
  readonly id = "holy" as const;
  readonly form = "holyCross" as const;
  level = 5;
  private timer = 1;
  private readonly targets = new Int32Array(MAX_MARKS);
  private marks = 0;
  private readonly x = new Float32Array(MAX_MARKS);
  private readonly z = new Float32Array(MAX_MARKS);
  private readonly landAt = new Float32Array(MAX_MARKS);

  get pending(): number {
    return this.marks;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.holy.holyCross.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    const radius = s.radius * ctx.areaMul;
    const arm = s.arm * ctx.areaMul;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, s.cooldown);
      const found = swarm.nearestAlive(heroX, heroZ, shots(ctx, s.count), RANGE, this.targets);
      for (let k = 0; k < found && this.marks < MAX_MARKS; k++) {
        const m = this.marks++;
        this.x[m] = swarm.x[this.targets[k]];
        this.z[m] = swarm.z[this.targets[k]];
        this.landAt[m] = now + s.delay;
        ctx.effects?.ring(this.x[m], this.z[m], radius, GOLD, s.delay);
      }
    }
    for (let m = this.marks - 1; m >= 0; m--) {
      if (now < this.landAt[m]) continue;
      const x = this.x[m];
      const z = this.z[m];
      const half = s.width / 2;
      swarm.forEachAliveInRadius(x, z, arm + half, (i) => {
        const ox = Math.abs(swarm.x[i] - x);
        const oz = Math.abs(swarm.z[i] - z);
        const onCross = (ox <= half && oz <= arm) || (oz <= half && ox <= arm);
        if (onCross || Math.hypot(ox, oz) <= radius) swarm.damage(i, s.damage, x, z);
      });
      ctx.effects?.blast(x, z, radius, GOLD, 0.35);
      ctx.effects?.zap(x - arm, z, x + arm, z, WHITE, 0.3);
      ctx.effects?.zap(x, z - arm, x, z + arm, WHITE, 0.3);
      ctx.cues?.emit("holyStrike", x, z, radius);
      const last = --this.marks;
      this.x[m] = this.x[last];
      this.z[m] = this.z[last];
      this.landAt[m] = this.landAt[last];
    }
  }

  clear(): void {
    this.marks = 0;
    this.timer = 1;
  }
}

/**
 * 聖域: consecrates the ground under the hero. Standing in it heals; enemies that step in burn.
 * Defence you place, then fight beside.
 */
export class Sanctuary implements Weapon {
  readonly id = "holy" as const;
  readonly form = "sanctuary" as const;
  level = 5;
  private timer = 0.3;
  private zones = 0;
  private readonly zx: Float32Array;
  private readonly zz: Float32Array;
  private readonly until: Float32Array;
  private readonly next: Float32Array;

  constructor() {
    const cap = EVOLUTIONS.holy.sanctuary.stats.maxZones;
    this.zx = new Float32Array(cap);
    this.zz = new Float32Array(cap);
    this.until = new Float32Array(cap);
    this.next = new Float32Array(cap);
  }

  get active(): number {
    return this.zones;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.holy.sanctuary.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    const radius = s.radius * ctx.areaMul;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer += nextCooldown(ctx, s.cooldown);
      // Full: the oldest ground fades and the new one takes its place.
      const k = this.zones < s.maxZones ? this.zones++ : this.oldest();
      this.zx[k] = heroX;
      this.zz[k] = heroZ;
      this.until[k] = now + s.duration;
      this.next[k] = now;
      ctx.effects?.blast(heroX, heroZ, radius, GOLD, 0.5);
      ctx.cues?.emit("holyStrike", heroX, heroZ, radius);
    }
    let healed = false;
    for (let k = this.zones - 1; k >= 0; k--) {
      if (now >= this.until[k]) {
        const last = --this.zones;
        this.zx[k] = this.zx[last];
        this.zz[k] = this.zz[last];
        this.until[k] = this.until[last];
        this.next[k] = this.next[last];
        continue;
      }
      if (now < this.next[k]) continue;
      this.next[k] += s.tick;
      const x = this.zx[k];
      const z = this.zz[k];
      swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.damage(i, s.damage, x, z));
      ctx.effects?.ring(x, z, radius, GOLD, s.tick * 1.2);
      // Overlapping grounds heal once, not twice.
      if (!healed && Math.hypot(heroX - x, heroZ - z) <= radius) {
        healed = true;
        ctx.heal?.(s.heal);
        ctx.cues?.emit("heal", heroX, heroZ);
      }
    }
  }

  clear(): void {
    this.zones = 0;
    this.timer = 0.3;
  }

  private oldest(): number {
    let pick = 0;
    for (let k = 1; k < this.zones; k++) if (this.until[k] < this.until[pick]) pick = k;
    return pick;
  }
}

/**
 * 審判之錘: picks the toughest target in reach (elites and bosses first), locks on, and brings down a
 * hammer that hits it alone for enormous damage. The boss killer.
 */
export class JudgmentHammer implements Weapon {
  readonly id = "holy" as const;
  readonly form = "hammer" as const;
  level = 5;
  private timer = 0.8;
  /** The locked target (uid) and when the hammer lands; -1 when none is coming. */
  private target = -1;
  private landAt = 0;
  private lastX = 0;
  private lastZ = 0;

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.holy.hammer.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    this.timer -= dt;
    if (this.timer <= 0 && this.target < 0) {
      const t = toughest(swarm, heroX, heroZ, s.range);
      if (t < 0) this.timer = RETRY;
      else {
        this.timer += nextCooldown(ctx, s.cooldown);
        this.target = swarm.uid[t];
        this.landAt = now + s.delay;
        ctx.effects?.ring(swarm.x[t], swarm.z[t], 1.3, GOLD, s.delay);
      }
    }
    if (this.target < 0) return;
    // The hammer follows its mark until it lands; if the mark dies first it lands where it fell.
    const i = ctx.swarm.indexOf(this.target);
    const alive = i >= 0 && swarm.isAlive(i);
    if (alive) {
      this.lastX = swarm.x[i];
      this.lastZ = swarm.z[i];
    }
    if (now < this.landAt) return;
    const x = this.lastX;
    const z = this.lastZ;
    if (alive) swarm.damage(i, s.damage, heroX, heroZ);
    const splash = s.splash * ctx.areaMul;
    swarm.forEachAliveInRadius(x, z, splash, (k) => {
      if (k !== i) swarm.damage(k, s.splashDamage, x, z);
    });
    ctx.effects?.blast(x, z, splash, WHITE, 0.4);
    ctx.cues?.emit("hammer", x, z, splash);
    this.target = -1;
  }

  clear(): void {
    this.target = -1;
    this.timer = 0.8;
  }
}
