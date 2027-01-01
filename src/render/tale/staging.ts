import type { HeroId } from "../../content/heroes";
import type { Shot } from "../../content/rifts";

/** From where a story is seen (default: as a battlefield is). */
export const TALE_SHOTS: Partial<Record<HeroId, Shot>> = {
  commander: { pitch: 55, tall: 15, across: 12, lift: 0 },
  paladin: { pitch: 55, tall: 14, across: 11, lift: 0 },
  blademaster: { pitch: 52, tall: 13.5, across: 13, lift: 0 },
  thane: { pitch: 55, tall: 14, across: 11, lift: 0 },
  lich: { pitch: 55, tall: 14, across: 11, lift: 0 },
  gambler: { pitch: 55, tall: 13, across: 11, lift: 0 },
  sapper: { pitch: 55, tall: 14, across: 11, lift: 0 },
  dancer: { pitch: 58, tall: 13, across: 11, lift: 0 },
  // (All five stones at once, whatever the screen.)
  harpist: { pitch: 55, tall: 15.5, across: 15, lift: 0 },
};

/** The hours of the land's day a story goes through, from its beginning to its end (see skies.ts). */
const HOURS: Record<HeroId, readonly [number, number]> = {
  commander: [0.35, 0.8],
  paladin: [0.2, 0.95],
  blademaster: [0.6, 0.9],
  thane: [0.3, 0.7],
  banner: [0.25, 0.9],
  lich: [0.8, 0.95],
  gambler: [0.2, 0.8],
  sapper: [0.7, 1],
  dancer: [0.05, 0.6],
  harpist: [0.4, 0.95],
};

/** What hour it is in the story of `id` when `u` (0–1) of its time is over. */
export function taleHour(id: HeroId, u: number): number {
  const [from, to] = HOURS[id];
  return from + (to - from) * u;
}

/** Stories that make their own music: the song waits until they are told. */
export const HUSHED: ReadonlySet<HeroId> = new Set<HeroId>(["harpist"]);
