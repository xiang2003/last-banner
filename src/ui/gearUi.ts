import { QUALITIES, gearDef, type WornGear } from "../content/gear";
import { GEAR_ICONS, MATERIAL_ICONS } from "../content/gearIcons";
import type { Loot } from "../meta/forge";
import { affixFaces } from "./affixUi";
import { artImage, chip } from "./art";
import { el } from "./dom";

/** Equipment and the craftsman's materials, wherever they are shown. */

export const gearName = ({ id, quality }: WornGear): string => `${QUALITIES[quality]}${gearDef(id).name}`;

/** A piece on a small tile in the colour of its quality. */
export function gearTile(parent: HTMLElement, piece: WornGear): HTMLElement {
  const tile = el(parent, "span", "gear-tile");
  tile.dataset.quality = String(piece.quality);
  tile.title = gearName(piece);
  tile.append(artImage(GEAR_ICONS[piece.id], "gear-tile-icon", gearName(piece)));
  return tile;
}

/** 天鐵 and 塔心, as many as there are. */
export function materials(parent: HTMLElement, iron: number | string, core: number | string): void {
  chip(parent, MATERIAL_ICONS.iron, String(iron), "天鐵");
  chip(parent, MATERIAL_ICONS.core, String(core), "塔心");
}

/** What a run brought back for the craftsman (nothing: no line). */
export function lootLine(parent: HTMLElement, { iron, core, pieces }: Loot): void {
  if (iron === 0 && core === 0 && pieces.length === 0) return;
  const row = el(parent, "div", "ui-loot");
  if (iron > 0) chip(row, MATERIAL_ICONS.iron, `+${iron}`, "天鐵");
  if (core > 0) chip(row, MATERIAL_ICONS.core, `+${core}`, "塔心");
  for (const piece of pieces) {
    const got = el(row, "span", "ui-loot-piece");
    gearTile(got, piece);
    const name = el(got, "span", "gear-name", gearName(piece));
    name.dataset.quality = String(piece.quality);
    affixFaces(got, piece.affixes);
  }
}
