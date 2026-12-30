import { ENEMIES } from "../content/enemies";
import { STAGE_IDS, STAGES, type StageId } from "../content/stages";
import {
  CARDS,
  EDICTS,
  HOSTS,
  LAND_ARTS,
  THRONE,
  WATCH_NAMES,
  type ArtId,
  type RoleId,
} from "../content/throne";
import { ART_ICONS, CARD_ICONS, EDICT_ICONS, THRONE_ICON } from "../content/throneIcons";
import type { Show } from "./shows";

/** Each band by another land's people. */
const BANDS: readonly (readonly [RoleId, StageId])[] = [
  ["mob", "citadel"],
  ["line", "graveyard"],
  ["archers", "heaven"],
  ["riders", "swamp"],
  ["adept", "graveyard"],
  ["caster", "abyss"],
  ["giant", "citadel"],
  ["captain", "heaven"],
];

const WIDE = 1.6;

function bandShow([role, land]: readonly [RoleId, StageId]): Show {
  const { name, text } = CARDS[role];
  return {
    id: `throne-${role}`,
    name: `${name}・${ENEMIES[HOSTS[land].roles[role]].name}`,
    text: `${text}。`,
    throne: { land, card: role, lasts: role === "captain" || role === "giant" ? 11 : 8 },
    // (With a better one they would be gone before one has seen how they stand.)
    weapon: { id: "whirl" },
    level: 1,
    crowd: 0,
    wide: WIDE,
  };
}

function trickShow(id: "snare" | "mimic" | "drum" | "seal"): Show {
  const { name, text } = CARDS[id];
  const curse = id === "drum" || id === "seal";
  return {
    id: `throne-${id}`,
    name,
    text: `${text}。`,
    icon: CARD_ICONS[id],
    throne: { land: "graveyard", card: id, lasts: { snare: 6, mimic: 7, drum: 10, seal: 7.5 }[id] },
    weapon: curse ? { id: "whirl" } : undefined,
    crowd: curse ? 16 : 0,
    wide: WIDE,
  };
}

/** How long what it leaves lies there (s), from the card on. */
const ART_LASTS: Partial<Record<ArtId, number>> = { mire: 11, thorns: 10 };

function artShow(land: StageId): Show {
  const { art } = HOSTS[land];
  const { name, text } = LAND_ARTS[art];
  // (Somebody has to have fallen before the graves can open.)
  const dead = art === "graves";
  return {
    id: `throne-${art}`,
    name: `絕活・${name}`,
    text: `${STAGES[land].name}：${text}。`,
    icon: ART_ICONS[art],
    throne: { land, card: "art", lasts: ART_LASTS[art] },
    weapon: dead ? { id: "whirl" } : undefined,
    crowd: dead ? 14 : 0,
    tough: 0.15,
    wide: WIDE,
    runs: !dead && art !== "thorns",
  };
}

const { from, price, stays } = THRONE.master;

/** 換你當魔王: whom the player sends, what he hides in the ground, and what only he can do. */
export const THRONE_SHOWS: readonly Show[] = [
  ...BANDS.map(bandShow),
  ...(["snare", "mimic", "drum", "seal"] as const).map(trickShow),
  ...STAGE_IDS.map(artShow),
  {
    id: "throne-burst",
    name: `魔令・${EDICTS.burst.name}`,
    text: `${EDICTS.burst.text}。`,
    icon: EDICT_ICONS.burst,
    throne: { land: "graveyard", card: "mob", edict: "burst" },
    weapon: { id: "whirl" },
    crowd: 0,
    wide: WIDE,
  },
  {
    id: "throne-master",
    name: `御駕親征・${ENEMIES[HOSTS.graveyard.master].name}`,
    text: `${WATCH_NAMES[from]}以後，花 ${price} 點魔氣親自上場 ${stays} 秒，一夜只有一次。`,
    icon: THRONE_ICON,
    throne: { land: "graveyard", card: "master", lasts: 14 },
    weapon: { id: "whirl" },
    crowd: 0,
    wide: WIDE,
  },
];
