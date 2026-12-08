/**
 * Meta progression between runs: war merit (戰功) buys permanent armory upgrades and one-time
 * unlocks at the camp. Every bonus is small and capped (about +20% on any stat) so the camp never
 * outweighs the choices made inside a run.
 */

/** What the camp hands to the next run. Multipliers (`…Mul`) start at 1, counts at 0. */
export interface RunBoosts {
  heroHpMul: number;
  pickupMul: number;
  soldierHpMul: number;
  /** Fallen soldiers' respawn time multiplier (lower is sooner). */
  respawnMul: number;
  /** Rerolls of a draft's cards per run. */
  rerolls: number;
  /** Banishes per run: a banished card never shows again this run. */
  banishes: number;
  /** Extra soldiers on every recruit draft. */
  recruitChoices: number;
}

export const NO_BOOSTS: RunBoosts = {
  heroHpMul: 1,
  pickupMul: 1,
  soldierHpMul: 1,
  respawnMul: 1,
  rerolls: 0,
  banishes: 0,
  recruitChoices: 0,
};

/** How a run earns merit. A loss still pays for the time and kills it got (about half a win). */
export const MERIT = {
  perMinute: 8,
  /** Merit per this many kills. */
  killsPerMerit: 40,
  /** Each elite (bone golem, necromancer) slain. */
  elite: 4,
  /** Each boss slain (death knight, lich king). */
  boss: 20,
  /** Clearing the stage. */
  victory: 40,
  /** Clearing the stage for the first time. */
  firstVictory: 100,
} as const;

/** What a save knows, for unlock conditions. */
export interface ProgressFacts {
  wins: number;
  unlocked: ReadonlySet<UnlockId>;
}

interface ArmoryDef {
  name: string;
  /** What one level of it does, for the camp. */
  describe: (level: number) => string;
  /** Merit for each level, in order; the length is the max level. */
  costs: readonly number[];
  /** This line only opens after an unlock. */
  needs?: UnlockId;
  apply: (boosts: RunBoosts, level: number) => void;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export const ARMORY = {
  vigor: {
    name: "體魄",
    describe: (l: number) => `英雄生命 +${pct(0.05 * l)}`,
    costs: [40, 90, 150, 230],
    apply: (b: RunBoosts, l: number) => (b.heroHpMul *= 1 + 0.05 * l),
  },
  lodestone: {
    name: "磁石",
    describe: (l: number) => `拾取範圍 +${pct(0.1 * l)}`,
    costs: [30, 70, 120],
    apply: (b: RunBoosts, l: number) => (b.pickupMul *= 1 + 0.1 * l),
  },
  muster: {
    name: "軍容",
    describe: (l: number) => `兵種生命 +${pct(0.05 * l)}`,
    costs: [40, 90, 150, 230],
    apply: (b: RunBoosts, l: number) => (b.soldierHpMul *= 1 + 0.05 * l),
  },
  medics: {
    name: "醫護營",
    describe: (l: number) => `兵種復活冷卻 −${pct(0.08 * l)}`,
    costs: [50, 110, 180],
    apply: (b: RunBoosts, l: number) => (b.respawnMul *= 1 - 0.08 * l),
  },
  supply: {
    name: "補給官",
    describe: (l: number) => `每局重抽 +${l} 次`,
    costs: [80, 160, 260],
    needs: "reroll",
    apply: (b: RunBoosts, l: number) => (b.rerolls += l),
  },
  herald: {
    name: "傳令官",
    describe: () => "招募關多 1 名兵種可選",
    costs: [200],
    apply: (b: RunBoosts, l: number) => (b.recruitChoices += l),
  },
} as const satisfies Record<string, ArmoryDef>;

export type ArmoryId = keyof typeof ARMORY;
export const ARMORY_IDS = Object.keys(ARMORY) as ArmoryId[];

interface UnlockDef {
  name: string;
  text: string;
  cost: number;
  /** Shown while the condition is unmet. */
  condition?: { text: string; met: (facts: ProgressFacts) => boolean };
  apply: (boosts: RunBoosts) => void;
}

/**
 * One-time purchases. New heroes, stages and modes join this list as they arrive; for now it
 * holds the draft tools.
 */
export const UNLOCKS = {
  reroll: {
    name: "重抽令",
    text: "每局可重抽 2 次升級或招募卡",
    cost: 100,
    apply: (b: RunBoosts) => (b.rerolls += 2),
  },
  banish: {
    name: "放逐令",
    text: "每局可放逐 2 張卡：本局不再出現",
    cost: 150,
    condition: { text: "需要：擊敗巫妖王一次", met: (f: ProgressFacts) => f.wins > 0 },
    apply: (b: RunBoosts) => (b.banishes += 2),
  },
} as const satisfies Record<string, UnlockDef>;

export type UnlockId = keyof typeof UNLOCKS;
export const UNLOCK_IDS = Object.keys(UNLOCKS) as UnlockId[];

export function armoryDef(id: ArmoryId): ArmoryDef {
  return ARMORY[id];
}

export function unlockDef(id: UnlockId): UnlockDef {
  return UNLOCKS[id];
}

/** The boosts a set of armory levels and unlocks gives. */
export function boostsFor(
  armory: Readonly<Partial<Record<ArmoryId, number>>>,
  unlocked: ReadonlySet<UnlockId>,
): RunBoosts {
  const b: RunBoosts = { ...NO_BOOSTS };
  for (const id of UNLOCK_IDS) if (unlocked.has(id)) unlockDef(id).apply(b);
  for (const id of ARMORY_IDS) {
    const def = armoryDef(id);
    if (def.needs && !unlocked.has(def.needs)) continue;
    const level = Math.min(armory[id] ?? 0, def.costs.length);
    if (level > 0) def.apply(b, level);
  }
  return b;
}
