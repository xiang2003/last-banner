import type { StageSky } from "../../../render/skies";
import type { PixelArt } from "../../icons";
import type { SecretDef } from "../../secrets";
import type { ScenerySet } from "../../scenery";
import type { Stage } from "../../stages";
import { FROST_EVENTS } from "./bosses";
import { FROST_WAVES } from "./crowd";

/**
 * 霜嶺雪原: the battlefield itself, its sky, its secret, and how it looks on maps, scrolls and in the camp.
 * Only types may be imported from the shared tables: they import this.
 */
const FROST_SCENERY: ScenerySet = {
  kinds: [
    {
      models: ["PineTree_Snow_1", "PineTree_Snow_2", "PineTree_Snow_3", "PineTree_Snow_4"],
      density: 4,
      height: [3.2, 5],
      spacing: 4,
      clump: { size: [2, 5], radius: 6 },
    },
    {
      models: ["CommonTree_Dead_Snow_1", "CommonTree_Dead_Snow_2", "CommonTree_Dead_Snow_3"],
      density: 1.5,
      height: [2.6, 3.8],
      spacing: 4.5,
    },
    { models: ["TreeStump_Snow", "WoodLog_Snow"], density: 3, height: [0.45, 0.7], spacing: 2.5 },
    {
      models: ["Rock_Snow_1", "Rock_Snow_2", "Rock_Snow_3", "Rock_Snow_4", "Rock_Snow_5"],
      density: 14,
      height: [0.35, 1.1],
      spacing: 1.2,
      tilt: 0.25,
      clump: { size: [2, 5], radius: 2.6 },
    },
    { models: ["Bush_Snow_1"], density: 3, height: [0.5, 0.9], spacing: 1.5 },
    {
      models: ["Grass_Short", "Grass"],
      density: 10,
      height: [0.2, 0.4],
      spacing: 0,
      tint: [1.2, 1.25, 1.3],
      clump: { size: [3, 6], radius: 1.6 },
    },
  ],
  grade: { desaturate: 0.45, tint: [0.78, 0.86, 1] },
  clearRadius: 4,
};

export const FROST: Stage = {
  name: "霜嶺雪原",
  blurb: "大陸的盡頭終年下雪。獸人與矮人在這裡結了盟，雷霆守望者站在山口，不讓任何人過去。",
  bossAt: 600,
  finalBoss: "thunderWarden",
  victory: "雷霆守望者倒下，雪停了，殘旗插上霜嶺的最高處。",
  countdown: "雷霆守望者就要現身",
  hpMul: 1.9,
  hurtMul: 1.5,
  meritMul: 3.8,
  after: ["forest"],
  waves: FROST_WAVES,
  events: FROST_EVENTS,
  look: {
    sky: 0x1c2532,
    ambient: [0xccdcf0, 0x2c3646],
    sun: 0xffecd4,
    // Trodden snow in the shade: bright enough to be snow, dark enough for whatever comes at the hero.
    floor: ["#56616e", "#5e6a78", "#667382", "#4e5966", "#6e7884"],
    specks: ["#8a97a6", "#434e5a"],
    stones: { color: 0x7c8896, shape: "slab" },
  },
  scenery: FROST_SCENERY,
};

/** A pale afternoon, a blue dusk with snow, a clear night, and the snow again as the master comes. */
export const FROST_SKY: StageSky = {
  hours: [
    {
      at: 0,
      sky: 0x202a38,
      above: 0xd8e2f0,
      below: 0x303a48,
      sun: 0xffe8cc,
      bright: 0.98,
      stands: [-6, 8.5, 4],
      shade: 0.32,
      dark: 0,
      clouds: 0.26,
    },
    {
      at: 0.4,
      sky: 0x2a2c44,
      above: 0xc8ccf0,
      below: 0x343850,
      sun: 0xffc8a0,
      bright: 1.1,
      stands: [-9, 6.5, 4],
      shade: 0.36,
      dark: 0,
      clouds: 0.18,
    },
    {
      at: 0.74,
      sky: 0x0e1626,
      above: 0xa8c0ec,
      below: 0x24304a,
      sun: 0xd0e4ff,
      bright: 0.94,
      stands: [3, 10, 5],
      shade: 0.32,
      dark: 0.18,
      clouds: 0,
    },
  ],
  dawn: {
    sky: 0x4a5468,
    above: 0xf0f0f8,
    below: 0x465064,
    sun: 0xffecc8,
    bright: 1.1,
    stands: [9, 6.5, 4],
    shade: 0.34,
    dark: 0,
    clouds: 0.12,
  },
  weather: [
    {
      from: 0.16,
      to: 0.56,
      motes: { color: 0xf0f6ff, size: 2, share: 0.8, rise: -1.1, drift: 0.5, sway: 0.5 },
    },
    {
      from: 0.76,
      to: 1.3,
      motes: { color: 0xf0f6ff, size: 2, share: 0.9, rise: -1.8, drift: -1.6, sway: 0.4 },
    },
  ],
};

export const FROST_SECRET: SecretDef = {
  id: "frostAltars",
  stage: "frost",
  name: "三座烽火台",
  puzzle: {
    kind: "altars",
    sites: [
      [0, -30],
      [26, 15],
      [-26, 15],
    ],
    radius: 1.3,
    hold: 1,
  },
  clue: "compass",
  boon: "magmaHeart",
  color: 0xffa85a,
  riddle: "雪地裡，也有不肯熄的火。",
  how: "點燃起點三方各 30 公尺的烽火台",
};
/** What somebody in the camp knows of it (campGround.ts): at most 26 characters. */
export const FROST_RUMOUR = "雪原的北邊、東南和西南，各有一座烽火台。";

/** 天鐵 for its master (gear.ts). */
export const FROST_IRON = 8;

/** The same land washed on 遠征's map, as hills on a scroll, as silk round it, as a flag in the camp. */
export const FROST_TONES = [120, 158, 190] as const;
export const FROST_HILLS = "88, 112, 138";
export const FROST_SILK = ["#2c4a62", "#47697f"] as const;
export const FROST_CAMP_COLOR = 0x9cc8e8;

/** What its sky does, for the gallery. */
export const FROST_NIGHT = "雪從黃昏下起，月亮升起時停了一會";

/** The places on it that 遠征 goes through. */
export const FROST_PLACES: readonly string[] = [
  "霜門",
  "凍河渡",
  "斷崖營",
  "礦坑口",
  "白狼坡",
  "雪線村",
  "鐵砧峰",
  "冰窟",
  "烽火嶺",
  "雷鳴隘",
];

const INK = 0x4d3a2c;
const PAPER = 0xefe0b8;
const SNOW = { k: INK, p: PAPER, w: 0xf8f8f4, s: 0x9ab0c4, g: 0x7a9484 };

/** Its marks on the map, the first one large: a white peak, firs in snow, a tent, a cairn. */
export const FROST_GLYPHS: readonly PixelArt[] = [
  {
    rows: [
      "......k........",
      ".....kwk.......",
      "....kwwsk......",
      "....kwwsk..k...",
      "...kwwwssk.kwk.",
      "...kwwpsskkwwsk",
      "..kwpwpsskwwssk",
      "..kppppssskpssk",
      ".kpppppsssspssk",
      ".kpppppsssssssk",
      "kpppppsssssssss",
    ],
    palette: SNOW,
  },
  {
    rows: [
      "...k......",
      "..kwk..k..",
      "..kgk.kwk.",
      ".kwwgkkgk.",
      ".kggkkwwgk",
      "kwwwgkkggk",
      "kkkkkkwwwg",
      "..k...kkkk",
      "..k....k..",
    ],
    palette: SNOW,
  },
  { rows: ["....k....", "...kwk...", "..kwpsk..", ".kwppssk.", "kwppkkssk", "kkkkkkkkk"], palette: SNOW },
  { rows: ["..kk..", ".kwwk.", "kwppsk", ".kssk.", "kwppsk", "kkkkkk"], palette: SNOW },
];
