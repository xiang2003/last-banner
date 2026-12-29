import type { UnlockId } from "./armory";

/**
 * 倍速: how fast a battle may be played, slowest first, and what the camp sells to open it. The rules, the
 * records and the rewards are the same at any speed: only the player has less time to look.
 */
export const SPEEDS: readonly { rate: number; unlock?: UnlockId }[] = [
  { rate: 1 },
  { rate: 1.5, unlock: "hurry" },
  { rate: 2, unlock: "gallop" },
];
