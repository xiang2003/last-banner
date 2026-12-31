import type { Stop } from "../game/march/Route";
import { GENERAL_ICONS } from "./generalIcons";
import type { PixelArt } from "./icons";
import { FOREST_GLYPHS } from "./lands/forest/land";
import { FROST_GLYPHS } from "./lands/frost/land";
import type { RestId, StopKind } from "./march";
import { MENU_ICONS } from "./menuIcons";
import { OMEN_ICONS } from "./omenIcons";
import { FAN_ICON } from "./ployIcons";
import { RIFT_ICON, RIFT_ICONS } from "./riftIcons";
import type { StageId } from "./stages";

const OUTLINE = 0x140d08;

/** 激戰: two swords crossed. */
export const SWORDS_ICON: PixelArt = {
  rows: [
    "kk.........kk",
    "kwk.......kwk",
    ".kwk.....kwk.",
    "..kwk...kwk..",
    "...kwk.kwk...",
    "....kwkwk....",
    ".....kwk.....",
    "kk..kwkwk..kk",
    "kyk.wk.kw.kyk",
    ".kyyk...kyyk.",
    "..kyk...kyk..",
    ".kbkyk.kykbk.",
    "kbk.kk.kk.kbk",
    "kk.........kk",
  ],
  palette: { k: OUTLINE, w: 0xe4ecf4, y: 0xf2c84a, b: 0x9a5a34 },
};

/** 強敵: a skull with horns. */
export const HORNS_ICON: PixelArt = {
  rows: [
    "kk.........kk",
    "kok.......kok",
    "kook.kkk.kook",
    ".kookwwwkook.",
    "..kkwwwwwkk..",
    "..kwwwwwwwk..",
    "..kwkkwkkwk..",
    "..kwkrwrkwk..",
    "..kwwwkwwwk..",
    "...kwwwwwk...",
    "...kwkwkwk...",
    "....k.k.k....",
  ],
  palette: { k: OUTLINE, o: 0xd8853a, w: 0xece4d0, r: 0xff4a3a },
};

/** 遠征: a map with a road on it. */
export const MARCH_ICON: PixelArt = {
  rows: [
    "kkkkkkkkkkkkk",
    "kppppdppprprk",
    "kpggpppppprpk",
    "kgggpppdprprk",
    "kpppppppppppk",
    "kppppprrpprpk",
    "kpppprpprrppk",
    "kprrpppdpppbk",
    "kppppppppbbbk",
    "kppppdpppppbk",
    "kkkkkkkkkkkkk",
  ],
  palette: { k: 0x5a3a1c, p: 0xf0dcae, d: 0xd9b87c, r: 0xc8382a, g: 0x7a9a5a, b: 0x6a9ab8 },
};

/** Somebody has nailed up a question by the side of the road. */
export const CHANCE_ICON: PixelArt = {
  rows: [
    ".kkkkkkkkkkk.",
    "kwwwwwwwwwwwk",
    "kwwwbbbbbwwwk",
    "kwwbbwwwbbwwk",
    "kwwwwwwwbbwwk",
    "kwwwwwbbbwwwk",
    "kwwwwwbbwwwwk",
    "kwwwwwwwwwwwk",
    "kwwwwwbbwwwwk",
    "kwwwwwwwwwwwk",
    ".kkkkkpkkkkk.",
    ".....kpk.....",
    ".....kpk.....",
  ],
  palette: { k: 0x2c1a10, w: 0xeed8a4, b: 0x8a2f1c, p: 0x9a6a38 },
};

const KIND_ICONS: Readonly<Record<StopKind, PixelArt>> = {
  battle: SWORDS_ICON,
  elite: HORNS_ICON,
  omen: MENU_ICONS.eye,
  ploy: FAN_ICON,
  duel: MENU_ICONS.flag,
  rift: RIFT_ICON,
  camp: MENU_ICONS.campfire,
  chance: CHANCE_ICON,
  boss: MENU_ICONS.trophy,
};

/** What a kind of stop is known by. */
export const kindArt = (kind: StopKind): PixelArt => KIND_ICONS[kind];

/** What `stop` is marked with on the map: whoever or whatever waits there, where it can be told. */
export function stopArt({ kind, omen, rift, duel }: Stop): PixelArt {
  if (omen) return OMEN_ICONS[omen];
  if (rift) return RIFT_ICONS[rift];
  return duel ? GENERAL_ICONS[duel] : KIND_ICONS[kind];
}

export const REST_ICONS: Readonly<Record<RestId, PixelArt>> = {
  fire: MENU_ICONS.campfire,
  drill: SWORDS_ICON,
  muster: MENU_ICONS.tent,
};

const INK = 0x4d3a2c;
const PAPER = 0xefe0b8;
const g = (rows: readonly string[], shade: number, more: Record<string, number> = {}): PixelArt => ({
  rows,
  palette: { k: INK, p: PAPER, s: shade, ...more },
});

/** Mountains stand anywhere, in the colour of the land. */
const mountains = (shade: number) => [
  g(
    [
      "......k.......",
      ".....kpk......",
      "....kppsk.....",
      "...kpppsskk...",
      "..kppppsskpk..",
      ".kpppppsskpsk.",
      "kpppppsssskssk",
    ],
    shade,
  ),
  g(["....k....", "...kpk...", "..kppsk..", ".kpppssk.", "kppppsssk"], shade),
];

/**
 * What a land is strewn with on the map, drawn with a small brush; the first one is large, and there is one
 * of it to a land.
 */
export const LAND_GLYPHS: Readonly<Record<StageId, readonly PixelArt[]>> = {
  graveyard: [
    // A chapel in ruins, a dead tree, a gravestone, a cross.
    g(
      [
        "......k........",
        ".....kkk.......",
        "......k........",
        ".....kpk.......",
        "....kppsk......",
        "...kppppsk.....",
        "..kkkkkkkkk....",
        "..kppkkpssk..k.",
        "..kppkkpssk.kpk",
        "..kppkkpssk.kpk",
        "kkkkkkkkkkkkkkk",
      ],
      0xb9b4b0,
    ),
    g(
      [
        "k...k...k",
        ".k..k..k.",
        "..k.k.k.k",
        "k..kkk.k.",
        ".k..k.k..",
        "..kkkk...",
        "....k....",
        "....k....",
        "...kkk...",
      ],
      0,
    ),
    g([".kkk.", "kppsk", "kpksk", "kppsk", "kkkkk"], 0xb9b4b0),
    g(["..k..", "..k..", "kkkkk", "..k..", "..k..", ".kkk."], 0),
    ...mountains(0xa9a7b4),
  ],
  abyss: [
    // A mountain of fire, a crack, spikes of rock.
    g(
      [
        "......r..r.....",
        ".......rr......",
        ".....krrrk.....",
        "....kprrpsk....",
        "....kpprpsk....",
        "...kpprppssk...",
        "..kpppprpsssk..",
        "..kppprppsssk..",
        ".kppppprppsssk.",
        "kpppppppppssssk",
      ],
      0xc98a68,
      { r: 0xd8432a },
    ),
    g(["kr.........", ".krk...kr..", "...krkr.krk", "....k......"], 0, { r: 0xd8432a }),
    g(["..k....k..", ".ksk..ksk.", ".ksk.kpsk.", "kppskkppsk"], 0xb06a50),
    ...mountains(0xc08a70),
  ],
  swamp: [
    // A totem between trees, a pool, reeds, a tree.
    g(
      [
        ".kkk...........",
        "kgggk...kkkkk..",
        "kggsk..krkpkrk.",
        ".kkk...kpppppk.",
        "..k....kkkkkkk.",
        "..k.kkkkrkpkrk.",
        ".kkkgggkpppppk.",
        "...kggskkkkkkk.",
        "....kkk.kpppk..",
        ".....k..kpppk..",
        "....kkkkkkkkkk.",
      ],
      0x6f8a52,
      { g: 0x9ab06a, r: 0xb8503a },
    ),
    g(["...kkkkkkk...", ".kkwwwwwwwkk.", "kwwwkkkwwwwwk", ".kkwwwwwkkkk.", "...kkkkk....."], 0, {
      w: 0xa9c4b0,
    }),
    g(["..k...k..", "..b.k.b.k", "..b.b.b.b", "..k.b.k.b", "k.k.k.k.k", ".kk.k.kk."], 0, { b: 0x8a5a34 }),
    g([".kkkk.", "kggggk", "kgggsk", "kggssk", ".kkkk.", "..k...", ".kkk.."], 0x6f8a52, { g: 0x9ab06a }),
  ],
  heaven: [
    // A temple, a cloud, a pillar.
    g(
      [
        ".......k.......",
        ".....kkpkk.....",
        "...kkpppppkk...",
        ".kkppppppppssk.",
        "kkkkkkkkkkkkkkk",
        "..ks.ks.ks.ks..",
        "..ks.ks.ks.ks..",
        "..ks.ks.ks.ks..",
        "..ks.ks.ks.ks..",
        ".kkkkkkkkkkkkk.",
        "kkkkkkkkkkkkkkk",
      ],
      0xe2c078,
    ),
    g(["....kkk......", "..kkpppkkk...", ".kppkkppppkk.", "kppkppkpppppk", ".kkkkkkkkkkk."], 0),
    g(["kkkkk", ".kpk.", ".ksk.", ".kpk.", ".ksk.", ".kpk.", "kkkkk"], 0xe2c078),
    ...mountains(0xdcbc80),
  ],
  citadel: [
    // A castle, a house, a wall.
    g(
      [
        "..kr.......kr..",
        "..krr......krr.",
        "..k........k...",
        "k.k.k....k.k.k.",
        "kkkkkk.k.kkkkkk",
        "kppskkkkkkppssk",
        "kpkskpppskpkssk",
        "kppskpkpskppssk",
        "kppskpkkskppssk",
        "kppskpkkskppssk",
        "kkkkkkkkkkkkkkk",
      ],
      0xb89ab0,
      { r: 0xb03a4a },
    ),
    g(["...kkk...", "..krrrk..", ".krrrrrk.", "kkkkkkkkk", ".kppkpsk.", ".kppkpsk.", ".kkkkkkk."], 0xb89ab0, {
      r: 0xb06a5a,
    }),
    g(["k.k.k.k.k.k", "kkkkkkkkkkk", "kpppppppssk", "kpppkppsssk", "kkkkkkkkkkk"], 0xb89ab0),
    ...mountains(0xb09ab0),
  ],
  forest: FOREST_GLYPHS,
  frost: FROST_GLYPHS,
};

/** North, on the corner of the map. */
export const COMPASS: PixelArt = {
  rows: [
    "........k........",
    ".......krk.......",
    ".......krk.......",
    "......krrsk......",
    "...k..krrsk..k...",
    "....kkkrrskkk....",
    ".....kpkrkpk.....",
    "...kkkppkppkkk...",
    ".kkppppkkkssssk..",
    "...kkkppkppkkk...",
    ".....kpkpkpk.....",
    "....kkkppskkk....",
    "...k..kppsk..k...",
    "......kppsk......",
    ".......kpk.......",
    ".......kpk.......",
    "........k........",
  ],
  palette: { k: INK, p: PAPER, s: 0xc0a478, r: 0xb8402e },
};
