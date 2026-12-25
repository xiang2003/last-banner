import registry from "./scenery.json";

/**
 * Nature models packed into public/scenery/nature.glb by scripts/build-scenery.mjs, named after
 * their OBJ file ("DeadTree_3"). `scenery.json` is the single list.
 */
export const SCENERY_MODELS: readonly string[] = registry.models.map((entry) => entry.split("/")[1]);

export interface SceneryKind {
  /** Each piece is one of these, picked at random. */
  models: readonly string[];
  /** Pieces per 1000 m² of battlefield. */
  density: number;
  /** Height range in metres; each model is scaled to a random height in it. */
  height: readonly [number, number];
  /** No other spaced piece closer than this (metres); 0 lets the piece sit anywhere. */
  spacing: number;
  /** Random lean in radians, for rocks and logs that should not all stand upright. */
  tilt?: number;
  /** Grow in clumps of `size` pieces within `radius` metres, leaving open ground between them. */
  clump?: { size: readonly [number, number]; radius: number };
  /** Linear RGB multiplier on top of the battlefield's grading (dry grass, dimmer birch bark). */
  tint?: readonly [number, number, number];
}

/** Colour grading for a battlefield: pulls the packs' bright colours into its palette. */
export interface SceneryGrade {
  /** 0 keeps the colour, 1 turns it grey. */
  desaturate: number;
  /** Linear RGB multiplier after desaturating. */
  tint: readonly [number, number, number];
  /** What lies on whatever looks up at least so far (1: straight up). */
  cover?: { color: number; from: number };
}

export interface ScenerySet {
  kinds: readonly SceneryKind[];
  grade: SceneryGrade;
  /** Radius around the hero's start kept empty, in metres. */
  clearRadius: number;
  /** Crowns in leaf let through what is behind them near the hero (render/seeThrough). */
  seeThrough?: true;
}

const range = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}_${i + 1}`);

/** The first battlefield, a dim graveyard wasteland: dead trees, stumps, rocks and dry grass. */
export const STAGE1_SCENERY: ScenerySet = {
  kinds: [
    {
      models: [...range("DeadTree", 10), ...range("Willow_Dead", 5), ...range("CommonTree_Dead", 5)],
      density: 7,
      height: [2.8, 4.2],
      spacing: 3.5,
      clump: { size: [2, 5], radius: 6 },
    },
    {
      models: [...range("DeadBirch", 10), ...range("BirchTree_Dead", 5)],
      density: 1.2,
      height: [3.5, 5.5],
      spacing: 5,
      tint: [0.7, 0.7, 0.72],
    },
    {
      models: ["TreeStump", "TreeStump_Moss", "WoodLog", "WoodLog_Moss"],
      density: 3,
      height: [0.45, 0.7],
      spacing: 2.5,
    },
    {
      models: [...range("Rock", 7), ...range("Rock_Moss", 7)],
      density: 14,
      height: [0.35, 0.9],
      spacing: 1.2,
      tilt: 0.25,
      clump: { size: [1, 4], radius: 2.5 },
    },
    { models: ["Bush_1", "Bush_2"], density: 2, height: [0.6, 0.9], spacing: 1.5, tint: [1.1, 1.0, 0.85] },
    {
      models: ["Grass", "Grass_2", "Grass_Short"],
      density: 45,
      height: [0.25, 0.6],
      spacing: 0,
      tint: [2.6, 2.0, 1.2],
      clump: { size: [3, 8], radius: 1.8 },
    },
  ],
  grade: { desaturate: 0.55, tint: [0.95, 0.85, 1.05] },
  clearRadius: 4,
};

/** The third battlefield, a drowned swamp: dead willows, mossy logs and rocks, reeds in clumps. */
export const SWAMP_SCENERY: ScenerySet = {
  kinds: [
    {
      models: [...range("Willow_Dead", 5), ...range("DeadTree", 6)],
      density: 5,
      height: [3, 4.6],
      spacing: 4,
      clump: { size: [2, 4], radius: 6 },
      tint: [0.6, 0.75, 0.55],
    },
    {
      models: ["TreeStump_Moss", "WoodLog_Moss"],
      density: 3.5,
      height: [0.45, 0.7],
      spacing: 2.5,
    },
    {
      models: range("Rock_Moss", 7),
      density: 10,
      height: [0.35, 0.8],
      spacing: 1.2,
      tilt: 0.25,
      clump: { size: [1, 4], radius: 2.5 },
    },
    { models: ["Bush_1", "Bush_2"], density: 4, height: [0.6, 1], spacing: 1.5, tint: [0.7, 0.95, 0.6] },
    {
      models: ["Grass", "Grass_2"],
      density: 60,
      height: [0.6, 1.1],
      spacing: 0,
      tint: [1.2, 1.6, 0.8],
      clump: { size: [4, 10], radius: 2 },
    },
  ],
  grade: { desaturate: 0.5, tint: [0.75, 1, 0.7] },
  clearRadius: 4,
};

/**
 * The fourth battlefield, the gate of heaven: pale stone everywhere, white dead birches like
 * marble columns, a little dry grass between the slabs.
 */
export const HEAVEN_SCENERY: ScenerySet = {
  kinds: [
    {
      models: [...range("DeadBirch", 10), ...range("BirchTree_Dead", 5)],
      density: 2.5,
      height: [3, 4.4],
      spacing: 5,
      clump: { size: [1, 3], radius: 5 },
      tint: [1.4, 1.35, 1.25],
    },
    {
      models: range("Rock", 7),
      density: 16,
      height: [0.4, 1.2],
      spacing: 1.3,
      tilt: 0.15,
      clump: { size: [2, 5], radius: 3 },
      tint: [1.6, 1.55, 1.5],
    },
    {
      models: ["Grass_Short", "Grass"],
      density: 18,
      height: [0.2, 0.45],
      spacing: 0,
      tint: [2.2, 2.0, 1.3],
      clump: { size: [3, 6], radius: 1.6 },
    },
  ],
  grade: { desaturate: 0.8, tint: [1.05, 1.0, 0.92] },
  clearRadius: 4,
};

/** The second battlefield, a scorched abyss: charred trees, slag rocks, nothing green. */
export const ABYSS_SCENERY: ScenerySet = {
  kinds: [
    {
      models: [...range("DeadTree", 10), ...range("CommonTree_Dead", 5)],
      density: 3,
      height: [2.4, 3.8],
      spacing: 4,
      clump: { size: [1, 3], radius: 5 },
      tint: [0.55, 0.5, 0.5],
    },
    {
      models: ["TreeStump", "WoodLog"],
      density: 2.5,
      height: [0.4, 0.65],
      spacing: 2.5,
      tint: [0.5, 0.45, 0.45],
    },
    {
      models: range("Rock", 7),
      density: 22,
      height: [0.4, 1.3],
      spacing: 1.3,
      tilt: 0.3,
      clump: { size: [2, 5], radius: 3 },
      tint: [0.5, 0.42, 0.42],
    },
  ],
  grade: { desaturate: 0.85, tint: [0.95, 0.55, 0.48] },
  clearRadius: 4,
};

/**
 * The fifth battlefield, the outskirts of the fallen citadel: burnt trees and felled logs, broken
 * grey stone in heaps, a little ashen grass.
 */
export const CITADEL_SCENERY: ScenerySet = {
  kinds: [
    {
      models: [...range("DeadTree", 10), ...range("CommonTree_Dead", 5)],
      density: 2.5,
      height: [2.4, 3.8],
      spacing: 4,
      clump: { size: [1, 3], radius: 5 },
      tint: [0.5, 0.5, 0.55],
    },
    {
      models: ["TreeStump", "WoodLog"],
      density: 5,
      height: [0.4, 0.7],
      spacing: 2.2,
      tint: [0.55, 0.5, 0.5],
    },
    {
      models: range("Rock", 7),
      density: 20,
      height: [0.35, 1.1],
      spacing: 1.2,
      tilt: 0.35,
      clump: { size: [3, 7], radius: 2.6 },
      tint: [0.95, 1, 1.1],
    },
    {
      models: ["Grass_Short", "Grass"],
      density: 14,
      height: [0.2, 0.45],
      spacing: 0,
      tint: [1.3, 1.3, 1.2],
      clump: { size: [3, 6], radius: 1.6 },
    },
  ],
  grade: { desaturate: 0.8, tint: [0.88, 0.95, 1.1] },
  clearRadius: 4,
};
