import {
  ARMY,
  BASE_FACTIONS,
  SOLDIERS,
  STAR_TRAITS,
  type FactionId,
  type SoldierDef,
  type SoldierId,
} from "../content/army";
import { BALANCE, xpToNext } from "../content/balance";
import {
  CORRUPTION,
  CURSES,
  CURSE_IDS,
  ENDLESS_BOOSTS,
  ENDLESS_BOOST_IDS,
  type CurseId,
  type EndlessBoostId,
} from "../content/endless";
import { formInfo, formsOf, type FormId } from "../content/evolutions";
import { ENEMIES } from "../content/enemies";
import { fusionDef, type FusionId } from "../content/fusions";
import type { FallenBanner } from "../content/legacy";
import { PROMOTION_CARDS } from "../content/relics";
import { STAKES } from "../content/schools";
import { BLESSINGS, LAWS, floorRewards, type BlessingId, type Floor } from "../content/tower";
import {
  AWAKEN,
  GAMBLE,
  NO_PASSIVES,
  opensAfter,
  PASSIVES,
  WEAPONS,
  type PassiveId,
  type PassiveStats,
  type WeaponId,
} from "../content/upgrades";
import { shuffled, weightedOrder, type Rng } from "../util/rng";
import type { Choice, End } from "../content/fates";
import { RESTS, STOPS, type RestId } from "../content/march";
import { TACTICS, type TacticId } from "../content/sand";
import { EDICTS, type EdictId } from "../content/throne";
import type { Stop } from "./march/Route";
import { Roster } from "./army/Roster";
import { describeFusion, fuse, fusionCards, recipeWeights, remnantsOf, type Remnant } from "./fusion";
import { describeHeirloom, heirlooms, inherit, type Heirloom, type InheritOffer } from "./inheritance";

export const MAX_WEAPONS = 6;
export const MAX_PASSIVES = 6;
export const HEAL_OFFER_AMOUNT = 30;
const UPGRADE_DRAFT_SIZE = 3;
/**
 * How much likelier a recruit card is to be drafted when the soldier is already in the army
 * (another of the same kind, toward a merge). Everything else weighs 1.
 */
export const OWNED_OFFER_WEIGHT = 1.25;
/**
 * With more kinds of soldiers than this to draw from, one the army has weighs more by as much: otherwise
 * every land won, and every soldier it brings, would put the third of a kind (and ★3) farther off.
 */
export const RECRUIT_KINDS = 30;
/**
 * The same for the next level of a weapon or passive the hero has. Heavier than for soldiers: with
 * eight weapons and twelve passives to draw from, a lighter weight spreads a run over too many
 * half-levelled things (docs/DECISIONS.md, 46).
 */
export const OWNED_UPGRADE_WEIGHT = 1.7;
/** And of a weapon the hero's equipment has lines about (on top of the others): a piece should not lie idle. */
export const FAVOURED_WEIGHT = 1.5;

/**
 * A level-up offers either weapons and passives, or (every few levels) soldiers to recruit. An
 * elite's chest is no choice: it raises one to three of the skills the hero has, a level each (with
 * nothing to raise, it is a level-up). The camp's opening drafts come before the first enemy: a new
 * soldier (startSoldier), a new weapon or passive (startSkill). A rune draft (the swamp's secret)
 * raises one passive to its max level at once; a promotion (將星) raises one soldier a star; a fusion
 * (融合之核) makes one new skill of a complete recipe. 通天塔 asks whether to go in or on (tower) and
 * grants 塔之恩賜 (blessing). A fallen army's banner, raised again, leaves something of theirs (inherit).
 */
export type DraftKind =
  | "upgrade"
  | "recruit"
  | "chest"
  | "evolve"
  | "corrupt"
  | "startSoldier"
  | "startSkill"
  | "rune"
  | "promote"
  | "fuse"
  | "tower"
  | "blessing"
  | "inherit"
  | "road"
  | "rest"
  | "chance"
  | "edict"
  /** 沙盤推演: one buys and sets up (there are no cards to it), and picks a stratagem. */
  | "plan"
  | "tactic";

/** Whether weapon `id` comes with a stage won, rather than from the start. */
const opensLater = (id: WeaponId): boolean => opensAfter(id) !== undefined;

/** Whether `kind` is one of the camp's opening drafts. */
export function isOpeningDraft(kind: DraftKind): kind is "startSoldier" | "startSkill" {
  return kind === "startSoldier" || kind === "startSkill";
}

/** Which kind of draft reaching `level` gives, with a recruit draft every `every` levels. */
export function draftKindAt(level: number, every: number = ARMY.recruitEvery): "upgrade" | "recruit" {
  return level % every === 0 ? "recruit" : "upgrade";
}

/** A weapon or a passive, and the level it reaches. */
export type SkillOffer =
  { kind: "weapon"; id: WeaponId; level: number } | { kind: "passive"; id: PassiveId; level: number };

/** One level-up card. `level` is the level the item reaches if the card is taken. */
export type Offer =
  | SkillOffer
  /** 蓋牌: a card face down. A die has said already what is under it: a skill so many levels up, or nothing. */
  | { kind: "gamble"; pips: number; prize: SkillOffer | null }
  /** 加注: the next card, face down; `joker` is the chance that it is the one that takes all (card: null). */
  | { kind: "stake"; joker: number; card: SkillOffer | null }
  /** `star` is the star the new soldier ends up as (> 1 when the card completes a merge). */
  | { kind: "recruit"; id: SoldierId; star: number; isNew: boolean }
  | { kind: "heal"; amount: number }
  /** 將星: a soldier at star `from` gains one; `star` is where it ends up (one more, or a merge's). */
  | { kind: "promote"; id: SoldierId; from: number; star: number }
  /** Evolve a max-level weapon into one of its forms (a soul crystal's draft). */
  | {
      kind: "evolve";
      id: WeaponId;
      form: FormId;
      /** The weapon is a fused skill by now: the form becomes its 殘響. */
      into?: FusionId;
    }
  /** 融合之核: turn a completed recipe's weapons into one fused skill, beside which `kept` goes on. */
  | { kind: "fuse"; id: FusionId; kept?: readonly Remnant[] }
  /** Endless mode, everything maxed: a small boost that stacks; `stacks` is the count after taking it. */
  | { kind: "endless"; id: EndlessBoostId; stacks: number }
  /** Endless mode's corruption draft: take a curse for more merit, or refuse. */
  | { kind: "curse"; id: CurseId }
  | { kind: "refuse" }
  /** 通天塔: into `floor` (or on up to it, `inside`), or not. */
  | { kind: "tower"; go: boolean; floor: Floor; inside: boolean; seals: number }
  /** 塔之恩賜. */
  | { kind: "blessing"; id: BlessingId }
  /** 殘旗遺志: a weapon, a soldier or a passive of the army that fell here before. */
  | InheritOffer
  /** 遠征: the road to one of the stops ahead, and what a night in the camp is spent on. */
  | { kind: "road"; stop: Stop }
  | { kind: "rest"; id: RestId }
  /** 奇遇: something one can do, and what has come of it. */
  | { kind: "fate"; choice: Choice }
  | { kind: "onward"; choice: Choice; end: End }
  /** 換你當魔王: what a new watch of the night brings the horde. */
  | { kind: "edict"; id: EdictId }
  /** 沙盤推演: a stratagem for the rest of the table. */
  | { kind: "tactic"; id: TacticId };

/**
 * A corruption draft: up to `CORRUPTION.choices` curses not taken yet, then a refuse card; empty
 * when every curse is taken.
 */
export function curseOffers(taken: readonly CurseId[], rng: Rng): Offer[] {
  const left = CURSE_IDS.filter((id) => !taken.includes(id));
  if (left.length === 0) return [];
  const curses = shuffled(left, rng)
    .slice(0, CORRUPTION.choices)
    .map((id): Offer => ({ kind: "curse", id }));
  return [...curses, { kind: "refuse" }];
}

/** Experience and level. Pure bookkeeping: the caller decides what a level-up does. */
export class Experience {
  level = 1;
  xp = 0;

  /** Add XP and return how many levels were gained (can be more than one). */
  add(amount: number): number {
    this.xp += amount;
    let gained = 0;
    while (this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      this.level++;
      gained++;
    }
    return gained;
  }

  /** Progress toward the next level, 0..1. */
  get progress(): number {
    return this.xp / xpToNext(this.level);
  }

  reset(): void {
    this.level = 1;
    this.xp = 0;
  }
}

/** The card an offer stands for, across levels: what a banish takes out of the pool. */
export function offerKey(offer: Offer): string | null {
  if (offer.kind === "weapon" || offer.kind === "passive" || offer.kind === "recruit") {
    return `${offer.kind}:${offer.id}`;
  }
  return null;
}

/** The last level a weapon or a passive has. */
export function maxLevel({ kind, id }: SkillOffer): number {
  return kind === "weapon" ? WEAPONS[id].levels.length : PASSIVES[id].levels.length;
}

/** 蓋牌: what a card turned over had under it, in a few words. */
export function gambleResult({ pips, prize }: Extract<Offer, { kind: "gamble" }>): string {
  if (!prize) return `擲出 ${pips} 點：落空！下一張至少升兩級`;
  const { name } = prize.kind === "weapon" ? WEAPONS[prize.id] : PASSIVES[prize.id];
  return `擲出 ${pips} 點：${name} Lv ${prize.level}`;
}

/** Whether `offer` raises a weapon or passive the hero already has. */
export function isRaise(offer: Offer): boolean {
  return (offer.kind === "weapon" || offer.kind === "passive") && offer.level > 1;
}

/** What the hero carries: weapon and passive levels, and who is in the army. */
export class Loadout {
  readonly weapons = new Map<WeaponId, number>();
  readonly passives = new Map<PassiveId, number>();
  /** Weapons that have evolved, and into which form. */
  readonly evolved = new Map<WeaponId, FormId>();
  /** Every form taken this run, also those a fusion has used up since (for the codex). */
  readonly formsTaken = new Set<FormId>();
  /** Fused skills, by the weapon whose slot they took (it stays at its max level). */
  readonly fused = new Map<WeaponId, FusionId>();
  /** 殘響: the evolved forms that go on beside a fused skill, by the same weapon. */
  readonly remnants = new Map<WeaponId, readonly Remnant[]>();
  readonly roster = new Roster();
  /** Cards banished this run (`offerKey`): they are never offered again. */
  readonly banished = new Set<string>();
  /** Soldiers on a recruit draft (the camp's herald adds one). */
  recruitDraftSize: number = ARMY.recruitDraftSize;
  /** 尋寶符: the chance that a chest raises one more. */
  chestLuck = 0;
  /** 詞墜: the weapons the equipment worn has lines about; their cards come up more often. */
  favoured: ReadonlySet<WeaponId> = new Set();
  /** Cards on an opening draft (the camp's barracks and arsenal). */
  startSoldierDraftSize = 0;
  startSkillDraftSize = 0;
  /** Factions whose soldiers can be recruited (a faction opened by a stage joins after its win). */
  factions: ReadonlySet<FactionId> = new Set(BASE_FACTIONS);
  /** Soldiers a stage opens on their own that have joined (the others with an `opensAfter` are left out). */
  soldiers: ReadonlySet<SoldierId> = new Set();
  /** Weapons that stages have opened (the others with an `opensAfter` are left out). */
  opened: ReadonlySet<WeaponId> = new Set();
  /** The weights of the cards that lead to a fused skill, for the draft being rolled (`recipeWeights`). */
  private leaning: ReadonlyMap<string, number> = new Map();
  /** Endless mode: when upgrades run short, the draft fills with endless boosts. */
  endless = false;
  /** 蓋牌: an upgrade draft has one more card, face down; and the last one turned over was empty. */
  gambles = false;
  private consoled = false;
  /** 加注: upgrades are played for, card by card; and the last deal was lost to the joker. */
  stakes = false;
  private robbed = false;
  /** Endless boosts taken, and how many times each. */
  readonly boosts = new Map<EndlessBoostId, number>();
  /** 塔之恩賜 received, and floors of 通天塔 cleared (some count with them). */
  readonly blessings: BlessingId[] = [];
  towerFloors = 0;

  reset(startingWeapon: WeaponId): void {
    this.weapons.clear();
    this.evolved.clear();
    this.formsTaken.clear();
    this.fused.clear();
    this.remnants.clear();
    this.passives.clear();
    this.banished.clear();
    this.boosts.clear();
    this.blessings.length = 0;
    this.towerFloors = 0;
    this.consoled = this.robbed = false;
    this.leaning = new Map();
    this.roster.reset();
    this.weapons.set(startingWeapon, 1);
  }

  /** 奇效: weapon `id` from the start, or so many levels more of the one the hero has. */
  teach(id: WeaponId, levels: number): void {
    const level = (this.weapons.get(id) ?? 0) + levels;
    this.weapons.set(id, Math.min(level, WEAPONS[id].levels.length));
  }

  /** Passive `id` at once as far as it goes, awakened. */
  master(id: PassiveId): void {
    this.passives.set(id, PASSIVES[id].levels.length);
  }

  /** Every weapon and passive card that could be offered right now. */
  upgradeCandidates(): Offer[] {
    const out: Offer[] = [];
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      const level = this.weapons.get(id) ?? 0;
      if (level === 0 && ("exclusive" in WEAPONS[id] || (opensLater(id) && !this.opened.has(id)))) continue;
      const canAdd = level > 0 || this.weapons.size < MAX_WEAPONS;
      if (canAdd && level < WEAPONS[id].levels.length && !this.banished.has(`weapon:${id}`)) {
        out.push({ kind: "weapon", id, level: level + 1 });
      }
    }
    for (const id of Object.keys(PASSIVES) as PassiveId[]) {
      if ("army" in PASSIVES[id] && this.roster.size === 0) continue;
      const level = this.passives.get(id) ?? 0;
      const canAdd = level > 0 || this.passives.size < MAX_PASSIVES;
      if (canAdd && level < PASSIVES[id].levels.length && !this.banished.has(`passive:${id}`)) {
        out.push({ kind: "passive", id, level: level + 1 });
      }
    }
    return out;
  }

  /** The endless boosts that could be offered (the soldiers' ones only with an army). */
  endlessCandidates(): Offer[] {
    return ENDLESS_BOOST_IDS.filter((id) => !ENDLESS_BOOSTS[id].army || this.roster.size > 0).map((id) => ({
      kind: "endless",
      id,
      stacks: (this.boosts.get(id) ?? 0) + 1,
    }));
  }

  /**
   * Weapons a soul crystal can do something for, in the order they were first taken: at their max level
   * and not evolved yet; or fused by now, if the fused skill has no 殘響.
   */
  evolvable(): WeaponId[] {
    const out: WeaponId[] = [];
    for (const [id, level] of this.weapons) {
      if (level < WEAPONS[id].levels.length || this.evolved.has(id) || this.remnants.has(id)) continue;
      out.push(id);
    }
    return out;
  }

  /** 符文共鳴's cards: every passive held below its max level, straight to the max (it awakens). */
  runeOffers(): Offer[] {
    const out: Offer[] = [];
    for (const [id, level] of this.passives) {
      const max = PASSIVES[id].levels.length;
      if (level < max) out.push({ kind: "passive", id, level: max });
    }
    return out;
  }

  /** 將星's cards: who can gain a star, the highest stars first (none when nobody can). */
  promoteOffers(): Offer[] {
    return this.roster
      .promotions()
      .slice(0, PROMOTION_CARDS)
      .map(({ type, from, star }) => ({ kind: "promote", id: type, from, star }));
  }

  /** 融合之核's cards: every complete recipe (none when a fusion has just used up what it needs). */
  fuseOffers(): Offer[] {
    return fusionCards(this).map((id) => ({ kind: "fuse", id, kept: remnantsOf(id, this.evolved) }));
  }

  /** The cards of `from`'s raised banner, without what was `taken` of it already. */
  inheritOffers(from: FallenBanner, taken: ReadonlySet<Heirloom["what"]> = new Set()): InheritOffer[] {
    const free = { weapon: this.weapons.size < MAX_WEAPONS, passive: this.passives.size < MAX_PASSIVES };
    return heirlooms(from, this, free, taken);
  }

  /** The cards of a soul crystal bound to `weapon`: its three forms. */
  evolveOffers(weapon: WeaponId): Offer[] {
    const into = this.fused.get(weapon);
    return formsOf(weapon).map((form) => ({ kind: "evolve", id: weapon, form, ...(into && { into }) }));
  }

  /** Every soldier that could be recruited right now (none when the army is full and nothing merges). */
  recruitCandidates(): Offer[] {
    const out: Offer[] = [];
    for (const id of Object.keys(SOLDIERS) as SoldierId[]) {
      if (this.banished.has(`recruit:${id}`) || !this.factions.has(SOLDIERS[id].faction)) continue;
      if ((SOLDIERS[id] as SoldierDef).opensAfter && !this.soldiers.has(id)) continue;
      const preview = this.roster.preview(id);
      if (preview) out.push({ kind: "recruit", id, ...preview });
    }
    return out;
  }

  /**
   * The cards for one level-up. A recruit draft shows soldiers only and always includes a merge
   * when one is possible; if nobody can be recruited it falls back to upgrades. Upgrades fall back
   * to a heal card when everything is maxed; in endless mode, endless boosts fill whatever the
   * upgrades leave of the draft instead.
   */
  rollOffers(rng: Rng, kind: DraftKind): Offer[] {
    // Opening drafts: only what is new (a soldier at ★1 or toward a merge, a weapon or passive at
    // level 1), and nothing in their place when there is none.
    if (kind === "startSoldier") {
      return this.weighted(this.recruitCandidates(), rng).slice(0, this.startSoldierDraftSize);
    }
    if (kind === "startSkill") {
      const fresh = this.upgradeCandidates().filter((o) => "level" in o && o.level === 1);
      return this.weighted(fresh, rng).slice(0, this.startSkillDraftSize);
    }
    if (kind === "recruit") {
      const candidates = this.recruitCandidates();
      const crowd = Math.max(1, candidates.length / RECRUIT_KINDS);
      const weigh = (o: Offer) => {
        const weight = this.offerWeight(o);
        return weight > 1 ? weight * crowd : weight;
      };
      const pool = weightedOrder(candidates, weigh, rng);
      if (pool.length > 0) {
        const draft = pool.slice(0, this.recruitDraftSize);
        const merge = pool.find((o) => o.kind === "recruit" && o.star > 1);
        if (merge && !draft.includes(merge)) draft[draft.length - 1] = merge;
        return draft;
      }
    }
    if (kind === "chest") {
      const gains = this.chestOffers(rng);
      if (gains.length > 0) return gains;
    }
    const pool = this.upgradeCandidates();
    const size = this.upgradeDraftSize;
    if (this.stakes && pool.length > 0) return this.dealStakes(size - UPGRADE_DRAFT_SIZE, rng);
    if (this.endless && pool.length < size) {
      const boosts = shuffled(this.endlessCandidates(), rng);
      return this.withGamble([...this.weighted(pool, rng), ...boosts].slice(0, size), pool, rng);
    }
    if (pool.length === 0) return [{ kind: "heal", amount: HEAL_OFFER_AMOUNT }];
    return this.withGamble(this.weighted(pool, rng).slice(0, size), pool, rng);
  }

  /** `draft`, and for who plays it one card more, face down: any skill of `pool`, if possible none that shows. */
  private withGamble(draft: Offer[], pool: readonly Offer[], rng: Rng): Offer[] {
    // (The dice are only thrown for the gambler: everybody else's drafts stay as they are.)
    if (!this.gambles) return draft;
    const skills = pool.filter((o): o is SkillOffer => o.kind === "weapon" || o.kind === "passive");
    if (skills.length === 0) return draft;
    const least = this.consoled ? GAMBLE.consolation : 1;
    const pips = least + Math.floor(rng() * (7 - least));
    const levels = GAMBLE.levels[pips - 1];
    const hidden = skills.filter((o) => !draft.includes(o));
    const from = hidden.length > 0 ? hidden : skills;
    // One that can rise that far, if there is any.
    const roomy = from.filter((o) => maxLevel(o) - o.level + 1 >= levels);
    const choice = roomy.length > 0 ? roomy : from;
    const skill = choice[Math.floor(rng() * choice.length)];
    const level = Math.min(maxLevel(skill), skill.level + levels - 1);
    return [...draft, { kind: "gamble", pips, prize: levels > 0 ? { ...skill, level } : null }];
  }

  /** 加注: one card lies open (one more after a joker, and with 博學), the next beside it face down. */
  private dealStakes(more: number, rng: Rng): Offer[] {
    const open: Offer[] = [];
    for (let left = (this.robbed ? STAKES.consoled : 1) + more; left > 0; left--) {
      const next = this.nextStake(open, rng);
      if (next) open.push(next);
    }
    return this.raiseStake(open, rng);
  }

  /** `open` on the table, and the next card beside it, unless that was the last. */
  raiseStake(open: readonly Offer[], rng: Rng): Offer[] {
    const joker = STAKES.joker[open.length - 1];
    const next = joker === undefined ? null : this.nextStake(open, rng);
    if (!next) return [...open];
    return [...open, { kind: "stake", joker, card: rng() < joker ? null : next }];
  }

  /** A skill that is not on the table yet, and that there would still be room for with those that are. */
  private nextStake(open: readonly Offer[], rng: Rng): SkillOffer | null {
    const fresh = (kind: SkillOffer["kind"]) =>
      open.filter((o) => o.kind === kind && "level" in o && o.level === 1).length;
    const full = {
      weapon: this.weapons.size + fresh("weapon") >= MAX_WEAPONS,
      passive: this.passives.size + fresh("passive") >= MAX_PASSIVES,
    };
    const pool = this.upgradeCandidates().filter(
      (o): o is SkillOffer =>
        (o.kind === "weapon" || o.kind === "passive") &&
        !(o.level === 1 && full[o.kind]) &&
        !open.some((other) => offerKey(other) === offerKey(o)),
    );
    return (this.weighted(pool, rng)[0] as SkillOffer | undefined) ?? null;
  }

  /** The table is cleared: he has taken what lay on it, or the joker has. */
  settle(robbed: boolean): void {
    this.robbed = robbed;
  }

  /** What a chest raises, a level each: up to three of the weapons and passives the hero has (尋寶符: four). */
  private chestOffers(rng: Rng): Offer[] {
    const { two, three } = BALANCE.chest;
    const luck = rng();
    // (Rolled only by who wears the charm: without it the draws stay as they are.)
    const more = this.chestLuck > 0 && rng() < this.chestLuck ? 1 : 0;
    const count = more + (luck < three ? 3 : luck < three + two ? 2 : 1);
    return this.weighted(this.upgradeCandidates().filter(isRaise), rng).slice(0, count);
  }

  /** Cards in an upgrade draft: one more once 學識 has awakened (博學). */
  get upgradeDraftSize(): number {
    return this.isAwakened("learning") ? AWAKEN.learning.draftSize : UPGRADE_DRAFT_SIZE;
  }

  /** How likely `offer` is to be drafted, against other cards (an owned weight or 1). */
  offerWeight(offer: Offer): number {
    switch (offer.kind) {
      case "weapon":
      case "passive": {
        const favour = offer.kind === "weapon" && this.favoured.has(offer.id) ? FAVOURED_WEIGHT : 1;
        const leaning = this.leaning.get(`${offer.kind}:${offer.id}`);
        return favour * (leaning ?? (offer.level > 1 ? OWNED_UPGRADE_WEIGHT : 1));
      }
      case "recruit":
        return this.roster.list().some((e) => e.type === offer.id) ? OWNED_OFFER_WEIGHT : 1;
      default:
        return 1;
    }
  }

  private weighted(pool: Offer[], rng: Rng): Offer[] {
    this.leaning = recipeWeights(this);
    // The weapons of the far lands must not put off what the hero is building: that weighs more by as much.
    const fresh = pool.filter((o) => "level" in o && o.level === 1);
    const late = fresh.filter((o) => o.kind === "weapon" && opensLater(o.id)).length;
    const crowd = fresh.length > late ? fresh.length / (fresh.length - late) : 1;
    const weigh = (o: Offer) => {
      const weight = this.offerWeight(o);
      return weight > 1 ? weight * crowd : weight;
    };
    return weightedOrder(pool, weigh, rng);
  }

  apply(offer: Offer): void {
    if (offer.kind === "gamble") {
      this.consoled = offer.prize === null;
      if (offer.prize) this.apply(offer.prize);
    } else if (offer.kind === "weapon") this.weapons.set(offer.id, offer.level);
    else if (offer.kind === "passive") this.passives.set(offer.id, offer.level);
    else if (offer.kind === "recruit") this.roster.recruit(offer.id);
    else if (offer.kind === "promote") this.roster.promote(offer.id, offer.from);
    else if (offer.kind === "evolve") {
      const { id: weapon, form } = offer;
      if (this.fused.has(weapon)) this.remnants.set(weapon, [{ weapon, form }]);
      else this.evolved.set(weapon, form);
      this.formsTaken.add(form);
    } else if (offer.kind === "fuse") fuse(this, offer.id);
    else if (offer.kind === "endless") this.boosts.set(offer.id, offer.stacks);
    else if (offer.kind === "blessing") this.blessings.push(offer.id);
    else if (offer.kind === "inherit") inherit(this, offer);
  }

  /** Endless boosts taken so far, all kinds together. */
  get boostCount(): number {
    let n = 0;
    for (const stacks of this.boosts.values()) n += stacks;
    return n;
  }

  /** Whether passive `id` has reached its max level and awakened. */
  isAwakened(id: PassiveId): boolean {
    return (this.passives.get(id) ?? 0) >= PASSIVES[id].levels.length;
  }

  /** The passives that have awakened, in the order they were first taken. */
  awakened(): PassiveId[] {
    return [...this.passives.keys()].filter((id) => this.isAwakened(id));
  }

  /** All passives (and endless boosts) combined: multipliers (`…Mul`) multiply, everything else adds. */
  passiveStats(): PassiveStats {
    const total: PassiveStats = { ...NO_PASSIVES };
    const add = (s: Partial<PassiveStats>, times: number) => {
      for (const key of Object.keys(s) as (keyof PassiveStats)[]) {
        const v = s[key]!;
        total[key] = key.endsWith("Mul") ? total[key] * v ** times : total[key] + v * times;
      }
    };
    for (const [id, level] of this.passives) add(PASSIVES[id].levels[level - 1], 1);
    for (const [id, stacks] of this.boosts) add(ENDLESS_BOOSTS[id].stats, stacks);
    for (const id of this.blessings) {
      const { stats, perFloor } = BLESSINGS[id];
      if (stats) add(stats, perFloor ? this.towerFloors : 1);
    }
    return total;
  }
}

/**
 * Card title and text for the UI. `note`, when there is one, is a second line: for soldiers, what
 * the star brings (a merge) or what stars will bring (a new recruit).
 */
export function describeOffer(offer: Offer): {
  title: string;
  tag: string;
  text: string;
  note?: string;
  /** Further lines, each with a name (通天塔's laws). */
  lines?: { name: string; text: string }[];
} {
  if (offer.kind === "tower") {
    const { n, bosses, laws } = offer.floor;
    if (!offer.go)
      return offer.inside
        ? {
            title: "離開高塔",
            tag: "回到門前",
            text: "戰場從你離開的那一刻繼續。在塔外擊倒首領可得塔印，回來時從這一層打起",
          }
        : {
            title: "稍後",
            tag: "留在戰場",
            text: "高塔會一直在這裡。在塔外每擊倒一名首領得到一枚塔印，登塔時各換一個塔之恩賜",
          };
    return {
      title: offer.inside ? "繼續往上" : "進入",
      tag: `第 ${n} 層・${bosses.map((b) => ENEMIES[b].name).join("＋")}`,
      text: "塔裡的時間不影響塔外。開打後，擊敗首領之前不能離開",
      lines: [
        ...(offer.seals > 0 && !offer.inside
          ? [{ name: `塔印 ×${offer.seals}`, text: `入塔時先選 ${offer.seals} 次塔之恩賜` }]
          : []),
        ...laws.map((id) => ({ name: `塔律「${LAWS[id].name}」`, text: LAWS[id].text })),
        { name: "通過獎勵", text: floorRewards(n).join("、") },
      ],
    };
  }
  if (offer.kind === "blessing") {
    const { name, text } = BLESSINGS[offer.id];
    return { title: name, tag: "塔之恩賜", text, note: "持續到本局結束" };
  }
  if (offer.kind === "curse") {
    const curse = CURSES[offer.id];
    const merit = Math.round(CORRUPTION.merit * 100);
    return { title: curse.name, tag: `腐化・功勳 +${merit}%`, text: curse.text };
  }
  if (offer.kind === "refuse") {
    return { title: "拒絕腐化", tag: "維持現狀", text: "不接受詛咒，功勳也不加成" };
  }
  if (offer.kind === "heal") return { title: "急救", tag: "回復", text: `回復 ${offer.amount} 生命` };
  if (offer.kind === "gamble") {
    return {
      title: "蓋著的牌",
      tag: "隨機技能",
      text: "擲一顆骰子：1 落空，2–3 升一級，4–5 升兩級，6 升三級",
    };
  }
  if (offer.kind === "stake") {
    const odds = Math.round(offer.joker * 100);
    return { title: "再翻一張", tag: "加注", text: "翻到鬼牌，桌上的牌全部沒收", note: `鬼牌 ${odds}%` };
  }
  if (offer.kind === "endless") {
    const boost = ENDLESS_BOOSTS[offer.id];
    return { title: boost.name, tag: `無盡強化 ×${offer.stacks}`, text: boost.text };
  }
  if (offer.kind === "evolve") {
    const form = formInfo(offer.id, offer.form);
    const tag = offer.into ? `${fusionDef(offer.into).name}・殘響` : `${WEAPONS[offer.id].name}・進化`;
    return { title: form.name, tag, text: form.blurb };
  }
  if (offer.kind === "road") {
    const { kind, name } = offer.stop;
    return { title: name, tag: STOPS[kind].name, text: STOPS[kind].text, note: STOPS[kind].gain };
  }
  if (offer.kind === "fate")
    return { title: offer.choice.name, tag: STOPS.chance.name, text: offer.choice.text };
  if (offer.kind === "onward") {
    const clash = offer.end.boons.some((b) => b.kind === "fight");
    return { title: clash ? "拔刀" : "上路", tag: offer.choice.name, text: offer.end.words };
  }
  if (offer.kind === "rest")
    return { title: RESTS[offer.id].name, tag: "過一夜", text: RESTS[offer.id].text };
  if (offer.kind === "edict")
    return { title: EDICTS[offer.id].name, tag: "魔令", text: EDICTS[offer.id].text };
  if (offer.kind === "tactic")
    return { title: TACTICS[offer.id].name, tag: "計策", text: TACTICS[offer.id].text };
  if (offer.kind === "fuse") return describeFusion(offer.id);
  if (offer.kind === "inherit") return describeHeirloom(offer);
  if (offer.kind === "recruit") {
    const def = SOLDIERS[offer.id];
    const tag = offer.isNew ? "新兵種" : offer.star > 1 ? `合成 ★${offer.star}` : "增援";
    const [two, three] = STAR_TRAITS[offer.id];
    const gained = offer.star === 3 ? three : two;
    const note =
      offer.star > 1
        ? `★${offer.star}「${gained.name}」${gained.text}`
        : `升星：★2 ${two.name}／★3 ${three.name}`;
    return { title: `招募：${def.name}`, tag, text: def.blurb, note };
  }
  if (offer.kind === "promote") {
    // What each new star brings, in full: there is nothing else on the card to weigh.
    const gained = STAR_TRAITS[offer.id].slice(offer.from - 1, offer.star - 1);
    const merged = offer.star > offer.from + 1;
    const grows = (what: string, mul: readonly number[]) =>
      `${what} ×${mul[offer.from - 1]} → ×${mul[offer.star - 1]}`;
    const def: SoldierDef = SOLDIERS[offer.id];
    const heals = def.heal || def.healAll;
    return {
      title: def.name,
      tag: `★${offer.from} → ★${offer.star}${merged ? "（湊滿 3 名，直接合成）" : ""}`,
      text: gained.map((t) => `「${t.name}」${t.text}`).join("；"),
      note:
        def.role === "support"
          ? grows("生命", ARMY.starMul) + (heals ? `，${grows("治療", ARMY.healStarMul)}` : "")
          : grows("生命與傷害", ARMY.starMul),
    };
  }
  const def = offer.kind === "weapon" ? WEAPONS[offer.id] : PASSIVES[offer.id];
  const tag = offer.level === 1 ? (offer.kind === "weapon" ? "新武器" : "新能力") : `Lv ${offer.level}`;
  if (offer.kind === "passive" && offer.level === PASSIVES[offer.id].levels.length) {
    const awakening = PASSIVES[offer.id].awakening;
    return {
      title: def.name,
      tag: `Lv ${offer.level}・覺醒`,
      text: def.describe(offer.level),
      note: `覺醒「${awakening.name}」${awakening.text}`,
    };
  }
  return { title: def.name, tag, text: def.describe(offer.level) };
}
