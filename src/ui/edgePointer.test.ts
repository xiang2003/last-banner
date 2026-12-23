import { describe, expect, it } from "vitest";
import { edgePoint, type PointerBox, type Rect } from "./edgePointer";

/** A 1000×800 screen with the synergies on the left and the soldiers on the right. */
const LEFT: Rect = { left: 10, right: 90, top: 60, bottom: 300 };
const RIGHT: Rect = { left: 820, right: 990, top: 60, bottom: 230 };
const BOX: PointerBox = { left: 0, right: 1000, top: 60, bottom: 700, panels: [LEFT, RIGHT] };
const toward = (dx: number, dy: number, box = BOX) => edgePoint(box, 500, 400, dx, dy);
/** The pointer still points where it should: it stands on the line from the centre. */
const slope = (p: { x: number; y: number }) => (p.y - 400) / (p.x - 500);

describe("where a pointer toward something off screen stands", () => {
  it("is near the edge, on the line from the hero", () => {
    expect(toward(-2000, 100)).toEqual({ x: 34, y: 400 + 100 * (466 / 2000) });
    expect(toward(0, 3000).y).toBeCloseTo(700 - 34);
  });

  it("steps inward beside a list, in the same direction", () => {
    const left = toward(-2000, -800);
    expect(left.x).toBeGreaterThanOrEqual(LEFT.right + 25.9);
    expect(slope(left)).toBeCloseTo(800 / 2000);
    const right = toward(2000, -1000);
    expect(right.x).toBeLessThanOrEqual(RIGHT.left - 25.9);
    expect(slope(right)).toBeCloseTo(-1000 / 2000);
  });

  it("takes the shorter way: under the list where the line leaves it there", () => {
    // It would stand just above the lower end of the list.
    const p = toward(-2000, -350);
    expect(p.y).toBeCloseTo(LEFT.bottom + 26);
    expect(p.x).toBeLessThan(LEFT.right);
    expect(slope(p)).toBeCloseTo(350 / 2000);
  });

  it("stays at the edge where the list reaches too near to the hero (a phone held upright)", () => {
    const wide: Rect = { left: 540, right: 990, top: 60, bottom: 300 };
    const box = { ...BOX, panels: [wide] };
    expect(toward(2000, -1000, box)).toEqual(toward(2000, -1000, { ...BOX, panels: [] }));
  });
});
