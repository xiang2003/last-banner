import type { PlaceholderEnemyLook } from "../../../assets/placeholderUnit";
import type { GeneralLook } from "../../../render/generalLooks";
import type { EnemyDef, EnemyId } from "../../enemies";
import type { Art, HazardLook } from "../../enemyArts";
import type { GeneralDef } from "../../generals";
import type { PixelArt } from "../../icons";
import type { MountDef } from "../../mounts";
import type { StageEvent } from "../../stages";

/**
 * 千年古森: its giant, its aide, its mini-boss and its master, what they can, whom they call, and what the
 * giant is as a mount and the mini-boss as a general. The brains are in game/enemies/bosses/forest.ts, what
 * they do in ./strings, ./dance and ./seasons. As in crowd.ts, only types may be imported from the
 * shared tables.
 */
export const FOREST_BOSSES = {
  elderTreant: {
    name: "遠古樹人",
    unit: "treant",
    render: "skinned",
    behavior: "charger",
    knockback: 0,
    elite: true,
    hpMul: 62,
    speedMin: 1.2,
    speedMax: 1.2,
    radius: 0.95,
    scale: 1.3,
    contactDamage: 14,
    xp: 25,
    clipSpeed: 1.1,
    castClip: "Slam",
    windup: 1.4,
    cooldown: 5.5,
    dashSpeed: 7,
    dashRange: 7,
    dashTrigger: 7,
    slamRadius: 3.8,
    slamDamage: 22,
    // Out of its crown, when half its strength is gone (game/enemies/forest/elderTreant.ts).
    summons: "treeling",
  },
  windHarpist: {
    name: "風琴師",
    unit: "wind-harpist",
    render: "skinned",
    behavior: "scripted",
    knockback: 0.3,
    elite: true,
    hpMul: 34,
    speedMin: 1.6,
    speedMax: 1.6,
    radius: 0.5,
    scale: 1.1,
    contactDamage: 4,
    xp: 25,
    clipSpeed: 1.6,
    castClip: "Play",
  },
  bladeDancer: {
    name: "劍舞者",
    unit: "blade-dancer",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 195,
    speedMin: 2.6,
    speedMax: 2.6,
    radius: 0.8,
    scale: 1.3,
    contactDamage: 12,
    xp: 60,
    clipSpeed: 1.6,
    castClip: "Whirl",
  },
  groveLord: {
    name: "古森之主",
    unit: "grove-lord",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 185,
    speedMin: 2,
    speedMax: 2,
    radius: 0.9,
    scale: 1.45,
    contactDamage: 12,
    xp: 0,
    clipSpeed: 1.4,
    castClip: "Command",
  },
} as const satisfies Record<string, EnemyDef>;

/** What the giant can besides (enemyArts.ts). */
export const FOREST_BOSS_ARTS = {
  elderTreant: {
    name: "破土之根",
    kind: "roots",
    look: "venom",
    reach: 7.5,
    stand: 1,
    every: 2.8,
    damage: 15,
    length: 10,
    radius: 0.72,
    warn: 0.85,
    speed: 7.5,
    sway: 0.9,
    bends: 0.95,
  },
} as const satisfies Partial<Record<EnemyId, Art>>;

/** How the scripted ones' blows land (enemyArts.ts, BOSS_LOOKS). */
export const FOREST_BOSS_LOOKS = {
  windHarpist: "holy",
  bladeDancer: "steel",
  groveLord: "venom",
} as const satisfies Partial<Record<EnemyId, HazardLook>>;

export const FOREST_BOSS_STAND_INS = {
  elderTreant: { body: 0x6a4a2a, cloth: 0x4a7a34, eyes: 0xffc040 },
  windHarpist: { body: 0xe0c8a8, cloth: 0x4a9a8a, eyes: 0xc0ffe0 },
  bladeDancer: { body: 0xd8b890, cloth: 0x2a7a5a, eyes: 0xffd060 },
  groveLord: { body: 0xc8b088, cloth: 0x3a6a2a, eyes: 0xd8ff60 },
} as const satisfies Partial<Record<EnemyId, PlaceholderEnemyLook>>;

export const FOREST_EVENTS: readonly StageEvent[] = [
  { at: 120, enemy: "elderTreant", count: 1, announce: "遠古樹人拔根而起！擊倒可得寶箱" },
  { at: 180, enemy: "windHarpist", count: 1, announce: "風琴師撥動了琴弦！" },
  { at: 240, enemy: "elderTreant", count: 1, announce: "遠古樹人出現！" },
  { at: 300, enemy: "windHarpist", count: 1, announce: "風琴師出現！" },
  { at: 360, enemy: "elderTreant", count: 2, announce: "兩棵遠古樹人！" },
  { at: 420, enemy: "windHarpist", count: 2, announce: "琴聲從兩邊傳來！" },
  { at: 480, enemy: "bladeDancer", count: 1, announce: "劍舞者踏葉而來" },
  { at: 540, enemy: "elderTreant", count: 2, announce: "遠古樹人來襲！" },
  { at: 600, enemy: "groveLord", count: 1, announce: "古森之主現身，百木低頭", clearsField: true },
];

/** Whom the scripted ones call (stageEnemies.ts): exactly those their brains do. */
export const FOREST_SUMMONS = {
  windHarpist: [],
  bladeDancer: [],
  groveLord: ["treeling", "forester"],
} as const satisfies Partial<Record<EnemyId, readonly EnemyId[]>>;

/**
 * 劍舞者 as a general: what her great move does (generals.ts, MOVES): a star of this size (m) through the
 * thickest crowd, each of its lines danced in so many seconds and cutting so far to either side (m)…
 */
export const BLADE_DANCER_MOVE = { damage: 0.6, size: 2.7, leg: 0.15, half: 0.9, shove: 2.5 } as const;

/**
 * …what she brings besides (CREEDS): when shots come this near the hero (m) she spins, at most this often (s),
 * and sends up to so many of them back at whoever is nearest within `back` metres…
 */
export const BLADE_DANCER_CREED = { every: 2.4, radius: 2.8, damage: 0.6, back: 9, most: 6 } as const;

/** …and what is told of both. */
export const BLADE_DANCER_GENERAL: GeneralDef = {
  move: "五芒星舞",
  moveText: "在敵人最密處踏出五芒星，劍光沿著星紋斬過去",
  creed: "旋身撥箭",
  text: "箭矢飛近你時，他旋身把它們撥回去",
  lord: "groveLord",
  line: "森林早就不聽你的了。",
};

export const BLADE_DANCER_ICON: PixelArt = {
  rows: [
    "kk.........kk",
    "kwk.......kwk",
    "kwsk.....kswk",
    ".kwsk...kswk.",
    "..kwsk.kswk..",
    "...kwsksk....",
    "....kswk.....",
    "...kswksk....",
    ".kkswk.kskk..",
    ".kgsk...kgsk.",
    ".kbggk.kggbk.",
    "kbk.kk.kk.kbk",
    "kk.........kk",
  ],
  palette: { k: 0x0c2018, w: 0xffffff, s: 0x9ad8c0, g: 0xe0b848, b: 0x8a5a2c },
};

/** How she moves as one; `light` is told apart from every other general's. */
export const BLADE_DANCER_LOOK: GeneralLook = {
  light: 0xa8f0d8,
  knee: 0.3,
  sweeps: [
    { clip: "Attack1", from: 0.2, lands: 0.46, until: 0.9 },
    { clip: "Attack2", from: 0.2, lands: 0.46, until: 0.9 },
  ],
  great: { clip: "Whirl", from: 0.15, lands: 0.4, until: 0.9 },
};

/** 遠古樹人 as a mount: what its stride does (mounts.ts, STRIDES)… */
export const ELDER_TREANT_STRIDE = { every: 0.9, radius: 2.9, root: 0.8 } as const;

/** …what is told of it, how its dust glows, and where the hero sits (MountView's LOOKS). */
export const ELDER_TREANT_MOUNT: MountDef = {
  trait: "纏根",
  text: "踏過的地方長出樹根，把周圍的敵人纏在原地",
};
export const ELDER_TREANT_LIGHT = 0x9ad86a;
export const ELDER_TREANT_SEAT = { knees: 0.24, up: 0.25, back: 0.25 } as const;
