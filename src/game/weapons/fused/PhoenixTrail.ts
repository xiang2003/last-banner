import { FUSIONS } from "../../../content/fusions";
import { Trail } from "../FlameTrail";
import { biggest, densest } from "../evolved/targeting";
import type { CombatContext, Weapon } from "../Weapon";
import { inOutline, outlineArea } from "./outline";

const S = FUSIONS.phoenixTrail.stats;
/** The footprints are remembered every this many metres. */
const STEP = 0.7;
const MAX_STEPS = 72;
/** A loop is at least this many steps long and this wide (m²): turning on the spot is none. */
const MIN_STEPS = 11;
const MIN_AREA = 5;
/** Enemies this near the track count as enclosed. */
const MARGIN = 0.8;

/**
 * 鳳凰行跡 (烈焰足跡＋疾行): the hero leaves a wide trail of fire. Coming back to a stretch that still
 * burns closes the loop: everything inside goes up in flames, and a phoenix flies out of them at the
 * biggest enemy near, or into the thick of the crowd.
 */
export class PhoenixTrail implements Weapon {
  readonly id = "trail" as const;
  readonly fusion = "phoenixTrail" as const;
  level = 5;
  readonly trail = new Trail(72, "phoenixFlame", "phoenixLaid");
  private steps = 0;
  private readonly px = new Float32Array(MAX_STEPS);
  private readonly pz = new Float32Array(MAX_STEPS);
  private readonly at = new Float32Array(MAX_STEPS);
  /** The phoenix: where it is, where it flies, and how far it still goes (0: there is none). */
  private birdX = 0;
  private birdZ = 0;
  private dirX = 0;
  private dirZ = 0;
  private left = 0;

  update(dt: number, ctx: CombatContext): void {
    this.trail.update(dt, ctx, S);
    if (this.left > 0) this.soar(dt, ctx);
    const { px, pz, at } = this;
    const { heroX, heroZ, now } = ctx;
    const last = this.steps - 1;
    if (last >= 0 && Math.hypot(heroX - px[last], heroZ - pz[last]) < STEP) return;
    // What has burnt out no longer closes a loop.
    let gone = 0;
    while (gone < this.steps && at[gone] + S.duration < now) gone++;
    this.forget(Math.max(gone, this.steps - MAX_STEPS + 1));
    px[this.steps] = heroX;
    pz[this.steps] = heroZ;
    at[this.steps++] = now;
    // Stepping into the old fire closes the loop.
    const close = S.radius * ctx.areaMul;
    for (let from = 0; from <= this.steps - 1 - MIN_STEPS; from++) {
      if (Math.hypot(px[from] - heroX, pz[from] - heroZ) > close) continue;
      if (outlineArea(px, pz, from, this.steps - 1) < MIN_AREA) continue;
      this.blaze(from, ctx);
      break;
    }
  }

  clear(): void {
    this.trail.clear();
    this.steps = 0;
    this.left = 0;
  }

  private forget(n: number): void {
    if (n <= 0) return;
    for (const a of [this.px, this.pz, this.at]) a.copyWithin(0, n, this.steps);
    this.steps -= n;
  }

  /** Everything inside the footprints from `from` on goes up in flames; a new loop starts here. */
  private blaze(from: number, ctx: CombatContext): void {
    const { px, pz } = this;
    const { swarm } = ctx;
    const to = this.steps - 1;
    let x = 0;
    let z = 0;
    for (let k = from; k <= to; k++) {
      x += px[k];
      z += pz[k];
    }
    x /= to - from + 1;
    z /= to - from + 1;
    let far = 0;
    for (let k = from; k <= to; k++) far = Math.max(far, Math.hypot(px[k] - x, pz[k] - z));
    swarm.forEachAliveInRadius(x, z, far + MARGIN, (i) => {
      if (!inOutline(px, pz, from, to, swarm.x[i], swarm.z[i], MARGIN)) return;
      this.burn(i, S.loopDamage, x, z, ctx);
    });
    for (let k = from; k <= to; k += 2) {
      ctx.cues?.emit("phoenixFeather", px[k], pz[k], 1, Math.atan2(pz[k] - z, px[k] - x));
    }
    ctx.cues?.emit("phoenixLoop", x, z, Math.sqrt(outlineArea(px, pz, from, to) / Math.PI));
    this.forget(to);
    this.release(x, z, ctx);
  }

  /** The phoenix flies from (x, z) at the biggest enemy in reach, or else where most of them stand. */
  private release(x: number, z: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    const big = biggest(swarm, x, z, S.birdRange);
    const t = big >= 0 ? big : densest(swarm, x, z, S.birdRange);
    if (t < 0) return;
    const heading = Math.atan2(swarm.z[t] - z, swarm.x[t] - x);
    this.birdX = x;
    this.birdZ = z;
    this.dirX = Math.cos(heading);
    this.dirZ = Math.sin(heading);
    this.left = S.birdRange;
    ctx.cues?.emit("phoenixFlight", x, z, S.birdRange, heading);
  }

  /** The phoenix flies on and burns everyone its wings sweep over in this step. */
  private soar(dt: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    const { birdX, birdZ, dirX, dirZ } = this;
    const step = Math.min(S.birdSpeed * dt, this.left);
    const wing = S.wing * ctx.areaMul;
    swarm.forEachAliveInRadius(birdX, birdZ, wing + step, (i) => {
      const dx = swarm.x[i] - birdX;
      const dz = swarm.z[i] - birdZ;
      const ahead = dx * dirX + dz * dirZ;
      if (ahead <= 0 || ahead > step || Math.abs(dx * dirZ - dz * dirX) > wing) return;
      ctx.cues?.emit("phoenixFlame", swarm.x[i], swarm.z[i]);
      this.burn(i, S.birdDamage, birdX, birdZ, ctx);
    });
    this.birdX += dirX * step;
    this.birdZ += dirZ * step;
    this.left -= step;
  }

  private burn(i: number, damage: number, x: number, z: number, { swarm }: CombatContext): void {
    swarm.damage(i, damage * (swarm.kinds[swarm.kind[i]].raisable ? 1 : S.eliteMul), x, z);
  }
}
