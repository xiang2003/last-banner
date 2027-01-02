import { describe, expect, it } from "vitest";
import { NIGHT_EPILOGUES, TABLE_EPILOGUES, WATCH_EPILOGUES } from "../content/chronicle";
import { epiloguesOf, sceneFrame, wholeFrame } from "./scrollPaint";

const WIDE = { width: 482, height: 272 };
const UPRIGHT = { width: 190, height: 412 };

/** Where in the frame a place of the picture is, `at` being −1 to 1 from its middle (up is more). */
function inFrame(picture: typeof WIDE, at: { x: number; y: number }) {
  const { x, y, width, height } = sceneFrame(picture, at);
  return {
    x: (((at.x + 1) / 2) * picture.width - x) / width,
    y: (((1 - at.y) / 2) * picture.height - y) / height,
  };
}

describe("the frame of a scene", () => {
  it("is around the hero when it is about them", () => {
    expect(sceneFrame(WIDE, null)).toEqual({ x: 141, y: 63, width: 200, height: 146 });
    // An upright phone shows a narrower one, and a small picture all it has.
    expect(sceneFrame(UPRIGHT, null).width).toBeLessThan(UPRIGHT.width - 40);
    expect(sceneFrame({ width: 150, height: 120 }, null)).toEqual({ x: 1, y: 1, width: 148, height: 118 });
  });

  it("has whatever it is about in it, wherever that was in the picture", () => {
    for (const picture of [WIDE, UPRIGHT])
      for (const x of [-0.95, -0.4, 0, 0.6, 0.95])
        for (const y of [-0.9, 0, 0.9]) {
          const at = inFrame(picture, { x, y });
          expect(Math.min(at.x, 1 - at.x, at.y, 1 - at.y)).toBeGreaterThan(0.01);
        }
  });

  it("never leaves the picture", () => {
    for (const picture of [WIDE, UPRIGHT])
      for (const at of [
        { x: -3, y: 2 },
        { x: 4, y: -5 },
      ]) {
        const { x, y, width, height } = sceneFrame(picture, at);
        expect(Math.min(x, y)).toBeGreaterThanOrEqual(1);
        expect(x + width).toBeLessThan(picture.width);
        expect(y + height).toBeLessThan(picture.height);
      }
  });
});

describe("the frame of a painting", () => {
  it("is all of it, about the middle, and no larger than a scene", () => {
    const seen = wholeFrame(WIDE, 300, 180);
    expect(seen).toMatchObject({ x: 91, y: 46, width: 300, height: 180 });
    expect(seen.to.width / seen.to.height).toBeCloseTo(300 / 180, 1);
    expect(seen.to.width).toBeLessThan(300);
  });

  it("is what an upright phone shows of it", () => {
    const { x, y, width, height, to } = wholeFrame(UPRIGHT, 260, 150);
    expect([x, width]).toEqual([0, UPRIGHT.width]);
    expect(y).toBe(131);
    expect(height).toBe(150);
    expect(to.width).toBeLessThanOrEqual(width);
  });
});

describe("the last words of a scroll", () => {
  it("are another book's for a night on the throne, and for a fight on a tray of sand", () => {
    expect(epiloguesOf({ sand: { grade: 1, broken: 10 } })).toBe(TABLE_EPILOGUES);
    expect(epiloguesOf({ throne: { grade: 1 } })).toBe(NIGHT_EPILOGUES);
    expect(epiloguesOf({ raid: { grade: 0 } })).toBe(WATCH_EPILOGUES);
    expect(epiloguesOf({})).not.toBe(TABLE_EPILOGUES);
  });
});
