import { describe, expect, it } from "vitest";
import { formsOf } from "./evolutions";
import type { PixelArt } from "./icons";
import { FORM_PALETTES, PASSIVE_ICONS, WEAPON_ICONS, formIcon } from "./loadoutIcons";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "./upgrades";

function expectWellFormed(art: PixelArt): void {
  expect(art.rows).toHaveLength(11);
  for (const row of art.rows) expect(row).toHaveLength(11);
  for (const ch of new Set(art.rows.join("").replaceAll(".", ""))) expect(art.palette).toHaveProperty(ch);
}

describe("loadout icons", () => {
  it("every weapon and passive has a well-formed 11×11 icon", () => {
    const icons = [
      ...(Object.keys(WEAPONS) as WeaponId[]).map((id) => WEAPON_ICONS[id]),
      ...(Object.keys(PASSIVES) as PassiveId[]).map((id) => PASSIVE_ICONS[id]),
    ];
    expect(icons.every(Boolean)).toBe(true);
    for (const art of icons) expectWellFormed(art);
  });

  it("every evolved form recolours its weapon's icon, unlike the weapon and its other forms", () => {
    for (const weapon of Object.keys(WEAPONS) as WeaponId[]) {
      const seen = new Set([JSON.stringify(WEAPON_ICONS[weapon].palette)]);
      for (const form of formsOf(weapon)) {
        // Only colours the weapon's icon uses: a key it lacks would change nothing.
        for (const key of Object.keys(FORM_PALETTES[form]))
          expect(WEAPON_ICONS[weapon].palette).toHaveProperty(key);
        const art = formIcon(weapon, form);
        expectWellFormed(art);
        const palette = JSON.stringify(art.palette);
        expect(seen.has(palette)).toBe(false);
        seen.add(palette);
      }
    }
  });
});
