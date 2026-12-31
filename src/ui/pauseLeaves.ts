import { isMet, type Bounty } from "../content/bounties";
import { fusionDef } from "../content/fusions";
import { gearDef, gearText } from "../content/gear";
import { GEAR_ICONS } from "../content/gearIcons";
import { FUSION_ICONS } from "../content/fusionIcons";
import { CHORD_GRADES, HARP_ICON, STRING_VOICES, VOICES } from "../content/harpist";
import { MENU_ICONS } from "../content/menuIcons";
import { SCHOOL_ICONS } from "../content/schoolIcons";
import { SCHOOLS } from "../content/schools";
import { recipesInReach, remnantText } from "../game/fusion";
import type { Session } from "../game/Session";
import type { PortraitSource } from "../render/Portraits";
import { affixList } from "./affixUi";
import { artImage } from "./art";
import { likeness } from "./bountyUi";
import { button, el } from "./dom";
import { gearName, gearTile } from "./gearUi";
import { iconImage } from "./LoadoutBar";
import type { Leaf } from "./PausePages";

/** 懸賞: what the board asks, and how far along this run is with it (`wanted`: those it can fulfil). */
export function wantedLeaf(
  session: Session,
  portraits: PortraitSource,
  wanted: () => readonly Bounty[],
): Leaf {
  return {
    name: "懸賞",
    art: MENU_ICONS.wanted,
    write: (page) => {
      const run = session.report();
      const all = wanted();
      for (const bounty of all) {
        const done = isMet(bounty, run);
        const row = el(page, "div", done ? "ui-wanted-row done" : "ui-wanted-row");
        likeness(el(row, "span", "ui-wanted-face"), bounty.art, portraits);
        el(row, "span", "ui-wanted-text", bounty.text);
        if (done) row.append(artImage(MENU_ICONS.tick, "chip-icon", "已達成"));
        else if (bounty.goal > 1) el(row, "span", "ui-wanted-count", `${bounty.count(run)} / ${bounty.goal}`);
      }
      return all.length > 0;
    },
  };
}

/** 裝備: the pieces the hero wears; the one tapped tells what it does. */
export function gearLeaf(session: Session): Leaf {
  let at = 0;
  const write = (page: HTMLElement): boolean => {
    const { gear } = session.boosts;
    if (gear.length === 0) return false;
    at = Math.min(at, gear.length - 1);
    const row = el(page, "div", "ui-gear-row");
    for (const [k, piece] of gear.entries()) {
      const b = button(row, k === at ? "ui-gear-piece on" : "ui-gear-piece", "", () => {
        at = k;
        page.replaceChildren();
        write(page);
      });
      b.title = gearName(piece);
      gearTile(b, piece);
      el(b, "span", "gear-name", gearDef(piece.id).name).dataset.quality = String(piece.quality);
    }
    el(page, "div", "ui-gear-text", gearText(gear[at]));
    affixList(page, gear[at].affixes);
    return true;
  };
  return { name: "裝備", art: GEAR_ICONS.bulwark, write };
}

/** 流派: the way the hero goes in this run, and what is different about it. */
export function schoolLeaf(session: Session): Leaf {
  const school = () => session.schoolId ?? "oath";
  return {
    name: "流派",
    art: SCHOOL_ICONS.oath,
    face: () => SCHOOL_ICONS[school()],
    write: (page) => {
      if (!session.schoolId) return false;
      const { name, role, text } = SCHOOLS[school()];
      const head = el(page, "div", "ui-school");
      head.append(artImage(SCHOOL_ICONS[school()], "ui-school-icon"));
      const words = el(head, "div", "ui-school-words");
      el(words, "b", "", name);
      el(words, "span", "", role);
      el(page, "div", "ui-school-text", text);
      return true;
    },
  };
}

/** 和弦: the harpist's strings and what each brings, and what a chord of enough of them does. */
export function harpLeaf({ harp, loadout, throne }: Session): Leaf {
  return {
    name: "和弦",
    art: HARP_ICON,
    write: (page) => {
      if (!harp.active || throne.on) return false;
      const { strings } = harp;
      const said = ({ text, lull, rouse }: { text: string; lull?: string; rouse?: string }) =>
        (harp.lulls && lull) || (harp.rouses && rouse) || text;
      const row = el(page, "div", "ui-harp");
      for (const { slot } of strings) {
        const fused = loadout.fused.get(slot);
        const form = loadout.evolved.get(slot);
        const part = el(row, "span", "ui-harp-string");
        const icon = fused ? `x:${fused}` : form ? `f:${slot}:${form}` : `w:${slot}`;
        part.append(iconImage(icon, "ui-harp-icon", ""));
        el(part, "span", "", said(VOICES[STRING_VOICES[slot]]));
      }
      for (const grade of CHORD_GRADES) {
        const has = strings.length >= grade.strings;
        const line = el(page, "div", has ? "ui-harp-grade on" : "ui-harp-grade");
        el(line, "b", "", `${grade.strings} 弦`);
        el(line, "span", "", said(grade));
      }
      return true;
    },
  };
}

/**
 * 融合配方: the fused skills the hero already has, then every recipe that involves something the hero owns,
 * how far each part is and what the fused skill would do.
 */
export function recipeLeaf({ loadout, throne }: Session): Leaf {
  return {
    name: "融合配方",
    art: FUSION_ICONS.constellation,
    write: (page) => {
      // (On the throne the hero is somebody else.)
      if (throne.on) return false;
      const reach = recipesInReach(loadout);
      el(page, "div", "ui-recipes-hint", "需要的項目全部滿級後，擊倒精英可得融合之核");
      for (const [slot, id] of loadout.fused) {
        const { name, text } = fusionDef(id);
        const row = el(page, "div", "ui-recipe done");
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
        const row = el(page, "div", ready ? "ui-recipe ready" : "ui-recipe");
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
      return reach.length + loadout.fused.size > 0;
    },
  };
}
