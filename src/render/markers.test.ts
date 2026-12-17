import { describe, expect, it } from "vitest";
import {
  artSize,
  BOSS_CROWN,
  CHEST_ICON,
  CHEST_STAR,
  CHEST_STAR_SMALL,
  ELITE_ARROW,
  type PixelArt,
} from "./markers";

const ART: [string, PixelArt][] = [
  ["boss crown", BOSS_CROWN],
  ["elite arrow", ELITE_ARROW],
  ["chest star", CHEST_STAR],
  ["chest star (small frame)", CHEST_STAR_SMALL],
  ["chest icon", CHEST_ICON],
];

describe.each(ART)("%s", (_, art) => {
  it("is a rectangle of known colours", () => {
    const width = art.rows[0].length;
    for (const row of art.rows) expect(row).toHaveLength(width);
    const used = new Set(art.rows.join("").replaceAll(".", ""));
    expect([...used].filter((c) => art.palette[c] === undefined)).toEqual([]);
  });

  it("is left-right symmetric", () => {
    for (const row of art.rows) expect([...row].toReversed().join("")).toBe(row);
  });
});

describe("marker sizes", () => {
  it("the crown is the bigger of the two and at least a metre and a half wide", () => {
    expect(artSize(BOSS_CROWN).width).toBeGreaterThan(artSize(ELITE_ARROW).width);
    expect(artSize(BOSS_CROWN).width).toBeGreaterThanOrEqual(1.5);
  });
});

describe("chest sparkle", () => {
  it("is smaller than the elite arrow, so it never outshouts a threat", () => {
    expect(artSize(CHEST_STAR).width).toBeLessThanOrEqual(artSize(ELITE_ARROW).width);
    expect(artSize(CHEST_STAR_SMALL).width).toBeLessThan(artSize(CHEST_STAR).width);
  });

  it("twinkles about one centre: both frames are odd-sized squares", () => {
    for (const art of [CHEST_STAR, CHEST_STAR_SMALL]) {
      expect(art.rows.length).toBe(art.rows[0].length);
      expect(art.rows.length % 2).toBe(1);
    }
  });
});
