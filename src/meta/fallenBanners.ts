/** The banners fallen armies left, one a battlefield (殘旗遺志): how the save keeps them. */
import { ARMY, SOLDIERS } from "../content/army";
import { HERO_IDS } from "../content/heroes";
import { readBlazon } from "../content/heraldry";
import { LEGACY, type FallenBanner } from "../content/legacy";
import { STAGE_IDS, type StageId } from "../content/stages";
import { PASSIVES, WEAPONS } from "../content/upgrades";
import type { LegacyRecord } from "../game/Legacy";

export type FallenBanners = Partial<Record<StageId, FallenBanner>>;

type Raw = Record<string, unknown>;
const object = (v: unknown): Raw | null => (typeof v === "object" && v !== null ? (v as Raw) : null);
/** A whole number from 1 to `most`; 0 for anything that is not a number of at least 1. */
const whole = (v: unknown, most = Infinity): number =>
  typeof v === "number" && v >= 1 ? Math.min(Math.floor(v), most) : 0;
const has = <T extends object>(table: T, id: unknown): id is keyof T & string =>
  typeof id === "string" && Object.hasOwn(table, id);

function readBanner(raw: unknown): FallenBanner | null {
  const b = object(raw);
  const hero = HERO_IDS.find((id) => id === b?.hero);
  const seconds = whole(b?.seconds);
  if (!b || !hero || !Number.isFinite(seconds) || seconds === 0) return null;
  const [w, s, p] = [object(b.weapon), object(b.soldier), object(b.passive)];
  const level = w && has(WEAPONS, w.id) ? whole(w.level, WEAPONS[w.id].levels.length) : 0;
  const star = s && has(SOLDIERS, s.id) ? whole(s.star, ARMY.starMul.length) : 0;
  const grade = p && has(PASSIVES, p.id) ? whole(p.level, PASSIVES[p.id].levels.length) : 0;
  return {
    hero,
    seconds,
    weapon: level > 0 ? { id: w!.id as keyof typeof WEAPONS, level } : null,
    soldier: star > 0 ? { id: s!.id as keyof typeof SOLDIERS, star } : null,
    passive: grade > 0 ? { id: p!.id as keyof typeof PASSIVES, level: grade } : null,
    generation: whole(b.generation, 999) || 1,
    ...(readBlazon(b.cloth) ? { cloth: b.cloth as string } : {}),
  };
}

/** The banners of a stored save: whatever is missing, broken or unknown by now is left out. */
export function readBanners(raw: unknown): FallenBanners {
  const stored = object(raw);
  const out: FallenBanners = {};
  for (const stage of STAGE_IDS) {
    const banner = readBanner(stored?.[stage]);
    if (banner) out[stage] = banner;
  }
  return out;
}

/**
 * What a run of `seconds` on `stage` changes: a raised banner is gone, and the one left behind takes the
 * field. A run that was over in no time uses nothing up: what was raised in it stands there again.
 * Gives the banner to tell of when the run is over.
 */
export function bookBanner(
  banners: FallenBanners,
  stage: StageId,
  record: LegacyRecord | undefined,
  seconds: number,
): FallenBanner | null {
  if (record?.raised && seconds < LEGACY.minSeconds) return record.found;
  if (record?.raised) delete banners[stage];
  if (record?.left) banners[stage] = record.left;
  return record?.left ?? null;
}
