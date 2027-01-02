import type { PixelArt } from "../../content/icons";
import { SAND, type ArrayId, type PartId } from "../../content/sand";
import { layArray } from "../../game/sand/arrays";

/** So many dots across. */
const SIZE = 17;
/** A dot's colour for everybody's part, and how wide a mark they make. */
const INKS: Readonly<Record<PartId, readonly [string, number]>> = {
  mob: ["m", 1],
  line: ["l", 1],
  archers: ["a", 1],
  riders: ["r", 1],
  adept: ["d", 1],
  caster: ["c", 2],
  giant: ["g", 2],
  captain: ["g", 2],
  master: ["y", 3],
};
const PALETTE = {
  p: 0x3c2a22,
  e: 0x54402e,
  h: 0x6aa8f0,
  m: 0xd8cab0,
  l: 0xa8b4c8,
  a: 0xe8a04a,
  r: 0xe05a44,
  d: 0xb47ae0,
  c: 0xd060d8,
  g: 0xe03a30,
  y: 0xffce50,
};

const drawn = new Map<ArrayId, PixelArt>();

/** 十陣圖: formation `id` from above, as the old books on war have them: a dot for everybody, and one in the middle. */
export function arrayArt(id: ArrayId): PixelArt {
  const known = drawn.get(id);
  if (known) return known;
  const middle = (SIZE - 1) / 2;
  // (The squares round the middle, as far as one may set somebody down.)
  const ground = "p".repeat(SIZE);
  const squares = `${"p".repeat(middle - 3)}eeeeeee${"p".repeat(middle - 3)}`;
  const dots = Array.from({ length: SIZE }, (_, y) => [...(Math.abs(y - middle) <= 2 ? squares : ground)]);
  dots[middle][middle] = "h";
  // (As it comes down the picture.)
  const bands = layArray(id, () => 0.1).toSorted((a, b) => INKS[a.part][1] - INKS[b.part][1]);
  for (const { part, spots } of bands) {
    const [ink, wide] = INKS[part];
    for (const { x, z } of spots) {
      const at = (v: number) => Math.round(middle + (v / SAND.half) * (middle + 0.4) - (wide - 1) / 2);
      for (let dy = 0; dy < wide; dy++)
        for (let dx = 0; dx < wide; dx++) {
          const row = dots[at(z) + dy];
          if (row?.[at(x) + dx]) row[at(x) + dx] = ink;
        }
    }
  }
  const art: PixelArt = { rows: dots.map((row) => row.join("")), palette: PALETTE };
  drawn.set(id, art);
  return art;
}
