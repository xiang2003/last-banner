import {
  RAID,
  RAID_GRADES,
  WATCHES,
  WAY_IDS,
  WAYS_IN,
  postAt,
  POST_IDS,
  type RaidCard,
  type WayIn,
} from "../../content/raid";
import type { RoleId } from "../../content/throne";
import { shuffled, type Rng } from "../../util/rng";

/** Where somebody is sent: a place in POST_IDS, or the fire. */
export const FIRE = POST_IDS.length;

/** Some who come in together at one place, `at` so many seconds into the night. */
export interface Band {
  at: number;
  way: WayIn;
  goal: number;
  who: readonly (RoleId | "master")[];
}

/** Of a hundred bands so many go for whatever is nearest to where they come in, and so many for the fire. */
const NEAREST = 0.6;
const FOR_FIRE = 0.15;

/** One of `of`, each as likely as its number says. */
function drawn<K extends string>(of: Readonly<Partial<Record<K, number>>>, rng: Rng): K {
  const entries = Object.entries(of) as [K, number][];
  let roll = rng() * entries.reduce((sum, [, n]) => sum + n, 0);
  for (const [id, n] of entries) if ((roll -= n) < 0) return id;
  return entries[0][0];
}

/** The place nearest to way `id`. */
export function nearestTo(id: WayIn): number {
  const { x, z } = WAYS_IN[id].to;
  const far = POST_IDS.map((post) => Math.hypot(postAt(post).x - x, postAt(post).z - z));
  return far.indexOf(Math.min(...far));
}

/** Everybody who comes in the course of a night, in order. */
export function layNight({ grade }: RaidCard, rng: Rng): Band[] {
  const bands: Band[] = [];
  const { crowd } = RAID_GRADES[grade];
  let last: readonly WayIn[] = [];
  WATCHES.forEach(({ assaults, ways, size, roles, great }, watch) => {
    const from = watch * RAID.watch + RAID.hush;
    const gap = (RAID.watch - RAID.hush) / assaults;
    for (let k = 0; k < assaults; k++) {
      // (The first ones of a night come the way one expects them, and nobody the same way twice running.)
      const first = watch === 0 && k === 0;
      last = first
        ? ["gate"]
        : shuffled(WAY_IDS, rng)
            .filter((id) => !last.includes(id))
            .slice(0, ways);
      for (const way of last) {
        const roll = rng();
        const goal =
          roll < NEAREST ? nearestTo(way) : roll < NEAREST + FOR_FIRE ? FIRE : Math.floor(rng() * FIRE);
        const who = Array.from({ length: Math.round(size * crowd) }, () => drawn(roles, rng));
        bands.push({ at: from + k * gap, way, goal, who });
      }
    }
    for (const { at, who } of great)
      bands.push({ at: (watch + at) * RAID.watch, way: "gate", goal: FIRE, who: [who] });
  });
  return bands.toSorted((a, b) => a.at - b.at);
}
