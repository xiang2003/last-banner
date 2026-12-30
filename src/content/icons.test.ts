import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "./achievements";
import { LINES, rollAffixes } from "./affixes";
import { affixArt, TURN_ICONS } from "./affixIcons";
import * as arenaIcons from "./arenaIcons";
import { SYNERGY_IDS } from "./army";
import { BLESSING_ICONS, BOOST_ICONS, CURSE_ICONS } from "./cardIcons";
import * as denIcons from "./denIcons";
import { GLYPHS, numberArt } from "./digits";
import { ENEMIES } from "./enemies";
import { GEAR_ICONS, MATERIAL_ICONS, SLOT_ICONS } from "./gearIcons";
import { SYNERGY_ICONS, type PixelArt } from "./icons";
import { PASSIVE_ICONS, WEAPON_ICONS } from "./loadoutIcons";
import { BAG_ICON, FAN_ICON, PLOY_ICONS } from "./ployIcons";
import * as marchIcons from "./marchIcons";
import { MENU_ICONS, mainColour, recoloured } from "./menuIcons";
import { seededRng } from "../util/rng";

/** What is wrong with a drawing: rows of another width than the first, cells without a colour. */
function flaws(name: string, { rows, palette }: PixelArt): string[] {
  const cells = new Set(rows.join("").replaceAll(".", ""));
  return [
    ...rows.filter((row) => row.length !== rows[0].length).map((row) => `${name}: ${row}`),
    ...[...cells].filter((cell) => palette[cell] === undefined).map((cell) => `${name}: no colour ${cell}`),
  ];
}

const flawsOf = (icons: Readonly<Record<string, PixelArt>>): string[] =>
  Object.entries(icons).flatMap(([id, art]) => flaws(id, art));

describe("icons", () => {
  it("every synergy has a well-formed icon of the same width", () => {
    expect(flawsOf(SYNERGY_ICONS)).toEqual([]);
    expect(new Set(SYNERGY_IDS.map((id) => SYNERGY_ICONS[id].rows[0].length))).toEqual(new Set([11]));
  });

  it("the menus' and the cards' drawings are well-formed", () => {
    expect([MENU_ICONS, CURSE_ICONS, BOOST_ICONS, BLESSING_ICONS].flatMap(flawsOf)).toEqual([]);
  });

  it("the map's drawings are well-formed", () => {
    const { SWORDS_ICON, HORNS_ICON, MARCH_ICON, COMPASS } = marchIcons;
    expect(flawsOf({ SWORDS_ICON, HORNS_ICON, MARCH_ICON, COMPASS })).toEqual([]);
    for (const [stage, glyphs] of Object.entries(marchIcons.LAND_GLYPHS))
      expect(glyphs.flatMap((art, k) => flaws(`${stage} ${k}`, art))).toEqual([]);
  });

  it("equipment and what it is made of are drawn well, and no two pieces alike", () => {
    expect([GEAR_ICONS, SLOT_ICONS, MATERIAL_ICONS].flatMap(flawsOf)).toEqual([]);
    const drawings = Object.values(GEAR_ICONS).map(({ rows }) => rows.join("\n"));
    expect(new Set(drawings).size).toBe(drawings.length);
  });

  it("every stratagem, the fan and the bag are drawn well", () => {
    expect([PLOY_ICONS, { FAN_ICON, BAG_ICON }].flatMap(flawsOf)).toEqual([]);
  });

  it("the den's drawings are well-formed, and so are its figures", () => {
    const { DEN_ICON, DIE_FACES, BONE_ICON, SLAP_ICON, BALL_ICON, CHEST_ICONS, EMPTY_CHEST } = denIcons;
    const { TABLE_ICONS, REEL_ICONS, SIGN_ICONS, FORM_ICONS, POCKET_ICONS } = denIcons;
    expect(flawsOf({ DEN_ICON, BONE_ICON, SLAP_ICON, BALL_ICON, EMPTY_CHEST })).toEqual([]);
    expect(
      [TABLE_ICONS, REEL_ICONS, SIGN_ICONS, FORM_ICONS, POCKET_ICONS].flatMap((icons) => flawsOf(icons)),
    ).toEqual([]);
    expect([...DIE_FACES, ...CHEST_ICONS].flatMap((art, k) => flaws(String(k), art))).toEqual([]);
    expect(DIE_FACES).toHaveLength(6);
    // (On the reels each is as large as the others: they turn past one behind the other.)
    expect(new Set(Object.values(REEL_ICONS).map(({ rows }) => rows.length))).toEqual(new Set([11]));
    expect(Object.values(GLYPHS).filter((rows) => rows.length !== 5)).toEqual([]);
    expect(flawsOf({ a: numberArt("+4"), b: numberArt("×12.5"), c: numberArt("0123456789!") })).toEqual([]);
  });

  it("the ring's drawings are well-formed", () => {
    const { VOW_ICONS, PRIZE_ICONS, GIFT_ICONS, TIER_ICONS } = arenaIcons;
    const { ARENA_ICON, LAUREL_ICON, CROWN_OF_LAUREL, CROWD_ICON } = arenaIcons;
    expect(flawsOf({ ARENA_ICON, LAUREL_ICON, CROWN_OF_LAUREL, CROWD_ICON })).toEqual([]);
    expect([VOW_ICONS, PRIZE_ICONS, GIFT_ICONS, TIER_ICONS].flatMap(flawsOf)).toEqual([]);
  });

  it("every 質變 has a drawing of its own, and every line a picture", () => {
    expect(flawsOf(TURN_ICONS)).toEqual([]);
    const drawings = Object.values(TURN_ICONS).map(({ rows }) => rows.join("\n"));
    expect(new Set(drawings).size).toBe(drawings.length);
    const pieces = Array.from({ length: 300 }, (_, k) => rollAffixes(3, seededRng(k)));
    const pictures = pieces.flat().map(affixArt);
    expect(pictures).toHaveLength(300 * LINES.length);
    expect(pictures.flatMap(({ art, sign }) => [art, sign ?? art]).flatMap((a) => flaws("line", a))).toEqual(
      [],
    );
  });

  it("every achievement has a picture: a drawing, or an enemy there is", () => {
    const wrong = ACHIEVEMENTS.flatMap(({ name, art }) => {
      if ("enemy" in art) return art.enemy in ENEMIES ? [] : [`${name}: ${art.enemy}`];
      return flaws(name, art);
    });
    expect(wrong).toEqual([]);
  });
});

/** Red, green and blue of a colour. */
const parts = (colour: number) => [colour >> 16, (colour >> 8) & 255, colour & 255];

describe("mainColour", () => {
  it("is what most of a drawing is painted in, not its outline or its shine", () => {
    const [r, g, b] = parts(mainColour(PASSIVE_ICONS.vigor));
    expect(r).toBeGreaterThan(g * 2);
    expect(r).toBeGreaterThan(b * 2);
  });

  it("falls back to grey where there is nothing else", () => {
    const art = { rows: ["kkk", "kgk", "kkk"], palette: { k: 0x101010, g: 0xa0a0a0 } };
    expect(mainColour(art)).toBe(0xa0a0a0);
    expect(mainColour({ rows: ["kk"], palette: { k: 0x101010 } })).toBe(0x8a8494);
  });

  it("follows a drawing painted anew", () => {
    const art = { rows: ["rr", "rk"], palette: { r: 0xe03030, k: 0 } };
    expect(mainColour(recoloured(art, { r: 0x30c050 }))).toBe(0x30c050);
    // The first drawing keeps its own colours.
    expect(mainColour(art)).toBe(0xe03030);
  });

  it("finds one for every weapon", () => {
    for (const art of Object.values(WEAPON_ICONS))
      expect(Object.values(art.palette)).toContain(mainColour(art));
  });
});
