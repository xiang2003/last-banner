import { describe, expect, it } from "vitest";
import { artSize, BOSS_CROWN, ELITE_ARROW, type PixelArt } from "./markers";

const ART: [string, PixelArt][] = [
  ["boss crown", BOSS_CROWN],
  ["elite arrow", ELITE_ARROW],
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
