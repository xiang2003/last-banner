import { describe, expect, it } from "vitest";
import { engrave, tintOf } from "./woodcut";

const SIZE = 90;
const disc = (x: number, y: number) => Math.hypot(x - SIZE / 2, y - SIZE / 2);
const draw = (tone: (x: number, y: number) => number) =>
  Float32Array.from({ length: SIZE * SIZE }, (_, k) => tone(k % SIZE, Math.floor(k / SIZE)));
const share = (ink: Uint8Array, where: (x: number, y: number) => boolean) => {
  const dots = [...ink].filter((_, k) => where(k % SIZE, Math.floor(k / SIZE)));
  return dots.reduce((a, b) => a + b, 0) / dots.length;
};

describe("繡像", () => {
  it("leaves plain ground as paper", () => {
    expect(
      share(
        engrave(
          draw(() => 0.5),
          SIZE,
          SIZE,
        ),
        () => true,
      ),
    ).toBe(0);
  });

  it("cuts what is dark in black, and nothing far from it", () => {
    const ink = engrave(
      draw((x, y) => (disc(x, y) < 12 ? 0.08 : 0.8)),
      SIZE,
      SIZE,
    );
    expect(share(ink, (x, y) => disc(x, y) < 9)).toBeGreaterThan(0.95);
    expect(share(ink, (x, y) => disc(x, y) > 20)).toBe(0);
  });

  it("gives what is a little darker lines, and an outline", () => {
    const ink = engrave(
      draw((x, y) => (disc(x, y) < 14 ? 0.44 : 0.8)),
      SIZE,
      SIZE,
    );
    const inside = share(ink, (x, y) => disc(x, y) < 9);
    expect(inside).toBeGreaterThan(0.15);
    expect(inside).toBeLessThan(0.5);
    expect(share(ink, (x, y) => Math.abs(disc(x, y) - 14) < 1)).toBeGreaterThan(0.6);
  });

  it("prints colours with the block that comes nearest, and greys with none", () => {
    expect([tintOf(220, 40, 40), tintOf(60, 90, 200), tintOf(70, 160, 60)]).toEqual([0, 3, 2]);
    expect([tintOf(120, 120, 120), tintOf(8, 4, 20), tintOf(250, 240, 235)]).toEqual([-1, -1, -1]);
    // (Dark or bright, one colour is one block.)
    expect(tintOf(110, 20, 20)).toBe(tintOf(220, 40, 40));
  });
});
