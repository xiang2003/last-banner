import { FUSIONS } from "../../../content/fusions";
import { segmentDistance, toughest } from "../evolved/targeting";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";

const S = FUSIONS.gemStorm.stats;
const MAX_NODES = 16;
/** Two places the lightning visits are at least this far apart: a heap of gems is one conductor. */
const APART = 1.5;
/** With nobody near, look again this soon. */
const RETRY = 0.25;

/**
 * 晶石雷網 (連鎖閃電＋磁石): the experience gems on the ground are conductors. The lightning leaps from
 * the hero to a gem, from that gem to the next and on, through everyone between them (from enemy to
 * enemy where there are no gems), and the charge it has gathered strikes the toughest enemy near.
 */
export class GemStorm implements Weapon {
  readonly id = "chain" as const;
  readonly fusion = "gemStorm" as const;
  level = 5;
  private timer = 0.5;
  /** Where this bolt has been. */
  private nodes = 0;
  private readonly nx = new Float32Array(MAX_NODES);
  private readonly nz = new Float32Array(MAX_NODES);
  /** Per enemy slot: the last bolt that struck it (each strikes an enemy once). */
  private stamps = new Uint32Array(0);
  private stamp = 0;

  update(dt: number, ctx: CombatContext): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    const { swarm, heroX, heroZ } = ctx;
    if (!swarm.anyAliveInRadius(heroX, heroZ, S.range)) {
      this.timer = RETRY;
      return;
    }
    this.timer += nextCooldown(ctx, S.cooldown);
    if (this.stamps.length < swarm.x.length) this.stamps = new Uint32Array(swarm.x.length);
    this.stamp++;
    this.nodes = 1;
    this.nx[0] = heroX;
    this.nz[0] = heroZ;
    let gems = 0;
    while (this.nodes <= S.hops && this.nodes < MAX_NODES) {
      const reach = (this.nodes === 1 ? S.range : S.hop) * ctx.areaMul;
      if (this.leap(ctx.gems, reach)) gems++;
      else if (!this.leap(swarm, reach, (i) => swarm.isAlive(i) && !swarm.invulnerable[i])) break;
      this.strike(ctx);
    }
    this.discharge(gems, ctx);
  }

  clear(): void {
    this.timer = 0.5;
  }

  /** On to the nearest of `places` within `reach` that lies apart from everywhere it has been. */
  private leap(
    places: { x: Float32Array; z: Float32Array; count: number } | undefined,
    reach: number,
    usable?: (i: number) => boolean,
  ): boolean {
    if (!places) return false;
    const x = this.nx[this.nodes - 1];
    const z = this.nz[this.nodes - 1];
    let best = -1;
    let bestD = reach;
    for (let i = 0; i < places.count; i++) {
      const d = Math.hypot(places.x[i] - x, places.z[i] - z);
      if (d >= bestD || d < APART || (usable && !usable(i))) continue;
      if (this.visited(places.x[i], places.z[i])) continue;
      bestD = d;
      best = i;
    }
    if (best < 0) return false;
    this.nx[this.nodes] = places.x[best];
    this.nz[this.nodes++] = places.z[best];
    return true;
  }

  private visited(x: number, z: number): boolean {
    for (let n = 0; n < this.nodes; n++) if (Math.hypot(this.nx[n] - x, this.nz[n] - z) < APART) return true;
    return false;
  }

  /** The last leap strikes everyone near its line who has not been struck by this bolt yet. */
  private strike(ctx: CombatContext): void {
    const { swarm } = ctx;
    const [x1, z1] = [this.nx[this.nodes - 2], this.nz[this.nodes - 2]];
    const [x2, z2] = [this.nx[this.nodes - 1], this.nz[this.nodes - 1]];
    const long = Math.hypot(x2 - x1, z2 - z1);
    const width = S.width * ctx.areaMul;
    swarm.forEachAliveInRadius((x1 + x2) / 2, (z1 + z2) / 2, long / 2 + width, (i) => {
      if (this.stamps[i] === this.stamp) return;
      if (segmentDistance(swarm.x[i], swarm.z[i], x1, z1, x2, z2) > width) return;
      this.stamps[i] = this.stamp;
      swarm.damage(i, S.damage, swarm.x[i], swarm.z[i]);
    });
    ctx.cues?.emit("gemArc", x1, z1, long, Math.atan2(z2 - z1, x2 - x1));
  }

  private discharge(gems: number, ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    const t = toughest(swarm, heroX, heroZ, S.range);
    if (t < 0) return;
    const x = swarm.x[t];
    const z = swarm.z[t];
    const tough = !swarm.kinds[swarm.kind[t]].raisable;
    const damage = (S.charge + S.chargePerGem * gems) * (tough ? S.eliteMul : 1);
    swarm.forEachAliveInRadius(x, z, S.splash * ctx.areaMul, (i) =>
      swarm.damage(i, i === t ? damage : damage / 4, x, z),
    );
    ctx.cues?.emit("gemThunder", x, z, S.splash * ctx.areaMul, gems);
  }
}
