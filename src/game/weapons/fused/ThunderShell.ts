import { FUSIONS } from "../../../content/fusions";
import type { Shot } from "../../../render/vfx/Shots";
import type { EnemySwarm } from "../../EnemySwarm";
import { biggest, densest } from "../evolved/targeting";
import { nextCooldown, type CombatContext, type Weapon } from "../Weapon";

const S = FUSIONS.thunderShell.stats;
const COLOR = 0xffa03c;
const MAX_SHELLS = 6;
/** With nobody in range, look again this soon (s). */
const RETRY = 0.3;
/** How high it flies when it is thrown and when it leaps on, and where its middle is on the ground (m). */
const THROWN = 3.2;
const LEAPS = 1.9;
const LIES = 0.3;
/** It looks for the next ones so many ways round it, and counts them this near (m). */
const WAYS = 10;
const ABOUT = 2.2;

let counted = 0;
const countOne = (): void => {
  counted++;
};
function crowdAt(swarm: EnemySwarm, x: number, z: number): number {
  counted = 0;
  swarm.forEachAliveInRadius(x, z, ABOUT, countOne);
  return counted;
}

/**
 * 震天雷 (火球投擲＋鐵甲): a shell of iron full of powder. It bursts where it comes down and leaps on to where
 * the next ones stand, each burst harder and wider than the one before; whenever one fells somebody it has
 * another in it. At the last the iron itself flies to pieces.
 */
export class ThunderShell implements Weapon {
  readonly id = "fireball" as const;
  readonly fusion = "thunderShell" as const;
  level = 5;
  /** Shells on their way. */
  count = 0;
  private timer = 0.6;
  /** This leap: from where to where, since when, and how long it takes (s). */
  private readonly x = new Float32Array(MAX_SHELLS);
  private readonly z = new Float32Array(MAX_SHELLS);
  private readonly tx = new Float32Array(MAX_SHELLS);
  private readonly tz = new Float32Array(MAX_SHELLS);
  private readonly up = new Float32Array(MAX_SHELLS);
  private readonly takes = new Float32Array(MAX_SHELLS);
  /** How often it has gone off, how often it still will for certain, and what it may still earn. */
  private readonly bursts = new Uint8Array(MAX_SHELLS);
  private readonly left = new Uint8Array(MAX_SHELLS);
  private readonly earns = new Uint8Array(MAX_SHELLS);
  private readonly columns = [
    this.x,
    this.z,
    this.tx,
    this.tz,
    this.up,
    this.takes,
    this.bursts,
    this.left,
    this.earns,
  ];
  private readonly orbs: (Shot | null)[] = Array.from({ length: MAX_SHELLS }, () => null);

  update(dt: number, ctx: CombatContext): void {
    this.timer -= dt;
    if (this.timer <= 0) this.toss(ctx);
    for (let k = this.count - 1; k >= 0; k--) this.fly(k, dt, ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    while (this.count > 0) this.remove(this.count - 1, ctx);
    this.timer = 0.6;
  }

  private toss(ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    const big = biggest(swarm, heroX, heroZ, S.range);
    const at = big >= 0 ? big : densest(swarm, heroX, heroZ, S.range);
    if (at < 0 || this.count >= MAX_SHELLS) {
      this.timer = RETRY;
      return;
    }
    this.timer += nextCooldown(ctx, S.cooldown);
    const k = this.count++;
    this.bursts[k] = 0;
    // (多重施放: one more burst for every shot more.)
    this.left[k] = S.sure + (ctx.extraShots ?? 0);
    this.earns[k] = S.more;
    this.orbs[k] = ctx.effects?.acquireShot("shell", COLOR) ?? null;
    this.leap(k, heroX, heroZ, swarm.x[at], swarm.z[at], S.flight);
  }

  private leap(k: number, x: number, z: number, tx: number, tz: number, takes: number): void {
    this.x[k] = x;
    this.z[k] = z;
    this.tx[k] = tx;
    this.tz[k] = tz;
    this.up[k] = 0;
    this.takes[k] = takes;
  }

  private fly(k: number, dt: number, ctx: CombatContext): void {
    this.up[k] += dt;
    const f = Math.min(1, this.up[k] / this.takes[k]);
    const high = this.bursts[k] === 0 ? THROWN : LEAPS;
    const x = this.x[k] + (this.tx[k] - this.x[k]) * f;
    const z = this.z[k] + (this.tz[k] - this.z[k]) * f;
    this.orbs[k]?.position.set(x, LIES + 4 * f * (1 - f) * high, z);
    if (f >= 1) this.burst(k, ctx);
  }

  private burst(k: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    const x = this.tx[k];
    const z = this.tz[k];
    const grown = Math.min(S.steps, this.bursts[k]);
    const reach = S.radius * S.wider ** grown * ctx.areaMul;
    const amount = S.damage * S.harder ** grown;
    let fell = false;
    swarm.forEachAliveInRadius(x, z, reach, (i) => {
      if (swarm.damage(i, swarm.common(i) ? amount : amount * S.eliteMul, x, z)) fell = true;
    });
    ctx.cues?.emit("shellBlast", x, z, reach, ++this.bursts[k]);
    if (fell && this.earns[k] > 0) this.earns[k]--;
    else this.left[k]--;
    if (this.left[k] === 0) {
      this.breaks(x, z, reach + S.shardReach * ctx.areaMul, ctx);
      this.remove(k, ctx);
      return;
    }
    const way = Math.atan2(z - this.z[k], x - this.x[k]);
    const big = biggest(swarm, x, z, S.leap);
    if (big >= 0) this.leap(k, x, z, swarm.x[big], swarm.z[big], S.hop);
    else this.leapOn(k, x, z, way, swarm);
  }

  /** On to where most of them stand, straight on rather than back; with nobody about, up and down on the spot. */
  private leapOn(k: number, x: number, z: number, way: number, swarm: EnemySwarm): void {
    let most = 0;
    let tx = x;
    let tz = z;
    for (let w = 0; w < WAYS; w++) {
      const a = way + (w / WAYS) * Math.PI * 2;
      const px = x + Math.cos(a) * S.leap;
      const pz = z + Math.sin(a) * S.leap;
      const n = crowdAt(swarm, px, pz) * (1 + 0.25 * Math.cos(a - way));
      if (n <= most) continue;
      most = n;
      tx = px;
      tz = pz;
    }
    this.leap(k, x, z, tx, tz, S.hop);
  }

  /** The iron flies about: everybody it reaches is hit once. */
  private breaks(x: number, z: number, reach: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    swarm.forEachAliveInRadius(x, z, reach, (i) =>
      swarm.damage(i, swarm.common(i) ? S.shard : S.shard * S.eliteMul, x, z),
    );
    ctx.cues?.emit("shellBreak", x, z, reach);
  }

  private remove(k: number, ctx: Pick<CombatContext, "effects">): void {
    const orb = this.orbs[k];
    if (orb) ctx.effects?.releaseShot(orb);
    const last = --this.count;
    for (const column of this.columns) column[k] = column[last];
    this.orbs[k] = this.orbs[last];
    this.orbs[last] = null;
  }
}
