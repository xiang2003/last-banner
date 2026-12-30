import { affixText, type Affix, type TurnId } from "../content/affixes";
import { TURN_ICONS } from "../content/affixIcons";
import { CURSES, type CurseId } from "../content/endless";
import { BOONS, type BoonId } from "../content/secrets";
import { formInfo, type FormId } from "../content/evolutions";
import { FUSION_ICONS } from "../content/fusionIcons";
import { fusionDef, type FusionId } from "../content/fusions";
import type { PixelArt } from "../content/icons";
import { PASSIVE_ICONS, WEAPON_ICONS, formIcon } from "../content/loadoutIcons";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "../content/upgrades";
import { remnantText, type Remnant } from "../game/fusion";
import type { Offer } from "../game/progression";
import { drawPixelArt } from "../render/markers";
import { el } from "./dom";

/**
 * - normal: still levelling.
 * - max: at its last level (a weapon now waits for a soul crystal to evolve).
 * - evolved / awakened: became something new; drawn with a gold frame.
 * - fused: a 融合技; drawn with a two-coloured frame.
 */
export type SlotState = "normal" | "max" | "evolved" | "awakened" | "fused";

/** One tile of the bar. */
export interface Slot {
  /** Which icon: "w:<weapon>", "f:<weapon>:<form>", "x:<fusion>", "p:<passive>" or "t:<質變>". */
  icon: string;
  /** Corner badge: the level, MAX, ✦ (evolved), ✧ (awakened) or ◆ (fused). */
  badge: string;
  state: SlotState;
  /** Shown on hover. */
  title: string;
  /** 殘響: icons of the evolved forms that go on beside a fused skill. */
  remnants?: string[];
  /** 質變: what the equipment has made of it. */
  turns?: string[];
}

/** What the bar shows: the hero's weapons, its passives, and endless mode's extras as text. */
export interface LoadoutView {
  weapons: Slot[];
  passives: Slot[];
  extras: string[];
  /** Secrets' boons and a held key: a gold tag each, its text on hover. */
  boons: { text: string; title: string }[];
}

export interface LoadoutInput {
  weapons: ReadonlyMap<WeaponId, number>;
  passives: ReadonlyMap<PassiveId, number>;
  evolved: (id: WeaponId) => FormId | undefined;
  /** The fused skill in a weapon's slot. */
  fused?: (id: WeaponId) => FusionId | undefined;
  /** The evolved forms that go on beside it. */
  remnants?: (id: WeaponId) => readonly Remnant[];
  /** 詞墜: the equipment's lines about these skills. */
  lines?: (ids: readonly WeaponId[]) => readonly Affix[];
  awakened: (id: PassiveId) => boolean;
  boosts: number;
  curses: readonly CurseId[];
  /** Boons from the stage's secret. */
  boons?: readonly BoonId[];
  /** Carrying a secret's key. */
  key?: boolean;
  /** What is carried is a banner, not a key (淪陷王城), or fire (霜嶺雪原). */
  carried?: "key" | "banner" | "flame";
}

/** What a weapon has become, or how far it is. */
function weaponSlot(input: LoadoutInput, id: WeaponId, level: number): Slot {
  const def = WEAPONS[id];
  const fusion = input.fused?.(id);
  if (fusion) {
    const { name, text } = fusionDef(fusion);
    const kept = input.remnants?.(id) ?? [];
    return {
      icon: `x:${fusion}`,
      badge: "◆",
      state: "fused",
      title: `${name}（融合技）\n${text}\n${remnantText(kept)}`,
      remnants: kept.map((r) => `f:${r.weapon}:${r.form}`),
    };
  }
  const form = input.evolved(id);
  if (form) {
    const info = formInfo(id, form);
    return {
      icon: `f:${id}:${form}`,
      badge: "✦",
      state: "evolved",
      title: `${info.name}（${def.name}進化）\n${info.blurb}`,
    };
  }
  const max = def.levels.length;
  return level >= max
    ? {
        icon: `w:${id}`,
        badge: "MAX",
        state: "max",
        title: `${def.name} 等級 ${level}（滿級：撿到魂晶即可進化）`,
      }
    : {
        icon: `w:${id}`,
        badge: String(level),
        state: "normal",
        title: `${def.name} 等級 ${level} / ${max}`,
      };
}

/** The same with what the equipment has to say about it. */
function withLines(slot: Slot, { lines, fused }: LoadoutInput, id: WeaponId): Slot {
  const fusion = fused?.(id);
  const said = lines?.(fusion ? fusionDef(fusion).needs.weapons : [id]) ?? [];
  if (said.length === 0) return slot;
  const turns = said.flatMap((a) => (a.kind === "turn" ? [`t:${a.id}`] : []));
  return { ...slot, title: [slot.title, ...said.map((a) => `裝備・${affixText(a)}`)].join("\n"), turns };
}

/** The bar's contents for a loadout (no DOM: the rules are tested apart from the drawing). */
export function loadoutView(input: LoadoutInput): LoadoutView {
  const weapons = [...input.weapons].map(([id, level]) => withLines(weaponSlot(input, id, level), input, id));
  const passives = [...input.passives].map(([id, level]): Slot => {
    const def = PASSIVES[id];
    if (input.awakened(id)) {
      const a = def.awakening;
      return {
        icon: `p:${id}`,
        badge: "✧",
        state: "awakened",
        title: `${a.name}（${def.name}覺醒）\n${a.text}`,
      };
    }
    return {
      icon: `p:${id}`,
      badge: String(level),
      state: "normal",
      title: `${def.name} 等級 ${level} / ${def.levels.length}`,
    };
  });
  const extras = [
    ...(input.boosts > 0 ? [`∞無盡強化 ×${input.boosts}`] : []),
    ...input.curses.map((id) => `☠${CURSES[id].name}`),
  ];
  const boons = (input.boons ?? []).map((id) => ({
    text: `秘・${BOONS[id].name}`,
    title: `${BOONS[id].name}（戰場秘密）\n${BOONS[id].text}`,
  }));
  if (input.key && input.carried === "banner")
    boons.push({ text: "舊旗", title: "無主的舊旗\n它想回到出發的地方：跟著金色的光點走" });
  else if (input.key && input.carried === "flame")
    boons.push({ text: "不滅火", title: "千年不滅火\n把它放上起點旁的祭壇；在暴風雪裡太久，它就會熄" });
  else if (input.key) boons.push({ text: "鑰匙", title: "金鑰匙\n它在指引某處：跟著金色的光點走" });
  return { weapons, passives, extras, boons };
}

/**
 * The icon on a draft card, as the bar would show it once taken: a weapon (MAX at its last level),
 * a passive (awakened at its last level), or an evolved form. Other cards have none.
 */
export function offerIcon(offer: Offer): { icon: string; state: SlotState } | null {
  switch (offer.kind) {
    case "weapon":
      return {
        icon: `w:${offer.id}`,
        state: offer.level >= WEAPONS[offer.id].levels.length ? "max" : "normal",
      };
    case "passive":
      return {
        icon: `p:${offer.id}`,
        state: offer.level >= PASSIVES[offer.id].levels.length ? "awakened" : "normal",
      };
    case "evolve":
      return { icon: `f:${offer.id}:${offer.form}`, state: "evolved" };
    case "fuse":
      return { icon: `x:${offer.id}`, state: "fused" };
    case "inherit": {
      const { what: kind, id, after: level } = offer;
      return kind === "soldier" ? null : offerIcon({ kind, id, level } as Offer);
    }
    default:
      return null;
  }
}

/** The pixel art behind an icon key. */
export function artOf(icon: string): PixelArt {
  const [kind, id, form] = icon.split(":") as [string, string, string | undefined];
  if (kind === "w") return WEAPON_ICONS[id as WeaponId];
  if (kind === "p") return PASSIVE_ICONS[id as PassiveId];
  if (kind === "x") return FUSION_ICONS[id as FusionId];
  if (kind === "t") return TURN_ICONS[id as TurnId];
  return formIcon(id as WeaponId, form as FormId);
}

/** Icons drawn once per key, as image URLs (shared by the bar and the draft cards). */
const urls = new Map<string, string>();

/** A crisp pixel-art <img> for an icon key ("w:<weapon>", "f:<weapon>:<form>" or "p:<passive>"). */
export function iconImage(icon: string, className: string, alt: string): HTMLImageElement {
  let url = urls.get(icon);
  if (!url) {
    url = drawPixelArt(artOf(icon)).toDataURL();
    urls.set(icon, url);
  }
  const img = document.createElement("img");
  img.className = className;
  img.src = url;
  img.alt = alt;
  return img;
}

/**
 * The HUD's bottom-left bar: a row of weapon tiles over a row of passive tiles, each a pixel icon
 * with its level in the corner. Rebuilt only when the loadout changes.
 */
export class LoadoutBar {
  readonly root: HTMLDivElement;
  private shown = "";

  constructor(parent: HTMLElement) {
    this.root = el(parent, "div", "ui-loadout");
  }

  update(input: LoadoutInput): void {
    const view = loadoutView(input);
    const key = JSON.stringify(view);
    if (key === this.shown) return;
    this.shown = key;
    this.root.replaceChildren();
    this.row(view.weapons, "ui-loadout-weapons");
    const passives = this.row(view.passives, "ui-loadout-passives");
    for (const text of view.extras) el(passives, "span", "ui-loadout-extra", text);
    for (const boon of view.boons) el(passives, "span", "ui-loadout-boon", boon.text).title = boon.title;
  }

  private row(slots: readonly Slot[], className: string): HTMLDivElement {
    const row = el(this.root, "div", `ui-loadout-row ${className}`);
    for (const slot of slots) {
      const tile = el(row, "div", `ui-slot ui-slot-${slot.state}`);
      tile.title = slot.title;
      tile.append(iconImage(slot.icon, "ui-slot-icon", slot.title.split("\n")[0]));
      // What goes on beside a fused skill takes the place of the badge (its frame tells what it is).
      if (slot.remnants?.length) {
        const kept = el(tile, "span", "ui-slot-remnants");
        for (const icon of slot.remnants) kept.append(iconImage(icon, "ui-slot-remnant", ""));
      } else el(tile, "span", "ui-slot-badge", slot.badge);
      if (slot.turns?.length) {
        const turns = el(tile, "span", "ui-slot-turns");
        for (const icon of new Set(slot.turns)) turns.append(iconImage(icon, "ui-slot-turn", ""));
      }
    }
    return row;
  }
}
