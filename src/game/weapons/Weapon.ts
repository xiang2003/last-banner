import type { FormId } from "../../content/evolutions";
import type { FusionId } from "../../content/fusions";
import type { WeaponId } from "../../content/upgrades";
import type { Effects } from "../../render/Effects";
import type { Cues } from "../cues";
import type { EnemySwarm } from "../EnemySwarm";
import type { Gems } from "../Gems";
import type { Hazards } from "../Hazards";

/** What a weapon may read and act on during a frame. */
export interface CombatContext {
  swarm: EnemySwarm;
  /** Optional so weapons can be tested without rendering. */
  effects?: Effects;
  /** Moments to feel (sounds, pixel effects); optional for the same reason. */
  cues?: Cues;
  heroX: number;
  heroZ: number;
  /** The shared clock (seconds). */
  now: number;
  /** Heal the hero (blood whirl, sanctuary); optional so weapons can be tested alone. */
  heal?: (amount: number) => void;
  /** Passive multipliers on every weapon's radius and cooldown. */
  areaMul: number;
  cooldownMul: number;
  /** 連發 (急速's awakening): chance that a weapon fires again at once instead of cooling down. */
  echoChance?: number;
  /** When a weapon last went off again at once (s). */
  echoedAt?: number;
  /** Where 連發 rolls (the run's seeded RNG); only read while `echoChance` > 0. */
  rng?: () => number;
  /** 多重施放: shots added to the weapon now firing (only MULTI_SHOT_WEAPONS get any). */
  extraShots?: number;
  /**
   * The experience gems on the field (晶石雷網's conductors, what 天降橫財 pays out); optional so weapons can
   * be tested alone.
   */
  gems?: Pick<Gems, "x" | "z" | "count"> & Partial<Pick<Gems, "drop">>;
  /** Enemy shots in the air, which some fused skills stop; optional for the same reason. */
  hazards?: Pick<Hazards, "takeShots">;
  /** 連珠: the weapon now firing goes off several times each time. */
  cadence?: Cadence;
  /** How often a weapon has gone off so far (counted by `nextCooldown`): the harpist's strings hear it. */
  casts?: number;
  /** 軍魂: how strong whoever casts now is, next to the hero (what heals the hero counts so much). */
  power?: number;
}

/** Where a weapon is in a burst of casts: `left` of `casts` to go, `gap` seconds apart. */
export interface Cadence {
  readonly casts: number;
  readonly gap: number;
  left: number;
}

/** How many shots a weapon with `count` in its stats fires now (多重施放 adds to it). */
export function shots(ctx: CombatContext, count: number): number {
  return count + (ctx.extraShots ?? 0);
}

/** How soon a 連發 echo follows the shot it repeats (seconds). */
const ECHO_DELAY = 0.1;

/**
 * The wait before a weapon's next shot: its cooldown times the passives, or (連發) almost none,
 * so the weapon goes off again at once.
 */
export function nextCooldown(ctx: CombatContext, base: number): number {
  ctx.casts = (ctx.casts ?? 0) + 1;
  const { cadence } = ctx;
  let spent = 0;
  if (cadence) {
    // (A weapon that is quick anyway hurries through its burst.)
    const gap = Math.min(cadence.gap, base * 0.1);
    if (--cadence.left > 0) return gap;
    cadence.left = cadence.casts;
    // The wait counts from the first of the burst: that takes none of its time.
    spent = gap * (cadence.casts - 1);
  }
  const chance = ctx.echoChance ?? 0;
  if (chance > 0 && (ctx.rng ?? Math.random)() < chance) {
    ctx.cues?.emit("echo", ctx.heroX, ctx.heroZ);
    ctx.echoedAt = ctx.now;
    return ECHO_DELAY;
  }
  return Math.max(base * ctx.cooldownMul - spent, spent / 2);
}

export interface Weapon {
  readonly id: WeaponId;
  /** The evolved form this weapon fights as; absent before evolving. */
  readonly form?: FormId;
  /** The fused skill this is (融合技); absent on every other weapon. */
  readonly fusion?: FusionId;
  /** 1-based; set by the loadout when the weapon is levelled up. */
  level: number;
  update(dt: number, ctx: CombatContext): void;
  /** Drop anything in flight (new run). */
  clear(ctx: Pick<CombatContext, "effects">): void;
}
