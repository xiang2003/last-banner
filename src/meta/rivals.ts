/** 宿敵 between runs: who waits on which battlefield, how one makes a name for himself, rises, and falls. */
import { ENEMIES, type EnemyId } from "../content/enemies";
import { HERO_IDS, type HeroId } from "../content/heroes";
import { GIVEN, RIVAL, canRise, type Rival } from "../content/rivals";
import { STAGE_IDS, type StageId } from "../content/stages";
import { WEAPONS, type WeaponId } from "../content/upgrades";
import type { RunReport } from "../game/Session";
import type { Rng } from "../util/rng";

export interface Rivals {
  /** Who waits where: one a battlefield at most. */
  on: Partial<Record<StageId, Rival>>;
  /** How many have been beaten. */
  beaten: number;
}

export const newRivals = (): Rivals => ({ on: {}, beaten: 0 });

type Raw = Record<string, unknown>;
const object = (v: unknown): Raw | null => (typeof v === "object" && v !== null ? (v as Raw) : null);
/** A whole number from `least` to `most`, whatever is stored. */
const whole = (v: unknown, least: number, most: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(most, Math.max(least, Math.floor(v))) : least;

function readRival(raw: unknown): Rival | null {
  const r = object(raw);
  const hero = HERO_IDS.find((id) => id === r?.hero);
  const known = typeof r?.enemy === "string" && Object.hasOwn(ENEMIES, r.enemy);
  const enemy = known ? (r.enemy as EnemyId) : null;
  if (!r || !hero || !enemy || !canRise(enemy)) return null;
  const stored: unknown[] = Array.isArray(r.arms) ? r.arms : [];
  const arms = [...new Set(stored)].filter(
    (id): id is WeaponId => typeof id === "string" && Object.hasOwn(WEAPONS, id),
  );
  if (arms.length === 0) return null;
  return {
    enemy,
    given: whole(r.given, 0, GIVEN.length - 1),
    level: whole(r.level, 1, RIVAL.top),
    arms: arms.slice(0, RIVAL.takes),
    hero,
    felled: whole(r.felled, 1, 9999),
  };
}

/** The rivals of a stored save: whatever is missing, broken or unknown by now is left out. */
export function readRivals(raw: unknown): Rivals {
  const stored = object(raw);
  const on = object(stored?.on);
  const rivals = newRivals();
  rivals.beaten = whole(stored?.beaten, 0, 1e6);
  for (const stage of STAGE_IDS) {
    const rival = readRival(on?.[stage]);
    if (rival) rivals.on[stage] = rival;
  }
  return rivals;
}

/** What a run changed: whom the hero beat, and who struck them down, as he is from now on. */
export interface RivalNews {
  beaten: Rival | null;
  next: Rival | null;
  /** `next` is the one who waited there already, a level higher. */
  rose: boolean;
  /** The weapon `next` has taken this time, if he could carry another. */
  took: WeaponId | null;
}

/** What he takes from a hero who fought with `arms`: the best of them he has not got, while he can carry it. */
const takes = (rival: Rival, arms: readonly WeaponId[]): WeaponId | null =>
  (rival.arms.length < RIVAL.takes && arms.find((id) => !rival.arms.includes(id))) || null;

/** He has struck a hero down again: a level higher, and a weapon richer. */
function risen(rival: Rival, hero: HeroId, took: WeaponId | null): Rival {
  return {
    ...rival,
    hero,
    level: Math.min(RIVAL.top, rival.level + 1),
    arms: took ? [...rival.arms, took] : rival.arms,
    felled: rival.felled + 1,
  };
}

/** Enter a run in the book. While somebody waits on a battlefield, nobody else makes a name for himself there. */
export function bookRival(rivals: Rivals, report: RunReport, rng: Rng): RivalNews {
  const news: RivalNews = { beaten: null, next: null, rose: false, took: null };
  if (!report.rival) return news;
  const { stage, hero } = report;
  const { found, beaten, won, slayer } = report.rival;
  if (found && beaten) {
    news.beaten = found;
    delete rivals.on[stage];
    rivals.beaten++;
  } else if (found) {
    if (!won || !slayer) return news;
    news.took = takes(found, slayer.arms);
    news.next = risen(found, hero, news.took);
    news.rose = true;
  }
  if (slayer && !news.next) {
    news.took = slayer.arms[0] ?? "whirl";
    news.next = {
      enemy: slayer.enemy,
      given: Math.floor(rng() * GIVEN.length),
      level: 1,
      arms: [news.took],
      hero,
      felled: 1,
    };
  }
  if (news.next) rivals.on[stage] = news.next;
  return news;
}
