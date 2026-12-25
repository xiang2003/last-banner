import type { PixelArt } from "../../icons";

/** The five animals of the stones that cry (the forest's secret). */
export const BEASTS = ["owl", "deer", "wolf", "frog", "crow"] as const;
export type Beast = (typeof BEASTS)[number];

const INK = 0x140d08;
const palette = (light: number, dark: number) => ({ k: INK, a: light, b: dark, w: 0xfff8e0 });

/** Their heads, as they are carved over the stones. */
export const BEAST_ART: Readonly<Record<Beast, PixelArt>> = {
  owl: {
    rows: [
      ".kk.....kk.",
      "kabk...kbak",
      "kaabkkkbaak",
      "kabbbabbbak",
      "kbwwbabwwbk",
      "kbwkbabkwbk",
      "kabbbkbbbak",
      "kaabkkkbaak",
      ".kaabkbaak.",
      "..kabababk.",
      "...kkkkkk..",
    ],
    palette: palette(0xc89a5c, 0x8a6238),
  },
  deer: {
    rows: [
      "k.k.....k.k",
      "kbk.....kbk",
      ".kbk...kbk.",
      "..kbkkkbk..",
      "kkkaaaaakkk",
      "kbaakakaabk",
      ".kkaaaaakk.",
      "..kaaaaak..",
      "..kaaaaak..",
      "...kawak...",
      "....kkk....",
    ],
    palette: palette(0xd8a468, 0xa87440),
  },
  wolf: {
    rows: [
      "kk.......kk",
      "kak.....kak",
      "kaakkkkkaak",
      "kabaaaaabak",
      "kaabaaabaak",
      "kawkaaakwak",
      ".kaaabaaak.",
      "..kaabaak..",
      "..kwakawk..",
      "...kwwwk...",
      "....kkk....",
    ],
    palette: palette(0xa8b0bc, 0x6c7480),
  },
  frog: {
    rows: [
      "...........",
      ".kkk...kkk.",
      "kawakkkawak",
      "kakakakakak",
      "kaaaaaaaaak",
      "kabaaaaabak",
      "kakaaaaakak",
      "kaakkkkkaak",
      ".kbaaaaabk.",
      "..kkkkkkk..",
      "...........",
    ],
    palette: palette(0x8ac850, 0x5a9030),
  },
  crow: {
    rows: [
      "...kkkkk...",
      "..kbbbbbk..",
      ".kbbabbbbk.",
      ".kbbbbbbbbk",
      "kkbkwbbbbbk",
      "kyybbbbbbbk",
      "kyyybbbbbk.",
      ".kkkbbbbk..",
      "...kbabbbk.",
      "..kbbbabbbk",
      "..kkkkkkkkk",
    ],
    palette: { k: INK, a: 0x7884a4, b: 0x4a5470, w: 0xfff8e0, y: 0xe8b040 },
  },
};
