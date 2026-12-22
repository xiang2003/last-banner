import { ENEMIES, type EnemyId } from "./enemies";
import { STAGES, type Stage, type StageId, type Wave } from "./stages";
import type { PassiveStats } from "./upgrades";

/**
 * Endless mode (M11): the stage's ten minutes play as usual, final boss included, but its fall does
 * not end the run. After that the timeline is a formula: the stage's later waves in rotation, an
 * elite group every minute and a boss every five, drawn from every battlefield already won.
 */
export const ENDLESS = {
  /** The crowd comes back this long into the run (a minute of duel with the final boss first). */
  crowdFrom: 660,
  /** Seconds each rotating wave lasts. */
  waveEvery: 60,
  /** The stage's waves starting in this range (at full rate) make the rotation. */
  waveRange: [360, 540] as const,
  /** First elite group, then one every `eliteEvery` seconds … */
  eliteFrom: 660,
  eliteEvery: 60,
  /** … of 1 elite, plus one more every this many seconds past `eliteFrom`. */
  eliteGrowEvery: 600,
  /** First rotating boss, then one every `bossEvery` seconds; from `pairFrom` two at a time. */
  bossFrom: 900,
  bossEvery: 300,
  pairFrom: 1200,
  /** From this far in, every blow and burn on the hero grows by `hurtGrowthPerMinute` a minute. */
  hurtFrom: 600,
  hurtGrowthPerMinute: 1.1,
} as const;

/**
 * Endless mode: how much harder everything hits the hero `seconds` into the run. The crowd is
 * capped on screen, so past ten minutes its HP alone cannot keep up with a grown build.
 */
export function endlessHurtMul(seconds: number): number {
  return ENDLESS.hurtGrowthPerMinute ** (Math.max(0, seconds - ENDLESS.hurtFrom) / 60);
}

/** What the director needs to run the endless part of a stage. */
export interface EndlessPlan {
  waves: readonly Wave[];
  elites: readonly EnemyId[];
  bosses: readonly EnemyId[];
}

function isBoss(id: EnemyId): boolean {
  const def = ENEMIES[id];
  return "boss" in def && def.boss === true;
}

/** Enemies of the stage's scheduled events, in order of first arrival, without repeats. */
function eventEnemies(stage: Stage): EnemyId[] {
  return [...new Set(stage.events.map((e) => e.enemy))];
}

/**
 * The endless plan for `stage`: its later waves, its elites, and the bosses of every stage in
 * `cleared` (the stage itself always counts: endless opens by winning it).
 */
export function endlessPlan(id: StageId, cleared: readonly StageId[]): EndlessPlan {
  const stage = STAGES[id];
  const [lo, hi] = ENDLESS.waveRange;
  const waves = stage.waves.filter((w) => w.from >= lo && w.from <= hi && w.rateMul >= 1);
  const elites = eventEnemies(stage).filter((e) => !isBoss(e));
  const won = new Set<StageId>([id, ...cleared]);
  const bosses = (Object.keys(STAGES) as StageId[])
    .filter((s) => won.has(s))
    .flatMap((s) => eventEnemies(STAGES[s]).filter(isBoss));
  return { waves, elites, bosses };
}

export type EndlessBoostId = "might" | "haste" | "vitality" | "recovery" | "warDrum" | "bulwark";

export interface EndlessBoost {
  name: string;
  text: string;
  /** What one stack adds: multipliers (`…Mul`) multiply per stack, everything else adds. */
  stats: Partial<PassiveStats>;
  /** Only offered with soldiers in the army. */
  army?: boolean;
}

/**
 * Endless mode's late cards: once every weapon and passive the hero can take is maxed, the upgrade
 * draft fills with these small boosts, which stack without end, so a level-up is always a choice.
 */
export const ENDLESS_BOOSTS: Readonly<Record<EndlessBoostId, EndlessBoost>> = {
  might: { name: "無盡之力", text: "英雄武器傷害 +5%", stats: { damageMul: 1.05 } },
  haste: { name: "無盡迅捷", text: "武器冷卻 −3%", stats: { cooldownMul: 0.97 } },
  vitality: { name: "無盡體魄", text: "生命上限 +12", stats: { maxHpBonus: 12 } },
  recovery: { name: "無盡復原", text: "每秒回復 +0.3 生命", stats: { regen: 0.3 } },
  warDrum: { name: "無盡戰鼓", text: "兵種傷害 +5%", stats: { soldierDamageMul: 1.05 }, army: true },
  bulwark: { name: "無盡壁壘", text: "兵種生命 +6%", stats: { soldierHpMul: 1.06 }, army: true },
};

export const ENDLESS_BOOST_IDS = Object.keys(ENDLESS_BOOSTS) as EndlessBoostId[];

export type CurseId = "frenzy" | "horde" | "tough" | "wither" | "brutal" | "hunt" | "legion";

/** What every curse taken so far does together. */
export interface CurseEffects {
  /** Enemy walking speed. */
  speedMul: number;
  /** Regular spawn rate. */
  rateMul: number;
  /** HP of enemies that appear from now on. */
  hpMul: number;
  /** The hero's healing and regen. */
  healMul: number;
  /** Damage of enemies touching the hero. */
  contactMul: number;
  /** Seconds between rotating bosses. */
  bossEvery: number;
  /** Size of each elite group. */
  eliteMul: number;
}

export const NO_CURSES: Readonly<CurseEffects> = {
  speedMul: 1,
  rateMul: 1,
  hpMul: 1,
  healMul: 1,
  contactMul: 1,
  bossEvery: ENDLESS.bossEvery,
  eliteMul: 1,
};

export interface Curse {
  name: string;
  text: string;
  /** What the curse changes (the rest stays as it is). */
  effect: Partial<CurseEffects>;
}

/**
 * Endless mode's corruption (M11): every ten minutes the run offers three curses. Each one taken
 * lasts to the end of the run and adds `CORRUPTION.merit` of the run's merit; the offer can be
 * refused.
 */
export const CORRUPTION = {
  /** A corruption draft every this many seconds. */
  every: 600,
  /** Curses on one draft (a refuse card comes after them). */
  choices: 3,
  /** Merit bonus per curse taken, as a share of the run's merit. */
  merit: 0.25,
} as const;

export const CURSES: Readonly<Record<CurseId, Curse>> = {
  frenzy: { name: "狂奔詛咒", text: "敵人移動速度 +12%", effect: { speedMul: 1.12 } },
  horde: { name: "蜂擁詛咒", text: "敵人湧出速度 +25%", effect: { rateMul: 1.25 } },
  tough: { name: "強韌詛咒", text: "之後出現的敵人生命 +20%", effect: { hpMul: 1.2 } },
  wither: { name: "枯竭詛咒", text: "英雄受到的治療與回復減半", effect: { healMul: 0.5 } },
  brutal: { name: "重擊詛咒", text: "敵人接觸傷害 +25%", effect: { contactMul: 1.25 } },
  hunt: { name: "催命詛咒", text: "首領每 4 分鐘來襲一次（原為 5 分鐘）", effect: { bossEvery: 240 } },
  legion: { name: "軍團詛咒", text: "每批精英數量加倍", effect: { eliteMul: 2 } },
};

export const CURSE_IDS = Object.keys(CURSES) as CurseId[];

/**
 * The combined effect of `taken` on top of `base`: multipliers (`…Mul`) multiply, the boss gap is
 * replaced.
 */
export function curseEffects(
  taken: readonly CurseId[],
  base: Readonly<CurseEffects> = NO_CURSES,
): CurseEffects {
  const total: CurseEffects = { ...base };
  for (const id of taken) {
    const effect = CURSES[id].effect;
    for (const key of Object.keys(effect) as (keyof CurseEffects)[]) {
      total[key] = key.endsWith("Mul") ? total[key] * effect[key]! : effect[key]!;
    }
  }
  return total;
}
