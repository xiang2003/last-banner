import type { EnemyId } from "./enemies";
import { ABYSS_SCENERY, STAGE1_SCENERY, SWAMP_SCENERY, type ScenerySet } from "./scenery";

/**
 * The battlefields. Each is ten minutes of its faction, then a final boss whose fall wins the run.
 * The spawn rate comes from balance.ts (`spawnRateAt`) times the current wave's `rateMul`; the
 * wave's weights decide which enemy each spawn is. Events are one-off arrivals (elites and bosses)
 * at fixed times.
 */
export interface Wave {
  /** Seconds into the run this wave starts (it lasts until the next one). */
  from: number;
  rateMul: number;
  weights: Partial<Record<EnemyId, number>>;
}

export interface StageEvent {
  at: number;
  enemy: EnemyId;
  count: number;
  /** Shown on screen when it happens. */
  announce: string;
  /** The common crowd collapses as it arrives (a final boss clearing the field for the duel). */
  clearsField?: boolean;
}

/** How a battlefield looks: light, floor and the stones scattered for motion reference. */
export interface StageLook {
  sky: number;
  /** Hemisphere light: sky and ground colours. */
  ambient: readonly [number, number];
  sun: number;
  /** Floor pixel colours (darker ones are picked more often toward the front of the list). */
  floor: readonly string[];
  /** Sparse specks on the floor (dry grass and pebbles, embers and ash). */
  specks: readonly [string, string];
  stones: { color: number; shape: "slab" | "shard" };
}

/**
 * Lava vents: fixed spots on the ground (a jittered grid, the same every run) that erupt after a
 * warning. Every `every` seconds some of the vents nearest the hero erupt. Values given as
 * [start, end] grow linearly from the run's start to the final boss.
 */
export interface EruptionDef {
  /** Grid cell size in metres; each cell holds a vent with probability `density`. */
  cell: number;
  density: number;
  /** Only vents this close to the hero erupt. */
  reach: number;
  every: readonly [number, number];
  vents: readonly [number, number];
  warn: number;
  radius: number;
  damage: readonly [number, number];
}

/**
 * Poison pools: fixed spots on the ground (a jittered grid, the same every run) that slow the hero
 * and poison whoever stands in them (BALANCE.poison).
 */
export interface PoolDef {
  /** Grid cell size in metres; each cell holds a pool with probability `density`. */
  cell: number;
  density: number;
  /** Each pool's radius, picked per cell in this range. */
  radius: readonly [number, number];
}

export interface Stage {
  name: string;
  /** One line for the stage select screen. */
  blurb: string;
  /** When the final boss arrives (the timer counts toward it). */
  bossAt: number;
  /** Its death wins the run. */
  finalBoss: EnemyId;
  /** Announced when the final boss falls. */
  victory: string;
  /** The timer's label while the final boss is on its way. */
  countdown: string;
  /** Multiplies every enemy's HP (a later battlefield is tougher at the same minute). */
  hpMul: number;
  /** Multiplies the merit a run here earns. */
  meritMul: number;
  /** Winning this stage opens it (none: open from the start). */
  after?: StageId;
  waves: readonly Wave[];
  events: readonly StageEvent[];
  look: StageLook;
  scenery: ScenerySet;
  eruptions?: EruptionDef;
  pools?: PoolDef;
}

const GRAVEYARD: Stage = {
  name: "亡者墓園",
  blurb: "不死軍團的墓地。骷髏成群，死靈法師喚醒屍骸，巫妖王在盡頭等待。",
  bossAt: 600,
  finalBoss: "lichKing",
  victory: "巫妖王倒下了！",
  countdown: "巫妖王甦醒",
  hpMul: 1,
  meritMul: 1,
  waves: [
    { from: 0, rateMul: 1, weights: { gravedigger: 3, skeleton: 1 } },
    { from: 60, rateMul: 1, weights: { gravedigger: 2, skeleton: 3 } },
    { from: 120, rateMul: 1, weights: { gravedigger: 1, skeleton: 4, boneArcher: 1 } },
    { from: 180, rateMul: 1, weights: { skeleton: 4, boneArcher: 1, mourner: 1 } },
    { from: 240, rateMul: 1, weights: { skeleton: 4, boneArcher: 1, mourner: 1, boneRider: 1 } },
    { from: 300, rateMul: 1, weights: { skeleton: 4, boneArcher: 2, mourner: 1, boneRider: 1 } },
    { from: 360, rateMul: 1, weights: { skeleton: 3, boneArcher: 2, mourner: 2, boneRider: 2 } },
    { from: 420, rateMul: 1, weights: { skeleton: 3, boneArcher: 2, mourner: 2, boneRider: 2 } },
    // The Death Knight's minute: fewer, so the duel reads.
    { from: 480, rateMul: 0.6, weights: { skeleton: 4, boneArcher: 1, mourner: 1 } },
    { from: 540, rateMul: 1, weights: { skeleton: 3, boneArcher: 2, mourner: 2, boneRider: 3 } },
    // The Lich King: a thin crowd to keep the hero moving.
    { from: 600, rateMul: 0.1, weights: { skeleton: 3, gravedigger: 2, boneArcher: 1 } },
  ],
  events: [
    { at: 120, enemy: "boneGolem", count: 1, announce: "骨魔像出現！擊倒可得寶箱" },
    { at: 180, enemy: "necromancer", count: 1, announce: "死靈法師在喚醒屍骸！" },
    { at: 240, enemy: "boneGolem", count: 1, announce: "骨魔像出現！" },
    { at: 300, enemy: "necromancer", count: 1, announce: "死靈法師出現！" },
    { at: 360, enemy: "boneGolem", count: 2, announce: "兩隻骨魔像！" },
    { at: 420, enemy: "necromancer", count: 2, announce: "死靈法師集結！" },
    { at: 480, enemy: "deathKnight", count: 1, announce: "死亡騎士降臨" },
    { at: 540, enemy: "boneGolem", count: 2, announce: "骨魔像來襲！" },
    { at: 600, enemy: "lichKing", count: 1, announce: "巫妖王甦醒，亡者盡數倒下", clearsField: true },
  ],
  look: {
    sky: 0x1b1720,
    ambient: [0xc9c2ff, 0x2a2230],
    sun: 0xffe0b8,
    floor: ["#3a3440", "#423a47", "#4a4150", "#37323d", "#514656"],
    specks: ["#5e5a3e", "#6b6273"],
    stones: { color: 0x6f6878, shape: "slab" },
  },
  scenery: STAGE1_SCENERY,
};

const ABYSS: Stage = {
  name: "熔岩深淵",
  blurb: "惡魔的焦土。地上的熔岩裂口會輪流噴發，灰燼公爵坐鎮深處。",
  bossAt: 600,
  finalBoss: "ashDuke",
  victory: "灰燼公爵化為塵土！",
  countdown: "灰燼公爵駕臨",
  hpMul: 1.15,
  meritMul: 1.5,
  after: "graveyard",
  waves: [
    { from: 0, rateMul: 1, weights: { imp: 3, legionary: 1 } },
    { from: 60, rateMul: 1, weights: { imp: 2, legionary: 3 } },
    { from: 120, rateMul: 1, weights: { imp: 2, legionary: 4, spineHurler: 1 } },
    { from: 180, rateMul: 1, weights: { imp: 1, legionary: 4, spineHurler: 1, censerBearer: 1 } },
    { from: 240, rateMul: 1, weights: { legionary: 4, spineHurler: 1, censerBearer: 1, nightmareRider: 1 } },
    {
      from: 300,
      rateMul: 1,
      weights: { imp: 2, legionary: 4, spineHurler: 2, censerBearer: 1, nightmareRider: 1 },
    },
    { from: 360, rateMul: 1, weights: { legionary: 3, spineHurler: 2, censerBearer: 2, nightmareRider: 2 } },
    {
      from: 420,
      rateMul: 1,
      weights: { imp: 2, legionary: 3, spineHurler: 2, censerBearer: 2, nightmareRider: 2 },
    },
    // The Executioner's minute: fewer, so the duel reads.
    { from: 480, rateMul: 0.6, weights: { imp: 2, legionary: 4, spineHurler: 1 } },
    { from: 540, rateMul: 1, weights: { legionary: 3, spineHurler: 2, censerBearer: 2, nightmareRider: 3 } },
    // The Ash Duke: a thin crowd to keep the hero moving.
    { from: 600, rateMul: 0.1, weights: { imp: 3, legionary: 2 } },
  ],
  events: [
    { at: 120, enemy: "magmaColossus", count: 1, announce: "熔岩巨像出現！擊倒可得寶箱" },
    { at: 180, enemy: "cultistSummoner", count: 1, announce: "召喚師打開了火門！" },
    { at: 240, enemy: "magmaColossus", count: 1, announce: "熔岩巨像出現！" },
    { at: 300, enemy: "cultistSummoner", count: 1, announce: "召喚師出現！" },
    { at: 360, enemy: "magmaColossus", count: 2, announce: "兩隻熔岩巨像！" },
    { at: 420, enemy: "cultistSummoner", count: 2, announce: "召喚師集結！" },
    { at: 480, enemy: "abyssExecutioner", count: 1, announce: "深淵處刑者降臨" },
    { at: 540, enemy: "magmaColossus", count: 2, announce: "熔岩巨像來襲！" },
    { at: 600, enemy: "ashDuke", count: 1, announce: "灰燼公爵駕臨，深淵之火吞沒一切", clearsField: true },
  ],
  look: {
    sky: 0x1a0d0c,
    ambient: [0xffb08a, 0x2a1210],
    sun: 0xffb070,
    floor: ["#2b2224", "#33282a", "#3b2d2c", "#261e20", "#45302b"],
    specks: ["#8a3a1c", "#55484a"],
    stones: { color: 0x2c2228, shape: "shard" },
  },
  scenery: ABYSS_SCENERY,
  eruptions: {
    cell: 7,
    density: 0.5,
    reach: 13,
    every: [4.5, 2.6],
    vents: [1, 3],
    warn: 1.4,
    radius: 2.1,
    damage: [12, 22],
  },
};

const SWAMP: Stage = {
  name: "毒沼",
  blurb: "蜥蜴人的沼澤。毒池減速又傷身，變色龍薩滿隱身接近，太陽女祭司在深處等待。",
  bossAt: 600,
  finalBoss: "sunPriestess",
  victory: "太陽女祭司的光熄滅了！",
  countdown: "太陽女祭司降臨",
  hpMul: 1.25,
  meritMul: 2,
  after: "abyss",
  waves: [
    { from: 0, rateMul: 1, weights: { reedGatherer: 3, scaleWarrior: 1 } },
    { from: 60, rateMul: 1, weights: { reedGatherer: 2, scaleWarrior: 3 } },
    { from: 120, rateMul: 1, weights: { reedGatherer: 2, scaleWarrior: 4, dartThrower: 1 } },
    {
      from: 180,
      rateMul: 1,
      weights: { reedGatherer: 1, scaleWarrior: 4, dartThrower: 1, chameleonShaman: 1 },
    },
    {
      from: 240,
      rateMul: 1,
      weights: { scaleWarrior: 4, dartThrower: 1, chameleonShaman: 1, blowgunHunter: 1, runnerRider: 1 },
    },
    {
      from: 300,
      rateMul: 1,
      weights: {
        reedGatherer: 2,
        scaleWarrior: 4,
        dartThrower: 2,
        chameleonShaman: 1,
        blowgunHunter: 1,
        runnerRider: 1,
      },
    },
    {
      from: 360,
      rateMul: 1,
      weights: { scaleWarrior: 3, dartThrower: 2, chameleonShaman: 2, blowgunHunter: 1, runnerRider: 2 },
    },
    {
      from: 420,
      rateMul: 1,
      weights: {
        reedGatherer: 2,
        scaleWarrior: 3,
        dartThrower: 2,
        chameleonShaman: 2,
        blowgunHunter: 2,
        runnerRider: 2,
      },
    },
    // The Chief's minute: fewer, so the duel reads.
    { from: 480, rateMul: 0.6, weights: { reedGatherer: 2, scaleWarrior: 4, dartThrower: 1 } },
    {
      from: 540,
      rateMul: 1,
      weights: { scaleWarrior: 3, dartThrower: 2, chameleonShaman: 2, blowgunHunter: 2, runnerRider: 3 },
    },
    // The Sun Priestess: a thin crowd to keep the hero moving.
    { from: 600, rateMul: 0.1, weights: { reedGatherer: 3, scaleWarrior: 2 } },
  ],
  events: [
    { at: 120, enemy: "swampBulwark", count: 1, announce: "沼澤壁壘出現！擊倒可得寶箱" },
    { at: 180, enemy: "totemKeeper", count: 1, announce: "圖騰守護者在呼喚族人！" },
    { at: 240, enemy: "swampBulwark", count: 1, announce: "沼澤壁壘出現！" },
    { at: 300, enemy: "totemKeeper", count: 1, announce: "圖騰守護者出現！" },
    { at: 360, enemy: "swampBulwark", count: 2, announce: "兩隻沼澤壁壘！" },
    { at: 420, enemy: "totemKeeper", count: 2, announce: "圖騰守護者集結！" },
    { at: 480, enemy: "featheredChief", count: 1, announce: "羽冠酋長發出戰吼" },
    { at: 540, enemy: "swampBulwark", count: 2, announce: "沼澤壁壘來襲！" },
    { at: 600, enemy: "sunPriestess", count: 1, announce: "太陽女祭司降臨，沼澤沸騰", clearsField: true },
  ],
  look: {
    sky: 0x0f1a14,
    ambient: [0xb8e0b0, 0x16221a],
    sun: 0xe8f0b0,
    floor: ["#243026", "#2a3a2c", "#30402e", "#202a22", "#3a3f2a"],
    specks: ["#4a6a2a", "#5a5236"],
    stones: { color: 0x4a5446, shape: "slab" },
  },
  scenery: SWAMP_SCENERY,
  pools: { cell: 9, density: 0.42, radius: [1.5, 2.6] },
};

export type StageId = "graveyard" | "abyss" | "swamp";
/** In stage select order. */
export const STAGES: Readonly<Record<StageId, Stage>> = { graveyard: GRAVEYARD, abyss: ABYSS, swamp: SWAMP };
export const STAGE_IDS = Object.keys(STAGES) as StageId[];
export const DEFAULT_STAGE: StageId = "graveyard";

export function stageDef(id: StageId): Stage {
  return STAGES[id];
}
