import type { ArtOf } from "../../../content/enemyArts";
import type { Hazards, HazardSpec } from "../../Hazards";
import type { Duel } from "../arts";

/** How 千年古森's arts are announced (arts.ts calls these). `mark`: how all their marks look. */
type Mark = Pick<HazardSpec, "color" | "look" | "burn">;

/** Roots break out this many of their radii apart. */
const ROOT_STEP = 1.5;

/** Arrows that go up and come down behind the hero: whoever runs from the archer runs into them. */
export function crescent(
  art: ArtOf<"crescent">,
  hazards: Hazards,
  now: number,
  duel: Duel,
  damage: number,
  mark: Mark,
): void {
  const back = Math.atan2(duel.dirZ, duel.dirX);
  for (let k = 0; k < art.count; k++) {
    // From the middle outward, now to one side, now to the other.
    const step = Math.ceil(k / 2) * (k % 2 === 0 ? 1 : -1);
    const a = back + (art.half * 2 * step) / (art.count - 1);
    hazards.strike(now, art.warn + k * art.gap, damage, {
      ...mark,
      shape: "circle",
      x: duel.hx + Math.cos(a) * art.back,
      z: duel.hz + Math.sin(a) * art.back,
      radius: art.radius,
      thrown: "arrow",
      fromX: duel.x,
      fromZ: duel.z,
    });
  }
}

/** The place it is going to come down on. */
export function leap(
  art: ArtOf<"leap">,
  hazards: Hazards,
  now: number,
  duel: Duel,
  damage: number,
  mark: Mark,
): void {
  hazards.strike(now, art.stand + art.air, damage, {
    ...mark,
    shape: "circle",
    x: duel.hx,
    z: duel.hz,
    radius: art.radius,
  });
}

/** A root that winds along the ground at the hero, breaking out of it bit by bit. */
export function roots(
  art: ArtOf<"roots">,
  hazards: Hazards,
  now: number,
  duel: Duel,
  damage: number,
  mark: Mark,
): void {
  // It bends to the other side first the next time.
  const side = duel.turn % 2 === 0 ? 1 : -1;
  const step = art.radius * ROOT_STEP;
  for (let d = step; d <= art.length; d += step) {
    const off = side * art.sway * Math.sin(d * art.bends);
    hazards.strike(now, art.warn + d / art.speed, damage, {
      ...mark,
      shape: "circle",
      x: duel.x + duel.dirX * d - duel.dirZ * off,
      z: duel.z + duel.dirZ * d + duel.dirX * off,
      radius: art.radius,
    });
  }
}
