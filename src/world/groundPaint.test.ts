import { describe, expect, it } from "vitest";
import { STAGES } from "../content/stages";
import { seededRng } from "../util/rng";
import { paintGround } from "./groundPaint";

const FLOOR = ["#101010", "#202020"];
const SIDE = 128;
/** The painted dots as `#rrggbb`. */
const dots = (rgba: Uint8ClampedArray) =>
  Array.from(
    { length: rgba.length / 4 },
    (_, k) => `#${[0, 1, 2].map((c) => rgba[k * 4 + c].toString(16).padStart(2, "0")).join("")}`,
  );

describe("the painted floor", () => {
  it("covers just the share of the ground it is told to, in the patch's colours", () => {
    const patch = { colors: ["#00ff00", "#00aa00"], size: 2, share: 0.3 };
    const painted = dots(paintGround(FLOOR, { meters: 8, patches: [patch] }, SIDE, seededRng(4)));
    const green = painted.filter((c) => patch.colors.includes(c)).length / painted.length;
    expect(green).toBeGreaterThan(0.25);
    expect(green).toBeLessThan(0.35);
    expect(new Set(painted).size).toBe(4);
  });

  it("goes on past its edge without a seam", () => {
    const patch = { colors: ["#00ff00"], size: 2, share: 0.5 };
    const painted = dots(paintGround(FLOOR, { meters: 8, patches: [patch] }, SIDE, seededRng(4)));
    const unlike = (a: number, b: number) => {
      let n = 0;
      for (let y = 0; y < SIDE; y++)
        if ((painted[y * SIDE + a] === "#00ff00") !== (painted[y * SIDE + b] === "#00ff00")) n++;
      return n;
    };
    // The last column beside the first one differs no more than two neighbours in the middle do.
    expect(unlike(SIDE - 1, 0)).toBeLessThan(unlike(63, 64) + SIDE / 6);
  });

  it("is the same floor every time, and lighter than the crowd's cloth in the forest", () => {
    const { floor, ground } = STAGES.forest.look;
    const a = paintGround(floor, ground!, 256, seededRng(1));
    expect(a).toEqual(paintGround(floor, ground!, 256, seededRng(1)));
    let sum = 0;
    for (let k = 0; k < a.length; k += 4) sum += 0.3 * a[k] + 0.59 * a[k + 1] + 0.11 * a[k + 2];
    expect(sum / (a.length / 4)).toBeGreaterThan(85);
  });
});
