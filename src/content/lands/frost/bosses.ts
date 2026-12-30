import type { PlaceholderEnemyLook } from "../../../assets/placeholderUnit";
import type { GeneralLook } from "../../../render/generalLooks";
import type { EnemyDef, EnemyId } from "../../enemies";
import type { Art, HazardLook } from "../../enemyArts";
import type { GeneralDef } from "../../generals";
import type { PixelArt } from "../../icons";
import type { MountDef } from "../../mounts";
import type { StageEvent } from "../../stages";

/**
 * 霜嶺雪原: its giant, its aide, its mini-boss and its master, what they can, whom they call, and what the
 * giant is as a mount and the mini-boss as a general. The brains are in game/enemies/bosses/frost.ts. As in
 * crowd.ts, only types may be imported from the shared tables.
 */
export const FROST_BOSSES = {
  mountainBrute: {
    name: "雪山蠻王",
    unit: "orc-brute",
    render: "skinned",
    behavior: "charger",
    knockback: 0,
    elite: true,
    hpMul: 58,
    speedMin: 1.3,
    speedMax: 1.3,
    radius: 0.95,
    scale: 1.25,
    contactDamage: 15,
    xp: 25,
    clipSpeed: 1.1,
    // (What he does: game/enemies/frost/mountainBrute.ts.)
    castClip: "Slam",
  },
  orcSeer: {
    name: "獸人先知",
    unit: "orc-seer",
    render: "skinned",
    behavior: "scripted",
    knockback: 0.3,
    elite: true,
    hpMul: 36,
    speedMin: 1.6,
    speedMax: 1.6,
    radius: 0.5,
    scale: 1.1,
    contactDamage: 4,
    xp: 25,
    clipSpeed: 1.6,
  },
  demolitionMaster: {
    name: "爆破大師",
    unit: "demolition-master",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 205,
    speedMin: 2.2,
    speedMax: 2.2,
    radius: 0.85,
    // (On top of the model's own in units.json: 2.3 m tall.)
    scale: 1.31,
    contactDamage: 12,
    xp: 60,
    clipSpeed: 1.4,
    castClip: "Bomb",
  },
  thunderWarden: {
    name: "雷霆守望者",
    unit: "thunder-warden",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 195,
    speedMin: 2,
    speedMax: 2,
    radius: 0.9,
    scale: 1.8,
    contactDamage: 13,
    xp: 0,
    clipSpeed: 1.4,
  },
} as const satisfies Record<string, EnemyDef>;

/** What the giant can besides (enemyArts.ts). */
export const FROST_BOSS_ARTS = {
  mountainBrute: {
    name: "雪崩",
    kind: "wave",
    look: "frost",
    reach: 6.5,
    stand: 1.1,
    every: 3.2,
    damage: 10,
    rings: 3,
    gap: 0.9,
    radius: 8.5,
    speed: 5,
    half: 0.6,
  },
} as const satisfies Partial<Record<EnemyId, Art>>;

/** How the scripted ones' blows land (enemyArts.ts, BOSS_LOOKS). */
export const FROST_BOSS_LOOKS = {
  orcSeer: "steel",
  demolitionMaster: "fire",
  thunderWarden: "holy",
} as const satisfies Partial<Record<EnemyId, HazardLook>>;

export const FROST_BOSS_STAND_INS = {
  mountainBrute: { body: 0x8aa48a, cloth: 0xd0d8e0, eyes: 0xffb040 },
  orcSeer: { body: 0x7a9484, cloth: 0x4a3a6a, eyes: 0x90e0ff },
  demolitionMaster: { body: 0xc89a78, cloth: 0x8a4a24, eyes: 0xffb040 },
  thunderWarden: { body: 0xd0b090, cloth: 0x3a5a9a, eyes: 0x9ae0ff },
} as const satisfies Partial<Record<EnemyId, PlaceholderEnemyLook>>;

export const FROST_EVENTS: readonly StageEvent[] = [
  { at: 120, enemy: "mountainBrute", count: 1, announce: "雪山蠻王踏雪而來！擊倒可得寶箱" },
  { at: 180, enemy: "orcSeer", count: 1, announce: "獸人先知喚來了寒氣！" },
  { at: 240, enemy: "mountainBrute", count: 1, announce: "雪山蠻王出現！" },
  { at: 300, enemy: "orcSeer", count: 1, announce: "獸人先知出現！" },
  { at: 360, enemy: "mountainBrute", count: 2, announce: "兩名雪山蠻王！" },
  { at: 420, enemy: "orcSeer", count: 2, announce: "獸人先知集結！" },
  { at: 480, enemy: "demolitionMaster", count: 1, announce: "爆破大師點燃了引信" },
  { at: 540, enemy: "mountainBrute", count: 2, announce: "雪山蠻王來襲！" },
  { at: 600, enemy: "thunderWarden", count: 1, announce: "雷霆守望者現身，風雪驟停", clearsField: true },
];

/** Whom the scripted ones call (stageEnemies.ts): exactly those their brains do. */
export const FROST_SUMMONS = {
  orcSeer: ["frostGrunt"],
  demolitionMaster: [],
  thunderWarden: ["frostGrunt", "dwarfMiner"],
} as const satisfies Partial<Record<EnemyId, readonly EnemyId[]>>;

/** 獸人先知 (an aide): he calls the mountain; the avalanche and his totems themselves are in works.ts. */
export const ORC_SEER = {
  keepDistance: 6.5,
  /** Seconds before his first move, and between two; he waits for the hero to be this near (m). */
  first: 1.8,
  every: 4.4,
  reach: 13,
  castTime: 0.9,
  /** Orcs he calls. */
  grunts: 4,
} as const;

/**
 * 爆破大師: bombs where the hero stands and will stand, and the charge he has buried under himself. His barrels,
 * the fuse, the mines and the barrel he rides are in works.ts.
 */
export const DEMOLITION_MASTER = {
  /** Seconds before his first move, and between two; under `angryAt` of his HP they come this much sooner. */
  first: 1.4,
  every: 3.2,
  haste: 0.75,
  angryAt: 0.5,
  /** So long he stands over the fuse. */
  lights: 0.9,
  /** He waits for the hero to be this near. */
  reach: 11,
  /** Bombs: the first at the hero, the others around them. */
  bombs: 4,
  bombWarn: 1.1,
  bombGap: 0.22,
  bombSpread: 3,
  bombRadius: 1.9,
  bombDamage: 20,
  /** The charge: round himself first, then a ring outside it. */
  chargeWarn: 1.05,
  chargeRadius: 3.6,
  chargeOuter: 6.6,
  chargeDelay: 0.7,
  chargeDamage: 22,
} as const;

/**
 * 雷霆守望者: lightning along the lines between his rods, out of the sky, and thrown. The rods, the clouds and
 * the hammer themselves are in works.ts.
 */
export const THUNDER_WARDEN = {
  keepDistance: 5.5,
  /** The storm opens once he is this near (m), after so many seconds at the latest; his first move follows it. */
  opens: 9.5,
  latest: 3.5,
  first: 2.6,
  /** He has three phases: the second and the third begin at these shares of his HP. */
  phases: [2 / 3, 1 / 3],
  /** In each of them: seconds between two moves, rods at a time, clouds. */
  every: [3.1, 2.9, 2.7],
  rods: [4, 5, 6],
  clouds: [0, 2, 3],
  /** Seconds between two rods; the first `opening` come down together. */
  rodEvery: 2.4,
  opening: 3,
  castTime: 0.9,
  /** Bolts out of the sky, one after another, each where the hero stands as it is called. */
  bolts: 4,
  boltGap: 0.45,
  boltWarn: 0.95,
  boltRadius: 1.7,
  boltDamage: 18,
  /** Forks along the ground, `forkFan` radians from the first to the last. */
  forks: 3,
  forkFan: 0.8,
  forkWarn: 1,
  forkLength: 14,
  forkWidth: 0.75,
  forkDamage: 18,
  /** Orcs and dwarves by turns. */
  grunts: 6,
  miners: 4,
  /**
   * 九天雷落 (his ultimate): everything so far round the hero is struck but the ground round one rod, about
   * `near` metres from them and never farther than `far`.
   */
  stormRadius: 15,
  shelter: 2.4,
  near: 5.5,
  far: 8.5,
} as const;

/**
 * 爆破大師 as a general: what his great move does (generals.ts, MOVES). So many barrels come down in a row
 * through the crowd, `apart` metres from each other, one every `lands` seconds; the first goes off `burns`
 * seconds after the move begins, the others `every` seconds after each other. His flare hangs over the
 * strongest enemy for so long, and whoever strikes that one strikes harder…
 */
export const DEMOLITION_MASTER_MOVE = {
  damage: 1.1,
  barrels: 5,
  apart: 1.9,
  lands: 0.06,
  falls: 0.22,
  burns: 0.5,
  every: 0.13,
  sight: 8.5,
  radius: 1.9,
  shove: 5,
  flare: 6,
} as const;

/**
 * …what he brings besides (CREEDS): whoever he fells goes off `fuse` seconds later, one `apart` seconds after
 * the other, and nobody who would have to wait longer than `most`…
 */
export const DEMOLITION_MASTER_CREED = {
  radius: 1.8,
  damage: 0.7,
  fuse: 0.25,
  apart: 0.1,
  most: 0.8,
  shove: 4,
} as const;

/** …and what is told of both. */
export const DEMOLITION_MASTER_GENERAL: GeneralDef = {
  move: "連環火桶",
  moveText: "火藥桶連環炸穿敵陣，信號彈標出的強敵受傷更重",
  creed: "引信未熄",
  text: "他擊倒的敵人隨即爆開，炸傷身邊的敵人",
  lord: "thunderWarden",
  line: "雷再響，也沒有我的火藥響。",
};

export const DEMOLITION_MASTER_ICON: PixelArt = {
  rows: [
    ".........kyk.",
    "........kyoyk",
    ".......kk.yk.",
    "......kbk....",
    "...kkkkbk....",
    "..kssssdkk...",
    ".kswwsssddk..",
    "kswwssssdddk.",
    "ksssssssdddk.",
    "ksssssssdddk.",
    "ksssssssdddk.",
    ".kssssddddk..",
    "..kkkkkkkk...",
  ],
  palette: { k: 0x140d08, s: 0x5a6272, d: 0x3a4050, w: 0xc8d4e4, b: 0xb8864a, y: 0xffe070, o: 0xff7a2a },
};

/** How he moves as one; `light` is told apart from every other general's. */
export const DEMOLITION_MASTER_LOOK: GeneralLook = {
  light: 0xff7a5a,
  knee: 0.3,
  sweeps: [
    { clip: "Attack1", from: 0.2, lands: 0.46, until: 0.9 },
    { clip: "Attack2", from: 0.2, lands: 0.46, until: 0.9 },
  ],
  great: { clip: "Bomb", from: 0.15, lands: 0.45, until: 0.9 },
};

/** 雪山蠻王 as a mount: what its stride does (mounts.ts, STRIDES)… */
export const MOUNTAIN_BRUTE_STRIDE = { damage: 1.5, shove: 15 } as const;

/** …what is told of it, how its dust glows, and where the hero sits (MountView's LOOKS). */
export const MOUNTAIN_BRUTE_MOUNT: MountDef = { trait: "蠻力", text: "撞人又重又遠，每走十步便踏出一道震波" };
export const MOUNTAIN_BRUTE_LIGHT = 0xb8dcf4;
export const MOUNTAIN_BRUTE_SEAT = { knees: 0.26, up: 0.15, back: 0.25 } as const;
