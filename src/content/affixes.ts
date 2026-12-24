import type { Rng } from "../util/rng";
import {
  BASE_FACTIONS,
  CLASS_IDS,
  FACTION_IDS,
  SOLDIERS,
  SYNERGY_IDS,
  synergyDef,
  type FactionId,
  type SoldierDef,
  type SoldierId,
  type SynergyId,
} from "./army";
import type { Quality, WornGear } from "./gear";
import { MULTI_SHOT_WEAPONS, WEAPONS, type WeaponId } from "./upgrades";

/**
 * 詞墜: the lines a piece of equipment comes with besides its own number, drawn when it is made. The
 * better the piece the more of them, and each further line is of a stronger kind (LINES): a number of
 * the hero's, a number of one skill, a head for a synergy or something that never was there, and on a
 * 傳說 piece a 質變: one skill that works another way from now on.
 */

type Range = readonly [number, number];
/** What a line can be worth, by the quality of its piece (from, to; both may come up). */
type Ranges = readonly [Range, Range, Range, Range];

interface StatDef {
  text: (value: number) => string;
  ranges: Ranges;
}

/** Lines that are a number of the hero's or the army's, in percent. */
export const STATS = {
  power: {
    text: (v) => `技能傷害 +${v}%`,
    ranges: [
      [3, 4],
      [4, 6],
      [6, 9],
      [9, 12],
    ],
  },
  haste: {
    text: (v) => `技能冷卻 −${v}%`,
    ranges: [
      [2, 3],
      [3, 4],
      [4, 6],
      [6, 8],
    ],
  },
  reach: {
    text: (v) => `技能範圍 +${v}%`,
    ranges: [
      [3, 4],
      [4, 6],
      [6, 9],
      [9, 12],
    ],
  },
  keen: {
    text: (v) => `暴擊率 +${v}%`,
    ranges: [
      [1, 2],
      [2, 3],
      [3, 5],
      [5, 7],
    ],
  },
  life: {
    text: (v) => `生命上限 +${v}%`,
    ranges: [
      [4, 6],
      [6, 9],
      [9, 13],
      [13, 18],
    ],
  },
  guard: {
    text: (v) => `受到的傷害 −${v}%`,
    ranges: [
      [1, 2],
      [2, 3],
      [3, 5],
      [5, 7],
    ],
  },
  pace: {
    text: (v) => `移動速度 +${v}%`,
    ranges: [
      [2, 3],
      [3, 4],
      [4, 6],
      [6, 9],
    ],
  },
  troops: {
    text: (v) => `士兵傷害 +${v}%`,
    ranges: [
      [4, 6],
      [6, 9],
      [9, 13],
      [13, 18],
    ],
  },
  stout: {
    text: (v) => `士兵生命 +${v}%`,
    ranges: [
      [5, 7],
      [7, 11],
      [11, 16],
      [16, 22],
    ],
  },
  grasp: {
    text: (v) => `拾取範圍 +${v}%`,
    ranges: [
      [10, 15],
      [15, 22],
      [22, 32],
      [32, 45],
    ],
  },
  spoils: {
    text: (v) => `本局的戰功 +${v}%`,
    ranges: [
      [4, 6],
      [6, 9],
      [9, 13],
      [13, 18],
    ],
  },
} satisfies Record<string, StatDef>;
export type StatId = keyof typeof STATS;
export const STAT_IDS = Object.keys(STATS) as StatId[];

interface HoneDef {
  text: (value: number) => string;
  ranges: Ranges;
  /** Skills it would do nothing for. */
  not?: readonly WeaponId[];
  /** Only for what fires several shots at once. */
  shots?: true;
  /** Pieces this good and better. */
  from?: Quality;
}

const NONE: Range = [0, 0];

/** Lines that make one skill stronger, in percent (`shots`: how many more). */
export const HONES = {
  might: {
    text: (v) => `傷害 +${v}%`,
    ranges: [NONE, [12, 17], [17, 24], [24, 32]],
  },
  swift: {
    text: (v) => `冷卻 −${v}%`,
    ranges: [NONE, [6, 8], [8, 12], [12, 16]],
    // Always circling.
    not: ["shield"],
  },
  wide: {
    text: (v) => `範圍 +${v}%`,
    ranges: [NONE, [7, 10], [10, 13], [13, 17]],
    not: ["arcane", "chain"],
  },
  volley: {
    text: (v) => `多射 ${v} 發`,
    ranges: [NONE, NONE, [1, 1], [1, 1]],
    shots: true,
    from: 2,
  },
} satisfies Record<string, HoneDef>;
export type HoneId = keyof typeof HONES;
export const HONE_IDS = Object.keys(HONES) as HoneId[];

interface QuirkDef {
  /** `what` is the skill or the soldier it is about, if it is about one. */
  text: (value: number, what: string) => string;
  /** On a 史詩 and on a 傳說 piece. */
  values: readonly [number, number];
  about?: "weapon" | "soldier";
}

/** 奇效: lines that bring something a run would not have. */
export const QUIRKS = {
  taught: {
    text: (_, what) => `開局就會${what}`,
    // (A second level from the start snowballs: with the chain it was worth as much as three other lines.)
    values: [1, 1],
    about: "weapon",
  },
  squire: {
    text: (v, what) => `開局帶著 ${v} 名${what}`,
    values: [1, 2],
    about: "soldier",
  },
  reroll: { text: (v) => `每局重抽 +${v} 次`, values: [1, 2] },
  banish: { text: (v) => `每局放逐 +${v} 次`, values: [1, 2] },
  renew: { text: (v) => `升級時回復 ${v}% 生命`, values: [3, 5] },
  lodestone: { text: (v) => `每 ${v} 秒，全場的經驗飛向你`, values: [45, 30] },
  trumpet: { text: () => "打開寶箱時，倒下的士兵全部站起來", values: [1, 1] },
} satisfies Record<string, QuirkDef>;
export type QuirkId = keyof typeof QUIRKS;
export const QUIRK_IDS = Object.keys(QUIRKS) as QuirkId[];

/**
 * How the turns do it. What hurts deals a `share` of what the skill itself has dealt since the last
 * time, so a turn is worth as much on a skill of few heavy blows as on one of many light ones.
 * (s, m; `every`: not sooner than this after the last.)
 */
export const TURN_RULES = {
  frost: { chill: 1.6, every: 1.2, radius: 2, hold: 1, share: 0.2 },
  storm: { every: 0.45, bolts: 4, range: 5, share: 0.4 },
  blaze: { every: 0.5, radius: 1.5, seconds: 2.5, tick: 0.5, share: 0.4, patches: 8 },
  burst: { every: 0.15, most: 3, radius: 2.2, share: 0.4 },
  /** (`eye`: nobody is dragged nearer to the middle than this.) */
  vortex: { every: 1.4, seconds: 0.6, radius: 3.6, pull: 7, eye: 0.5, share: 0.2 },
  /** (HP for as much damage as a common enemy has HP, and the most a second brings.) */
  leech: { every: 0.5, heal: 0.4, perSecond: 3 },
  legion: { power: 0.4 },
  giant: { area: 1.3, damage: 1.2, cooldown: 1.2 },
  volley: { casts: 3, gap: 0.12, power: 0.45 },
  /** (A gem as rich as `worth` of those the fallen drop.) */
  gold: { kills: 10, worth: 4 },
} as const;

const share = (id: "storm" | "blaze") => `${TURN_RULES[id].share * 100}%`;

interface TurnDef {
  name: string;
  text: string;
  /** Skills that do this already, or cannot. */
  not?: readonly WeaponId[];
}

/** 質變: what one skill does from now on. */
export const TURNS = {
  frost: { name: "霜噬", text: "打中的敵人變慢，不時凍住一群", not: ["frost"] },
  storm: { name: "引雷", text: `傷害的 ${share("storm")} 化為落雷，再劈附近的敵人`, not: ["chain"] },
  blaze: {
    name: "燎原",
    text: `打中的地方起火，再燒出 ${share("blaze")} 的傷害`,
    not: ["trail", "fireball"],
  },
  burst: { name: "爆裂", text: "被它打倒的敵人會炸開" },
  vortex: { name: "漩渦", text: "打中的地方捲起漩渦，把敵人拉到一起" },
  leech: { name: "汲血", text: "造成的傷害化為你的生命" },
  legion: { name: "軍魂", text: `最強的士兵也會施放，威力 ${TURN_RULES.legion.power * 100}%` },
  giant: {
    name: "巨化",
    text: `範圍 +${percentOver(TURN_RULES.giant.area)}、傷害 +${percentOver(TURN_RULES.giant.damage)}，冷卻 +${percentOver(TURN_RULES.giant.cooldown)}`,
    not: ["arcane", "chain", "trail", "shield"],
  },
  volley: {
    name: "連珠",
    text: `連放 ${TURN_RULES.volley.casts} 次，每次 ${TURN_RULES.volley.power * 100}% 威力`,
    // (Clouds that overlap hurt no more than one.)
    not: ["trail", "shield", "poison"],
  },
  gold: { name: "點金", text: `每打倒 ${TURN_RULES.gold.kills} 名敵人，多掉一顆大晶石` },
} satisfies Record<string, TurnDef>;
export type TurnId = keyof typeof TURNS;
export const TURN_IDS = Object.keys(TURNS) as TurnId[];

function percentOver(mul: number): string {
  return `${Math.round((mul - 1) * 100)}%`;
}

export type Affix =
  | { kind: "stat"; id: StatId; value: number }
  | { kind: "skill"; id: HoneId; weapon: WeaponId; value: number }
  | { kind: "bond"; synergy: SynergyId }
  | { kind: "quirk"; id: QuirkId; value: number; weapon?: WeaponId; soldier?: SoldierId }
  | { kind: "turn"; id: TurnId; weapon: WeaponId };
export type AffixKind = Affix["kind"];

/** What each line of a piece can be: one of `quality` has the first `quality + 1` of them. */
export const LINES: readonly (readonly AffixKind[])[] = [["stat"], ["skill"], ["bond", "quirk"], ["turn"]];
export const linesOf = (quality: Quality): number => quality + 1;

/** The third line is a synergy's head this often, else a 奇效. */
const BOND_CHANCE = 0.5;
/** A 質變 is of the skill its piece strengthens this often (else of any). */
const SAME_SKILL = 0.5;

/** The skills a line can be about: all that any hero can learn. */
export const AFFIX_WEAPONS = (Object.keys(WEAPONS) as WeaponId[]).filter(
  (id) => !("exclusive" in WEAPONS[id]),
);

const pick = <T>(from: readonly T[], rng: Rng): T => from[Math.floor(rng() * from.length)];
const within = ([from, to]: Range, rng: Rng): number => from + Math.floor(rng() * (to - from + 1));

const honeDef = (id: HoneId): HoneDef => HONES[id];
const turnDef = (id: TurnId): TurnDef => TURNS[id];
export const quirkDef = (id: QuirkId): QuirkDef => QUIRKS[id];

/** Whether `id` does anything for `weapon` on a piece this good. */
const hones = (id: HoneId, weapon: WeaponId, quality: Quality): boolean => {
  const { not, shots, from = 1 } = honeDef(id);
  return quality >= from && !not?.includes(weapon) && (!shots || MULTI_SHOT_WEAPONS.has(weapon));
};
const turns = (id: TurnId, weapon: WeaponId): boolean => !turnDef(id).not?.includes(weapon);

/** Soldiers that can come with a hero for whom `factions` are open. */
const squiresOf = (factions: ReadonlySet<FactionId>): SoldierId[] =>
  (Object.keys(SOLDIERS) as SoldierId[]).filter((id) => {
    const { faction, opensAfter }: SoldierDef = SOLDIERS[id];
    return factions.has(faction) && !opensAfter;
  });

/** Draws line `line` of a piece that has `before` on it already; synergies and soldiers of `factions`. */
export function rollAffix(
  line: number,
  quality: Quality,
  rng: Rng,
  factions: ReadonlySet<FactionId> = new Set(BASE_FACTIONS),
  before: readonly Affix[] = [],
): Affix {
  const kinds = LINES[line];
  const kind = kinds.length > 1 ? (rng() < BOND_CHANCE ? kinds[0] : kinds[1]) : kinds[0];
  switch (kind) {
    case "stat": {
      const id = pick(STAT_IDS, rng);
      return { kind, id, value: within(STATS[id].ranges[quality], rng) };
    }
    case "skill": {
      const weapon = pick(AFFIX_WEAPONS, rng);
      const id = pick(
        HONE_IDS.filter((h) => hones(h, weapon, quality)),
        rng,
      );
      return { kind, id, weapon, value: within(HONES[id].ranges[quality], rng) };
    }
    case "bond":
      return { kind, synergy: pick([...FACTION_IDS.filter((f) => factions.has(f)), ...CLASS_IDS], rng) };
    case "quirk": {
      const id = pick(QUIRK_IDS, rng);
      const { values, about } = quirkDef(id);
      const affix = { kind, id, value: values[quality === 3 ? 1 : 0] };
      if (about === "weapon") return { ...affix, weapon: pick(AFFIX_WEAPONS, rng) };
      if (about === "soldier") return { ...affix, soldier: pick(squiresOf(factions), rng) };
      return affix;
    }
    case "turn": {
      const own = before.find((a) => a.kind === "skill")?.weapon;
      const weapon = own && rng() < SAME_SKILL ? own : pick(AFFIX_WEAPONS, rng);
      const id = pick(
        TURN_IDS.filter((t) => turns(t, weapon)),
        rng,
      );
      return { kind, id, weapon };
    }
  }
}

/** All the lines of a new piece. */
export function rollAffixes(quality: Quality, rng: Rng, factions?: ReadonlySet<FactionId>): Affix[] {
  const out: Affix[] = [];
  for (let line = 0; line < linesOf(quality); line++) out.push(rollAffix(line, quality, rng, factions, out));
  return out;
}

/** Whether two lines say the same (their numbers may differ). */
export function sameAffix(a: Affix, b: Affix): boolean {
  return affixKey(a) === affixKey(b);
}

function affixKey(a: Affix): string {
  switch (a.kind) {
    case "stat":
      return `stat ${a.id}`;
    case "bond":
      return `bond ${a.synergy}`;
    case "quirk":
      return `quirk ${a.id} ${a.weapon ?? a.soldier ?? ""}`;
    default:
      return `${a.kind} ${a.id} ${a.weapon}`;
  }
}

/** `n` other lines the craftsman could put in place of line `line`: none like it, nor like each other. */
export function otherAffixes(
  affixes: readonly Affix[],
  line: number,
  quality: Quality,
  n: number,
  rng: Rng,
  factions?: ReadonlySet<FactionId>,
): Affix[] {
  const out: Affix[] = [];
  const taken = [affixes[line]];
  // (Every kind has far more lines than this looks for.)
  for (let tries = 0; out.length < n && tries < 200; tries++) {
    const next = rollAffix(line, quality, rng, factions, affixes.slice(0, line));
    if (taken.some((a) => sameAffix(a, next))) continue;
    taken.push(next);
    out.push(next);
  }
  return out;
}

const known = <T extends string>(ids: readonly T[], id: unknown): T | null =>
  ids.includes(id as T) ? (id as T) : null;

/** Line `line` of a piece as a save has it, or null if no such line can be. */
export function readAffix(raw: unknown, line: number, quality: Quality): Affix | null {
  if (typeof raw !== "object" || raw === null) return null;
  const data = raw as Partial<Record<"kind" | "id" | "value" | "weapon" | "soldier" | "synergy", unknown>>;
  const kind = known(LINES[line], data.kind);
  const weapon = known(AFFIX_WEAPONS, data.weapon);
  const held = ([from, to]: Range) => {
    const value = typeof data.value === "number" && Number.isFinite(data.value) ? data.value : from;
    return Math.min(Math.max(Math.round(value), from), to);
  };
  switch (kind) {
    case "stat": {
      const id = known(STAT_IDS, data.id);
      return id && { kind, id, value: held(STATS[id].ranges[quality]) };
    }
    case "skill": {
      const id = known(HONE_IDS, data.id);
      if (!id || !weapon || !hones(id, weapon, quality)) return null;
      return { kind, id, weapon, value: held(HONES[id].ranges[quality]) };
    }
    case "bond": {
      const synergy = known(SYNERGY_IDS, data.synergy);
      return synergy && { kind, synergy };
    }
    case "quirk": {
      const id = known(QUIRK_IDS, data.id);
      if (!id) return null;
      const { values, about } = quirkDef(id);
      const affix = { kind, id, value: values[quality === 3 ? 1 : 0] };
      const soldier = known(Object.keys(SOLDIERS) as SoldierId[], data.soldier);
      if (about === "weapon") return weapon && { ...affix, weapon };
      if (about === "soldier") return soldier && { ...affix, soldier };
      return affix;
    }
    case "turn": {
      const id = known(TURN_IDS, data.id);
      return id && weapon && turns(id, weapon) ? { kind, id, weapon } : null;
    }
    default:
      return null;
  }
}

/** The skill a line is about, if it is about one. */
export const affixWeapon = (a: Affix): WeaponId | null => ("weapon" in a && a.weapon) || null;

/** A line in words: what it is about (a skill, a synergy) and what it does. */
export function affixWords(a: Affix): { about: string; text: string } {
  switch (a.kind) {
    case "stat":
      return { about: "", text: STATS[a.id].text(a.value) };
    case "skill":
      return { about: WEAPONS[a.weapon].name, text: HONES[a.id].text(a.value) };
    case "bond":
      return { about: synergyDef(a.synergy).name, text: "羈絆 +1" };
    case "quirk": {
      const what = a.weapon ? WEAPONS[a.weapon].name : a.soldier ? SOLDIERS[a.soldier].name : "";
      return { about: "", text: quirkDef(a.id).text(a.value, what) };
    }
    case "turn":
      return { about: `${WEAPONS[a.weapon].name}・${TURNS[a.id].name}`, text: TURNS[a.id].text };
  }
}

/** What a line about a skill says of it in a word or two: a card about that skill has no room for more. */
export function affixBrief(a: Affix): string {
  return a.kind === "turn" ? TURNS[a.id].name : affixWords(a).text;
}

/** The lines among those worn that change one of these skills. */
export function linesAbout(
  worn: readonly Pick<WornGear, "affixes">[],
  skills: readonly WeaponId[],
): readonly Affix[] {
  return worn
    .flatMap(({ affixes }) => affixes ?? [])
    .filter((a) => (a.kind === "skill" || a.kind === "turn") && skills.includes(a.weapon));
}

/** The same on one line. */
export function affixText(a: Affix): string {
  const { about, text } = affixWords(a);
  return about ? `${about}：${text}` : text;
}

/** What the lines worn do for one skill. */
export interface SkillBonus {
  damage: number;
  cooldown: number;
  area: number;
  shots: number;
  /** Its turns, and how many times over. */
  turns: ReadonlyMap<TurnId, number>;
}

/** What all the lines worn come to: multipliers, but for `keen` (added to the chance), and the rest. */
export interface GearBonus {
  stats: Readonly<Record<StatId, number>>;
  skills: ReadonlyMap<WeaponId, SkillBonus>;
  bonds: ReadonlyMap<SynergyId, number>;
  /** The skills and the soldiers a run starts with, and the level or the number of them. */
  taught: ReadonlyMap<WeaponId, number>;
  squires: ReadonlyMap<SoldierId, number>;
  rerolls: number;
  banishes: number;
  /** The share of the hero's HP a level brings back. */
  renew: number;
  /** All the experience comes flying every so many seconds (0: never). */
  lodestone: number;
  trumpet: boolean;
}

/** Stats that are taken off something: two of them never take off all of it. */
const LESS: ReadonlySet<StatId> = new Set<StatId>(["haste", "guard"]);

const grow = <K>(map: Map<K, number>, key: K, by = 1) => map.set(key, (map.get(key) ?? 0) + by);

export function bonusOf(worn: readonly Pick<WornGear, "affixes">[]): GearBonus {
  const stats = Object.fromEntries(STAT_IDS.map((id) => [id, id === "keen" ? 0 : 1])) as Record<
    StatId,
    number
  >;
  const skills = new Map<WeaponId, SkillBonus & { turns: Map<TurnId, number> }>();
  const skill = (id: WeaponId) => {
    let s = skills.get(id);
    if (!s) skills.set(id, (s = { damage: 1, cooldown: 1, area: 1, shots: 0, turns: new Map() }));
    return s;
  };
  const bonds = new Map<SynergyId, number>();
  const taught = new Map<WeaponId, number>();
  const squires = new Map<SoldierId, number>();
  const out = { rerolls: 0, banishes: 0, renew: 0, lodestone: 0, trumpet: false };
  for (const a of worn.flatMap(({ affixes }) => affixes ?? [])) {
    if (a.kind === "stat") {
      if (LESS.has(a.id)) stats[a.id] *= 1 - a.value / 100;
      else stats[a.id] += a.value / 100;
    } else if (a.kind === "skill") {
      const s = skill(a.weapon);
      if (a.id === "might") s.damage += a.value / 100;
      else if (a.id === "wide") s.area += a.value / 100;
      else if (a.id === "swift") s.cooldown *= 1 - a.value / 100;
      else s.shots += a.value;
    } else if (a.kind === "turn") grow(skill(a.weapon).turns, a.id);
    else if (a.kind === "bond") grow(bonds, a.synergy);
    else if (a.id === "taught") grow(taught, a.weapon!, a.value);
    else if (a.id === "squire") grow(squires, a.soldier!, a.value);
    else if (a.id === "reroll") out.rerolls += a.value;
    else if (a.id === "banish") out.banishes += a.value;
    else if (a.id === "renew") out.renew += a.value / 100;
    else if (a.id === "trumpet") out.trumpet = true;
    // (Two lodestones: the quicker one, a little quicker still.)
    else out.lodestone = out.lodestone ? Math.min(out.lodestone, a.value) * 0.75 : a.value;
  }
  return { stats, skills, bonds, taught, squires, ...out };
}

/** What two skills' lines do for the one they were fused into. */
export function fusedBonus(parts: readonly (SkillBonus | undefined)[]): SkillBonus | undefined {
  const [first, ...rest] = parts.filter((p) => p !== undefined);
  return rest.reduce((a, b) => {
    const both = new Map(a.turns);
    for (const [id, n] of b.turns) grow(both, id, n);
    return {
      damage: a.damage + b.damage - 1,
      cooldown: a.cooldown * b.cooldown,
      area: a.area + b.area - 1,
      shots: a.shots + b.shots,
      turns: both,
    };
  }, first);
}
