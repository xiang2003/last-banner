import type { CurseId, EndlessBoostId } from "./endless";
import { FLAME_ICON, HUD_ICONS, SYNERGY_ICONS, type PixelArt } from "./icons";
import { PASSIVE_ICONS, WEAPON_ICONS } from "./loadoutIcons";
import { MENU_ICONS } from "./menuIcons";
import { OMEN_ICONS } from "./omenIcons";
import type { BlessingId } from "./tower";

/** Pictures for the cards that are neither a weapon, a passive nor a soldier. */

/** A die lying flat, for each of its numbers (12 by 12, its pips 2 by 2). */
const PIPS_AT: readonly (readonly [number, number])[][] = [
  [[5, 5]],
  [
    [2, 8],
    [8, 2],
  ],
  [
    [2, 8],
    [5, 5],
    [8, 2],
  ],
  [
    [2, 2],
    [8, 2],
    [2, 8],
    [8, 8],
  ],
  [
    [2, 2],
    [8, 2],
    [5, 5],
    [2, 8],
    [8, 8],
  ],
  [
    [2, 2],
    [8, 2],
    [2, 5],
    [8, 5],
    [2, 8],
    [8, 8],
  ],
];

export const DIE_FACES: readonly PixelArt[] = PIPS_AT.map((pips) => ({
  rows: Array.from({ length: 12 }, (_, y) =>
    Array.from({ length: 12 }, (__, x) => {
      const edges = Number(x === 0 || x === 11) + Number(y === 0 || y === 11);
      if (edges === 2) return ".";
      if (edges === 1) return "k";
      return pips.some(([px, py]) => (x === px || x === px + 1) && (y === py || y === py + 1)) ? "p" : "w";
    }).join(""),
  ),
  palette: { k: 0x140d08, w: 0xfff4d8, p: 0x0c3a2a },
}));

/** 加注's joker: a fool in his cap. */
export const JOKER_ICON: PixelArt = {
  rows: [
    ".yy....yy...",
    "ykkk..kkky..",
    ".krrkkbbk...",
    ".krrrbbbbk..",
    ".krrrbbbbky.",
    ".kkkkkkkkkyy",
    ".kffffffk...",
    ".kfkffkfk...",
    ".kffffffk...",
    ".kfkkkkfk...",
    "..kffffk....",
    "...kkkk.....",
  ],
  palette: { k: 0x140d08, y: 0xffd23a, r: 0xd8323c, b: 0x7a56c8, f: 0xffe0c0 },
};

/** A heart cracked through, its colour gone. */
const BROKEN_HEART: PixelArt = {
  rows: [
    "...........",
    ".kkk...kkk.",
    "kwrrk.krrrk",
    "kwrrrkrrrrk",
    "krrrkkrrrrk",
    "krrrrkkrrrk",
    ".krrkkrrrk.",
    "..krrkkrk..",
    "...krkrk...",
    "....kkk....",
    ".....k.....",
  ],
  palette: { k: 0x1a0f12, r: 0x9a5a78, w: 0xd8a8bc },
};

export const CURSE_ICONS: Readonly<Record<CurseId, PixelArt>> = {
  frenzy: PASSIVE_ICONS.swift,
  horde: HUD_ICONS.skull,
  tough: PASSIVE_ICONS.armor,
  wither: BROKEN_HEART,
  brutal: SYNERGY_ICONS.brawler,
  hunt: PASSIVE_ICONS.haste,
  legion: HUD_ICONS.crown,
};

export const BOOST_ICONS: Readonly<Record<EndlessBoostId, PixelArt>> = {
  might: PASSIVE_ICONS.keen,
  haste: PASSIVE_ICONS.haste,
  vitality: PASSIVE_ICONS.vigor,
  recovery: PASSIVE_ICONS.regen,
  warDrum: PASSIVE_ICONS.warhorn,
  bulwark: HUD_ICONS.wall,
};

export const BLESSING_ICONS: Readonly<Record<BlessingId, PixelArt>> = {
  skyward: MENU_ICONS.tower,
  lamp: FLAME_ICON,
  starCall: OMEN_ICONS.meteors,
  banner: MENU_ICONS.flag,
  hourglass: PASSIVE_ICONS.haste,
  giantHeart: PASSIVE_ICONS.vigor,
  mirrorShield: WEAPON_ICONS.shield,
  manyHands: PASSIVE_ICONS.multicast,
};
