import type { StageSky } from "../../../render/skies";
import type { PixelArt } from "../../icons";
import type { SecretDef } from "../../secrets";
import type { ScenerySet } from "../../scenery";
import type { Stage } from "../../stages";
import { FOREST_EVENTS } from "./bosses";
import { FOREST_WAVES } from "./crowd";

/**
 * 千年古森: the battlefield itself, its sky, its secret, and how it looks on maps, scrolls and in the camp.
 * Only types may be imported from the shared tables: they import this.
 */
const FOREST_SCENERY: ScenerySet = {
  // Groves with clearings between them; whatever stands high is slim, open or far from the next one.
  kinds: [
    {
      models: ["CommonTree_1", "CommonTree_2", "CommonTree_3"],
      density: 3,
      height: [3.2, 4.6],
      spacing: 3.4,
      tint: [1.4, 1.45, 0.85],
      clump: { size: [2, 5], radius: 6 },
    },
    {
      models: ["BirchTree_Autumn_1", "BirchTree_Autumn_2", "BirchTree_Autumn_3"],
      density: 4,
      height: [3.2, 4.8],
      spacing: 2.8,
      tint: [1.35, 1.1, 0.7],
      clump: { size: [3, 6], radius: 5 },
    },
    {
      models: ["PineTree_1", "PineTree_2"],
      density: 2.6,
      height: [3.6, 5.6],
      spacing: 3,
      tint: [0.95, 1.2, 1],
      clump: { size: [2, 5], radius: 5 },
    },
    { models: ["Willow_1", "Willow_2", "Willow_3"], density: 0.7, height: [3.4, 4.8], spacing: 6 },
    {
      models: ["DeadBirch_1", "DeadBirch_3", "DeadBirch_5", "CommonTree_Dead_1", "CommonTree_Dead_4"],
      density: 1.4,
      height: [3, 4.8],
      spacing: 3,
      tint: [1.1, 1.05, 0.85],
    },
    {
      models: ["TreeStump_Moss", "WoodLog_Moss", "TreeStump"],
      density: 6,
      height: [0.45, 0.75],
      spacing: 2.2,
    },
    {
      models: [
        "Rock_Moss_1",
        "Rock_Moss_2",
        "Rock_Moss_3",
        "Rock_Moss_4",
        "Rock_Moss_5",
        "Rock_Moss_6",
        "Rock_Moss_7",
      ],
      density: 12,
      height: [0.3, 0.8],
      spacing: 1.2,
      tilt: 0.25,
      clump: { size: [1, 4], radius: 2.5 },
    },
    {
      models: ["Bush_1", "Bush_2", "BushBerries_1"],
      density: 7,
      height: [0.45, 0.8],
      spacing: 1.4,
      clump: { size: [1, 3], radius: 2 },
    },
    {
      // Ferns.
      models: ["Plant_1", "Plant_2", "Plant_3"],
      density: 26,
      height: [0.35, 0.65],
      spacing: 0,
      tint: [1.5, 1.7, 0.9],
      clump: { size: [3, 8], radius: 1.8 },
    },
    {
      models: ["Flowers"],
      density: 10,
      height: [0.3, 0.45],
      spacing: 0,
      tint: [1.7, 1.6, 1.8],
      clump: { size: [3, 7], radius: 1.4 },
    },
    {
      models: ["Grass", "Grass_2", "Grass_Short"],
      density: 60,
      height: [0.3, 0.65],
      spacing: 0,
      tint: [2.1, 2.2, 1.1],
      clump: { size: [4, 10], radius: 1.9 },
    },
  ],
  grade: { desaturate: 0.3, tint: [1.12, 1.16, 0.8] },
  clearRadius: 4,
  seeThrough: true,
};

export const FOREST: Stage = {
  name: "千年古森",
  blurb: "比王國更老的森林醒了。樹木拔根而起，林中的箭從不落空，古森之主要所有人離開。",
  bossAt: 600,
  finalBoss: "groveLord",
  victory: "古森之主倒下，風重新吹過林間，殘旗上落了一片新葉。",
  countdown: "古森之主就要現身",
  hpMul: 1.75,
  hurtMul: 1.4,
  meritMul: 3.4,
  after: ["citadel"],
  waves: FOREST_WAVES,
  events: FOREST_EVENTS,
  look: {
    sky: 0x1c2418,
    ambient: [0xdcecc8, 0x3a3a24],
    sun: 0xffe6b0,
    // Warm earth, moss and beds of fallen leaves: light enough that whoever wears green stands out from it.
    floor: ["#6b5d42", "#746547", "#7c6e4e", "#625539", "#857757"],
    specks: ["#c8883c", "#8a9250"],
    stones: null,
    ground: {
      meters: 32,
      patches: [
        { colors: ["#80602f", "#8c6a34", "#7a5930", "#99763a"], size: 5.3, share: 0.3 },
        { colors: ["#5e6636", "#68723a", "#737d40", "#7e8848"], size: 6.4, share: 0.42 },
        { colors: ["#84904c", "#8f9a52"], size: 3.2, share: 0.07 },
      ],
      strewn: { colors: ["#d8923a", "#c4702c", "#e2b850", "#a85c30", "#b8a848"], each: 2.2 },
    },
  },
  scenery: FOREST_SCENERY,
  brambles: {
    cell: 13,
    density: 0.55,
    bushes: [4, 8],
    gap: 0.8,
    radius: 0.75,
    slow: 0.6,
    crowd: 0.5,
    regrow: 9,
  },
  eldertrees: {
    cell: 16,
    density: 0.75,
    trunk: 1,
    reach: 4.6,
    drain: 0.25,
    seconds: 15,
    roots: 7,
    every: 0.75,
    strike: 0.6,
    crown: 6,
    heal: 0.02,
    sleeps: 60,
    foe: { every: 2.6, warn: 1, radius: 1.5, damage: 14 },
    golden: 0.05,
    chests: 2,
  },
};

/** Morning mist, golden light through the leaves, dusk, and a night of glow-worms. */
export const FOREST_SKY: StageSky = {
  hours: [
    {
      at: 0,
      sky: 0x2c382e,
      above: 0xe6eed0,
      below: 0x40442e,
      sun: 0xffeec4,
      bright: 1.08,
      stands: [-7, 8, 4],
      shade: 0.26,
      dark: 0.06,
      clouds: 0.26,
    },
    {
      at: 0.28,
      sky: 0x32301c,
      above: 0xf0e0b0,
      below: 0x40381e,
      sun: 0xffcf80,
      bright: 1.16,
      stands: [-9, 6.5, 4],
      shade: 0.38,
      dark: 0,
      clouds: 0.18,
    },
    {
      at: 0.56,
      sky: 0x241c24,
      above: 0xd8c4b4,
      below: 0x322c34,
      sun: 0xffbc88,
      bright: 1.12,
      stands: [-9, 6.4, 3],
      shade: 0.36,
      dark: 0.1,
      clouds: 0.1,
    },
    {
      at: 0.76,
      sky: 0x0c1620,
      above: 0x9cc8c4,
      below: 0x1c2c34,
      sun: 0xb8dce4,
      bright: 0.98,
      stands: [3, 10, 5],
      shade: 0.3,
      dark: 0.2,
      clouds: 0,
    },
  ],
  dawn: {
    sky: 0x3c4a30,
    above: 0xe8f4cc,
    below: 0x46502c,
    sun: 0xfff0b0,
    bright: 1.04,
    stands: [9, 6.5, 4],
    shade: 0.34,
    dark: 0,
    clouds: 0.12,
  },
  weather: [
    // Pollen in the morning light; leaves come down; then the glow-worms get up.
    {
      from: 0,
      to: 0.2,
      motes: { color: 0xfff0b0, size: 1, share: 0.3, rise: 0.1, drift: 0.3, sway: 0.8 },
    },
    {
      from: 0.24,
      to: 0.56,
      motes: { color: 0xe0a040, size: 2, share: 0.22, rise: -0.8, drift: 0.7, sway: 0.9 },
    },
    {
      from: 0.64,
      to: 1.3,
      motes: { color: 0xd8ff90, size: 2, share: 0.32, rise: 0.06, drift: 0.1, sway: 0.9, blinks: true },
    },
  ],
};

export const FOREST_SECRET: SecretDef = {
  id: "forestAltars",
  stage: "forest",
  name: "群獸石環",
  // Five stones with an animal each (./beasts.ts), in a clearing of their own.
  puzzle: {
    kind: "cries",
    sites: [
      [7, -30.6],
      [10.4, -28.1],
      [9.1, -24.1],
      [4.9, -24.1],
      [3.6, -28.1],
    ],
    radius: 1.15,
    hear: 9,
    gap: 1.1,
    pause: 2.6,
  },
  clue: "trail",
  boon: "forestFriend",
  color: 0x9af07a,
  riddle: "五塊石頭，五種叫聲，誰先開口？",
  how: "在起點北邊 28 公尺的石環聽鳥獸啼叫，照先後踏過五塊石頭",
};
/** What somebody in the camp knows of it (campGround.ts): at most 26 characters. */
export const FOREST_RUMOUR = "古森北邊有一圈石頭會學鳥獸叫，誰先叫就先踏誰。";

/** 天鐵 for its master (gear.ts). */
export const FOREST_IRON = 7;

/** The same land washed on 遠征's map, as hills on a scroll, as silk round it, as a flag in the camp. */
export const FOREST_TONES = [84, 128, 70] as const;
export const FOREST_HILLS = "58, 88, 56";
export const FOREST_SILK = ["#1f3d2a", "#33593c"] as const;
export const FOREST_CAMP_COLOR = 0x3f9a62;

/** What its sky does, for the gallery. */
export const FOREST_NIGHT = "晨霧散去，斜陽穿過樹葉，入夜後滿林螢火";

/** The places on it that 遠征 goes through. */
export const FOREST_PLACES: readonly string[] = [
  "老樹口",
  "鹿鳴澗",
  "落葉坡",
  "千年木",
  "風琴谷",
  "青苔橋",
  "樹心洞",
  "箭竹徑",
  "月光空地",
  "古根道",
];

const INK = 0x4d3a2c;
const PAPER = 0xefe0b8;
const LEAF = 0x86a85a;
const SHADE = 0x5f7f42;
const TREES = { k: INK, p: PAPER, g: LEAF, s: SHADE };

/** Its marks on the map, the first one large: the eldest tree, firs, a round tree, a fern. */
export const FOREST_GLYPHS: readonly PixelArt[] = [
  {
    rows: [
      "....kkkkkkk....",
      "..kkgggggggkk..",
      ".kgggpggggggsk.",
      "kggpgggggpggssk",
      "kgggggsgggggssk",
      "kgsggggggsggssk",
      ".kssggssgggssk.",
      "..kkkskkkskkk..",
      ".....kpsk......",
      ".....kpsk......",
      "...kkkppkkk....",
      "..kk.kkk..kk...",
    ],
    palette: TREES,
  },
  {
    rows: [
      "...k......",
      "..kgk..k..",
      "..kgk.kgk.",
      ".kggskkgk.",
      ".kgskkggsk",
      "kgggskkgsk",
      "kkkkkkgggs",
      "..k...kkkk",
      "..k....k..",
    ],
    palette: TREES,
  },
  { rows: [".kkkk.", "kggggk", "kgggsk", "kggssk", ".kkkk.", "..k...", ".kkk.."], palette: TREES },
  {
    rows: ["k...k...k", ".g..k..g.", "..g.k.g..", "k..gkg..k", ".gg.k.gg.", "...gkg...", "....k...."],
    palette: TREES,
  },
];
