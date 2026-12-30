import type { ArtOf } from "../../../content/enemyArts";
import type { Hazards, HazardSpec } from "../../Hazards";
import type { Duel } from "../arts";

/** How 霜嶺雪原's arts are announced and let go (arts.ts calls these). `mark`: how all their marks look. */
type Mark = Pick<HazardSpec, "color" | "look" | "burn">;

/** The hero is taken to be no nearer than this, and the first way is no longer than this (m). */
const NEAR = 2.5;
const LONGEST = 10;
/** Half as wide as an axe strikes (m). */
const WIDTH = 0.2;

/** Where the axe comes off the ice, and which way it goes on from there. */
function bend(art: ArtOf<"bounce">, duel: Duel) {
  const { x, z, hx, hz, dirX, dirZ } = duel;
  const far = Math.min(LONGEST, Math.max(NEAR, Math.hypot(hx - x, hz - z)) + art.past);
  // To one side the first time, to the other the next.
  const a = Math.atan2(dirZ, dirX) + (duel.turn % 2 === 0 ? 1 : -1) * art.turn;
  return { far, x: x + dirX * far, z: z + dirZ * far, onX: Math.cos(a), onZ: Math.sin(a) };
}

/** The way it takes first, and the place where it comes off. They lie there until the axe has passed. */
export function slide(art: ArtOf<"bounce">, hazards: Hazards, now: number, duel: Duel, mark: Mark): void {
  const { far, x, z } = bend(art, duel);
  const there = art.stand + far / art.speed;
  hazards.warning(now, there, {
    ...mark,
    shape: "line",
    width: WIDTH,
    x: duel.x,
    z: duel.z,
    dirX: duel.dirX,
    dirZ: duel.dirZ,
    length: far,
  });
  hazards.warning(now, there, { ...mark, shape: "circle", x, z, radius: 0.45 });
}

/** It is on its way, and only now the way it goes on from there is shown: two of each axe at once are too many. */
export function letSlide(
  art: ArtOf<"bounce">,
  hazards: Hazards,
  now: number,
  duel: Duel,
  damage: number,
  color: number,
): void {
  const { far, x, z, onX, onZ } = bend(art, duel);
  hazards.shoot(duel.x, duel.z, duel.dirX, duel.dirZ, art.speed, damage, far, color, 0, undefined, {
    look: "axe",
    bounce: { dirX: onX, dirZ: onZ, range: art.back },
  });
  // (Nobody's: it lies there also when the thrower falls, for the axe flies on.)
  const { actor } = hazards;
  hazards.actor = 0;
  hazards.warning(now, (far + art.back) / art.speed, {
    shape: "line",
    x,
    z,
    dirX: onX,
    dirZ: onZ,
    length: art.back,
    width: WIDTH,
    color,
    look: art.look,
  });
  hazards.actor = actor;
}
