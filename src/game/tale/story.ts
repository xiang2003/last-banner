import type { SoldierId } from "../../content/army";
import type { EnemyId } from "../../content/enemies";
import type { Rng } from "../../util/rng";
import type { Army } from "../army/Army";
import type { Cues } from "../cues";
import type { EnemySwarm, Heading } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import type { Hero } from "../Hero";

export interface Spot {
  x: number;
  z: number;
}

/** What a story works with, and the step being taken. */
export interface TaleContext {
  readonly swarm: EnemySwarm;
  readonly hazards: Hazards;
  readonly hero: Hero;
  readonly army: Army;
  readonly cues?: Cues;
  readonly rng: Rng;
  /** Who comes in it: the common ones first, the great one last. */
  readonly cast: readonly EnemyId[];
  dt: number;
  now: number;
  /** Seconds since it began to count (below 0: its words are still being read), and the share of its time. */
  t: number;
  u: number;
  hx: number;
  hz: number;
  /** The life of a common enemy by now. */
  hp: number;
  /** One of `id` comes from (x, z): its place in the swarm (−1: there is no room). */
  send(id: EnemyId, x: number, z: number): number;
  /** Everybody within `reach` of (x, z) loses so many common `lives` and is thrown back. */
  blast(x: number, z: number, reach: number, lives: number): void;
  /** A soldier falls in at (x, z). */
  enlist(id: SoldierId, x: number, z: number): void;
  say(text: string): void;
  /** That was it. */
  end(won: boolean): void;
}

/** The rules of one hero's story. */
export interface Story {
  /** What is counted. */
  readonly score: number;
  /** Medals, where it is not the count that decides. */
  readonly medals?: number;
  /** How much of one's pace is left in there. */
  readonly pace?: number;
  /** In place of the time that is over: how full the bar under the count is (0–1). */
  readonly bar?: number;
  /** In place of the count: what the HUD says. */
  readonly tally?: string;
  /** Where the picture's middle rests, if it does not go along with the hero. */
  readonly eye?: Spot;
  /** They run so much faster than elsewhere. */
  readonly haste?: number;
  /** They do nothing of their own accord: the story moves them. */
  readonly tame?: boolean;
  start(c: TaleContext): void;
  /** A step, before the enemies move. */
  step(c: TaleContext): void;
  /** After everybody has moved: out of where nobody can stand. */
  confine?(c: TaleContext): void;
  /** Which way a chasing enemy goes (`way` is toward the hero). */
  heading?(i: number, way: Heading): void;
  /** Somebody has fallen. */
  fell?(x: number, z: number, kind: number): void;
  /** Its time is over (default: whoever has a medal has won). */
  late?(c: TaleContext): void;
  /** Where a player would go now (null: after the crowd). */
  lure(c: TaleContext): Spot | null;
}

export const TAU = Math.PI * 2;

/** What lies between the two ends of `range`. */
export const mix = ([a, b]: readonly [number, number], u: number): number =>
  a + (b - a) * Math.min(1, Math.max(0, u));

export const between = (rng: Rng, a: number, b: number): number => a + rng() * (b - a);

export const gap = (x: number, z: number, to: Readonly<Spot>): number => Math.hypot(x - to.x, z - to.z);

/** Somewhere `r` away from (x, z), all round or only within `half` of `heading`. */
export function around(rng: Rng, x: number, z: number, r: number, heading = 0, half = Math.PI): Spot {
  const a = heading + (rng() * 2 - 1) * half;
  return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
}

/** Enemy `i` makes for `to` (and stands still within `near` of it). */
export function toward(swarm: EnemySwarm, i: number, to: Readonly<Spot>, way: Heading, near = 0): void {
  const dx = to.x - swarm.x[i];
  const dz = to.z - swarm.z[i];
  const d = Math.hypot(dx, dz);
  const k = d <= near || d < 1e-3 ? 0 : 1 / d;
  way.x = dx * k;
  way.z = dz * k;
}

/** Everybody alive, from the last to the first (`visit` may take the one it is told of away). */
export function each(swarm: EnemySwarm, visit: (i: number) => void): void {
  for (let i = swarm.count - 1; i >= 0; i--) if (swarm.isAlive(i)) visit(i);
}

/** From when on the second, third and fourth of a cast come along, and how often. */
const LATER: readonly (readonly [number, number])[] = [
  [0.15, 0.32],
  [0.35, 0.14],
  [0.5, 0.1],
];

/** Who comes at this hour. */
function pick({ cast, u, rng }: TaleContext): EnemyId {
  const common = cast.slice(0, -1);
  let roll = rng();
  for (let k = Math.min(common.length - 1, LATER.length); k > 0; k--) {
    const [from, share] = LATER[k - 1];
    if (u < from) continue;
    if (roll < share) return common[k];
    roll -= share;
  }
  return common[0];
}

/** Enemies coming in, more and more of them, and a great one now and then. */
export class Tide {
  private due = 0;
  private sent = 0;

  /** So many a `rate` (a second, at first and at last), `most` at once; a great one at each share of `great`. */
  constructor(
    private readonly rate: readonly [number, number],
    private readonly most: number,
    private readonly great: readonly number[] = [0.42, 0.7, 0.9],
  ) {}

  flow(c: TaleContext, place: () => Spot, mul = 1): void {
    if (c.t < 0) return;
    this.due += c.dt * mix(this.rate, c.u) * mul;
    while (this.due >= 1) {
      this.due--;
      if (c.swarm.alive >= this.most) continue;
      const { x, z } = place();
      c.send(pick(c), x, z);
    }
    if (c.u < (this.great[this.sent] ?? Infinity)) return;
    this.sent++;
    const { x, z } = place();
    c.send(c.cast.at(-1)!, x, z);
  }
}
