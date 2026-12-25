import type { SoldierId } from "./army";
import { HEROES, type HeroId } from "./heroes";
import type { PixelArt } from "./icons";
import type { PassiveId, WeaponId } from "./upgrades";

/**
 * 殘旗遺志: an army that falls leaves its torn banner on that battlefield. The next one to fight there
 * finds it, guarded by the shades of the fallen, and whoever raises it again inherits something of
 * them. The rules on the field are in game/Legacy.ts, what is inherited in game/inheritance.ts.
 * (Not the citadel's 戰旗, which are game/Banners.ts, nor its secret's 無主的舊旗.)
 */
export interface FallenBanner {
  /** Who fell, and when (seconds of the run). */
  hero: HeroId;
  seconds: number;
  /** The best they had, each at the level (or star) it had reached; null when they had none. */
  weapon: { id: WeaponId; level: number } | null;
  soldier: { id: SoldierId; star: number } | null;
  passive: { id: PassiveId; level: number } | null;
  /** 薪火: 1 for a first banner; one more each time those who raised it fall here too. */
  generation: number;
  /** The banner they carried, if it was sewn in the camp (content/heraldry.ts). */
  cloth?: string;
}

export const LEGACY = {
  /** A run that ends sooner than this leaves no banner (s). */
  minSeconds: 180,
  /** How far from the start it stands (m), and how clear of the field's altars, vents, pools… */
  near: 30,
  far: 40,
  clearance: 6,
  /** From this time of the run on (s) the player knows of it: it is announced, and an arrow points at it. */
  knownAt: 90,
  /** Whoever stands within `radius` (m) raises it in `seconds`; it sinks back at this share of the pace. */
  radius: 3,
  seconds: 7,
  sink: 0.2,
  /**
   * Those who rise when the raising begins, `ring` (m) from the banner: so many of the crowd and one
   * elite, with this share of the HP the living have, and `stiff` (s) until they move.
   */
  shades: { count: 6, hp: 0.6, ring: 6.5, stiff: 0.7 },
  /** Raised, it throws the crowd back: how far round it (m), and how hard (m/s). */
  shoveRadius: 7,
  shove: 14,
  /** Its golden moment plays this long (s) before the cards stop the world. */
  cardsAfter: 0.9,
  /** What is inherited: a weapon or soldier joins at this level (★) at most, one already there gains this many. */
  weapon: { joins: 3, gains: 2 },
  soldier: { joins: 2, gains: 1 },
  passive: { gains: 2 },
  /** 薪火: from this generation on everything is one level higher, and from this one two cards are taken. */
  higherFrom: 2,
  twoFrom: 3,
} as const;

/** The cloth of each hero's fallen banner. None is red or gold: those are the war banners'. */
export const BANNER_CLOTH: Record<HeroId, number> = {
  commander: 0x4a78e0,
  paladin: 0xe4eaf6,
  blademaster: 0x4fae5a,
  thane: 0x3fc0d4,
  banner: 0xa062e0,
  lich: 0x2f9c86,
  gambler: 0x7a9a2e,
  dancer: 0x86dcb4,
  sapper: 0x8a6248,
  harpist: 0x7f8fd8,
};

const two = (n: number): string => String(n).padStart(2, "0");

/** mm:ss of the run's clock. */
export function fallTime(seconds: number): string {
  const s = Math.floor(seconds);
  return `${two(Math.floor(s / 60))}:${two(s % 60)}`;
}

/** 「聖騎士，倒於 08:42」, with the generation from the second on. */
export function whoFell({ hero, seconds, generation }: FallenBanner): string {
  const line = generation > 1 ? `（薪火第 ${generation} 代）` : "";
  return `${HEROES[hero].name}，倒於 ${fallTime(seconds)}${line}`;
}

/** The torn banner: on the arrow toward it, on the battlefield's card and on the defeat screen. */
export const TORN_FLAG: PixelArt = {
  rows: [
    ".kk..........",
    "kppkkkkkk.k..",
    "kpplccccckck.",
    "kppclcccccck.",
    "kppccckcclck.",
    "kpplccccclck.",
    "kppcclcckckk.",
    "kppcccck.k...",
    "kppkckck.....",
    "kpk.k.k......",
    "kppk.........",
    ".kpk.........",
    ".kpk.........",
  ],
  palette: { k: 0x140d08, p: 0xa87a48, c: 0x7ea6e0, l: 0xd2e6ff },
};
