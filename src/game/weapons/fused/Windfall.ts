import { FUSIONS } from "../../../content/fusions";
import { biggest, densest } from "../evolved/targeting";
import { aims, blast, DiceTray } from "../FateDice";
import { nextCooldown, shots, type CombatContext, type Weapon } from "../Weapon";

const S = FUSIONS.windfall.stats;
/** Seconds between two dice of one shower. */
const PATTER = 0.07;
/** They come down at a slant: from this far to the left and behind (m). */
const SLANT = { x: 2, z: 1.2 };
/** The golden die of a win: so many times as big, from so high (m), and it falls this long after the wave. */
const CROWN = { size: 3.1, from: 15, wait: 0.25 };
/** The gems a win throws out lie between these distances from the hero (m). */
const STREWN = { from: 2.2, to: 4.6 };

/**
 * 天降橫財 (命運骰子＋多重施放): dice rain on the crowd, and every pip they show goes into the pot. When it
 * holds enough, it pays: a wave over everyone near, experience gems all about the hero, and one huge golden
 * die on the biggest enemy.
 */
export class Windfall implements Weapon {
  readonly id = "dice" as const;
  readonly fusion = "windfall" as const;
  level = 5;
  /** Pips saved up since the last win. */
  pot = 0;
  private readonly tray = new DiceTray();
  private timer = 0.4;

  update(dt: number, ctx: CombatContext): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      const at = aims(ctx, shots(ctx, S.count), S.range);
      if (at.length === 0) this.timer = 0;
      else {
        this.timer += nextCooldown(ctx, S.cooldown);
        at.forEach(({ x, z }, k) =>
          this.tray.toss(ctx, {
            x0: x - SLANT.x,
            z0: z - SLANT.z,
            x1: x,
            z1: z,
            pips: this.tray.roll(ctx),
            from: S.from,
            wait: k * PATTER,
            look: k % 2 ? "goldDie" : "die",
          }),
        );
      }
    }
    this.tray.update(dt, ctx, ({ x1, z1, pips, size }) => {
      if (size) {
        crush(ctx, x1, z1, pips);
        return;
      }
      blast(ctx, x1, z1, S.damage, S.radius, pips);
      this.pot += pips;
    });
    if (this.pot >= S.pot) this.pay(ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.tray.clear(ctx);
    this.pot = 0;
    this.timer = 0.4;
  }

  private pay(ctx: CombatContext): void {
    this.pot -= S.pot;
    const { swarm, heroX, heroZ, gems } = ctx;
    const wave = S.wave * ctx.areaMul;
    // (Chosen before the wave clears the ground: every win drops its die.)
    const big = biggest(swarm, heroX, heroZ, S.wave);
    const under = big >= 0 ? big : densest(swarm, heroX, heroZ, S.wave);
    const x = under >= 0 ? swarm.x[under] : heroX;
    const z = under >= 0 ? swarm.z[under] : heroZ;
    swarm.forEachAliveInRadius(heroX, heroZ, wave, (i) => swarm.damage(i, S.prize, heroX, heroZ));
    for (let k = 0; k < S.gems; k++) {
      const a = (k / S.gems) * Math.PI * 2;
      const d = k % 2 ? STREWN.to : STREWN.from;
      gems?.drop?.(heroX + Math.cos(a) * d, heroZ + Math.sin(a) * d, S.gemWorth);
    }
    ctx.cues?.emit("windfall", heroX, heroZ, wave);
    this.tray.toss(ctx, { x0: x, z0: z, x1: x, z1: z, pips: 6, look: "crownDie", ...CROWN });
  }
}

/** The golden die comes down on whoever is under it. */
function crush(ctx: CombatContext, x: number, z: number, pips: number): void {
  const { swarm } = ctx;
  const r = S.crownRadius * ctx.areaMul;
  swarm.forEachAliveInRadius(x, z, r, (i) => swarm.damage(i, S.crown, x, z));
  ctx.cues?.emit("colossalDie", x, z, r, pips);
}
