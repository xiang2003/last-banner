import type { FormId } from "../../content/evolutions";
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
  /** Heal the hero (blood whirl, sanctuary); optional so weapons can be tested alone. */
  heal?: (amount: number) => void;
  /** Passive multipliers on every weapon's radius and cooldown. */
  areaMul: number;
  cooldownMul: number;
}

export interface Weapon {
  readonly id: WeaponId;
  /** The evolved form this weapon fights as; absent before evolving. */
  readonly form?: FormId;
  /** 1-based; set by the loadout when the weapon is levelled up. */
  level: number;
  update(dt: number, ctx: CombatContext): void;
  /** Drop anything in flight (new run). */
  clear(ctx: Pick<CombatContext, "effects">): void;
}
