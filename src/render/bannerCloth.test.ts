import { describe, expect, it } from "vitest";
import {
  blazonCode,
  DYE_IDS,
  DYES,
  EMBLEM_IDS,
  FIRST_BLAZON,
  PATTERN_IDS,
  SHAPE_IDS,
} from "../content/heraldry";
import { bannerColor, bannerTexture, CLOTH, clothDots, emblemDots, SIGN, wave } from "./bannerCloth";

const { width, height } = CLOTH;

/** How many of the dots there are cloth. */
const clad = (dots: Uint8ClampedArray): number => {
  let n = 0;
  for (let o = 3; o < dots.length; o += 4) n += Number(dots[o] === 255);
  return n;
};
const alpha = (dots: Uint8ClampedArray, x: number, y: number): number => dots[(y * width + x) * 4 + 3];

/** Whether its left half is cut like its right one. */
const even = (dots: Uint8ClampedArray): boolean => {
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width >> 1; x++)
      if (alpha(dots, x, y) !== alpha(dots, width - 1 - x, y)) return false;
  return true;
};

describe("how a banner is painted", () => {
  it("cuts every shape differently, hung from its whole upper edge and symmetrical where it is not torn", () => {
    const cuts = SHAPE_IDS.map((shape) => clothDots({ ...FIRST_BLAZON, shape }));
    expect(new Set(cuts.map((dots) => dots.filter((_, o) => o % 4 === 3).join())).size).toBe(cuts.length);
    for (const dots of cuts) {
      expect(clad(dots)).toBeGreaterThan(width * height * 0.6);
      expect(alpha(dots, width >> 1, 0)).toBe(255);
    }
    expect(SHAPE_IDS.filter((_, k) => !even(cuts[k]))).toEqual(["tattered"]);
  });

  it("never cuts into the emblem", () => {
    const cut = SHAPE_IDS.filter((shape) => {
      const dots = clothDots({ ...FIRST_BLAZON, shape });
      for (let y = 7; y < 22; y++) if (alpha(dots, width >> 1, y) !== 255) return true;
      return false;
    });
    expect(cut).toEqual([]);
  });

  it("paints every pattern and every emblem differently", () => {
    const patterns = PATTERN_IDS.map((pattern) => clothDots({ ...FIRST_BLAZON, pattern }).join());
    expect(new Set(patterns).size).toBe(patterns.length);
    const emblems = EMBLEM_IDS.map((emblem) => emblemDots(emblem, "moon", "indigo").join());
    expect(new Set(emblems).size).toBe(emblems.length);
    expect(emblemDots("none", "moon", "indigo")).toHaveLength(SIGN * SIGN * 4);
  });

  it("tears it where an army fell: less cloth, never more", () => {
    const pairs = SHAPE_IDS.map((shape) =>
      [false, true].map((torn) => clothDots({ ...FIRST_BLAZON, shape }, 1, torn)),
    );
    const grown = pairs.filter(([whole, torn]) => torn.some((value, o) => o % 4 === 3 && value > whole[o]));
    expect(grown).toEqual([]);
    // (What is in tatters already stays as it is.)
    const same = SHAPE_IDS.filter((_, k) => clad(pairs[k][0]) === clad(pairs[k][1]));
    expect(same).toEqual(["tattered"]);
  });

  it("is the same picture at any size, only finer", () => {
    const [small, large] = [1, 3].map((scale) => clad(clothDots(FIRST_BLAZON, scale)));
    expect(large / small / 9).toBeCloseTo(1, 1);
  });

  it("in the wind keeps its upper edge, stays in the picture, and is never all gone", () => {
    const dots = clothDots(FIRST_BLAZON);
    const across = width + 8;
    for (const now of [0, 0.7, 1.9, 1234.5]) {
      const out = new Uint8ClampedArray(across * (height + 4) * 4);
      wave(dots, width, out, across, 4, 2, now);
      expect(clad(out)).toBeGreaterThan(clad(dots) * 0.95);
      expect(out[(2 * across + 4) * 4 + 3]).toBe(255);
    }
  });

  it("gives everybody the same texture of one banner, and none for a code that stands for none", () => {
    const code = blazonCode(FIRST_BLAZON);
    expect(bannerTexture(code)).toBe(bannerTexture(code));
    expect(bannerTexture(code, true)).not.toBe(bannerTexture(code));
    expect([null, undefined, "", "1.2"].map((broken) => bannerTexture(broken))).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(bannerColor(code, 0x123456)).toBe(DYES[FIRST_BLAZON.field].color);
    expect(bannerColor(null, 0x123456)).toBe(0x123456);
    expect(DYE_IDS.length).toBeGreaterThan(12);
  });
});
