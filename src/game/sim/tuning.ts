import { ARENA, CHAMPION, FAVOUR, GIFT, VOW } from "../../content/arena";
import { DANCE } from "../../content/dancer";
import { ARMY, SOLDIERS } from "../../content/army";
import { BALANCE } from "../../content/balance";
import { BLOWS, COLOSSUS } from "../../content/colossi";
import { ENEMIES } from "../../content/enemies";
import { FUSIONS, REMNANT } from "../../content/fusions";
import { HARP } from "../../content/harpist";
import { HEROES } from "../../content/heroes";
import { MOUNT, STRIDES, TRAMPLE } from "../../content/mounts";
import { BALL, LAVA, STATUES } from "../../content/omens";
import { BLACK } from "../../content/ranks";
import { RISEN } from "../../content/risen";
import { KEG } from "../../content/sapper";
import {
  ANTHEM,
  BLOOD,
  BOMB,
  BONES,
  DRAW,
  FEAST,
  FLAGS,
  FORGE,
  GUARDS,
  MINES,
  OATH,
  PENANCE,
  PETALS,
  REQUIEM,
  RESOLVE,
  SCHOOL_DEFS,
  SHADE,
  STAKES,
  STITCHED,
  VANGUARD,
  WHEEL,
} from "../../content/schools";
import { ANTLER, FURY, HORNS, LEAVES, MELODY, SHAFT, STAG, TUSKS } from "../../content/soldierWays";
import { STABLE } from "../../content/stable";
import { CARDS, EDICT, GRADES, HOSTS, PREY, THRONE, TRICKS } from "../../content/throne";

/** What may be tried out without editing content/ (the names are those of the constants there). */
const TABLES = {
  ANTHEM,
  ANTLER,
  ARENA,
  ARMY,
  BALANCE,
  BALL,
  BLACK,
  BLOOD,
  BLOWS,
  BOMB,
  BONES,
  CARDS,
  CHAMPION,
  COLOSSUS,
  DANCE,
  DRAW,
  EDICT,
  ENEMIES,
  FAVOUR,
  FEAST,
  FLAGS,
  FORGE,
  FURY,
  FUSIONS,
  GIFT,
  GRADES,
  GUARDS,
  HARP,
  HEROES,
  HORNS,
  HOSTS,
  KEG,
  LAVA,
  LEAVES,
  MELODY,
  MINES,
  MOUNT,
  OATH,
  PENANCE,
  PETALS,
  PREY,
  REMNANT,
  REQUIEM,
  RESOLVE,
  RISEN,
  SCHOOL_DEFS,
  SHADE,
  SHAFT,
  SOLDIERS,
  STABLE,
  STAG,
  STAKES,
  STATUES,
  STITCHED,
  STRIDES,
  THRONE,
  TRAMPLE,
  TRICKS,
  TUSKS,
  VANGUARD,
  VOW,
  WHEEL,
};

type Numbers = Record<string, unknown>;

function lay(over: Numbers, numbers: Numbers, path: string): void {
  for (const [key, value] of Object.entries(numbers)) {
    if (!(key in over)) throw new Error(`SIM_TRY: there is no ${path}${key}`);
    if (typeof value === "object" && value) lay(over[key] as Numbers, value as Numbers, `${path}${key}.`);
    else over[key] = value;
  }
}

/** Other numbers for this process's games: SIM_TRY='{"ARMY":{"respawnStep":6}}'. */
export function tryOut(json: string | undefined): void {
  if (json) lay(TABLES, JSON.parse(json) as Numbers, "");
}
