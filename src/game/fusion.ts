/**
 * The rules of 融合技: which recipes a loadout has completed, what fusing does to it, when a 融合之核
 * falls, and the words that tell the player about it. Content is in content/fusions.ts.
 */
import { formInfo, type FormId } from "../content/evolutions";
import {
  CORE,
  FUSIONS,
  FUSION_CARDS,
  FUSION_IDS,
  fusionDef,
  REMNANT,
  type FusionId,
} from "../content/fusions";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "../content/upgrades";
import type { Rng } from "../util/rng";

/** The parts of the loadout these rules read. */
export interface FusionLoadout {
  readonly weapons: ReadonlyMap<WeaponId, number>;
  readonly passives: ReadonlyMap<PassiveId, number>;
  /** Fused skills, by the weapon whose slot they took. */
  readonly fused: ReadonlyMap<WeaponId, FusionId>;
}

/** One thing a recipe needs, and how far the hero has it. */
export interface RecipePart {
  kind: "weapon" | "passive";
  id: WeaponId | PassiveId;
  name: string;
  /** 0 when the hero does not have it. */
  level: number;
  max: number;
}

export interface Recipe {
  id: FusionId;
  /** Weapons first. */
  parts: RecipePart[];
}

/** What recipe `id` needs, weapons first. A weapon that is already a fused skill counts as missing. */
export function partsOf(id: FusionId, loadout: FusionLoadout): RecipePart[] {
  const { weapons, passive } = fusionDef(id).needs;
  const parts: RecipePart[] = weapons.map((w) => ({
    kind: "weapon",
    id: w,
    name: WEAPONS[w].name,
    level: loadout.fused.has(w) ? 0 : (loadout.weapons.get(w) ?? 0),
    max: WEAPONS[w].levels.length,
  }));
  parts.push({
    kind: "passive",
    id: passive,
    name: PASSIVES[passive].name,
    level: loadout.passives.get(passive) ?? 0,
    max: PASSIVES[passive].levels.length,
  });
  return parts;
}

const isDouble = (id: FusionId): boolean => fusionDef(id).needs.weapons.length > 1;
const complete = (part: RecipePart): boolean => part.level >= part.max;

/** The recipes whose every part is at its max level, the two-weapon ones first. */
export function readyFusions(loadout: FusionLoadout): FusionId[] {
  return FUSION_IDS.filter((id) => partsOf(id, loadout).every(complete)).toSorted(
    (a, b) => Number(isDouble(b)) - Number(isDouble(a)),
  );
}

/** The recipes a 融合之核 offers. */
export function fusionCards(loadout: FusionLoadout): FusionId[] {
  return readyFusions(loadout).slice(0, FUSION_CARDS);
}

/**
 * How many fusions could follow one another right now: ready recipes that share no weapon. (Counting
 * the one-weapon recipes first gives the most, as each weapon has only one.)
 */
export function fusionsPossible(loadout: FusionLoadout): number {
  const used = new Set<WeaponId>();
  let n = 0;
  for (const id of readyFusions(loadout).toReversed()) {
    const { weapons } = fusionDef(id).needs;
    if (weapons.some((w) => used.has(w))) continue;
    for (const w of weapons) used.add(w);
    n++;
  }
  return n;
}

/** 殘響: an evolved form that goes on beside the fused skill its weapon went into. */
export interface Remnant {
  weapon: WeaponId;
  form: FormId;
}

/** The evolved forms that would go on beside fused skill `id`. */
export function remnantsOf(id: FusionId, evolved: ReadonlyMap<WeaponId, FormId>): Remnant[] {
  return fusionDef(id).needs.weapons.flatMap((weapon) => {
    const form = evolved.get(weapon);
    return form ? [{ weapon, form }] : [];
  });
}

/**
 * Fuse recipe `id`: its first weapon's slot becomes the fused skill, a second weapon is gone (its
 * slot is free, and the weapon can be learnt anew). Their evolved forms go on as its 殘響; without any,
 * a later soul crystal can still give it one. The passive stays.
 */
export function fuse(
  loadout: {
    weapons: Map<WeaponId, number>;
    evolved: Map<WeaponId, FormId>;
    fused: Map<WeaponId, FusionId>;
    remnants: Map<WeaponId, readonly Remnant[]>;
  },
  id: FusionId,
): void {
  const [slot, second] = fusionDef(id).needs.weapons;
  const kept = remnantsOf(id, loadout.evolved);
  if (kept.length > 0) loadout.remnants.set(slot, kept);
  loadout.fused.set(slot, id);
  loadout.evolved.delete(slot);
  if (!second) return;
  loadout.weapons.delete(second);
  loadout.evolved.delete(second);
}

/**
 * The recipes that can still be made and involve something the hero has, the furthest along first
 * (in the order of the table among equals).
 */
export function recipesInReach(loadout: FusionLoadout): Recipe[] {
  const share = ({ parts }: Recipe) => parts.reduce((n, p) => n + p.level / p.max, 0) / parts.length;
  return FUSION_IDS.filter((id) => !fusionDef(id).needs.weapons.some((w) => loadout.fused.has(w)))
    .map((id) => ({ id, parts: partsOf(id, loadout) }))
    .filter(({ parts }) => parts.some((p) => p.level > 0))
    .toSorted((a, b) => share(b) - share(a));
}

/**
 * How much likelier the parts of the recipe the hero is furthest along with are to be drafted than a card
 * the hero has nothing of; and the passive that another weapon of theirs would fuse with.
 */
const LEAD_WEIGHT = 5;
const PARTNER_WEIGHT = 2.5;
/** A weapon calls for its partner from this level on. */
const PARTNER_FROM = 2;

/**
 * What the drafts lean toward, or nine particular cards would hardly ever turn up within ten minutes:
 * the weights by `kind:id`. Cards that are not in it keep theirs.
 */
export function recipeWeights(loadout: FusionLoadout): ReadonlyMap<string, number> {
  const weights = new Map<string, number>();
  let lead = true;
  for (const { parts } of recipesInReach(loadout)) {
    if (parts.every(complete)) continue;
    // Only the passive may still be missing, never a weapon: which ones to carry is the player's call.
    if (parts.some((p) => p.kind === "weapon" && p.level === 0)) continue;
    for (const p of parts) {
      const key = `${p.kind}:${p.id}`;
      if (lead && (p.level > 0 || parts[0].level >= PARTNER_FROM)) weights.set(key, LEAD_WEIGHT);
      else if (p.level === 0 && parts[0].level >= PARTNER_FROM && !weights.has(key)) {
        weights.set(key, PARTNER_WEIGHT);
      }
    }
    lead = false;
  }
  return weights;
}

/** A weapon or passive card, as far as recipes care. */
interface Card {
  kind: "weapon" | "passive";
  id: WeaponId | PassiveId;
  /** The level it would reach. */
  level: number;
}

const isPart = (p: RecipePart, card: Card): boolean => p.kind === card.kind && p.id === card.id;

/**
 * The line on an upgrade card that leads to a fused skill: what else it takes and how far that is, or
 * that taking the card completes it. Null when the hero has no other part of such a recipe.
 */
export function fusionHint(
  card: Card,
  loadout: FusionLoadout,
): { id: FusionId; text: string; completes: boolean; others: RecipePart[] } | null {
  for (const { id, parts } of recipesInReach(loadout)) {
    const own = parts.find((p) => isPart(p, card));
    const others = parts.filter((p) => !isPart(p, card));
    if (!own || !others.some((p) => p.level > 0)) continue;
    const { name } = fusionDef(id);
    if (card.level >= own.max && others.every(complete)) {
      return { id, text: `選它就達成融合條件 → ${name}`, completes: true, others };
    }
    const rest = others.map(
      (p) => `＋${p.name} ${complete(p) ? "已滿級" : `Lv.${p.max}（現在 ${p.level}）`}`,
    );
    return { id, text: `融合：${rest.join("")} → ${name}`, completes: false, others };
  }
  return null;
}

/** The share of its strength a 殘響 keeps, in words. */
export const REMNANT_POWER = `威力 ${Math.round(REMNANT.power * 100)}%`;

/** What goes on beside a fused skill, in a line (or how it could still come by something). */
export function remnantText(kept: readonly Remnant[] = []): string {
  if (kept.length === 0) return "還沒有殘響：撿到魂晶，可以選一種進化型態一起施放";
  return `殘響：${kept.map((r) => `「${formInfo(r.weapon, r.form).name}」`).join("與")}一起施放，${REMNANT_POWER}`;
}

/** The fuse card: what the skill does, what it uses up and what stays. */
export function describeFusion(id: FusionId): { title: string; tag: string; text: string; note: string } {
  const { name, needs, text } = fusionDef(id);
  const [slot, second] = needs.weapons.map((w) => WEAPONS[w].name);
  const uses = second ? `消耗：${slot}與${second}，空出一格武器欄` : `消耗：${slot}，原地換成這個技能`;
  const { name: passive, awakening } = PASSIVES[needs.passive];
  return {
    title: name,
    tag: second ? "雙技融合" : "融合技",
    text,
    note: `${uses}。保留：${passive}與覺醒「${awakening.name}」`,
  };
}

/** Watches one run: tells which recipes have just been completed, and when a 融合之核 falls. */
export class FusionWatch {
  /** Kills since a core last fell while one was wanted. */
  private kills = 0;
  private readonly told = new Set<FusionId>();

  reset(): void {
    this.kills = 0;
    this.told.clear();
  }

  /** The recipes completed since the last call. */
  completed(loadout: FusionLoadout): FusionId[] {
    const fresh = readyFusions(loadout).filter((id) => !this.told.has(id));
    for (const id of fresh) this.told.add(id);
    return fresh;
  }

  /**
   * Whether the enemy that just died leaves a core. `waiting`: cores already on the ground or picked
   * up and not used yet; there are never more than there are fusions to make. `great`: an elite or a
   * boss.
   */
  drops(loadout: FusionLoadout, waiting: number, great: boolean, rng: Rng): boolean {
    // Most of a run has no complete recipe: nothing to look up then.
    if (this.told.size === 0 || fusionsPossible(loadout) <= waiting) return false;
    this.kills++;
    if (!great && this.kills < CORE.pity && rng() >= CORE.chance) return false;
    this.kills = 0;
    return true;
  }
}

/** Whether `id` names a fused skill (the damage meter keeps them apart from the weapons). */
export function isFusion(id: string): id is FusionId {
  return id in FUSIONS;
}
