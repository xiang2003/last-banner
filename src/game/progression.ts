import { xpToNext } from "../content/balance";
import { PASSIVES, WEAPONS, type PassiveId, type PassiveStats, type WeaponId } from "../content/upgrades";
import { shuffled, type Rng } from "../util/rng";

export const MAX_WEAPONS = 6;
export const MAX_PASSIVES = 6;
export const HEAL_OFFER_AMOUNT = 30;

/** One level-up card. `level` is the level the item reaches if the card is taken. */
export type Offer =
  | { kind: "weapon"; id: WeaponId; level: number }
  | { kind: "passive"; id: PassiveId; level: number }
  | { kind: "heal"; amount: number };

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

/** What the hero carries: weapon and passive levels. */
export class Loadout {
  readonly weapons = new Map<WeaponId, number>();
  readonly passives = new Map<PassiveId, number>();

  reset(startingWeapon: WeaponId): void {
    this.weapons.clear();
    this.passives.clear();
    this.weapons.set(startingWeapon, 1);
  }

  /** Every card that could be offered right now. */
  candidates(): Offer[] {
    const out: Offer[] = [];
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      const level = this.weapons.get(id) ?? 0;
      const canAdd = level > 0 || this.weapons.size < MAX_WEAPONS;
      if (canAdd && level < WEAPONS[id].levels.length) out.push({ kind: "weapon", id, level: level + 1 });
    }
    for (const id of Object.keys(PASSIVES) as PassiveId[]) {
      const level = this.passives.get(id) ?? 0;
      const canAdd = level > 0 || this.passives.size < MAX_PASSIVES;
      if (canAdd && level < PASSIVES[id].levels.length) out.push({ kind: "passive", id, level: level + 1 });
    }
    return out;
  }

  /** Up to `n` distinct cards; a heal card when everything is maxed. */
  rollOffers(rng: Rng, n = 3): Offer[] {
    const pool = this.candidates();
    if (pool.length === 0) return [{ kind: "heal", amount: HEAL_OFFER_AMOUNT }];
    return shuffled(pool, rng).slice(0, n);
  }

  apply(offer: Offer): void {
    if (offer.kind === "weapon") this.weapons.set(offer.id, offer.level);
    else if (offer.kind === "passive") this.passives.set(offer.id, offer.level);
  }

  /** All passives combined: multipliers multiply, bonuses add. */
  passiveStats(): PassiveStats {
    const total: PassiveStats = { moveSpeedMul: 1, maxHpBonus: 0, pickupRadiusMul: 1 };
    for (const [id, level] of this.passives) {
      const s = PASSIVES[id].levels[level - 1];
      total.moveSpeedMul *= s.moveSpeedMul;
      total.maxHpBonus += s.maxHpBonus;
      total.pickupRadiusMul *= s.pickupRadiusMul;
    }
    return total;
  }
}

/** Card title and text for the UI. */
export function describeOffer(offer: Offer): { title: string; tag: string; text: string } {
  if (offer.kind === "heal") return { title: "急救", tag: "回復", text: `回復 ${offer.amount} 生命` };
  const def = offer.kind === "weapon" ? WEAPONS[offer.id] : PASSIVES[offer.id];
  const tag = offer.level === 1 ? (offer.kind === "weapon" ? "新武器" : "新能力") : `Lv ${offer.level}`;
  return { title: def.name, tag, text: def.describe(offer.level) };
}
