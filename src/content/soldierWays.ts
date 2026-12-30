/**
 * The soldiers of the two lands beyond the capital (千年古森's elves, 霜嶺雪原's orcs and dwarves) each fight in a
 * way of their own (game/army/ways/). Their numbers beside HP and damage; metres and seconds.
 */

import type { GroundZone } from "./army";

/** 牡鹿騎兵 rides round the army, gathering speed, and leaps into the thick of the crowd. */
export const STAG = {
  /** So far outside the formation's first ring; two of them keep so far apart. */
  out: 2.9,
  apart: 0.55,
  /** After so long he is at a full gallop: so many times as fast as the army marches. */
  gathers: 2.6,
  gallop: 1.7,
  /** With nobody this near to the hero he stands with the others. */
  minds: 12,
  /** Whoever he brushes against takes this share of a blow, once in so long. */
  brush: { share: 0.35, wide: 0.95, again: 1.2, shove: 2 },
  /** The leap: how far from the hero it may go, how long and how high; what coming down is worth, and how far. */
  leap: { reach: 8, air: 0.6, high: 2.1, blow: 1.5, radius: 1.9, shove: 5 },
  /** ★2: brambles grow where he comes down. */
  brambles: { radius: 1.7, dpsMul: 0.5, seconds: 2.5, slow: true, kind: "thorn" } satisfies GroundZone,
  /** ★3: a white shade of him leaps after him, and comes down for this share. */
  shade: { after: 0.4, share: 0.6 },
} as const;

/** 野豬騎兵 fights like anybody else, but every so often the boar runs through the crowd and back. */
export const TUSKS = {
  every: 5,
  reach: 8,
  /** It paws the ground for so long, runs at so many m/s, and slides so long before it turns. */
  paws: 0.4,
  speed: 12,
  skids: 0.25,
  /** How far it runs: farther with everybody it runs over, up to a limit. */
  far: 6,
  more: 0.35,
  most: 10.5,
  /** Whom it hits (to either side of its way), how hard, and how fast they are pushed out of it. */
  lane: 1,
  blow: 1.1,
  shove: 5,
  /** ★2: the crowd flies out of its way, comes down so far aside and lies there for a moment. */
  toss: { seconds: 0.5, aside: 1.7, daze: 0.5 },
  /** ★3: the furrow burns: a fire every so many metres. */
  fires: 1.6,
  fire: { radius: 1.1, dpsMul: 0.5, seconds: 2.5, kind: "fire" } satisfies GroundZone,
} as const;

/** 山羊騎兵 hops from one strong enemy to the next and butts them. */
export const HORNS = {
  /** So far from the hero he looks for whoever has the most HP. */
  reach: 8,
  /** One hop: how far at most, how long, how high. */
  hop: { far: 4.8, air: 0.42, high: 1.5 },
  /** He comes down so far from the edge of whom he butts, and the next time so far round them (radians). */
  beside: 0.55,
  round: 1.9,
  /** The common crowd is dazed for so long; elites and bosses are slowed. */
  daze: 0.7,
  slow: 1.2,
  shove: 3,
} as const;

/** 矮人礦工 digs himself under the crowd and comes up in the middle of it. */
export const SHAFT = {
  /** He fights above the ground for so long, and comes up no farther than this from the hero. */
  above: 2.8,
  reach: 5.5,
  /** Digging himself in; on his way (m/s, at most so long); the ground heaving before he comes up. */
  digs: 0.25,
  speed: 7.5,
  longest: 1.3,
  heaves: 0.35,
  /** Coming up: whom it hits, how hard, and how they fly. */
  radius: 2,
  blow: 1.6,
  toss: { seconds: 0.55, out: 0.9, daze: 0.35 },
  /** Every so many times he brings up a gem; ★3: a vein, so many of them, and the blow reaches farther. */
  gemEvery: 4,
  worth: 2,
  worthPerMinute: 0.3,
  vein: { every: 5, gems: 5, wider: 1.35 },
} as const;

/** 獸人蠻兵: every blow he takes or deals makes him angrier, until he brings both fists down. */
export const FURY = {
  /** The share of his full HP he has to lose until his rage is full; and what of it each blow of his own adds. */
  full: 0.3,
  each: 0.12,
  /** With a full rage his own blows are so much harder; ★2: and come so much faster. */
  power: 0.6,
  haste: 0.5,
  slam: { radius: 2.3, blow: 2.2, shove: 6 },
  /** ★3: whoever the slam hits flies over the heads of the crowd and falls on somebody. */
  throws: { most: 8, seconds: 0.6, out: 2.8, daze: 0.4, radius: 1.1, share: 0.5 },
} as const;

/** 鹿角弓手's arrow goes through the whole line and pins the first two together. */
export const ANTLER = {
  /** The first is carried along to the second, so near, in so long, and both are held for so long. */
  carry: { near: 0.7, seconds: 0.14 },
  pins: 1,
  /** ★2: whoever is pinned takes more damage for so long. */
  bare: 2.5,
  /** ★3: at the end of its way it branches like an antler. */
  fan: { tines: 5, half: 0.95, far: 4.5, share: 0.5 },
} as const;

/** 風琴師 plays a line of wind that parts the crowd. */
export const MELODY = {
  half: 1.15,
  /** He plays at the crowd once somebody is so near, and the wind goes so far. */
  far: 7.5,
  shove: 6,
  /** ★2: whoever of the army stands so near attacks so much faster for a while. */
  chorus: { radius: 4.5, haste: 1.2, seconds: 1.8 },
  /** ★3: every so many melodies the wind turns the enemy's shots round, so far about him. */
  turn: { every: 3, radius: 6.5, back: 9, blow: 1, most: 8 },
} as const;

/** 葉語者 hangs leaves round the companion who needs them most. */
export const LEAVES = {
  /** So many, for so long. */
  count: 3,
  seconds: 9,
  /** Each takes so much of its bearer's full HP upon itself, and is then off at an enemy no farther than this. */
  each: 0.09,
  reach: 7,
  /** Those nobody needed are off as well when their time is up, one every so often, worth this share. */
  late: { every: 0.12, share: 0.3 },
  /** What it does to them (× star); ★2: so many times as much, and so many companions at once. */
  sting: 16,
  sharper: 1.6,
  bearers: 2,
  /** ★3: whoever falls this near to her is back in this share of the time. */
  sprout: { radius: 9, share: 0.6 },
} as const;
