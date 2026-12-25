import { deriveSeed, seededRng, shuffled, type Rng } from "../util/rng";
import { ENEMIES } from "./enemies";
import { yieldText } from "./gear";
import type { ScriptedId } from "./stageEnemies";
import { STAGES, STORY_STAGES, type StageId } from "./stages";
import type { PassiveStats } from "./upgrades";

/**
 * 通天塔 (the Tower): in the citadel's endless mode, once the usurper has fallen, a tower stands on
 * the field and can be entered at any time. Every floor is a boss fight in a round arena; from the
 * second floor on, laws (塔律) change how it has to be fought.
 */
export const TOWER = {
  /** The battlefield it rises from (in endless mode). */
  stage: "citadel" as StageId,
  /** Where it rises, from where the hero stands: up the screen and a little aside. */
  rise: { x: 3.5, z: -5.5 },
  /** Standing this close to the gate opens the panel; this far away arms it again. */
  doorRadius: 1.5,
  rearmRadius: 3.2,
  /** The hero comes out this far in front of the gate. */
  doorstep: 2.4,

  /** The arena (m). */
  radius: 13,
  /** A floor's bosses appear this far from the hero, never closer than this to the edge. */
  bossDistance: 8,
  bossEdge: 2.5,
  /** Seconds the bosses stand still when a floor begins, and before its laws set in. */
  overture: 1.4,
  /** Living enemies up to which a floor's bosses may call others. */
  summonCap: 28,

  /** Floor 1's HP for a 1× enemy (the citadel's own is 54 at ten minutes), and its growth per floor. */
  baseHp: 62,
  hpGrowth: 1.115,
  /** What blows on the hero are multiplied by on floor 1, and the growth per floor (more than the HP's). */
  hurt: 1,
  hurtGrowth: 1.15,
  /** Past this floor both grow by this much more a floor: nobody climbs for ever. */
  steepFrom: 12,
  steep: 1.07,
  /** So many floors at the bottom are held by mini-bosses, not by the masters of the battlefields. */
  easy: 2,
  /** From this floor on every other floor has two bosses, each with this share of its HP. */
  pairsFrom: 6,
  pairHp: 0.58,

  /** From these floors on: one law, two, three. */
  lawsFrom: [2, 6, 11],

  /** A cleared floor heals this share of the HP the hero lacks. */
  heal: 0.25,
  /** Every so many floors: a 將星, and a choice of 塔之恩賜. */
  starEvery: 3,
  blessingEvery: 5,
  blessingChoices: 3,
  /** Seconds between a floor's end and its rewards, and at most this long until the next panel. */
  restFor: 1.6,
  gatherFor: 3,
} as const;

/** Those who may hold a floor (TOWER_BOSSES says who does). */
export type TowerBossId = ScriptedId;

const isBoss = (id: string): id is TowerBossId => "boss" in ENEMIES[id as TowerBossId];

/** The mini-bosses and masters of the story's battlefields: the tower stands in its last one. */
export const TOWER_BOSSES: readonly TowerBossId[] = [
  ...new Set(
    STORY_STAGES.flatMap((id) => STAGES[id].events.flatMap((e) => (isBoss(e.enemy) ? [e.enemy] : []))),
  ),
];

/**
 * The masters of the battlefields. Each has an ultimate that spares only one spot, so two of them are
 * never on one floor: two ultimates at once could leave no spot at all.
 */
const MASTERS = TOWER_BOSSES.filter((id) => Object.values(STAGES).some((s) => s.finalBoss === id));

export type LawId =
  "mirror" | "shrink" | "starRing" | "tide" | "theft" | "legion" | "rebirth" | "meteor" | "mist" | "sands";

export interface LawDef {
  name: string;
  /** What it does and what to do about it, for the panel before the floor. */
  text: string;
  /** Only where a single boss holds the floor. */
  solo?: true;
  /** Bosses whose own fight it would break. */
  notWith?: readonly TowerBossId[];
  /** Laws it would be unfair beside (stated once, holds both ways). */
  clashes?: readonly LawId[];
}

/** 塔律: each changes how a floor is fought, not by how much. */
export const LAWS: Readonly<Record<LawId, LawDef>> = {
  mirror: {
    name: "鏡影",
    text: "首領剩一半生命時分裂成兩個。兩個要在 8 秒內先後倒下，否則剩下的那個會補滿生命",
    solo: true,
    // Two masters: two ultimates at once.
    notWith: MASTERS,
    clashes: ["rebirth", "legion", "mist", "shrink"],
  },
  shrink: {
    name: "縮界",
    text: "場地邊界不斷往內縮。每打掉首領四分之一生命，邊界就彈回原處",
    clashes: ["starRing", "tide", "meteor"],
  },
  starRing: {
    name: "星環",
    text: "光臂像時針一樣掃過場地，碰到會受傷。光臂上有缺口，從缺口穿過去",
    clashes: ["tide", "meteor"],
  },
  tide: {
    name: "潮汐",
    text: "地面輪流把所有人吸向中央、推向邊緣。吸的時候避開中心漩渦，推的時候別貼著邊緣",
  },
  theft: {
    name: "竊技",
    text: "首領奪走你一項武器（不會是最強的那項）拿來對付你，倒下才歸還",
    clashes: ["meteor"],
  },
  legion: {
    name: "軍魂",
    text: "首領有一層護盾，要靠兵種才打得破；打破後它會露出破綻，受到更多傷害。沒有兵種時，你的武器也打得破",
  },
  rebirth: {
    name: "輪迴",
    text: "首領倒下後會再站起來一次，改用另一名首領的招式",
    solo: true,
    notWith: ["archangel"],
  },
  meteor: {
    name: "墜星",
    text: "星辰不斷砸向你站的位置，留下燃燒的隕坑。引它砸中首領，首領傷得最重",
  },
  mist: {
    name: "迷霧",
    text: "濃霧裡只看得清你身邊。霧中的首領很難打傷，循著腳步的光圈靠近它",
  },
  sands: {
    name: "時砂",
    text: "站著不動時萬物變慢，只有你照常。借來的時間要還：之後時間會加快，直到還清",
  },
};

export const LAW_IDS = Object.keys(LAWS) as LawId[];

/** Whether two laws would be unfair together. */
export function clash(a: LawId, b: LawId): boolean {
  return (LAWS[a].clashes?.includes(b) ?? false) || (LAWS[b].clashes?.includes(a) ?? false);
}

/** Whether `law` can rule a floor held by `bosses`. */
export function suits(law: LawId, bosses: readonly TowerBossId[]): boolean {
  const def = LAWS[law];
  return !(def.solo && bosses.length > 1) && !bosses.some((b) => def.notWith?.includes(b));
}

/** What a floor holds. */
export interface Floor {
  /** 1 for the lowest. */
  n: number;
  bosses: readonly TowerBossId[];
  laws: readonly LawId[];
}

/** How many bosses hold floor `n`. */
export function bossCount(n: number): 1 | 2 {
  return n >= TOWER.pairsFrom && (n - TOWER.pairsFrom) % 2 === 0 ? 2 : 1;
}

/** How many laws rule floor `n`. */
export function lawCount(n: number): number {
  return TOWER.lawsFrom.filter((from) => n >= from).length;
}

const steep = (n: number) => TOWER.steep ** Math.max(0, n - TOWER.steepFrom);

/** HP of a 1× enemy on floor `n`. */
export function floorHp(n: number): number {
  return TOWER.baseHp * TOWER.hpGrowth ** (n - 1) * steep(n);
}

/** What every blow on the hero is multiplied by on floor `n`. */
export function floorHurt(n: number): number {
  return TOWER.hurt * TOWER.hurtGrowth ** (n - 1) * steep(n);
}

/** The first `count` laws of `order` that can stand together (backing up when a choice leads nowhere). */
function together(order: readonly LawId[], count: number, taken: readonly LawId[] = []): LawId[] | null {
  if (taken.length === count) return [...taken];
  for (let k = 0; k < order.length; k++) {
    if (taken.some((t) => clash(t, order[k]))) continue;
    const found = together(order.slice(k + 1), count, [...taken, order[k]]);
    if (found) return found;
  }
  return null;
}

/** Whether bosses handed out in this order from floor `n` on never meet themselves or a second master. */
function pairsWell(line: readonly TowerBossId[], n: number): boolean {
  for (let k = 0; k < line.length; k += bossCount(n++)) {
    if (bossCount(n) === 1 || k + 1 === line.length) continue;
    const [a, b] = [line[k], line[k + 1]];
    if (a === b || (MASTERS.includes(a) && MASTERS.includes(b))) return false;
  }
  return true;
}

/**
 * The floors of one run's tower, from its seed alone: whenever a floor is reached it is the same.
 * Bosses come in shuffled rounds of all ten; a floor's laws are drawn from those that suit its bosses
 * and each other, first from those the floor below did not have.
 */
export class FloorPlan {
  private readonly floors: Floor[] = [];
  /** Bosses still to come, in order. */
  private readonly line: TowerBossId[] = [];
  private rounds = 0;

  constructor(private readonly seed: number) {}

  /** Floor `n` (from 1). */
  at(n: number): Floor {
    while (this.floors.length < n) this.floors.push(this.build(this.floors.length + 1));
    return this.floors[n - 1];
  }

  private build(n: number): Floor {
    if (this.line.length < bossCount(n)) this.line.push(...this.round(n));
    const bosses = this.line.splice(0, bossCount(n));
    const before = this.floors.at(-1)?.laws ?? [];
    const order = shuffled(LAW_IDS, this.rng(`laws ${n}`)).filter((l) => suits(l, bosses));
    const fresh = [...order.filter((l) => !before.includes(l)), ...order.filter((l) => before.includes(l))];
    return { n, bosses, laws: together(fresh, lawCount(n)) ?? [] };
  }

  /**
   * All bosses once more, to follow those in line from floor `n` on: shuffled until every pair among
   * them may share a floor, so that nobody has to come out of turn.
   */
  private round(n: number): TowerBossId[] {
    const rng = this.rng(`round ${this.rounds++}`);
    for (let tries = 1; ; tries++) {
      let round = shuffled(TOWER_BOSSES, rng);
      if (this.rounds === 1) {
        const first = round.filter((b) => !MASTERS.includes(b)).slice(0, TOWER.easy);
        round = [...first, ...round.filter((b) => !first.includes(b))];
      }
      // About every second shuffle will do; the limit only makes sure that this ends.
      if (tries >= 200 || pairsWell([...this.line, ...round], n)) return round;
    }
  }

  private rng(tag: string): Rng {
    return seededRng(deriveSeed(this.seed, tag));
  }
}

export type BlessingId =
  "skyward" | "lamp" | "starCall" | "banner" | "hourglass" | "giantHeart" | "mirrorShield" | "manyHands";

export interface Blessing {
  name: string;
  text: string;
  /** What it adds to the hero's passives (none: Tower.ts does its work). */
  stats?: Partial<PassiveStats>;
  /** `stats` counts once for every floor cleared. */
  perFloor?: true;
}

/** What the special blessings do (game/tower/Tower.ts). */
export const BLESSED = {
  lamp: { hpShare: 0.4, every: 120 },
  /** Damage: a share of the target's max HP. */
  starCall: { every: 5, share: 0.025, radius: 2, reach: 11 },
  mirrorShield: { every: 8, share: 0.15 },
} as const;

/** 塔之恩賜: one of three, every fifth floor and for every 塔印 brought in, for the rest of the run. */
export const BLESSINGS: Readonly<Record<BlessingId, Blessing>> = {
  skyward: {
    name: "步步登天",
    text: "每通過一層高塔，英雄與兵種傷害 +4%（已通過的也算）",
    stats: { damageMul: 1.04, soldierDamageMul: 1.04 },
    perFloor: true,
  },
  lamp: {
    name: "不滅殘燈",
    text: `致命一擊改為恢復到 ${BLESSED.lamp.hpShare * 100}% 生命，每 ${BLESSED.lamp.every} 秒一次`,
  },
  starCall: {
    name: "召星令",
    text: `每 ${BLESSED.starCall.every} 秒召來一顆星，砸向附近最強的敵人，造成牠最大生命 ${BLESSED.starCall.share * 100}% 的傷害`,
  },
  banner: {
    name: "不朽軍旗",
    text: "兵種復活時間減半，攻擊速度 +20%",
    stats: { respawnMul: 0.5, soldierAttackSpeedMul: 1.2 },
  },
  hourglass: {
    name: "逆流沙漏",
    text: "武器冷卻 −15%，移動速度 +8%",
    stats: { cooldownMul: 0.85, moveSpeedMul: 1.08 },
  },
  giantHeart: {
    name: "巨靈之心",
    text: "生命上限 +80，每秒回復 +2 生命",
    stats: { maxHpBonus: 80, regen: 2 },
  },
  mirrorShield: {
    name: "鏡之護盾",
    text: `每 ${BLESSED.mirrorShield.every} 秒獲得一面護盾，擋下最大生命 ${BLESSED.mirrorShield.share * 100}% 的傷害`,
  },
  manyHands: {
    name: "千手",
    text: "能多重施放的武器多射一發，武器範圍 +12%",
    stats: { extraShots: 1, areaMul: 1.12 },
  },
};

export const BLESSING_IDS = Object.keys(BLESSINGS) as BlessingId[];

/** What clearing floor `n` wins, in words. */
export function floorRewards(n: number): string[] {
  const out = ["寶箱強化一次", `恢復已失生命的 ${TOWER.heal * 100}%`, "倒下的兵種歸隊"];
  if (n % TOWER.starEvery === 0) out.push("將星一顆");
  if (n % TOWER.blessingEvery === 0) out.push("塔之恩賜（三選一）");
  return [...out, ...yieldText(n)];
}
