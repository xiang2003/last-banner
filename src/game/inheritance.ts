/**
 * What passes from a fallen army to the next (殘旗遺志): the best a run had when it ended, the cards
 * its banner opens for the loadout of whoever raises it, what taking one does, and its words.
 */
import { ARMY, SOLDIERS, STAR_TRAITS, type SoldierId } from "../content/army";
import { LEGACY, whoFell, type FallenBanner } from "../content/legacy";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "../content/upgrades";
import type { DamageMeter } from "./DamageMeter";
import type { Loadout } from "./progression";

/** One thing inherited: what the hero has of it now (0: nothing), and the level or star it comes to. */
export type Heirloom =
  | { what: "weapon"; id: WeaponId; before: number; after: number }
  | { what: "soldier"; id: SoldierId; before: number; after: number }
  | { what: "passive"; id: PassiveId; before: number; after: number };

export type InheritOffer = { kind: "inherit"; from: FallenBanner } & Heirloom;

const MAX_STAR = ARMY.starMul.length;

/**
 * The best of a run: the weapon that dealt the most (a fused or evolved one as the weapon it was made
 * of), the kind of soldier with the most stars (of equals the one that dealt the most) and the passive
 * at the highest level.
 */
export function bestOf(
  loadout: Loadout,
  meter: DamageMeter,
): Pick<FallenBanner, "weapon" | "soldier" | "passive"> {
  const dealtBy = (kind: "weapon" | "soldier") => {
    const rows = new Map<string, number>(meter.list(kind).map((r) => [r.id, r.damage]));
    return (id: string | undefined) => (id === undefined ? 0 : (rows.get(id) ?? 0));
  };
  const weapon = dealtBy("weapon");
  const soldier = dealtBy("soldier");
  // A fused skill's damage is metered under its own name.
  const dealt = (id: WeaponId) => weapon(id) + weapon(loadout.fused.get(id));
  const [w] = [...loadout.weapons].toSorted(([a], [b]) => dealt(b) - dealt(a));
  const [s] = loadout.roster.list().toSorted((a, b) => b.star - a.star || soldier(b.type) - soldier(a.type));
  const [p] = [...loadout.passives].toSorted(([, a], [, b]) => b - a);
  return {
    weapon: w ? { id: w[0], level: w[1] } : null,
    soldier: s ? { id: s.type, star: s.star } : null,
    passive: p ? { id: p[0], level: p[1] } : null,
  };
}

/**
 * The cards of `from`'s banner for `loadout`: weapon, soldier, passive, without those already `taken`
 * and without any that would do nothing (no `free` slot for it, already at its maximum, banished
 * this run).
 */
export function heirlooms(
  from: FallenBanner,
  loadout: Loadout,
  free: { weapon: boolean; passive: boolean },
  taken: ReadonlySet<Heirloom["what"]>,
): InheritOffer[] {
  const more = from.generation >= LEGACY.higherFrom ? 1 : 0;
  const { weapons, passives, roster, banished } = loadout;
  const out: InheritOffer[] = [];
  const { weapon, soldier, passive } = from;

  if (weapon && !taken.has("weapon") && !banished.has(`weapon:${weapon.id}`)) {
    const { id } = weapon;
    const before = weapons.get(id) ?? 0;
    const wanted = before > 0 ? before + LEGACY.weapon.gains : Math.min(weapon.level, LEGACY.weapon.joins);
    const after = Math.min(wanted + more, WEAPONS[id].levels.length);
    if (after > before && (before > 0 || free.weapon))
      out.push({ kind: "inherit", from, what: "weapon", id, before, after });
  }

  if (soldier && !taken.has("soldier") && !banished.has(`recruit:${soldier.id}`)) {
    const { id } = soldier;
    if (roster.list().some((e) => e.type === id)) {
      // The highest of them that can still rise; a merge on the way may take it one further.
      const next = roster.promotions().find((p) => p.type === id);
      if (next) {
        const after = Math.min(next.star + LEGACY.soldier.gains - 1 + more, MAX_STAR);
        out.push({ kind: "inherit", from, what: "soldier", id, before: next.from, after });
      }
    } else if (roster.size < ARMY.maxSoldiers) {
      const after = Math.min(Math.min(soldier.star, LEGACY.soldier.joins) + more, MAX_STAR);
      out.push({ kind: "inherit", from, what: "soldier", id, before: 0, after });
    }
  }

  if (passive && !taken.has("passive") && !banished.has(`passive:${passive.id}`)) {
    const { id } = passive;
    const before = passives.get(id) ?? 0;
    const after = Math.min(before + LEGACY.passive.gains + more, PASSIVES[id].levels.length);
    const idle = "army" in PASSIVES[id] && roster.size === 0;
    if (after > before && !idle && (before > 0 || free.passive))
      out.push({ kind: "inherit", from, what: "passive", id, before, after });
  }
  return out;
}

/** Take an inherited thing into `loadout`. */
export function inherit(loadout: Loadout, gift: Heirloom): void {
  if (gift.what === "weapon") loadout.weapons.set(gift.id, gift.after);
  else if (gift.what === "passive") loadout.passives.set(gift.id, gift.after);
  else if (gift.before === 0) loadout.roster.welcome(gift.id, gift.after);
  else {
    let star: number | undefined = gift.before;
    while (star !== undefined && star < gift.after) star = loadout.roster.promote(gift.id, star)?.star;
  }
}

/** One thing a banner holds, at the level (★) it had when its army fell. */
export interface Bequest {
  what: Heirloom["what"];
  id: Heirloom["id"];
  level: number;
}

/** All that `banner` holds, in the order of its cards. */
export function bequest({ weapon, soldier, passive }: FallenBanner): Bequest[] {
  const out: Bequest[] = [];
  if (weapon) out.push({ what: "weapon", ...weapon });
  if (soldier) out.push({ what: "soldier", id: soldier.id, level: soldier.star });
  if (passive) out.push({ what: "passive", ...passive });
  return out;
}

/** What an inherited thing is called, and the level or star it has: 「火球投擲 Lv 3」, 「步兵 ★2」. */
export function heirloomName(what: Heirloom["what"], id: Heirloom["id"], level: number): string {
  if (what === "soldier") return `${SOLDIERS[id as SoldierId].name} ★${level}`;
  const def = what === "weapon" ? WEAPONS[id as WeaponId] : PASSIVES[id as PassiveId];
  return `${def.name} Lv ${level}`;
}

/** The words on an inheritance's card: what it gives, and from whom. */
export function describeHeirloom(offer: InheritOffer): {
  title: string;
  tag: string;
  text: string;
  note: string;
  awaken?: boolean;
  lines?: { name: string; text: string }[];
} {
  const { before, after, from } = offer;
  const note = `遺志：${whoFell(from)}`;
  if (offer.what === "soldier") {
    const def = SOLDIERS[offer.id];
    return {
      title: def.name,
      tag: before === 0 ? `★${after} 直接入隊` : `★${before} → ★${after}`,
      text: before === 0 ? def.blurb : "不需要同伴，直接升星",
      note,
      lines: STAR_TRAITS[offer.id]
        .slice(Math.max(0, before - 1), after - 1)
        .map((t, k) => ({ name: `★${Math.max(1, before) + k + 1}「${t.name}」`, text: t.text })),
    };
  }
  const def = offer.what === "weapon" ? WEAPONS[offer.id] : PASSIVES[offer.id];
  const tag = before === 0 ? `直接學會 Lv ${after}` : `Lv ${before} → Lv ${after}`;
  // What the levels gained bring, each said once.
  const gains = new Set<string>();
  for (let l = before + 1; l <= after; l++) gains.add(def.describe(l));
  if (offer.what === "weapon") {
    return { title: def.name, tag, text: before === 0 ? def.describe(1) : [...gains].join("；"), note };
  }
  const { awakening } = PASSIVES[offer.id];
  const awaken = after === def.levels.length;
  return {
    title: def.name,
    tag: awaken ? `${tag}・覺醒` : tag,
    text: gains.size === 1 ? `每級：${[...gains][0]}` : [...gains].join("；"),
    note,
    awaken,
    lines: awaken ? [{ name: `覺醒「${awakening.name}」`, text: awakening.text }] : undefined,
  };
}
