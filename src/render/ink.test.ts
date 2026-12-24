import { describe, expect, it } from "vitest";
import { clouds, grain, paint } from "./ink";

const WIDTH = 120;
const HEIGHT = 80;

/** A dark ground of two shades, with somebody in red standing on it and a pebble beside them. */
function field(): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      const figure = x >= 26 && x < 36 && y >= 12 && y < 28;
      const pebble = x === 14 && y === 20;
      const ground = (x + y) % 2 ? [30, 26, 38] : [36, 30, 44];
      const colour = figure ? [200, 40, 40] : pebble ? [150, 150, 150] : ground;
      rgba.set([...colour, 255], (y * WIDTH + x) * 4);
    }
  return rgba;
}
const at = (rgba: Uint8ClampedArray, x: number, y: number) =>
  rgba.slice((y * WIDTH + x) * 4, (y * WIDTH + x) * 4 + 4);

describe("a picture painted on paper", () => {
  const painted = paint(field(), WIDTH, HEIGHT, 3);

  it("lets the paper show through the ground, but not through whoever stands on it", () => {
    expect(at(painted, 45, 20)[3]).toBeLessThan(90);
    const [r, g, b, a] = at(painted, 30, 20);
    expect(a).toBeGreaterThan(230);
    expect(r).toBeGreaterThan(200);
    expect(r).toBeGreaterThan(g + 80);
    expect(r).toBeGreaterThan(b + 80);
  });

  it("draws a line of ink around them, and none around a pebble", () => {
    const [r, g, b, a] = at(painted, 25, 20);
    expect(Math.max(r, g, b)).toBeLessThan(60);
    expect(a).toBeGreaterThan(150);
    for (const x of [13, 14, 15]) expect(at(painted, x, 20)[3]).toBeLessThan(90);
  });

  it("ends before the edge of the paper", () => {
    for (const [x, y] of [
      [0, 0],
      [WIDTH - 1, 20],
      [30, HEIGHT - 1],
    ])
      expect(at(painted, x, y)[3]).toBeLessThan(12);
  });

  it("is the same for the same place, and never out of bounds", () => {
    expect(paint(field(), WIDTH, HEIGHT, 3)).toEqual(painted);
    for (let k = 0; k < 200; k++) {
      const value = clouds(k * 3.7, k * 1.3, 9, 5);
      expect(value >= 0 && value <= 1).toBe(true);
      expect(grain(k, k * 7, 2)).toBe(grain(k, k * 7, 2));
    }
  });
});
