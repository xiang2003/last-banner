import type { EnemyShotLook } from "../game/Hazards";
import type { EnemyId } from "./enemies";
import { FOREST_BOSS_ARTS, FOREST_BOSS_LOOKS } from "./lands/forest/bosses";
import { FOREST_ARTS } from "./lands/forest/crowd";
import { FROST_BOSS_ARTS, FROST_BOSS_LOOKS } from "./lands/frost/bosses";
import { FROST_ARTS } from "./lands/frost/crowd";

/**
 * The attacks enemies have besides touching the hero, shooting straight and charging. Each is announced
 * on the ground before it can hurt, and each asks for another answer: step aside, stand still, go in,
 * go out, find the gap. The numbers are here; `game/enemies/arts.ts` performs them.
 */

/** Whose hand an attack comes from: how its mark on the ground, its flight and its landing look. */
export type HazardLook = "plain" | "bone" | "fire" | "venom" | "holy" | "steel" | "shadow" | "frost";

interface ArtBase {
  /** Its name in the codex and the gallery. */
  name: string;
  look: HazardLook;
  /** It begins when the hero is this near (m), then stands so long (s), and not again for so long (s). */
  reach: number;
  stand: number;
  every: number;
  damage: number;
  /** Only one in so many of its kind knows it (all of them unless said). */
  share?: number;
  /** The colour of its marks, if not its look's. */
  color?: number;
}

export type Art = ArtBase &
  (
    | {
        /** Things thrown high, coming down round the hero, one after another. */
        kind: "rain";
        /** What is seen flying there (nothing, if it strikes from above). */
        thrown?: "arrow" | "flask" | "rock";
        count: number;
        /** How far from the hero they fall (m), how wide each strikes (m). */
        spread: number;
        radius: number;
        /** When the first lands, and how long after it each next one (s). */
        warn: number;
        gap: number;
        /** Poison it leaves where it lands (s). */
        pool?: number;
      }
    | {
        /** Two blades on curving ways that cross where the hero stands, and come back. */
        kind: "cross";
        speed: number;
        /** How far to the side they start out (radians). */
        lean: number;
        /** So many pairs, each leaning out farther than the last (one unless said). */
        pairs?: number;
        /** What flies there (blades unless said). */
        shot?: EnemyShotLook;
      }
    | {
        /** Rings that run outward along the ground, open on one side. */
        kind: "wave";
        rings: number;
        gap: number;
        /** How far (m), how fast (m/s), and half the opening (radians). */
        radius: number;
        speed: number;
        half: number;
      }
    | {
        /** A bolt that goes through everyone on its long way. */
        kind: "snipe";
        length: number;
        width: number;
      }
    | {
        /** One half of the ground round the hero, then the other. */
        kind: "scales";
        radius: number;
        warn: number;
        gap: number;
      }
    | {
        /** A wide swing in front. */
        kind: "sweep";
        radius: number;
        half: number;
      }
    | {
        /** Rows of spikes that run at the hero. */
        kind: "spikes";
        rows: number;
        fan: number;
        length: number;
        radius: number;
        warn: number;
        speed: number;
      }
    | {
        /** All round itself, but not right beside it. */
        kind: "whirl";
        inner: number;
        radius: number;
      }
    | {
        /** A ring round the hero: whoever keeps still is safe. */
        kind: "prison";
        inner: number;
        radius: number;
        warn: number;
        /** The safe place in its middle is struck as well, this long after the ring (s). */
        closes?: number;
      }
    | {
        /** Arrows that come down in a crescent behind the hero: standing still is safe, running away is not. */
        kind: "crescent";
        count: number;
        /** How far behind the hero (m), and how far round to either side (radians). */
        back: number;
        half: number;
        radius: number;
        warn: number;
        gap: number;
      }
    | {
        /** It leaps onto the place where the hero stood, `air` seconds in the air. */
        kind: "leap";
        radius: number;
        air: number;
      }
    | {
        /** One winding line of roots that breaks out of the ground bit by bit, on its way to the hero. */
        kind: "roots";
        length: number;
        radius: number;
        warn: number;
        speed: number;
        /** How far to the side it winds (m), and how often (radians a metre). */
        sway: number;
        bends: number;
      }
    | {
        /** An axe that slides over the ice through the hero's place, and comes off once at an angle. */
        kind: "bounce";
        speed: number;
        /** So far behind the hero it turns (m), by so much (radians), and goes on so far (m). */
        past: number;
        turn: number;
        back: number;
      }
  );

export type ArtKind = Art["kind"];

/**
 * How many of one kind may be at their art at the same time. The others wait for their turn: marks
 * say something only while there are few of them, and the hero has to stay visible.
 */
export const ARTS_AT_ONCE: Record<ArtKind, number> = {
  rain: 4,
  cross: 3,
  wave: 2,
  snipe: 3,
  scales: 2,
  sweep: 4,
  spikes: 2,
  whirl: 2,
  prison: 1,
  crescent: 3,
  leap: 6,
  roots: 2,
  bounce: 3,
};
export type ArtOf<K extends ArtKind> = Extract<Art, { kind: K }>;

/** The colour of an attack's mark on the ground, inside the hostile edge every one has. */
export const LOOK_COLORS: Record<HazardLook, number> = {
  plain: 0xff2a55,
  bone: 0xd8c4a0,
  fire: 0xff5a1a,
  venom: 0x8ad83a,
  holy: 0xffcf5a,
  steel: 0x9fb8e8,
  shadow: 0xa050e0,
  frost: 0x7cc8f8,
};

/** Who knows what. Chargers and summoners take turns between this and their usual attack. */
export const ENEMY_ARTS: Partial<Record<EnemyId, Art>> = {
  // 亡者墓園
  boneArcher: {
    name: "箭雨",
    share: 2,
    kind: "rain",
    look: "bone",
    thrown: "arrow",
    reach: 8.5,
    stand: 0.8,
    every: 3.4,
    damage: 9,
    count: 3,
    spread: 1.5,
    radius: 0.75,
    warn: 1.15,
    gap: 0.14,
  },
  boneGolem: {
    name: "骨刺列",
    kind: "spikes",
    look: "bone",
    reach: 6.5,
    stand: 1,
    every: 2.4,
    damage: 16,
    rows: 3,
    fan: 0.9,
    length: 6.5,
    radius: 0.62,
    warn: 0.85,
    speed: 10,
  },
  necromancer: {
    name: "白骨囚籠",
    kind: "prison",
    look: "bone",
    reach: 9,
    stand: 0.9,
    every: 2.4,
    damage: 14,
    inner: 1.15,
    radius: 2.5,
    warn: 1.35,
  },
  // 熔岩深淵
  legionary: {
    name: "烈焰斬",
    kind: "sweep",
    look: "fire",
    share: 3,
    reach: 2.1,
    stand: 0.75,
    every: 4.5,
    damage: 7,
    radius: 2.5,
    half: 0.75,
  },
  magmaColossus: {
    name: "熔岩彈",
    kind: "rain",
    look: "fire",
    thrown: "rock",
    reach: 9,
    stand: 1.1,
    every: 3.2,
    damage: 11,
    count: 5,
    spread: 2.5,
    radius: 1.15,
    warn: 1.1,
    gap: 0.24,
  },
  // 毒沼
  dartThrower: {
    name: "迴旋鏢",
    kind: "cross",
    look: "steel",
    reach: 7.5,
    stand: 0.7,
    every: 4,
    damage: 6,
    speed: 7.5,
    lean: 0.85,
  },
  blowgunHunter: {
    name: "毒罐",
    kind: "rain",
    look: "venom",
    thrown: "flask",
    reach: 8,
    stand: 0.7,
    every: 4.5,
    damage: 5,
    count: 1,
    spread: 0,
    radius: 1.3,
    warn: 1.15,
    gap: 0,
    pool: 4.5,
  },
  swampBulwark: {
    name: "盾擊",
    kind: "sweep",
    look: "venom",
    reach: 4,
    stand: 0.95,
    every: 3.2,
    damage: 13,
    radius: 4.4,
    half: 0.8,
  },
  // 天穹之門
  ringThrower: {
    name: "光環",
    kind: "wave",
    look: "holy",
    reach: 6.5,
    stand: 0.8,
    every: 6.5,
    damage: 5,
    rings: 1,
    gap: 0,
    radius: 7.5,
    speed: 4.6,
    half: 0.62,
  },
  scaleOracle: {
    name: "審判天秤",
    kind: "scales",
    look: "holy",
    reach: 8.5,
    stand: 1,
    every: 5.5,
    damage: 7,
    radius: 3.2,
    warn: 1.15,
    gap: 0.75,
  },
  marbleColossus: {
    name: "雙重震波",
    kind: "wave",
    look: "steel",
    reach: 6.5,
    stand: 1.1,
    every: 3.2,
    damage: 8,
    rings: 2,
    gap: 0.8,
    radius: 8.5,
    speed: 5,
    half: 0.6,
  },
  // 淪陷王城
  crossbowman: {
    name: "穿甲弩",
    kind: "snipe",
    look: "steel",
    reach: 9,
    stand: 1.05,
    every: 4.2,
    damage: 9,
    length: 13,
    width: 0.2,
  },
  halberdier: {
    name: "橫掃",
    kind: "sweep",
    look: "steel",
    share: 3,
    reach: 2.6,
    stand: 0.8,
    every: 4,
    damage: 8,
    radius: 3,
    half: 0.9,
  },
  armoredGiant: {
    name: "鐵球迴旋",
    kind: "whirl",
    look: "steel",
    reach: 3.8,
    stand: 1.1,
    every: 3.2,
    damage: 14,
    inner: 1.55,
    radius: 4.5,
  },
  // 千年古森
  ...FOREST_ARTS,
  ...FOREST_BOSS_ARTS,
  // 霜嶺雪原
  ...FROST_ARTS,
  ...FROST_BOSS_ARTS,
};

/** How the blows of a boss land. Its ultimates keep the spectacle they have. */
export const BOSS_LOOKS: Partial<Record<EnemyId, HazardLook>> = {
  deathKnight: "shadow",
  lichKing: "bone",
  abyssExecutioner: "fire",
  ashDuke: "fire",
  featheredChief: "venom",
  sunPriestess: "holy",
  avenger: "steel",
  archangel: "holy",
  ogreMercenary: "steel",
  archmage: "shadow",
  ...FOREST_BOSS_LOOKS,
  ...FROST_BOSS_LOOKS,
};
