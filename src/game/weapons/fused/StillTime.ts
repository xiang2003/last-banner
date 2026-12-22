import { FUSIONS } from "../../../content/fusions";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";

const S = FUSIONS.stillTime.stats;
/** Enemies one stop can hold. */
const MAX_HELD = 256;
/** The hand goes round once in this many ticks while time stands still. */
const TICKS = 8;

/**
 * 時停霜域 (冰霜新星＋急速): every few novas time stands still around the hero. The crowd and its shots
 * freeze where they are (bosses only slow down); the life they lose meanwhile, from any hand, bursts out
 * of them once more when time moves on.
 */
export class StillTime implements Weapon {
  readonly id = "frost" as const;
  readonly fusion = "stillTime" as const;
  level = 5;
  /** Novas since time last stood still. */
  novas = 0;
  /** While time stands still: when it moves on (0 otherwise). */
  until = 0;
  private timer = 0.6;
  private x = 0;
  private z = 0;
  private held = 0;
  /** Ticks of the clock's hand while time stands still, and when the next one is due. */
  private ticks = 0;
  private tickAt = 0;
  private readonly uid = new Uint32Array(MAX_HELD);
  private readonly hp = new Float32Array(MAX_HELD);

  update(dt: number, ctx: CombatContext): void {
    if (this.until > 0) {
      // Nothing flies in here: shots shatter at the edge.
      ctx.hazards?.takeShots(this.x, this.z, S.stillRadius * ctx.areaMul, (x, z) =>
        ctx.cues?.emit("shotFrozen", x, z),
      );
      if (ctx.now >= this.tickAt && this.ticks < TICKS) {
        // From the top of the screen on, clockwise.
        const angle = (this.ticks++ / TICKS) * Math.PI * 2 - Math.PI / 2;
        this.tickAt += S.still / TICKS;
        ctx.cues?.emit("timeTick", this.x, this.z, S.stillRadius * ctx.areaMul, angle);
      }
      if (ctx.now >= this.until) this.release(ctx);
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer += nextCooldown(ctx, S.cooldown);
    this.nova(ctx);
  }

  clear(): void {
    this.timer = 0.6;
    this.novas = 0;
    this.until = 0;
    this.held = 0;
  }

  private nova(ctx: CombatContext): void {
    const { swarm, heroX, heroZ, now } = ctx;
    const radius = S.radius * ctx.areaMul;
    if (this.until === 0 && ++this.novas >= S.every) this.stop(ctx);
    swarm.forEachAliveInRadius(heroX, heroZ, radius, (i) => {
      swarm.damage(i, S.damage, heroX, heroZ);
      swarm.chill(i, now + S.chill);
    });
    ctx.cues?.emit("stillNova", heroX, heroZ, radius);
  }

  /** Time stands still: remember everyone inside and how much life each has. */
  private stop(ctx: CombatContext): void {
    const { swarm, heroX, heroZ, now } = ctx;
    this.novas = 0;
    this.until = now + S.still;
    this.ticks = 0;
    this.tickAt = now;
    this.x = heroX;
    this.z = heroZ;
    this.held = 0;
    const radius = S.stillRadius * ctx.areaMul;
    swarm.forEachAliveInRadius(heroX, heroZ, radius, (i) => {
      swarm.root(i, this.until);
      swarm.chill(i, this.until);
      if (this.held >= MAX_HELD) return;
      this.uid[this.held] = swarm.uid[i];
      this.hp[this.held++] = swarm.hp[i];
    });
    ctx.cues?.emit("timeStop", heroX, heroZ, radius, S.still);
  }

  /** Time moves on: whoever was held pays once more for what it lost meanwhile. */
  private release(ctx: CombatContext): void {
    const { swarm } = ctx;
    this.until = 0;
    const mul = swarm.damageMul || 1;
    for (let h = 0; h < this.held; h++) {
      const i = swarm.indexOf(this.uid[h]);
      if (i < 0 || !swarm.isAlive(i)) continue;
      const lost = Math.max(0, this.hp[h] - swarm.hp[i]);
      const burst = S.burst * (swarm.kinds[swarm.kind[i]].raisable ? 1 : S.eliteMul);
      ctx.cues?.emit("timeBurst", swarm.x[i], swarm.z[i], 1, lost);
      // `lost` is life really taken: the hero's multiplier must not count on it twice.
      swarm.damage(i, burst + (lost * S.echo) / mul, swarm.x[i], swarm.z[i]);
    }
    this.held = 0;
    ctx.cues?.emit("timeFlow", this.x, this.z, S.stillRadius * ctx.areaMul);
  }
}
