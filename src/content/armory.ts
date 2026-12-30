/**
 * Meta progression between runs: war merit (戰功) buys permanent armory upgrades and one-time
 * unlocks at the camp. Every bonus is small per level; the caps (about +40% on any stat) are for a
 * camp grown over many runs, which the abyss is tuned against, and still never outweigh the choices
 * made inside a run.
 */

import { FACTIONS, SOLDIERS, type FactionId, type SoldierDef, type SoldierId } from "./army";
import { readyIds } from "./coming";
import type { WornGear } from "./gear";
import type { Steed } from "./stable";
import type { StageId } from "./stages";
import { commonWeapons, opensAfter, type WeaponId } from "./upgrades";

/** What the camp hands to the next run. Multipliers (`…Mul`) start at 1, counts at 0. */
export interface RunBoosts {
  heroHpMul: number;
  pickupMul: number;
  soldierHpMul: number;
  soldierDamageMul: number;
  /** Fallen soldiers' respawn time multiplier (lower is sooner). */
  respawnMul: number;
  /** Rerolls of a draft's cards per run. */
  rerolls: number;
  /** Banishes per run: a banished card never shows again this run. */
  banishes: number;
  /** Extra soldiers on every recruit draft. */
  recruitChoices: number;
  /** Opening skill drafts: how many the run starts with, and the cards on each (0 picks: none). */
  startSkillPicks: number;
  startSkillChoices: number;
  /** Opening soldier drafts, the same way. */
  startSoldierPicks: number;
  startSoldierChoices: number;
  /** Factions opened by stages won, whose soldiers join the recruit pool. */
  factions: readonly FactionId[];
  /** 馴獸師: the giant that goes along. */
  steed?: Steed;
  /** Soldiers of an open faction that a stage won has added to the recruit pool. */
  soldiers: readonly SoldierId[];
  /** Weapons that a stage won has added to the drafts. */
  weapons: readonly WeaponId[];
  /** Stages won: their bosses join endless mode's rotation. */
  cleared: readonly StageId[];
  /** 裝備: the craftsman's pieces the hero sets out with. */
  gear: readonly WornGear[];
}

export const NO_BOOSTS: RunBoosts = {
  heroHpMul: 1,
  pickupMul: 1,
  soldierHpMul: 1,
  soldierDamageMul: 1,
  respawnMul: 1,
  rerolls: 0,
  banishes: 0,
  recruitChoices: 0,
  startSkillPicks: 0,
  startSkillChoices: 0,
  startSoldierPicks: 0,
  startSoldierChoices: 0,
  factions: [],
  soldiers: [],
  weapons: [],
  cleared: [],
  gear: [],
};

/** How a run earns merit. A loss still pays for the time and kills it got (about half a win). */
export const MERIT = {
  perMinute: 8,
  /** Merit per this many kills. */
  killsPerMerit: 40,
  /** Each elite (bone golem, necromancer) slain. */
  elite: 4,
  /** Each boss slain (each stage's mini-boss and final boss). */
  boss: 20,
  /** Clearing the stage. */
  victory: 40,
  /** Clearing the stage for the first time. */
  firstVictory: 100,
} as const;

/** What a save knows, for unlock conditions. */
export interface ProgressFacts {
  wins: number;
  bestSeconds: number;
  bestKills: number;
  unlocked: ReadonlySet<UnlockId>;
  /** The battlefields won, and how many marches. */
  cleared: readonly StageId[];
  marches: number;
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

/**
 * The opening drafts' size at an armory level: 3 cards at level 1, 4 at level 2. The pick takes the
 * place of the run's first upgrade draft (a skill) or first recruit draft (a soldier): the camp buys
 * an early, wider choice, not an extra card (decision 63).
 */
export function openingDraft(level: number): { picks: number; choices: number } {
  if (level <= 0) return { picks: 0, choices: 0 };
  return { picks: 1, choices: level >= 2 ? 4 : 3 };
}

export const ARMORY = {
  vigor: {
    name: "體魄",
    describe: (l: number) => `英雄生命 +${pct(0.05 * l)}`,
    costs: [40, 90, 150, 230, 320, 420, 540, 680],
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
    costs: [40, 90, 150, 230, 320, 420, 540, 680],
    apply: (b: RunBoosts, l: number) => (b.soldierHpMul *= 1 + 0.05 * l),
  },
  forge: {
    name: "兵器坊",
    describe: (l: number) => `兵種傷害 +${pct(0.05 * l)}`,
    costs: [60, 130, 210, 300, 420, 560],
    apply: (b: RunBoosts, l: number) => (b.soldierDamageMul *= 1 + 0.05 * l),
  },
  medics: {
    name: "醫護營",
    describe: (l: number) => `兵種復活冷卻 −${pct(0.08 * l)}`,
    costs: [50, 110, 180, 260, 350],
    apply: (b: RunBoosts, l: number) => (b.respawnMul *= 1 - 0.08 * l),
  },
  supply: {
    name: "補給官",
    describe: (l: number) => `每局重抽 +${l} 次`,
    costs: [80, 160, 260],
    needs: "reroll",
    apply: (b: RunBoosts, l: number) => (b.rerolls += l),
  },
  arsenal: {
    name: "戰備庫",
    describe: (l: number) => `開局多送 1 個技能，從 ${openingDraft(l).choices} 個裡挑`,
    costs: [120, 240],
    apply: (b: RunBoosts, l: number) => {
      const { picks, choices } = openingDraft(l);
      b.startSkillPicks = picks;
      b.startSkillChoices = choices;
    },
  },
  barracks: {
    name: "新兵營",
    describe: (l: number) => `開局多送 1 名兵種，從 ${openingDraft(l).choices} 名裡挑`,
    costs: [150, 300],
    apply: (b: RunBoosts, l: number) => {
      const { picks, choices } = openingDraft(l);
      b.startSoldierPicks = picks;
      b.startSoldierChoices = choices;
    },
  },
  herald: {
    name: "傳令官",
    describe: () => "招募關多 1 名兵種可選",
    costs: [200],
    apply: (b: RunBoosts, l: number) => (b.recruitChoices += l),
  },
} as const satisfies Record<string, ArmoryDef>;

export type ArmoryId = keyof typeof ARMORY;
/** (A hero who is still to come is not for sale.) */
export const ARMORY_IDS: readonly ArmoryId[] = readyIds("heroes", ARMORY);

interface UnlockDef {
  name: string;
  text: string;
  cost: number;
  /** Shown while the condition is unmet. */
  condition?: { text: string; met: (facts: ProgressFacts) => boolean };
  apply: (boosts: RunBoosts) => void;
}

const noBoost = () => {};

/**
 * One-time purchases: the draft tools, the heroes, and how fast a battle may go (see speeds.ts). New
 * stages and modes join this list as they arrive.
 */
export const UNLOCKS = {
  paladin: {
    name: "英雄：聖騎士",
    text: "起手聖光審判；身邊的兵種受到傷害 −20%，治療 +30%",
    cost: 120,
    apply: noBoost,
  },
  blademaster: {
    name: "英雄：獸人劍聖",
    text: "起手疾風連斬；生命低、出手快，每擊殺 100 名敵人狂暴",
    cost: 200,
    condition: { text: "需要：單局擊殺 2000", met: (f: ProgressFacts) => f.bestKills >= 2000 },
    apply: noBoost,
  },
  thane: {
    name: "英雄：雷霆領主",
    text: "起手雷錘震地；走得慢、生命高，減速減半",
    cost: 200,
    condition: { text: "需要：單局存活 8 分鐘", met: (f: ProgressFacts) => f.bestSeconds >= 480 },
    apply: noBoost,
  },
  banner: {
    name: "英雄：掌旗官",
    text: "起手冰霜新星；每 2 級一次招募關，兵種更強，自己的武器較弱",
    cost: 200,
    condition: { text: "需要：擊敗巫妖王一次", met: (f: ProgressFacts) => f.wins > 0 },
    apply: noBoost,
  },
  lich: {
    name: "英雄：巫妖王",
    text: "起手毒霧瓶；倒在他身邊的敵人會站起來替他作戰，招募較慢",
    cost: 300,
    condition: { text: "需要：獲勝 5 次", met: (f: ProgressFacts) => f.wins >= 5 },
    apply: noBoost,
  },
  gambler: {
    name: "英雄：命運賭徒",
    text: "起手命運骰子；每次升級多一張蓋著的牌，翻開才知道是什麼",
    cost: 300,
    condition: { text: "需要：獲勝 3 次", met: (f: ProgressFacts) => f.wins >= 3 },
    apply: noBoost,
  },
  dancer: {
    name: "英雄：劍舞者",
    text: "起手疾風連斬；腳步最快，走過的路就是她的劍",
    cost: 350,
    condition: { text: "需要：在千年古森獲勝", met: (f: ProgressFacts) => f.cleared.includes("forest") },
    apply: noBoost,
  },
  sapper: {
    name: "英雄：爆破師",
    text: "起手火球；倒下的敵人留下火藥桶，踢進敵群就接連炸開",
    cost: 350,
    condition: { text: "需要：在霜嶺雪原獲勝", met: (f: ProgressFacts) => f.cleared.includes("frost") },
    apply: noBoost,
  },
  harpist: {
    name: "英雄：撥弦者",
    text: "起手連鎖閃電；每把武器是一根弦，全都響過就奏成和弦",
    cost: 350,
    condition: { text: "需要：走完 3 次遠征", met: (f: ProgressFacts) => f.marches >= 3 },
    apply: noBoost,
  },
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
  hurry: {
    name: "1.5 倍速",
    text: "戰場上多一顆速度鈕，在暫停鈕旁邊（或按 X）：1 倍與 1.5 倍隨時切換",
    cost: 100,
    apply: noBoost,
  },
  gallop: {
    name: "2 倍速",
    text: "速度鈕多一檔 2 倍速（或按 X 切換）。敵人也一樣快，獎勵不變",
    cost: 200,
    apply: noBoost,
  },
} as const satisfies Record<string, UnlockDef>;

export type UnlockId = keyof typeof UNLOCKS;
/** (A hero who is still to come is not for sale.) */
export const UNLOCK_IDS: readonly UnlockId[] = readyIds("heroes", UNLOCKS);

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
  cleared: readonly StageId[] = [],
): RunBoosts {
  const b: RunBoosts = {
    ...NO_BOOSTS,
    factions: openedFactions(cleared),
    soldiers: openedSoldiers(cleared),
    weapons: openedWeapons(cleared),
    cleared: [...cleared],
  };
  for (const id of UNLOCK_IDS) if (unlocked.has(id)) unlockDef(id).apply(b);
  for (const id of ARMORY_IDS) {
    const def = armoryDef(id);
    if (def.needs && !unlocked.has(def.needs)) continue;
    const level = Math.min(armory[id] ?? 0, def.costs.length);
    if (level > 0) def.apply(b, level);
  }
  return b;
}

/** The factions that stages won have opened for recruiting. */
export function openedFactions(cleared: readonly StageId[]): FactionId[] {
  return (Object.keys(FACTIONS) as FactionId[]).filter((id) => {
    const after = FACTIONS[id].opensAfter;
    return after !== undefined && cleared.includes(after);
  });
}

/** The weapons that stages won have added to the drafts. */
export function openedWeapons(cleared: readonly StageId[]): WeaponId[] {
  return commonWeapons(cleared).filter((id) => opensAfter(id) !== undefined);
}

/** The soldiers that stages won have added to the recruit pool on their own (not with a faction). */
export function openedSoldiers(cleared: readonly StageId[]): SoldierId[] {
  return (Object.keys(SOLDIERS) as SoldierId[]).filter((id) => {
    const after = (SOLDIERS[id] as SoldierDef).opensAfter;
    return after !== undefined && cleared.includes(after);
  });
}
