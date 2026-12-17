import { describe, expect, it } from "vitest";
import { CONFIG } from "../config";
import { fitPixelView, viewHeightFor } from "./viewFit";

const fit = (aspect: number) => viewHeightFor(aspect, CONFIG.viewHeightMeters, CONFIG.cameraPitchDeg);

/** Ground distance from the hero to the screen's corner, for a window of `aspect`. */
function corner(aspect: number): number {
  const h = fit(aspect);
  return Math.hypot((h * aspect) / 2, h / 2 / Math.sin((CONFIG.cameraPitchDeg * Math.PI) / 180));
}

describe("view fit", () => {
  it("keeps 16:9 and wider windows as they were", () => {
    expect(fit(16 / 9)).toBeCloseTo(CONFIG.viewHeightMeters);
    expect(fit(21 / 9)).toBe(CONFIG.viewHeightMeters);
  });

  it("shows a portrait phone a usable width, with enemies still spawning off-screen", () => {
    const phone = 375 / 812;
    expect(fit(phone) * phone).toBeGreaterThan(8.5);
    for (const aspect of [phone, 9 / 16, 3 / 4, 1, 4 / 3, 16 / 9]) {
      expect(corner(aspect)).toBeLessThan(CONFIG.spawnRadiusMin);
    }
  });
});

const pixelFit = (w: number, h: number) =>
  fitPixelView(w, h, CONFIG.pixelHeight, CONFIG.viewHeightMeters, CONFIG.cameraPitchDeg, 1);

describe("pixel view fit", () => {
  it("scales a 1080p window by a whole number to about the target height", () => {
    const size = pixelFit(1920, 1080);
    expect(Number.isInteger(size.scale)).toBe(true);
    expect(size.scale).toBeGreaterThanOrEqual(1);
    expect(size.height).toBe(Math.ceil(1080 / size.scale) + 2);
    expect(size.width).toBe(Math.ceil(1920 / size.scale) + 2);
  });

  it("gives a window with no size (a background tab) a small valid canvas", () => {
    for (const [w, h] of [
      [0, 0],
      [0, 1080],
      [1920, 0],
      [Number.NaN, Number.NaN],
    ]) {
      const size = pixelFit(w, h);
      for (const n of [size.scale, size.width, size.height]) {
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(1);
      }
    }
    expect(fit(Number.NaN)).toBe(CONFIG.viewHeightMeters);
    expect(fit(0)).toBe(CONFIG.viewHeightMeters);
  });
});
