import { HERO_IDS, heroDef, type HeroId } from "./heroes";
import { ENEMIES, type EnemyId } from "./enemies";
import { RACERS } from "./racers";
import { STAGE_IDS, stageDef } from "./stages";

/**
 * 夾娃娃機: a glass case full of dolls, every one of them somebody of the game, and a claw on a cable. The
 * rules are in game/den/claw.ts. Metres from the middle of the case's floor (x to the right, z to the
 * viewer), seconds.
 */
export const CLAW = {
  /** The case: half as wide and half as deep as this, and how high the claw's rail is. */
  wide: 1.7,
  deep: 1.15,
  rail: 2.4,
  /** The chute in the front left corner, as wide as deep, and how high its rim is. */
  chute: 0.96,
  rim: 0.36,
  gravity: 9,
  /** How fast the claw runs along its rail, how quickly it gets there (m/s, m/s²), and how long one may aim. */
  runs: 1.35,
  pulls: 5,
  aims: 15,
  /** Its cable (m/s), and how long it takes to close. */
  falls: 1.9,
  lifts: 1.35,
  shuts: 0.5,
  /** Its three fingers from the hub: how far out and how far below, open and shut. */
  open: { knee: 0.3, wrist: 0.47, tip: 0.44 },
  shut: { knee: 0.2, wrist: 0.25, tip: 0.06 },
  below: { knee: 0.14, wrist: 0.4, tip: 0.64 },
  finger: 0.045,
  /** Whatever of a doll is nearer to its middle than this is in its grip. */
  reach: 0.32,
  /** A loose grip slides so fast at the worst (m/s), and lets go after so much (m). */
  slides: 0.5,
  lets: 0.3,
  /** At the top it stops with a jerk: of its grip so much is left at the worst. */
  jerk: 0.74,
  /** How many dolls are in the case, and when new ones are poured in. */
  holds: 16,
  least: 11,
} as const;

/** What a doll is made of: balls (m) that keep their places, x to its side, y up, z to where it looks. */
export type Ball = readonly [x: number, y: number, z: number, r: number, weight: number];
export type Shape = "man" | "giant" | "rider";
export const SHAPES: Readonly<Record<Shape, { tall: number; balls: readonly Ball[] }>> = {
  man: {
    tall: 0.94,
    balls: [
      [0, 0.13, 0, 0.13, 0.8],
      [0, 0.35, 0, 0.16, 1.2],
      [0, 0.57, 0, 0.18, 1.2],
      [0, 0.79, 0, 0.16, 0.8],
      [-0.23, 0.47, 0, 0.1, 0.3],
      [0.23, 0.47, 0, 0.1, 0.3],
    ],
  },
  giant: {
    tall: 1.04,
    balls: [
      [-0.14, 0.14, 0, 0.14, 0.7],
      [0.14, 0.14, 0, 0.14, 0.7],
      [0, 0.38, 0, 0.21, 1.4],
      [0, 0.64, 0, 0.24, 1.6],
      [0, 0.89, 0, 0.15, 0.7],
      [-0.33, 0.5, 0, 0.13, 0.5],
      [0.33, 0.5, 0, 0.13, 0.5],
    ],
  },
  rider: {
    tall: 1,
    balls: [
      [0, 0.12, 0.26, 0.11, 0.4],
      [0, 0.12, -0.26, 0.11, 0.4],
      [0, 0.32, 0.26, 0.17, 1],
      [0, 0.32, 0, 0.17, 1],
      [0, 0.32, -0.26, 0.17, 1],
      [0, 0.52, 0.42, 0.12, 0.4],
      [0, 0.62, -0.02, 0.16, 0.9],
      [0, 0.84, 0, 0.14, 0.6],
    ],
  },
};

/** 布偶, 大布偶, 英雄 and 金偶: what each pays (times the stake), and how firm a grip it wants. */
export type Tier = 0 | 1 | 2 | 3;
export interface TierDef {
  name: string;
  pays: number;
  needs: number;
  /** Times as big as its shape says. */
  size: number;
  /** What the first one of its kind is worth besides (戰功). */
  fresh: number;
}
export const TIERS: Readonly<Record<Tier, TierDef>> = {
  0: { name: "布偶", pays: 1.2, needs: 0.69, size: 0.82, fresh: 20 },
  1: { name: "大布偶", pays: 1.6, needs: 0.79, size: 0.86, fresh: 40 },
  2: { name: "英雄", pays: 2.2, needs: 0.88, size: 0.86, fresh: 60 },
  3: { name: "金偶", pays: 5, needs: 1.03, size: 0.94, fresh: 150 },
};

export type DollId = `enemy:${EnemyId}` | `hero:${HeroId}`;
export interface DollDef {
  id: DollId;
  name: string;
  who: { kind: "enemy"; id: EnemyId } | { kind: "hero"; id: HeroId };
  tier: Tier;
  shape: Shape;
}

const RIDERS: readonly EnemyId[] = [
  "boneRider",
  "nightmareRider",
  "runnerRider",
  "pegasusKnight",
  "stagRider",
  "boarRider",
  "ramRider",
  "royalKnight",
];
const GIANTS: readonly EnemyId[] = [
  "boneGolem",
  "magmaColossus",
  "swampBulwark",
  "marbleColossus",
  "armoredGiant",
  "ogreMercenary",
];

/** Whoever runs like the rest, but is somebody all the same. */
const NOBLES: readonly EnemyId[] = ["deathKnight", "necromancer"];

const enemy = (id: EnemyId, tier: Tier): DollDef => ({
  id: `enemy:${id}`,
  name: ENEMIES[id].name,
  who: { kind: "enemy", id },
  tier,
  shape: RIDERS.includes(id) ? "rider" : GIANTS.includes(id) ? "giant" : "man",
});

/** Everybody there is a doll of: whoever runs in the races, the heroes, and the battlefields' masters in gold. */
export const DOLLS: readonly DollDef[] = [
  ...RACERS.map(({ id }) => enemy(id, [...RIDERS, ...GIANTS, ...NOBLES].includes(id) ? 1 : 0)),
  ...HERO_IDS.map((id): DollDef => ({
    id: `hero:${id}`,
    name: heroDef(id).name,
    who: { kind: "hero", id },
    tier: 2,
    shape: "man",
  })),
  ...STAGE_IDS.map((id) => enemy(stageDef(id).finalBoss, 3)),
].toSorted((a, b) => a.tier - b.tier);
export const DOLL_IDS: readonly DollId[] = DOLLS.map(({ id }) => id);
const BY_ID = new Map(DOLLS.map((doll) => [doll.id, doll]));
export const dollDef = (id: DollId): DollDef => BY_ID.get(id)!;

/** What the case is filled with: so many kinds of each tier a day, and how often each tier comes up. */
export const STOCK: Readonly<Record<Tier, { kinds: number; share: number }>> = {
  0: { kinds: 4, share: 0.5 },
  1: { kinds: 3, share: 0.28 },
  2: { kinds: 2, share: 0.14 },
  3: { kinds: 1, share: 0.08 },
};
