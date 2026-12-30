import type { StageSky } from "../../../render/skies";
import type { PixelArt } from "../../icons";
import type { SecretDef } from "../../secrets";
import type { ScenerySet } from "../../scenery";
import type { Stage } from "../../stages";
import { FROST_EVENTS } from "./bosses";
import { FROST_WAVES } from "./crowd";
import { FROST_FIELD } from "./terrain";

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
  grade: { desaturate: 0.4, tint: [1.08, 1.16, 1.28] },
  clearRadius: 4,
  seeThrough: true,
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
    // Snow in the shade: bright enough to be snow, and well below white, so that the crowd's dark furs, the
    // marks on the ground and every kind of light stand out from it.
    floor: ["#8698af", "#8fa1b8", "#98aac0", "#7e90a8", "#a2b3c8"],
    specks: ["#c6d6e8", "#6e8098"],
    stones: { color: 0x7c8896, shape: "slab" },
    ground: {
      meters: 32,
      patches: [
        // Blue hollows, crests the wind has drawn out, bare frozen ground here and there.
        { colors: ["#7c8fa9", "#74879f", "#6d809a"], size: 6.4, share: 0.34 },
        { colors: ["#a9bace", "#b4c5d8", "#bfcfe0"], size: 1.3, share: 0.26, long: 4.5 },
        { colors: ["#70808c", "#66757e", "#727a70"], size: 3.2, share: 0.05 },
      ],
      strewn: { colors: ["#d4e3f2", "#e2eefa", "#c4d6ea"], each: 1.1 },
    },
  },
  scenery: FROST_SCENERY,
  frost: FROST_FIELD,
};

/** When the aurora comes, is all there, fades and is gone, in the hours of its sky. */
export const FROST_AURORA = { from: 0.66, full: 0.8, fades: 1.12, gone: 1.24 } as const;

/** A pale morning, a low gold sun by noon, a short violet dusk, and a clear night under the aurora. */
export const FROST_SKY: StageSky = {
  hours: [
    {
      at: 0,
      sky: 0x26303e,
      above: 0xd8e4f4,
      below: 0x323e4e,
      sun: 0xfff0dc,
      bright: 1,
      stands: [8, 8, 4],
      shade: 0.3,
      dark: 0,
      clouds: 0.24,
    },
    {
      at: 0.34,
      sky: 0x34323e,
      above: 0xd4d4ea,
      below: 0x3c3c50,
      sun: 0xffd098,
      bright: 1.15,
      stands: [-9, 6.2, 4],
      shade: 0.38,
      dark: 0,
      clouds: 0.16,
    },
    {
      at: 0.6,
      sky: 0x241f3a,
      above: 0xc0beee,
      below: 0x32305a,
      sun: 0xf0c4d0,
      bright: 1.16,
      stands: [-9.5, 6.4, 3],
      shade: 0.36,
      dark: 0.08,
      clouds: 0.08,
    },
    {
      at: 0.8,
      sky: 0x0a1622,
      above: 0x98c4dc,
      below: 0x1c3040,
      sun: 0xc4e6f0,
      bright: 0.98,
      stands: [3, 10, 5],
      shade: 0.32,
      dark: 0.2,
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
      from: 0.08,
      to: 0.62,
      motes: { color: 0xf0f6ff, size: 2, share: 0.7, rise: -1.1, drift: 0.5, sway: 0.5 },
    },
    {
      // In the great cold of the night the air itself glitters.
      from: 0.72,
      to: 1.3,
      motes: { color: 0xd4fff0, size: 2, share: 0.3, rise: -0.22, drift: 0.12, sway: 0.3, blinks: true },
    },
  ],
};

export const FROST_SECRET: SecretDef = {
  id: "frostFlame",
  stage: "frost",
  name: "千年不滅火",
  // It burns far out in the plain, near one brazier and in sight of none; the altar by the start is cold.
  puzzle: { kind: "carry", from: [31, -27], home: [-3.5, -5.5], radius: 1.4, pickup: 1.5, flame: 6 },
  clue: "trail",
  boon: "undyingEmber",
  color: 0xff9a3c,
  riddle: "冷了千年的祭壇，等著一把不曾熄過的火。",
  how: "捧起東北方的不滅火，趁風雪還沒吹熄它，放上起點旁的祭壇",
};
/** What somebody in the camp knows of it (campGround.ts): at most 26 characters. */
export const FROST_RUMOUR = "雪原東北有團火，千年沒熄過，怕的只有暴風雪。";

/** 天鐵 for its master (gear.ts). */
export const FROST_IRON = 8;

/** The same land washed on 遠征's map, as hills on a scroll, as silk round it, as a flag in the camp. */
export const FROST_TONES = [120, 158, 190] as const;
export const FROST_HILLS = "88, 112, 138";
export const FROST_SILK = ["#2c4a62", "#47697f"] as const;
export const FROST_CAMP_COLOR = 0x9cc8e8;

/** What its sky does, for the gallery. */
export const FROST_NIGHT = "這裡的白天很短；天一黑，極光就垂到雪原上";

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
