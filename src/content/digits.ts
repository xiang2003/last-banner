import type { PixelArt } from "./icons";

/** Figures five pixels high, for what is written on things in the world rather than on the page. */
export const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  "0": ["###", "#.#", "#.#", "#.#", "###"],
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "2": ["###", "..#", "###", "#..", "###"],
  "3": ["###", "..#", "###", "..#", "###"],
  "4": ["#.#", "#.#", "###", "..#", "..#"],
  "5": ["###", "#..", "###", "..#", "###"],
  "6": ["###", "#..", "###", "#.#", "###"],
  "7": ["###", "..#", "..#", ".#.", ".#."],
  "8": ["###", "#.#", "###", "#.#", "###"],
  "9": ["###", "#.#", "###", "..#", "###"],
  "+": ["...", ".#.", "###", ".#.", "..."],
  "×": ["...", "#.#", ".#.", "#.#", "..."],
  ".": [".", ".", ".", ".", "#"],
  "!": ["#", "#", "#", ".", "#"],
};
const HIGH = 5;

const made = new Map<string, PixelArt>();

/** `text` (figures only) as a drawing in `color` with a dark edge. */
export function numberArt(text: string, color = 0xffe08a, edge = 0x140d08): PixelArt {
  const key = `${text}|${color}|${edge}`;
  let art = made.get(key);
  if (art) return art;
  const lines = Array.from({ length: HIGH }, (_, y) =>
    [...text].map((c) => GLYPHS[c]?.[y] ?? "...").join("."),
  );
  const wide = lines[0].length;
  const on = (x: number, y: number) => lines[y]?.[x] === "#";
  const rows = Array.from({ length: HIGH + 2 }, (_, r) =>
    Array.from({ length: wide + 2 }, (__, c) => {
      const [x, y] = [c - 1, r - 1];
      if (on(x, y)) return "w";
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (on(x + dx, y + dy)) return "k";
      return ".";
    }).join(""),
  );
  art = { rows, palette: { k: edge, w: color } };
  made.set(key, art);
  return art;
}
