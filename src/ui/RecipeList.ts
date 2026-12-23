import { fusionDef } from "../content/fusions";
import { recipesInReach, remnantText } from "../game/fusion";
import type { Session } from "../game/Session";
import { el } from "./dom";
import { iconImage } from "./LoadoutBar";

/**
 * The pause menu's 融合配方: the fused skills the hero already has, then every recipe that involves
 * something the hero owns, how far each part is and what the fused skill would do.
 */
export class RecipeList {
  private readonly root: HTMLDivElement;

  constructor(
    parent: HTMLElement,
    private readonly session: Session,
  ) {
    this.root = el(parent, "div", "ui-recipes");
  }

  render(): void {
    const { loadout } = this.session;
    this.root.replaceChildren();
    const reach = recipesInReach(loadout);
    this.root.style.display = reach.length + loadout.fused.size > 0 ? "" : "none";
    el(this.root, "div", "ui-recipes-title", "融合配方");
    el(this.root, "div", "ui-recipes-hint", "需要的項目全部滿級後，擊倒精英可得融合之核");
    for (const [slot, id] of loadout.fused) {
      const { name, text } = fusionDef(id);
      const row = el(this.root, "div", "ui-recipe done");
      const head = el(row, "div", "ui-recipe-head");
      head.append(iconImage(`x:${id}`, "ui-recipe-icon", name));
      el(head, "span", "ui-recipe-name", `◆${name}（已融合）`);
      el(row, "div", "ui-recipe-text", text);
      const kept = loadout.remnants.get(slot) ?? [];
      const line = el(row, "div", "ui-recipe-text ui-recipe-remnant");
      for (const { weapon, form } of kept)
        line.append(iconImage(`f:${weapon}:${form}`, "ui-recipe-icon", ""));
      el(line, "span", "", remnantText(kept));
    }
    for (const { id, parts } of reach) {
      const { name, text } = fusionDef(id);
      const ready = parts.every((p) => p.level >= p.max);
      const row = el(this.root, "div", ready ? "ui-recipe ready" : "ui-recipe");
      const head = el(row, "div", "ui-recipe-head");
      for (const p of parts) {
        const full = p.level >= p.max;
        const part = el(head, "span", full ? "ui-recipe-part full" : "ui-recipe-part");
        part.append(iconImage(`${p.kind === "weapon" ? "w" : "p"}:${p.id}`, "ui-recipe-icon", p.name));
        el(part, "span", "", `${p.name} ${full ? "滿級" : `${p.level}/${p.max}`}`);
      }
      const made = el(head, "span", "ui-recipe-name", "→");
      made.append(iconImage(`x:${id}`, "ui-recipe-icon", name), ready ? `${name}（等融合之核）` : name);
      el(row, "div", "ui-recipe-text", text);
    }
  }
}
