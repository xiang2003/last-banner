import { ACHIEVEMENTS } from "../../content/achievements";
import { ARMORY_IDS, armoryDef } from "../../content/armory";
import { DEN } from "../../content/den";
import type { FestivalId } from "../../content/festivals";
import { heroDef, HERO_IDS, type HeroId } from "../../content/heroes";
import type { MountId } from "../../content/mounts";
import { PLAIN_RANKS } from "../../content/ranks";
import { STAGE_IDS, type StageId } from "../../content/stages";
import { bannerFor } from "../../meta/heraldry";
import type { SaveData } from "../../meta/Progress";

/** What a save has made of the camp: each thing bought or won is seen somewhere (render/camp). */
export interface CampGrowth {
  /** Tents: one from the start, the others with the armory. */
  tents: number;
  /** How far the armory's rack is filled, and the craftsman's workshop built (each from 1). */
  rack: number;
  forge: number;
  /** The giants in the pen. */
  giants: readonly MountId[];
  /** Who sits round the fire: the heroes who have joined, without the one who walks about. */
  heroes: readonly HeroId[];
  /** The battlefields won, whose flags fly, and those won under a black banner. */
  flags: readonly StageId[];
  black: readonly StageId[];
  /** Cups on the trophy steps. */
  cups: number;
  /** Books on the scholar's pile. */
  books: number;
  /** 懸賞榜 stands once the first run is over. */
  board: boolean;
  /** How many tables 賭坊 has (0: the masked man has not come yet). */
  den: number;
  /** Whose dress the camp wears: today's festival, or one the player has chosen to keep. */
  festival: FestivalId | null;
  /** A festival's gift waits beside the fire. */
  gift: boolean;
  /** The banner on the banner-maker's frame: the one the hero who walks about carries (null: none sewn). */
  banner: string | null;
}

/** The festival that is kept today, and its first day. */
export interface Feast {
  id: FestivalId;
  since: string;
}

/** The most there can be of each. */
export const FULL_CAMP = { tents: 6, rack: 6, cups: 6, books: 6 } as const;

/** `share` (0–1) of `most` steps, of which the first `least` are always there. */
const steps = (share: number, most: number, least: number) =>
  least + Math.floor(Math.min(1, share) * (most - least) + 1e-9);

/** How much of the armory has been bought (0–1). */
function armoryShare({ armory }: SaveData): number {
  let bought = 0;
  let all = 0;
  for (const id of ARMORY_IDS) {
    const levels = armoryDef(id).costs.length;
    bought += Math.min(levels, armory[id] ?? 0);
    all += levels;
  }
  return bought / all;
}

/** Whether today's gift has not been taken yet. */
export const giftWaits = ({ festivals }: SaveData, feast: Feast | null): boolean =>
  feast !== null && festivals.gifts[feast.id] !== feast.since;

export function campOf(save: SaveData, feast: Feast | null = null): CampGrowth {
  const arms = armoryShare(save);
  const joined = (id: HeroId) => {
    const { unlock } = heroDef(id);
    return !unlock || save.unlocked.includes(unlock);
  };
  const { enemies, soldiers, forms } = save.codex;
  return {
    tents: steps(arms, FULL_CAMP.tents, 1),
    rack: steps(arms, FULL_CAMP.rack, 1),
    forge: save.forge.level,
    giants: save.stable.tamed,
    heroes: HERO_IDS.filter((id) => id !== save.hero && joined(id)),
    flags: STAGE_IDS.filter((id) => save.cleared.includes(id)),
    black: STAGE_IDS.filter((id) => (save.ranks[id] ?? 0) > PLAIN_RANKS),
    cups: steps(save.achievements.length / ACHIEVEMENTS.length, FULL_CAMP.cups, 0),
    books: steps((enemies.length + soldiers.length + forms.length) / BOOKS_FULL, FULL_CAMP.books, 1),
    board: save.records.runs > 0,
    den: save.cleared.length >= DEN.opensAfter ? save.den.level : 0,
    festival: feast?.id ?? save.festivals.dress,
    gift: giftWaits(save, feast),
    banner: bannerFor(save.heraldry, save.hero),
  };
}

/** So many entries of the codex fill the scholar's pile. */
const BOOKS_FULL = 90;
