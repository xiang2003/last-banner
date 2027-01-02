import { readBlazon } from "../content/heraldry";
import type { HeroId } from "../content/heroes";
import { MAX_RANK } from "../content/ranks";
import { schoolsOf, type SchoolId } from "../content/schools";
import type { StageId } from "../content/stages";
import { TALES } from "../content/tales";
import type { RunReport } from "../game/Session";
import { outdoes } from "./tales";

/**
 * 戰書: a run somebody dares somebody else to do better. It fits into a link: which run it was (so that the
 * same one begins again), how it went, and the banner it was fought under. Nothing else is in it.
 */
export interface Letter {
  hero: HeroId;
  /** 英雄外傳 of the hero; otherwise a battlefield. */
  tale: boolean;
  stage: StageId;
  endless: boolean;
  rank: number;
  school: SchoolId | null;
  seed: number;
  won: boolean;
  /** What a story counts; how long a battle lasted (whole seconds). */
  score: number;
  kills: number;
  /** Enemies slain by the end of every full minute of a battle. */
  pace: readonly number[];
  banner: string | null;
}

/** Their numbers in a letter. What was sent once has to be readable for ever: new ones go to the end. */
export const LETTER_HEROES: readonly HeroId[] = [
  "commander",
  "paladin",
  "blademaster",
  "thane",
  "banner",
  "lich",
  "gambler",
  "sapper",
  "dancer",
  "harpist",
];
export const LETTER_LANDS: readonly StageId[] = [
  "graveyard",
  "abyss",
  "swamp",
  "heaven",
  "citadel",
  "forest",
  "frost",
];

const VERSION = 1;
const TALE = 1;
const ENDLESS = 2;
const WON = 4;
const BANNER = 8;
/** A longer one only says how its first hour went. */
const MINUTES = 60;

/** Two bytes that a slip of the finger does not get past. */
function seal(bytes: readonly number[]): number {
  let hash = 0x811c9dc5;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  return (hash ^ (hash >>> 16)) & 0xffff;
}

/** The letter as the few dozen characters of a link. */
export function sealLetter(letter: Letter): string {
  const { hero, tale, stage, endless, rank, school, seed, won, score, kills, pace, banner } = letter;
  const way = school ? schoolsOf(hero).indexOf(school) + 1 : 0;
  const flags = (tale ? TALE : 0) | (endless ? ENDLESS : 0) | (won ? WON : 0) | (banner ? BANNER : 0);
  const bytes = [
    VERSION,
    flags,
    LETTER_HEROES.indexOf(hero) | (way << 4),
    LETTER_LANDS.indexOf(stage) | (rank << 4),
    ...[24, 16, 8, 0].map((shift) => (seed >>> shift) & 255),
  ];
  const put = (value: number) => {
    let left = Math.max(0, Math.floor(value));
    for (; left > 127; left = Math.floor(left / 128)) bytes.push((left % 128) + 128);
    bytes.push(left);
  };
  put(score);
  put(kills);
  if (banner) bytes.push(...banner.split(".").map(Number));
  const told = pace.slice(0, MINUTES);
  put(told.length);
  told.forEach((slain, k) => put(slain - (k > 0 ? told[k - 1] : 0)));
  const sum = seal(bytes);
  const text = btoa(String.fromCharCode(...bytes, sum >> 8, sum & 255));
  return text.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** What a link says; null for anything that is no letter. */
export function openLetter(code: string): Letter | null {
  if (!/^[\w-]{16,400}$/.test(code)) return null;
  let bytes: number[];
  try {
    bytes = [...atob(code.replaceAll("-", "+").replaceAll("_", "/"))].map((c) => c.charCodeAt(0));
  } catch {
    return null;
  }
  const sum = bytes.splice(-2);
  if (seal(bytes) !== sum[0] * 256 + sum[1]) return null;
  let at = 0;
  const next = () => bytes[at++] ?? Number.NaN;
  const take = () => {
    let value = 0;
    for (let unit = 1; ; unit *= 128) {
      const byte = next();
      value += (byte % 128) * unit;
      if (!(byte > 127)) return value;
    }
  };
  if (next() !== VERSION) return null;
  const flags = next();
  const [who, where] = [next(), next()];
  const hero = LETTER_HEROES[who & 15];
  const stage = LETTER_LANDS[where & 15];
  const rank = where >> 4;
  const seed = [next(), next(), next(), next()].reduce((all, byte) => all * 256 + byte, 0);
  const [score, kills] = [take(), take()];
  const cloth = flags & BANNER ? [next(), next(), next(), next(), next(), next()].join(".") : null;
  const pace: number[] = [];
  for (let left = Math.min(MINUTES, take()); left > 0; left--) pace.push((pace.at(-1) ?? 0) + take());
  if (!hero || !stage || rank > MAX_RANK || at !== bytes.length) return null;
  const tale = (flags & TALE) !== 0;
  return {
    hero,
    tale,
    stage: tale ? TALES[hero].land : stage,
    endless: !tale && (flags & ENDLESS) !== 0,
    rank: tale ? 0 : rank,
    school: (!tale && who >> 4 && schoolsOf(hero)[(who >> 4) - 1]) || null,
    seed,
    won: (flags & WON) !== 0,
    score,
    kills,
    pace,
    banner: readBlazon(cloth) ? cloth : null,
  };
}

/**
 * The letter a run can be sent as: a battlefield that was held until the hero won or fell, or a story that
 * was brought to its end. Null for everything else (what has a day, a road or an opponent of its own).
 */
export function letterOf(
  report: RunReport,
  { seed, banner, pace }: Pick<Letter, "seed" | "banner" | "pace">,
): Letter | null {
  const { hero, stage, endless, rank, school = null, kills, tale } = report;
  const own = { hero, stage, rank, school, seed, kills, banner };
  if (tale)
    return tale.won
      ? { ...own, tale: true, endless: false, won: true, score: Math.round(tale.score), kills: 0, pace: [] }
      : null;
  if (
    report.daily ||
    report.march ||
    report.arena ||
    report.throne ||
    report.sand ||
    report.raid ||
    report.retreated
  )
    return null;
  return { ...own, tale: false, endless, won: report.won, score: Math.floor(report.seconds), pace };
}

/** Above 0: the run did better than the letter; 0: the same; below 0: it did not. */
export function against(letter: Letter, { tale, won, seconds, kills }: RunReport): number {
  if (letter.tale) {
    if (!tale?.won) return -1;
    if (outdoes(letter.hero, tale.score, letter.score)) return 1;
    return outdoes(letter.hero, letter.score, tale.score) ? -1 : 0;
  }
  if (won !== letter.won) return won ? 1 : -1;
  // Both won: whoever was faster. Otherwise: whoever held out longer. In the same second, by the slain.
  const longer = Math.floor(seconds) - letter.score;
  return (won ? -longer : longer) || kills - letter.kills;
}

/** What beating a letter brings in 戰功, the first time. */
export const LETTER_MERIT = 150;
/** So many beaten ones are remembered. */
const KEPT = 40;

/** 戰書 as the save keeps them: how many were beaten, and the last of them, which bring nothing twice. */
export interface LetterBook {
  won: number;
  paid: string[];
}
export const newLetters = (): LetterBook => ({ won: 0, paid: [] });

export function readLetters(data: unknown): LetterBook {
  const { won, paid } = ((typeof data === "object" && data) || {}) as Record<string, unknown>;
  const codes = Array.isArray(paid) ? paid.filter((code): code is string => typeof code === "string") : [];
  const count = typeof won === "number" && Number.isFinite(won) ? Math.floor(won) : 0;
  return { won: Math.max(0, count), paid: codes.filter((code) => openLetter(code)).slice(-KEPT) };
}

/** A letter was beaten; true if that is the first time. */
export function bookLetter(book: LetterBook, letter: Letter): boolean {
  const code = sealLetter(letter);
  if (book.paid.includes(code)) return false;
  book.won++;
  book.paid = [...book.paid, code].slice(-KEPT);
  return true;
}
