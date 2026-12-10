import { CURSES, type CurseId } from "../content/endless";
import { formInfo, type FormId } from "../content/evolutions";
import type { PixelArt } from "../content/icons";
import { PASSIVE_ICONS, WEAPON_ICONS, formIcon } from "../content/loadoutIcons";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "../content/upgrades";
import { drawPixelArt } from "../render/markers";
import { el } from "./dom";

/**
 * - normal: still levelling.
 * - max: at its last level (a weapon now waits for a soul crystal to evolve).
 * - evolved / awakened: became something new; drawn with a gold frame.
 */
export type SlotState = "normal" | "max" | "evolved" | "awakened";

/** One tile of the bar. */
export interface Slot {
  /** Which icon: "w:<weapon>", "f:<form>" or "p:<passive>". */
  icon: string;
  /** Corner badge: the level, MAX, ✦ (evolved) or ✧ (awakened). */
  badge: string;
  state: SlotState;
  /** Shown on hover. */
  title: string;
}

/** What the bar shows: the hero's weapons, its passives, and endless mode's extras as text. */
export interface LoadoutView {
  weapons: Slot[];
  passives: Slot[];
  extras: string[];
}

export interface LoadoutInput {
  weapons: ReadonlyMap<WeaponId, number>;
  passives: ReadonlyMap<PassiveId, number>;
  evolved: (id: WeaponId) => FormId | undefined;
  awakened: (id: PassiveId) => boolean;
  boosts: number;
  curses: readonly CurseId[];
}

/** The bar's contents for a loadout (no DOM: the rules are tested apart from the drawing). */
export function loadoutView(input: LoadoutInput): LoadoutView {
  const weapons = [...input.weapons].map(([id, level]): Slot => {
    const def = WEAPONS[id];
    const form = input.evolved(id);
    if (form) {
      const info = formInfo(id, form);
      return {
        icon: `f:${form}`,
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
  });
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
  return { weapons, passives, extras };
}

/** The pixel art behind an icon key. */
function artOf(icon: string, weapons: ReadonlyMap<string, WeaponId>): PixelArt {
  const [kind, id] = icon.split(":") as [string, string];
  if (kind === "w") return WEAPON_ICONS[id as WeaponId];
  if (kind === "p") return PASSIVE_ICONS[id as PassiveId];
  return formIcon(weapons.get(id)!, id as FormId);
}

/**
 * The HUD's bottom-left bar: a row of weapon tiles over a row of passive tiles, each a pixel icon
 * with its level in the corner. Rebuilt only when the loadout changes.
 */
export class LoadoutBar {
  readonly root: HTMLDivElement;
  private shown = "";
  /** Icons drawn once per key, as image URLs. */
  private readonly urls = new Map<string, string>();

  constructor(parent: HTMLElement) {
    this.root = el(parent, "div", "ui-loadout");
  }

  update(input: LoadoutInput): void {
    const view = loadoutView(input);
    const key = JSON.stringify(view);
    if (key === this.shown) return;
    this.shown = key;
    // Which weapon each form belongs to, to find its base icon.
    const forms = new Map<string, WeaponId>();
    for (const id of input.weapons.keys()) {
      const form = input.evolved(id);
      if (form) forms.set(form, id);
    }
    this.root.replaceChildren();
    this.row(view.weapons, forms, "ui-loadout-weapons");
    const passives = this.row(view.passives, forms, "ui-loadout-passives");
    for (const text of view.extras) el(passives, "span", "ui-loadout-extra", text);
  }

  private row(
    slots: readonly Slot[],
    forms: ReadonlyMap<string, WeaponId>,
    className: string,
  ): HTMLDivElement {
    const row = el(this.root, "div", `ui-loadout-row ${className}`);
    for (const slot of slots) {
      const tile = el(row, "div", `ui-slot ui-slot-${slot.state}`);
      tile.title = slot.title;
      const img = el(tile, "img", "ui-slot-icon");
      img.src = this.url(slot.icon, forms);
      img.alt = slot.title.split("\n")[0];
      el(tile, "span", "ui-slot-badge", slot.badge);
    }
    return row;
  }

  private url(icon: string, forms: ReadonlyMap<string, WeaponId>): string {
    let url = this.urls.get(icon);
    if (!url) {
      url = drawPixelArt(artOf(icon, forms)).toDataURL();
      this.urls.set(icon, url);
    }
    return url;
  }
}
