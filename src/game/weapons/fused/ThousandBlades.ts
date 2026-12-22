import { FUSIONS } from "../../../content/fusions";
import type { Shot } from "../../../render/vfx/Shots";
import { slashCone, slashCue, slashDirections } from "../GaleSlash";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";

const S = FUSIONS.thousandBlades.stats;
const COLOR = FUSIONS.thousandBlades.color;
/** Hanging and flying together: a flock may still be on its way home while the next one gathers. */
const MAX_BLADES = 28;
const HEIGHT = 1.1;
/** A blade this close to where it flies has got there. */
const CAUGHT = 0.7;
/** What a blade is doing. */
const HANGING = 0;
const TO_PREY = 1;
const HOMEWARD = 2;

/**
 * 千刃歸巢 (疾風連斬＋利刃): every critical slash leaves a blade hanging in the air behind the enemy it
 * struck. When enough hang there, or the first has waited long enough, they all fly at once: each back
 * through its enemy, then home to the hero, cutting whatever stands between.
 */
export class ThousandBlades implements Weapon {
  readonly id = "gale" as const;
  readonly fusion = "thousandBlades" as const;
  level = 5;
  count = 0;
  /** Blades hanging (the rest are on their way home). */
  hanging = 0;
  private timer = 0.3;
  /** When the blades that hang now fly home by themselves. */
  private homeAt = 0;
  private crits = 0;
  private readonly angles = new Float32Array(4);
  private readonly x = new Float32Array(MAX_BLADES);
  private readonly z = new Float32Array(MAX_BLADES);
  private readonly doing = new Uint8Array(MAX_BLADES);
  /** The enemy it was left behind (by uid: indices shift between frames). */
  private readonly prey = new Uint32Array(MAX_BLADES);
  private readonly orbs: (Shot | null)[] = Array.from({ length: MAX_BLADES }, () => null);

  update(dt: number, ctx: CombatContext): void {
    const { swarm, heroX, heroZ, now } = ctx;
    this.timer -= dt;
    if (this.timer <= 0) {
      const reach = S.reach * ctx.areaMul;
      const found = slashDirections(swarm, heroX, heroZ, S.slashes, reach, this.angles);
      this.timer = found > 0 ? this.timer + nextCooldown(ctx, S.cooldown) : 0;
      for (let k = 0; k < found; k++) {
        this.crits = swarm.crits;
        slashCone(swarm, heroX, heroZ, this.angles[k], reach, S.damage, (i) => {
          if (swarm.crits === this.crits) return;
          this.crits = swarm.crits;
          this.leave(i, ctx);
        });
        slashCue(ctx, heroX, heroZ, this.angles[k], reach);
      }
    }
    if (this.hanging >= S.blades || (this.hanging > 0 && now >= this.homeAt)) this.callHome(ctx);
    for (let k = this.count - 1; k >= 0; k--) if (this.doing[k] !== HANGING) this.fly(k, dt, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    for (let k = 0; k < this.count; k++) this.release(k, ctx);
    this.count = 0;
    this.hanging = 0;
    this.timer = 0.3;
  }

  /** Hang a blade (several for an elite or boss) in the air behind enemy `i`, seen from the hero. */
  private leave(i: number, ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    const n = swarm.kinds[swarm.kind[i]].raisable ? 1 : S.eliteBlades;
    const away = Math.atan2(swarm.z[i] - heroZ, swarm.x[i] - heroX);
    for (let b = 0; b < n && this.count < MAX_BLADES; b++) {
      const a = away + (b - (n - 1) / 2) * 0.5;
      const k = this.count++;
      this.x[k] = swarm.x[i] + Math.cos(a) * S.behind;
      this.z[k] = swarm.z[i] + Math.sin(a) * S.behind;
      this.doing[k] = HANGING;
      this.prey[k] = swarm.uid[i];
      if (this.hanging++ === 0) this.homeAt = ctx.now + S.patience;
      const orb = ctx.effects?.acquireShot("blade", COLOR) ?? null;
      this.orbs[k] = orb;
      orb?.position.set(this.x[k], HEIGHT, this.z[k]);
      // Hanging with its point down.
      orb?.rotation.set(Math.PI / 2, a, 0);
      ctx.cues?.emit("bladeHang", this.x[k], this.z[k], this.hanging);
    }
  }

  private callHome(ctx: CombatContext): void {
    for (let k = 0; k < this.count; k++) if (this.doing[k] === HANGING) this.doing[k] = TO_PREY;
    ctx.cues?.emit("bladesHome", ctx.heroX, ctx.heroZ, S.reach * ctx.areaMul, this.hanging);
    this.hanging = 0;
  }

  private fly(k: number, dt: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    const x = this.x[k];
    const z = this.z[k];
    // A prey that has fallen meanwhile is skipped.
    const prey = this.doing[k] === TO_PREY ? swarm.indexOf(this.prey[k]) : -1;
    if (prey < 0 || !swarm.isAlive(prey)) this.doing[k] = HOMEWARD;
    const hunting = this.doing[k] === TO_PREY;
    const tx = hunting ? swarm.x[prey] : ctx.heroX;
    const tz = hunting ? swarm.z[prey] : ctx.heroZ;
    const d = Math.hypot(tx - x, tz - z) || 1e-6;
    if (d <= CAUGHT && !hunting) {
      this.remove(k, ctx);
      return;
    }
    // It goes right through its prey, and turns home behind it.
    const step = S.homeSpeed * dt;
    if (hunting && d <= step) this.doing[k] = HOMEWARD;
    const ux = (tx - x) / d;
    const uz = (tz - z) / d;
    const width = S.homeWidth * ctx.areaMul;
    // Struck by the frame in which the blade passes: once for each blade, however long it takes.
    swarm.forEachAliveInRadius(x, z, width + step, (i) => {
      const dx = swarm.x[i] - x;
      const dz = swarm.z[i] - z;
      const along = dx * ux + dz * uz;
      if (along < 0 || along >= step) return;
      if (Math.abs(dx * uz - dz * ux) > width + swarm.kinds[swarm.kind[i]].radius * 0.5) return;
      swarm.damage(i, S.homeDamage, swarm.x[i], swarm.z[i]);
      ctx.cues?.emit("bladeHome", swarm.x[i], swarm.z[i], 0, Math.atan2(uz, ux));
    });
    this.x[k] += ux * step;
    this.z[k] += uz * step;
    const orb = this.orbs[k];
    orb?.position.set(this.x[k], HEIGHT, this.z[k]);
    // Lying flat, its point toward the hero.
    orb?.rotation.set(0, Math.atan2(ux, uz), 0);
  }

  private remove(k: number, ctx: CombatContext): void {
    this.release(k, ctx);
    const last = --this.count;
    this.x[k] = this.x[last];
    this.z[k] = this.z[last];
    this.doing[k] = this.doing[last];
    this.prey[k] = this.prey[last];
    this.orbs[k] = this.orbs[last];
    this.orbs[last] = null;
  }

  private release(k: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[k];
    if (orb) ctx.effects?.releaseShot(orb);
    this.orbs[k] = null;
  }
}
