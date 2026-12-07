import type { WeaponId } from "../../content/upgrades";
import type { Effects } from "../../render/Effects";
import type { Cues } from "../cues";
import type { EnemySwarm } from "../EnemySwarm";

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
  /** Passive multipliers on every weapon's radius and cooldown. */
  areaMul: number;
  cooldownMul: number;
}

export interface Weapon {
  readonly id: WeaponId;
  /** 1-based; set by the loadout when the weapon is levelled up. */
  level: number;
  update(dt: number, ctx: CombatContext): void;
  /** Drop anything in flight (new run). */
  clear(ctx: Pick<CombatContext, "effects">): void;
}
