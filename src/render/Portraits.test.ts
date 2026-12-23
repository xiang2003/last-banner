import { describe, expect, it } from "vitest";
import { averaged, outlined } from "./Portraits";

/** A picture of `size` × `size` pixels, all of them empty but those `paint` gives a colour. */
function picture(size: number, paint: (x: number, y: number) => number[] | null): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) out.set(paint(x, y) ?? [0, 0, 0, 0], (y * size + x) * 4);
  return out;
}

const at = (rgba: ArrayLike<number>, size: number, x: number, y: number) =>
  Array.from({ length: 4 }, (_, k) => rgba[(y * size + x) * 4 + k]);

describe("averaged", () => {
  it("turns the GPU's picture the right way up", () => {
    // Its first row is the lowest: red there comes out at the bottom.
    const small = averaged(
      picture(4, (_x, y) => (y < 2 ? [200, 0, 0, 255] : [0, 0, 200, 255])),
      2,
      2,
    );
    expect(at(small, 2, 0, 0)).toEqual([0, 0, 200, 255]);
    expect(at(small, 2, 0, 1)).toEqual([200, 0, 0, 255]);
  });

  it("averages what is there and leaves out what is mostly background", () => {
    const small = averaged(
      picture(4, (x, y) => {
        // Bottom left: two shades, half of each. Bottom right: a single speck.
        if (x < 2 && y < 2) return x === 0 ? [100, 0, 0, 255] : [200, 0, 0, 255];
        return x === 2 && y === 0 ? [255, 255, 255, 255] : null;
      }),
      2,
      2,
    );
    expect(at(small, 2, 0, 1)).toEqual([150, 0, 0, 255]);
    expect(at(small, 2, 1, 1)).toEqual([0, 0, 0, 0]);
  });
});

describe("outlined", () => {
  it("draws around the figure, not into it", () => {
    const size = 5;
    const one = new Uint8ClampedArray(picture(size, (x, y) => (x === 2 && y === 2 ? [9, 8, 7, 255] : null)));
    const out = outlined(one, size);
    expect(at(out, size, 2, 2)).toEqual([9, 8, 7, 255]);
    const dark = [
      [1, 2],
      [3, 2],
      [2, 1],
      [2, 3],
    ];
    for (const [x, y] of dark) expect(at(out, size, x, y)[3]).toBe(255);
    expect(at(out, size, 1, 1)[3]).toBe(0);
    // The picture given is left as it was.
    expect(at(one, size, 1, 2)[3]).toBe(0);
  });
});
