import type { Rng } from "../../util/rng";
import type { Cues } from "../cues";
import type { EnemySwarm, Heading } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import type { Hero } from "../Hero";

export const TAU = Math.PI * 2;

/** What a world on the far side of a rift works with, and the step being taken. */
export interface RiftContext {
  readonly swarm: EnemySwarm;
  readonly hazards: Hazards;
  readonly hero: Hero;
  readonly cues?: Cues;
  readonly rng: Rng;
  dt: number;
  /** The shared clock, and the seconds since it began to count in there (below 0: not yet). */
  now: number;
  t: number;
  hx: number;
  hz: number;
  /** The common enemies of this hour and the battlefield's master, by their swarm kind. */
  crowd: readonly number[];
  master: number;
  /** So many more. */
  score(n: number): void;
  /** Out of there, before the time is up. */
  wake(): void;
}

export interface Spot {
  x: number;
  z: number;
}

/** How far the camera has drawn back to have all of something in the picture (0–1), and how large that is (m). */
export interface Panorama {
  share: number;
  wide: number;
  deep: number;
  /** So much at each edge is only air round it: not worth having in a picture of it. */
  bare: number;
}

/** The rules of one world. */
export interface World {
  /** How wide the hero is in there for those it squeezes aside (m), if not as anywhere behind a rift. */
  readonly body?: number;
  start(c: RiftContext): void;
  /** A step, before the enemies move. */
  update(c: RiftContext): void;
  /** Where chasing enemy `i` turns (`way` is toward the hero). */
  heading?(i: number, way: Heading): void;
  /** The hero's button (on the field: the formation), where it does something. */
  press?(): void;
  /** Where the picture's middle rests, if it does not go along with the hero. */
  readonly eye?: Spot;
  /** And whether it is to show more than usual. */
  readonly panorama?: Panorama;
  /** The last seconds of a visit are only there to look at what was made: the clock does not count them. */
  readonly epilogue?: number;
  /** What the HUD says in place of the count, where something else matters more in there. */
  tally?(): string;
  /** Where a player would run now; null: to where they stand thickest. */
  lure(c: RiftContext): Spot | null;
}

export const at = (c: RiftContext, r: number, a: number): Spot => ({
  x: c.hx + Math.cos(a) * r,
  z: c.hz + Math.sin(a) * r,
});

export const between = (rng: Rng, a: number, b: number) => a + rng() * (b - a);

/** Everybody on the field, from the last to the first (`visit` may take the one it is told of away). */
export function each(swarm: EnemySwarm, visit: (i: number) => void): void {
  for (let i = swarm.count - 1; i >= 0; i--) if (swarm.isAlive(i)) visit(i);
}

/** Those left so far behind are gone. How many there still are. */
export function follow({ swarm, hx, hz }: RiftContext, lost: number): number {
  let alive = 0;
  each(swarm, (i) => {
    if (Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz) > lost) swarm.dismiss(i);
    else alive++;
  });
  return alive;
}
