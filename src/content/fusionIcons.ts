import type { FusionId } from "./fusions";
import type { PixelArt } from "./icons";

const OUTLINE = 0x140d08;

/** The fused skills' icons (loadout bar, fuse cards, pause menu), 11 × 11 like the other skills'. */
export const FUSION_ICONS: Record<FusionId, PixelArt> = {
  // A funnel of blood, wide at the top.
  bloodTornado: {
    rows: [
      ".kkkkkkkkk.",
      "krrwrrrrrrk",
      "krrrrrrwwrk",
      ".kdrrwwrrk.",
      "..krrrrdk..",
      "..kdwrrk...",
      "...krrwk...",
      "...kdrk....",
      "....krrk...",
      "....kdk....",
      ".....k.....",
    ],
    palette: { k: OUTLINE, r: 0xe0384c, w: 0xffd0c8, d: 0x8c1428 },
  },
  // The ground torn open, glowing from below.
  abyssRift: {
    rows: [
      "ssss..kkk.s",
      "sss..kpwk.s",
      "ss..kpwpk..",
      "s..kpwpk..s",
      "..kpwwkkk.s",
      ".kpwwwwwpk.",
      "s.kkkwwpk..",
      "s..kpwpk..s",
      "..kpwpk..ss",
      "s.kwpk..sss",
      "s.kkk..ssss",
    ],
    palette: { k: OUTLINE, p: 0x9a48ec, w: 0xf0d8ff, s: 0x6c6070 },
  },
  // Blades flying in from every side.
  thousandBlades: {
    rows: [
      "k....k....k",
      "wk..kwk..kw",
      ".wk.kwk.kw.",
      "..wkkwkkw..",
      "...wkwkw...",
      "ggg.wgw.ggg",
      "...wkwkw...",
      "..wkkwkkw..",
      ".wk.kwk.kw.",
      "wk..kwk..kw",
      "k....k....k",
    ],
    palette: { k: OUTLINE, w: 0xf0fff8, g: 0x4ad8a0 },
  },
  // A pillar of light that has grown a halo.
  pilgrimLight: {
    rows: [
      "..kkkkkkk..",
      ".kyyyyyyyk.",
      ".kykkkkkyk.",
      ".kyyyyyyyk.",
      "..kkkwkkk..",
      "...kywyk...",
      "...kywyk...",
      "...kywyk...",
      "..kyywyyk..",
      ".kyywwwyyk.",
      ".kkkkkkkkk.",
    ],
    palette: { k: OUTLINE, y: 0xffd860, w: 0xfffbe0 },
  },
  // A clock frozen solid.
  stillTime: {
    rows: [
      "...kkkkk...",
      "..kbbwbbk..",
      ".kbiikiibk.",
      "kbiiikiiibk",
      "kbiiikiiibk",
      "kwiiikkkiwk",
      "kbiiiiiiibk",
      "kbiiiiiiibk",
      ".kbiiiiibk.",
      "..kbbwbbk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, b: 0x3f9ad8, i: 0xd0f4ff, w: 0xffffff },
  },
};
