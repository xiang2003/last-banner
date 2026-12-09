import { describe, expect, it } from "vitest";
import { CONFIG } from "../config";
import { viewHeightFor } from "./viewFit";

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
