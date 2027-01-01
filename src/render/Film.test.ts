import { describe, expect, it } from "vitest";
import { filmScale } from "./Film";

describe("存成影片", () => {
  it.each([
    { name: "a wide window", width: 480, height: 270, scale: 4 },
    { name: "a laptop's", width: 427, height: 267, scale: 4 },
    { name: "a very wide one", width: 623, height: 267, scale: 3 },
    { name: "a phone held upright", width: 183, height: 396, scale: 4 },
  ])("shows $name in whole pixels an encoder can take", ({ width, height, scale }) => {
    expect(filmScale(width, height)).toBe(scale);
    expect(width * height * scale ** 2).toBeLessThanOrEqual(2048 * 1088);
  });

  it("copes with a window that is not there", () => {
    expect(filmScale(0, 0)).toBe(4);
    expect(filmScale(9000, 9000)).toBe(1);
  });
});
