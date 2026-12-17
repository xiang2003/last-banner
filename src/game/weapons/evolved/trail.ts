import { EVOLUTIONS } from "../../../content/evolutions";
import { FIRE_COLOR, Trail } from "../FlameTrail";
import type { CombatContext, Weapon } from "../Weapon";
import { biggest } from "./targeting";

const PILLAR_COLOR = 0xffb040;
const MAX_METEORS = 4;

/**
 * 火龍捲: the trail as before, and every so often a pillar of fire bursts from the newest patch
 * that has enemies on it.
 */
export class Firestorm implements Weapon {
  readonly id = "trail" as const;
  readonly form = "firestorm" as const;
  level = 5;
  readonly trail = new Trail(40);
  private pillarTimer = 0.5;

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.trail.firestorm.stats;
    this.trail.update(dt, ctx, s);
    this.pillarTimer -= dt;
    if (this.pillarTimer > 0) return;
    const { swarm } = ctx;
    const zones = this.trail.zones;
    // Newest first: the fire nearest the hero, where the chase is.
    let k = zones.count - 1;
    while (k >= 0 && !swarm.anyAliveInRadius(zones.x[k], zones.z[k], zones.radius[k])) k--;
    if (k < 0) return;
    this.pillarTimer = s.pillarEvery * ctx.cooldownMul;
    const x = zones.x[k];
    const z = zones.z[k];
    const radius = s.pillarRadius * ctx.areaMul;
    swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.damage(i, s.pillarDamage, x, z));
    ctx.effects?.blast(x, z, radius, PILLAR_COLOR, 0.4);
    ctx.cues?.emit("firestorm", x, z, radius);
  }

  clear(): void {
    this.trail.clear();
    this.pillarTimer = 0.5;
  }
}

/** 焦土: wider fire that burns for long and ticks faster. */
export class Scorched implements Weapon {
  readonly id = "trail" as const;
  readonly form = "scorched" as const;
  level = 5;
  readonly trail = new Trail(48, "scorch");

  update(dt: number, ctx: CombatContext): void {
    this.trail.update(dt, ctx, EVOLUTIONS.trail.scorched.stats);
  }

  clear(): void {
    this.trail.clear();
  }
}

/**
 * 流星步: the trail as before, and every few metres walked a meteor is called down on the nearest
 * elite or boss (else the nearest enemy), marked on the ground before it lands.
 */
export class MeteorStep implements Weapon {
  readonly id = "trail" as const;
  readonly form = "meteorStep" as const;
  level = 5;
  readonly trail = new Trail(40);
  private nextAt = 0;
  private readonly one = new Int32Array(1);
  private meteors = 0;
  private readonly mx = new Float32Array(MAX_METEORS);
  private readonly mz = new Float32Array(MAX_METEORS);
  private readonly landAt = new Float32Array(MAX_METEORS);

  /** Meteors marked but not landed (for tests). */
  get pending(): number {
    return this.meteors;
  }

  update(dt: number, ctx: CombatContext): void {
    const s = EVOLUTIONS.trail.meteorStep.stats;
    const { swarm, heroX, heroZ, now } = ctx;
    this.trail.update(dt, ctx, s);
    const radius = s.meteorRadius * ctx.areaMul;
    if (this.nextAt === 0) this.nextAt = this.trail.walked + s.every;
    if (this.trail.walked >= this.nextAt && this.meteors < MAX_METEORS) {
      // An elite or boss in range draws the meteor; otherwise the nearest enemy does.
      const big = biggest(swarm, heroX, heroZ, s.range);
      if (big >= 0) this.one[0] = big;
      if (big >= 0 || swarm.nearestAlive(heroX, heroZ, 1, s.range, this.one) > 0) {
        this.nextAt = this.trail.walked + s.every;
        const m = this.meteors++;
        this.mx[m] = swarm.x[this.one[0]];
        this.mz[m] = swarm.z[this.one[0]];
        this.landAt[m] = now + s.delay;
        ctx.effects?.ring(this.mx[m], this.mz[m], radius, FIRE_COLOR, s.delay);
      }
    }
    for (let m = this.meteors - 1; m >= 0; m--) {
      if (now < this.landAt[m]) continue;
      const x = this.mx[m];
      const z = this.mz[m];
      swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.damage(i, s.meteorDamage, x, z));
      ctx.effects?.blast(x, z, radius, FIRE_COLOR, 0.45);
      ctx.cues?.emit("shootingStar", x, z, radius);
      const last = --this.meteors;
      this.mx[m] = this.mx[last];
      this.mz[m] = this.mz[last];
      this.landAt[m] = this.landAt[last];
    }
  }

  clear(): void {
    this.trail.clear();
    this.nextAt = 0;
    this.meteors = 0;
  }
}
