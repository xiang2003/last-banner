import { HERO_EMBLEM, isFaction, synergyDef, type SynergyId } from "../content/army";
import { SYNERGY_ICONS } from "../content/icons";
import type { SynergyState } from "../game/army/Army";
import { drawPixelArt } from "../render/markers";
import { colossusText } from "../content/colossi";

const iconUrls = new Map<SynergyId, string>();

/** A synergy's icon as an image URL (painted once, then shared by the panel and the cards). */
export function synergyIconUrl(id: SynergyId): string {
  let url = iconUrls.get(id);
  if (!url) {
    url = drawPixelArt(SYNERGY_ICONS[id]).toDataURL();
    iconUrls.set(id, url);
  }
  return url;
}

/** An <img> of a synergy's icon, drawn crisp. */
export function synergyIcon(id: SynergyId, className = "ui-trait-img"): HTMLImageElement {
  const img = document.createElement("img");
  img.className = className;
  img.src = synergyIconUrl(id);
  img.alt = synergyDef(id).name;
  img.draggable = false;
  return img;
}

/** Frame colour for a tier: none, bronze, silver, or gold once the last tier is reached. */
export function tierStyle(id: SynergyId, tier: number): "off" | "bronze" | "silver" | "gold" {
  if (tier <= 0) return "off";
  if (tier >= synergyDef(id).tiers.length) return "gold";
  return tier === 1 ? "bronze" : "silver";
}

function el<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  className: string,
  text = "",
): HTMLElementTagNameMap[K] {
  const e = parent.appendChild(document.createElement(tag));
  e.className = className;
  if (text) e.textContent = text;
  return e;
}

/**
 * The synergy column on the left of the screen, in the manner of auto-battlers: one row per
 * synergy the army has, active ones first. Each row is the icon in a tier-coloured frame with the count
 * toward the next tier; its name and what it gives are not on the field: hovering a row (or tapping it, on a touch screen) shows
 * every tier's effect.
 */
export class SynergyPanel {
  readonly root: HTMLDivElement;
  private key = "";

  constructor(parent: HTMLElement) {
    this.root = el(parent, "div", "ui-traits");
    // Touch: a tap opens a row's effects and closes the others; a tap anywhere else closes them.
    this.root.addEventListener("click", (e) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>(".ui-trait");
      for (const r of this.root.querySelectorAll(".ui-trait.open")) if (r !== row) r.classList.remove("open");
      row?.classList.toggle("open");
    });
    window.addEventListener(
      "pointerdown",
      (e) => {
        if (!this.root.contains(e.target as Node)) this.closeTips();
      },
      { capture: true },
    );
  }

  private closeTips(): void {
    for (const r of this.root.querySelectorAll(".ui-trait.open")) r.classList.remove("open");
  }

  /** `lent`: heads the hero's equipment adds. */
  update(
    states: readonly SynergyState[],
    emblem = HERO_EMBLEM,
    lent: ReadonlyMap<SynergyId, number> = new Map(),
  ): void {
    const shown = states
      .filter((s) => s.count > 0)
      // Active first (higher tiers first), then the closest to their next tier.
      .toSorted((a, b) => b.tier - a.tier || b.count - a.count);
    const key = shown.map((s) => `${s.id}:${s.count}`).join(",");
    if (key === this.key) return;
    this.key = key;
    this.root.replaceChildren();
    for (const s of shown) this.row(s, emblem, lent.get(s.id) ?? 0);
  }

  private row(state: SynergyState, emblem: SynergyId, lent: number): void {
    const { id, count, tier } = state;
    const def = synergyDef(id);
    const row = el(this.root, "div", `ui-trait ${tierStyle(id, tier)}`);
    row.dataset.id = id;
    const frame = el(row, "div", "ui-trait-icon");
    frame.append(synergyIcon(id));
    const next = def.tiers[tier]?.count;
    // On the row: the frame cuts off whatever reaches over its edge.
    el(row, "span", "ui-trait-count", next === undefined ? String(count) : `${count}/${next}`);
    const tip = el(row, "div", "ui-trait-tip");
    el(tip, "div", "ui-trait-tip-title", `${def.name}（${isFaction(id) ? "陣營" : "職業"}）`);
    for (const [k, t] of def.tiers.entries()) {
      const line = el(tip, "div", k < tier ? "ui-trait-tip-tier on" : "ui-trait-tip-tier");
      el(line, "span", "ui-trait-tip-count", String(t.count));
      el(line, "span", "", t.text);
    }
    if (next !== undefined) el(tip, "div", "ui-trait-tip-note", `再 ${next - count} 名升到下一級`);
    if (id === emblem) el(tip, "div", "ui-trait-tip-note", "英雄本身算 1 名");
    if (lent > 0) el(tip, "div", "ui-trait-tip-note", `裝備詞墜算 ${lent} 名`);
    if (isFaction(id)) el(tip, "div", "ui-trait-tip-note", colossusText(id));
  }
}
