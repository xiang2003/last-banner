import type { CurseId, EndlessBoostId } from "./endless";
import { FLAME_ICON, HUD_ICONS, SYNERGY_ICONS, type PixelArt } from "./icons";
import { PASSIVE_ICONS, WEAPON_ICONS } from "./loadoutIcons";
import { MENU_ICONS } from "./menuIcons";
import { OMEN_ICONS } from "./omenIcons";
import type { BlessingId } from "./tower";

/** Pictures for the cards that are neither a weapon, a passive nor a soldier. */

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
