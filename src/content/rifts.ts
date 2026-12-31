import type { ScenerySet } from "./scenery";
import type { StageLook } from "./stages";

/**
 * 異界裂縫 (rifts): once a run the air tears open beside the hero. Whoever steps through is in another
 * world for half a minute, alone and without a weapon, where the rules are turned round; the
 * battlefield stands still meanwhile. What goes on there is in game/rift, how it looks in
 * render/RiftView.
 */
export type RiftId =
  | "lilliput"
  | "hunt"
  | "dream"
  | "snowball"
  | "chess"
  | "maze"
  | "overlord"
  | "gates"
  | "puppets"
  | "drums"
  | "ink"
  | "pinball";

export const RIFT = {
  /** When it tears open (s), give or take `jitter`; in endless mode again after so long. */
  at: 385,
  jitter: 10,
  every: 300,
  /** It waits for a quiet moment, but not longer than this (s), and never opens so near to a boss. */
  patience: 40,
  clear: 30,
  /** How long it stands open (s), how far from the hero (m), and how near one is drawn in (m). */
  waits: 25,
  away: 5.4,
  mouth: 1.2,
  /** Seconds in there, and the first of them, when nothing counts yet. */
  seconds: 26,
  overture: 1.3,
  /** The middle of the other world (m): so far off that nothing of the battlefield is in sight. */
  place: { x: 6000, z: 0 },
  /** The hero's body in there: nobody holds it up. */
  body: 0.3,
  /** Back on the field: whoever is this near is thrown off (m, m/s). */
  room: 7,
  push: 13,
  /** Won there: gems (so many, and so many more a star, each worth so many common ones). */
  gems: 8,
  gemsPerStar: 6,
  gemWorth: 3,
} as const;

export interface RiftDef {
  name: string;
  /** What to do there, in a line. */
  goal: string;
  /** What is counted: 「踩扁 123」, and in what, if not in heads. */
  counts: string;
  unit?: string;
  /** So many of them for each of the three stars. */
  marks: readonly [number, number, number];
  look: StageLook;
  scenery: ScenerySet;
  /** The battlefield's own master is in it: not to be entered before he can be drawn. */
  master?: true;
  /** Seen from another side than the battlefield is. */
  shot?: Shot;
  /** It is played to a beat of its own: the battlefield's music falls silent. */
  hush?: true;
}

/** How a scene is looked at: from how far up (degrees), so many metres of it from top to bottom and at least
 * so many across, its middle so high above the hero's feet (m). */
export interface Shot {
  pitch: number;
  tall: number;
  across: number;
  lift: number;
}

const range = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}_${i + 1}`);
const ROCKS = [...range("Rock", 7), ...range("Rock_Moss", 7)];

export const RIFTS: Readonly<Record<RiftId, RiftDef>> = {
  lilliput: {
    name: "小人國",
    goal: "這裡的你是巨人！跑起來，把他們踩扁",
    counts: "踩扁",
    marks: [90, 150, 210],
    look: {
      sky: 0x9ad4ea,
      ambient: [0xf2fbff, 0x6f9a50],
      sun: 0xfff0c4,
      floor: ["#6fae48", "#66a341", "#79b852", "#5d973b", "#84c25c"],
      specks: ["#f7e27a", "#f4f4f4"],
      stones: { color: 0xb8bca8, shape: "slab" },
    },
    // To the tiny ones, bushes are woods.
    scenery: {
      kinds: [
        {
          models: ["Bush_1", "Bush_2"],
          density: 34,
          height: [0.4, 0.85],
          spacing: 0.6,
          tint: [0.8, 1.35, 0.55],
          clump: { size: [3, 9], radius: 2 },
        },
        { models: ROCKS, density: 16, height: [0.12, 0.35], spacing: 0.5, tilt: 0.25 },
        {
          models: ["Grass", "Grass_2", "Grass_Short"],
          density: 120,
          height: [0.1, 0.24],
          spacing: 0,
          tint: [1.5, 2.4, 0.9],
          clump: { size: [4, 9], radius: 1.4 },
        },
      ],
      grade: { desaturate: 0.1, tint: [1, 1.1, 0.85] },
      clearRadius: 1.5,
    },
  },
  hunt: {
    name: "倒轉獵場",
    goal: "這裡的怪物怕你！追上去，碰到就抓住",
    counts: "抓到",
    marks: [8, 15, 22],
    look: {
      sky: 0xe09a4c,
      ambient: [0xffd9a0, 0x6a3f24],
      sun: 0xffb45a,
      floor: ["#8a6a34", "#7e602e", "#96753c", "#735528", "#a28047"],
      specks: ["#e2c05c", "#5f4420"],
      stones: { color: 0x9a7a52, shape: "slab" },
    },
    scenery: {
      kinds: [
        {
          models: [...range("CommonTree_Dead", 5), ...range("BirchTree_Dead", 5)],
          density: 3,
          height: [3, 4.6],
          spacing: 6,
          tint: [1.3, 1, 0.7],
        },
        { models: ROCKS, density: 9, height: [0.4, 1], spacing: 1.4, tilt: 0.3 },
        {
          models: ["Grass", "Grass_2"],
          density: 260,
          height: [0.45, 1],
          spacing: 0,
          tint: [5.4, 3.4, 0.8],
          clump: { size: [6, 14], radius: 2 },
        },
      ],
      grade: { desaturate: 0.3, tint: [1.25, 1, 0.66] },
      clearRadius: 4,
    },
  },
  dream: {
    name: "王的夢境",
    goal: "他在夢裡醒著！別被碰到，偷走他的心火",
    counts: "心火",
    master: true,
    marks: [4, 8, 12],
    look: {
      sky: 0x0a0618,
      ambient: [0x9484d0, 0x2a2050],
      sun: 0xb8a8ff,
      floor: ["#1f1936", "#1b162f", "#262040", "#171228", "#2d264c"],
      specks: ["#54448c", "#352a5c"],
      stones: { color: 0x2c2446, shape: "shard" },
    },
    scenery: {
      kinds: [
        {
          models: [...range("Willow_Dead", 5), ...range("DeadTree", 10)],
          density: 9,
          height: [3.4, 6],
          spacing: 4,
        },
        { models: range("Rock", 7), density: 10, height: [0.6, 1.5], spacing: 1.6, tilt: 0.6 },
      ],
      grade: { desaturate: 0.95, tint: [0.62, 0.5, 1.3] },
      clearRadius: 5,
    },
  },
  snowball: {
    name: "滾雪球",
    goal: "踩著雪球滾過去，碰到就黏住！小心營火",
    counts: "黏住",
    marks: [30, 50, 72],
    look: {
      sky: 0xbcd4ea,
      ambient: [0xf8fbff, 0xb4c4e0],
      sun: 0xfff6ee,
      floor: ["#cfdcee", "#c5d4e8", "#d9e4f2", "#b9cbe1", "#e8f0fa"],
      specks: ["#ffffff", "#b4c8dc"],
      stones: { color: 0xc4d2e0, shape: "slab" },
    },
    scenery: {
      kinds: [
        {
          models: [...range("BirchTree_Dead", 5), ...range("CommonTree_Dead", 5)],
          density: 5,
          height: [2.6, 4.2],
          spacing: 5,
          tint: [1.5, 1.6, 1.8],
        },
        { models: ROCKS, density: 12, height: [0.3, 0.9], spacing: 1.4, tilt: 0.3, tint: [2.2, 2.4, 2.8] },
      ],
      grade: { desaturate: 0.75, tint: [1.1, 1.2, 1.36] },
      clearRadius: 4,
    },
  },
  chess: {
    name: "棋盤王國",
    goal: "踩上棋子就吃掉它！別站在發亮的格子裡",
    counts: "吃下",
    master: true,
    marks: [16, 30, 50],
    look: {
      sky: 0x2c2740,
      ambient: [0xf4f0ff, 0x6a6490],
      sun: 0xffeed4,
      floor: ["#3b3452", "#352e4a", "#423a5c", "#2f2943", "#4a4168"],
      specks: ["#6a5e8e", "#2a243e"],
      stones: null,
    },
    scenery: { kinds: [], grade: { desaturate: 0, tint: [1, 1, 1] }, clearRadius: 4 },
  },
  maze: {
    name: "鬼影迷宮",
    goal: "吃光點，躲鬼魂！吃到大光球就換你追牠們",
    counts: "光點",
    marks: [20, 40, 60],
    look: {
      sky: 0x0a0a1e,
      ambient: [0xc0c6ff, 0x3a3668],
      sun: 0xc8ccff,
      floor: ["#15152e", "#111128", "#1a1a38", "#0e0e22", "#1f1f40"],
      specks: ["#2c2c5a", "#09091c"],
      stones: null,
    },
    scenery: { kinds: [], grade: { desaturate: 0, tint: [1, 1, 1] }, clearRadius: 4 },
  },
  overlord: {
    name: "換你當王",
    goal: "這次你是魔王！把來討伐你的每一個你打飛",
    counts: "打飛",
    master: true,
    marks: [7, 13, 17],
    look: {
      sky: 0x2a0c16,
      ambient: [0xffc0a8, 0x5a2a3a],
      sun: 0xffd0a0,
      floor: ["#4a2a34", "#43252e", "#54303b", "#3b2029", "#5f3843"],
      specks: ["#a04a46", "#2c161e"],
      stones: { color: 0x5a3a44, shape: "shard" },
    },
    scenery: {
      kinds: [
        {
          models: [...range("DeadTree", 10), ...range("Willow_Dead", 5)],
          density: 5,
          height: [3, 5.4],
          spacing: 5,
        },
        { models: range("Rock", 7), density: 12, height: [0.5, 1.6], spacing: 1.6, tilt: 0.6 },
      ],
      grade: { desaturate: 0.85, tint: [1.25, 0.66, 0.72] },
      clearRadius: 5,
    },
  },
  gates: {
    name: "八陣圖",
    goal: "八座門只有一座是生門！盯緊它，再衝過去",
    counts: "破陣",
    marks: [2, 4, 6],
    look: {
      sky: 0x16262a,
      ambient: [0xd8eeea, 0x48605e],
      sun: 0xfaf0cc,
      floor: ["#4a5c58", "#445551", "#536661", "#3c4c49", "#5c706a"],
      specks: ["#7c9088", "#2e3c3a"],
      stones: { color: 0x7c8c88, shape: "slab" },
    },
    // (He built it of stones, they say.)
    scenery: {
      kinds: [{ models: ROCKS, density: 14, height: [0.35, 0.8], spacing: 1.8, tilt: 0.4 }],
      grade: { desaturate: 0.6, tint: [0.92, 1.08, 1.04] },
      clearRadius: 6,
    },
  },
  puppets: {
    name: "皮影戲",
    goal: "你成了皮影！往上跳，踩著他們的頭別落地",
    counts: "喝采",
    marks: [25, 60, 120],
    look: {
      sky: 0x120a08,
      ambient: [0x8a5a3c, 0x40241a],
      sun: 0x6a4024,
      floor: ["#2a1810", "#24140e"],
      specks: ["#3a2418", "#1a0e0a"],
      stones: { color: 0x3a2418, shape: "slab" },
    },
    // All there is hangs on the cloth: render/PuppetView draws it.
    scenery: { kinds: [], grade: { desaturate: 0, tint: [1, 1, 1] }, clearRadius: 0 },
    shot: { pitch: 8, tall: 13.4, across: 10.5, lift: 3.5 },
  },
  drums: {
    name: "鼓陣",
    goal: "光圈收到鼓邊的那一刻，要站在那面鼓上",
    counts: "合拍度",
    marks: [45, 65, 85],
    look: {
      sky: 0x0a1024,
      ambient: [0xb4c0ec, 0x3a3450],
      sun: 0xffd8a0,
      floor: ["#2a2c44", "#25273d", "#30334d", "#202237", "#373a56"],
      specks: ["#4a4c70", "#1a1c2e"],
      // (One would stand at the rim of a drum.)
      stones: null,
    },
    scenery: { kinds: [], grade: { desaturate: 0, tint: [1, 1, 1] }, clearRadius: 4 },
    hush: true,
  },
  ink: {
    name: "水墨江山",
    goal: "你就是筆！繞一圈回來，圈住的整片畫滿",
    counts: "畫成",
    unit: "%",
    marks: [20, 50, 75],
    look: {
      sky: 0x241a1c,
      ambient: [0xffffff, 0xd8d0c4],
      sun: 0xfff4e2,
      // The table the paper lies on.
      floor: ["#33221f", "#2d1e1c", "#3a2824", "#271a19", "#40302a"],
      specks: ["#4a352e", "#1f1514"],
      stones: null,
    },
    scenery: { kinds: [], grade: { desaturate: 0, tint: [1, 1, 1] }, clearRadius: 4 },
  },
  pinball: {
    name: "彈珠台",
    goal: "你就是那顆彈珠！推著籠子到處撞，牌樓亮了就鑽過去",
    counts: "得分",
    marks: [60, 110, 200],
    look: {
      sky: 0x140c1c,
      ambient: [0xe8dcf4, 0x5a4460],
      sun: 0xffe8c0,
      // The hall the table stands in.
      floor: ["#1c1424", "#18111f", "#211829", "#140e1a", "#271c30"],
      specks: ["#33253e", "#0e0a14"],
      stones: null,
    },
    scenery: { kinds: [], grade: { desaturate: 0, tint: [1, 1, 1] }, clearRadius: 4 },
  },
};

export const RIFT_IDS = Object.keys(RIFTS) as RiftId[];

/** What was counted in there, in words: 「踩扁 123」, 「畫成 47%」. */
export const countText = (id: RiftId, score: number | string): string =>
  `${RIFTS[id].counts} ${score}${RIFTS[id].unit ?? ""}`;

/** 彈珠台: a table that leans toward whoever looks at it; the hero rolls over it in a cage of bronze. (All places are
 * metres from the table's middle, and what is said of its left side goes for the right one too.) */
export const PINBALL = {
  /** Half as wide as it is; where its round top begins, and how much higher that is. */
  wide: 5.8,
  round: -3.4,
  arch: 4.2,
  /** Where its sides turn in; the flippers' joints; how wide and how deep the pit below them is. */
  sides: 3.4,
  joint: { x: 3.1, z: 5.7 },
  pit: { x: 1, z: 7.9 },
  /** The picture: its middle, and how much of the hall is to be seen round the table (m). */
  eye: -0.75,
  around: { wide: 1.1, deep: 3.4 },
  draws: 1.1,
  /** The cage, where it meets a rail (m, its radius); how the table draws it down and the stick pushes it (m/s²), how
   * much of its speed it loses (a second), and how fast it ever gets (m/s). */
  cage: 0.78,
  leans: 9,
  pushes: 12,
  drags: 0.5,
  most: 15,
  /** The steps it rolls in (s), and what wood gives back of a blow. */
  step: 1 / 120,
  springs: 0.55,
  /** Drums and lions throw it off (m/s), and count for so much. It strays so far to either side (radians): nobody
   * comes straight down the way one went up, again and again. */
  drum: { kick: 10.5, worth: 1 },
  lion: { kick: 9.5, worth: 1 },
  strays: 0.18,
  /** So many of them, so close to each other (s), light up the gate, for so long (s); what it is worth to go through,
   * and how wide it is (m, to each side). */
  gate: { bumps: 5, within: 5, burns: 9, worth: 25, half: 1.25, post: 0.18 },
  /** Behind it waits a ball of gold: how wide (m), for how long (s), and how it sets off (m/s). */
  gold: { r: 0.5, lasts: 9, speed: 8 },
  /** Shields: so far off the wall (m), worth so much; all of them down: worth so much more, and after so long (s) a
   * wave has gone over the table; they are up again so long after (s). */
  shield: { off: 0.2, worth: 3, all: 12, sweeps: 0.7, again: 2.2 },
  /** Arrows on the floor: how near (m), and how fast one is after it (m/s). */
  arrow: { near: 0.75, speed: 12.5 },
  /** Flippers: how long, how far down they hang and up they swing (radians), how near makes them swing (m), and how
   * soon again (s); how fast they throw (m/s), where to (radians from straight up toward the middle: from the joint, from
   * the tip), and how much the stick has to say. */
  flipper: {
    long: 1.8,
    rests: 0.42,
    swings: -0.5,
    near: 0.1,
    again: 0.42,
    throws: 14,
    aims: [0.34, -0.04] as readonly [number, number],
    steers: 0.34,
  },
  /** The great crossbow in the pit: where the cage comes to lie, from where on it is caught, how long it is drawn (s),
   * how fast it lets go (m/s), and how far it can be turned (radians, and a second). With nobody at the stick it
   * points past what stands right above it (see Table.past), to the other side every time. */
  bow: { z: 7.05, catches: 6.75, draws: 0.95, throws: 15, turns: 0.42, heeds: 0.15, slews: 2.6, clear: 4.4 },
  /** Those who stand on it: so far apart (m), knocked over from this speed on (m/s), which takes so much of it. */
  pin: { apart: 0.92, from: 2.6, costs: 0.05, worth: 1, again: 3.4 },
  /** One who is knocked over flies so far (m, and more for every m/s), so long (s), and takes along whom it meets this
   * near (m) in the first part of it. */
  flies: { far: 1.5, more: 0.12, seconds: 0.5, takes: 0.8, share: 0.7 },
  /** Hits this close to one another (s) are a row. */
  row: 0.9,
  /** The bot: how often it looks up (s), how fast it wants to be (m/s; between two drums slower), and how long it
   * takes to be so (s). */
  bot: { looks: 0.34, speed: 8.5, careful: 5.5, eases: 0.45, falls: 3.8, spares: 0.2 },
} as const;

/** 水墨江山: a sheet of paper, cell by cell; the hero is the brush, and whatever its stroke goes round is painted. */
export const INK = {
  /** So many cells across and deep, each so wide (m); the hero keeps this far from the edge (m). */
  wide: 54,
  deep: 38,
  cell: 0.5,
  edge: 0.4,
  /** How far the brush paints to each side (m), and how wide a patch there is to begin with. */
  brush: 0.9,
  first: 2.4,
  /** A stroke that comes back upon itself is closed, if what it meets is so old (s). */
  crosses: 0.9,
  /** What has been gone round is painted from the brush outward (m/s). */
  spreads: 24,
  /** Those who wash it away: so many at first and at most, one more every so often (s), from the edge but never so
   * near to the hero (m); their pace (m/s), the track they leave (m to each side), and the cells one can wash. */
  washers: { first: 3, most: 6, every: 2.6, off: 6, pace: 1.3, wide: 0.5, holds: 46 },
  /** Wet ink draws so many of them, if there is this much of it (cells). */
  thirst: 0.45,
  fresh: 12,
  /** One who was gone round becomes a splash of colour (m), which nobody washes away. */
  splash: 1.9,
  hues: 4,
  /** Run into, one spills (m), and the brush is of no use for a while (s). */
  touch: 0.72,
  spill: 1.6,
  dry: 0.7,
  /** ★ cranes: so many, each in a lane of its own (m apart) from edge to edge (m/s), painting to each side (m). */
  cranes: { many: 3, apart: 3.2, speed: 9.5, wide: 0.6, from: 3 },
  /** ★★ a dragon swims through what is still white (m/s, rad/s), and paints this wide (m), for so long (s). */
  dragon: { speed: 9, turns: 3.6, wide: 1.2, seconds: 5.5, sways: 0.7, joints: 15, joint: 0.62 },
  /**
   * At the end the brush is laid down, and for so long (s) all of the picture is in sight, with so much around it
   * (m), of which so much is only bare ground.
   */
  shows: 2.7,
  around: 2.2,
  bare: 0.7,
  /** The bot: loops of so many metres to a side, how it shies from long ones (a second), and how near is there (m). */
  bot: { sides: [2.6, 12] as readonly [number, number], tries: 46, shies: 0.055, near: 0.45 },
} as const;

/** 鼓陣: five drums, one in the middle and one in each direction, and a crowd that hops to their beat. */
export const DRUMS = {
  /** How far the outer ones are from the middle, and how wide a drum is (m): an upright phone sees them all. */
  across: 3.3,
  along: 3.6,
  wide: 1.15,
  /** The picture's middle rests so far north of the camp's (m): the top of it belongs to the HUD. */
  north: 0.95,
  /** Beats a minute at first and at last; so many of them, the first at this second, so many to count in, and
   * so many at the end for the roll. */
  tempo: [90, 132] as readonly [number, number],
  beats: 44,
  first: -0.6,
  countIn: 4,
  roll: 12,
  /** What is played: up to this roll of the dice one stroke, up to the next two, then one that is held, and
   * above it two close together. */
  figures: [0.4, 0.6, 0.82] as readonly [number, number, number],
  /** How often the drums ask for an answer, and the beats between the two. */
  asks: 0.5,
  rest: 2,
  /** A thumb: how long it takes to see (s), how fast it gets on (m/s, below the slowest hero's pace). */
  blink: 0.18,
  walks: 3.75,
  /** A ring closes in for so long (s), from so many times the drum's width; a stroke counts this near to it (s). */
  closes: 1.7,
  from: 3.1,
  early: 0.1,
  late: 0.14,
  /** How far a boom carries (m), by how many in a row, and the last one of all; how long it is on its way (s,
   * and as much more for every metre), and how it throws whom it reaches (m/s). */
  booms: [3.4, 4.1, 4.8, 7] as readonly number[],
  finale: 18,
  runs: [0.16, 0.05] as readonly [number, number],
  throws: 5,
  /** The crowd: so many, at first this far from the middle (m), at most so many new ones a beat, out of the
   * dark this far off and with a longer step (m). */
  crowd: 130,
  near: 6.4,
  far: 11.5,
  most: 24,
  dark: 14,
  comes: 1.7,
  /** So much room they leave a torch and its drummer (m). */
  corner: 1.1,
  /** A step (m), how long it is in the air and how long a bob is (s); this far they keep from the hero (m). */
  step: 0.62,
  hop: 0.3,
  bob: 0.16,
  room: 0.9,
  /** The bot: how likely it is awake for a note, and remembers one. */
  sees: 0.78,
  recalls: 0.68,
} as const;

/** 皮影戲: a line of boards before a lit cloth, and processions of puppets along it. */
export const PUPPETS = {
  /** The hero's hop, and how a head or a lantern throws it up again (m/s); its weight (m/s²). */
  hop: 10.6,
  bounce: 10.2,
  fall: 27,
  /** Held up it rises on this share of its weight; pulled down it falls with so many times as much. */
  floats: 0.72,
  dives: 2.4,
  /** The stick means up or down from this much of its way on, and across from this much. */
  slant: 0.45,
  slack: 0.3,
  /** A head is this much higher than its body is wide (m); one lands on it so far beside it, and so deep in it. */
  head: 1.15,
  foot: 0.34,
  sinks: 0.7,
  /** Heads in a row count one, two, three … and at most so many each; the house shouts at these. */
  most: 5,
  cheers: [4, 8, 12, 16, 20, 25, 30] as readonly number[],
  /** Whoever comes this near on the boards (m, besides its own width) knocks the hero over: so fast up and
   * back (m/s), and nobody does again for so long (s). */
  elbow: 0.2,
  trips: 6.4,
  thrown: 5.2,
  spares: 1.1,
  /** A procession: so many, so far apart (m), at this pace (m/s); its leader is so much bigger. */
  troupe: [4, 7] as readonly [number, number],
  apart: 1.5,
  pace: 1.8,
  leads: 1.2,
  /** Those who walk one way and those who walk the other keep this far from the line (m), being so slim that
   * even the stoutest pass each other. */
  lane: 0.55,
  girth: 0.5,
  /** One more every so often (s), from so far off (m), the first two from nearer, while no more than so many are about. */
  every: 1.7,
  edge: 11.5,
  near: 4.5,
  crowd: 30,
  /** Whoever is this far away has gone by (m). */
  gone: 24,
  /** Lanterns: one every so many metres, so many of these stretches to each side; how high (m, from and how
   * much more); how near the hero's waist, which is so high, has to come; they burn for so long (s). */
  lantern: { every: 4.6, near: 4, low: 3.3, high: 1.1, wide: 0.8, waist: 0.95, tall: 0.9, burns: 5 },
  /** The bot: how far from the next head it hops (m), and how far beside one it may come down (m). */
  springs: 2.7,
  misses: 1.25,
} as const;

/** 八陣圖: eight gates round the hero, one of them the way out. They show it, turn their signs over and move. */
export const GATES = {
  count: 8,
  /** They stand on an oval, so far from its middle (m): an upright phone has all of them in sight. */
  across: 4.1,
  along: 4.35,
  /** So near its middle one is through (m); between them there is no way out (as a share of the oval). */
  mouth: 0.9,
  wall: 0.93,
  /** Until they open the hero is held this near the middle (m). */
  held: 0.5,
  /** Seconds: the signs are up; they turn; the ring of soldiers has closed; the formation has fallen. */
  shows: 0.9,
  turns: 0.18,
  closes: 2.7,
  breaks: 0.45,
  /** After a wrong one: so long all the signs are up again (s). */
  told: 0.8,
  /** So many moves, so many more with every formation broken, at most so many; each lasts so long (s). */
  moves: { first: 2, more: 0.7, most: 5 },
  move: { first: 0.46, less: 0.03, least: 0.32 },
  /** A gate changes places with one at most so many places away, passing it by so much of the oval. */
  reach: 3,
  swings: 0.24,
  /** After so many formations all of them wheel round now and then; after so many two pairs move at once. */
  wheels: 1,
  pairs: 2,
  /** The soldiers: so many ranks of so many, so far behind the gates and one another (m). */
  rows: 2,
  row: 36,
  behind: 2.1,
  apart: 1.1,
  /** They leap in from so many times as far, in so long (s), and go round at this share of their pace. */
  from: 1.6,
  leap: 0.4,
  drift: 0.3,
  /** They fall as far as this from the gate of life by the end (m). */
  wave: 20,
  /** The bot's eyes: how likely it follows a single move, and how long it takes to start running (s). */
  sees: 0.95,
  blink: 0.3,
} as const;

/** 換你當王: the hero is the battlefield's master, and those who come for him are the hero, many times over. */
export const OVERLORD = {
  /** So many of them at a time, from so far off (m). */
  foes: 7,
  from: 11,
  /** They keep this far from him (m), run so fast, and faster from a blow (m/s); so much room each needs (m). */
  keeps: 4.4,
  pace: 3.7,
  flees: 4.4,
  room: 1.3,
  /**
   * Seconds until one sees where a blow will land; seconds until one dares to come close, though not before
   * his face (the cosine they are shy of); how close (m).
   */
  slow: [0.18, 0.42] as [number, number],
  dares: [2.6, 5.6] as [number, number],
  shy: 0.3,
  stings: 1.7,
  /** He strikes every so often (s), and later by so much whenever one of them strikes him. */
  every: 1.05,
  shaken: 0.2,
  /** Ahead of him, so far and so wide (m), foretold so long (s); every so many times all round him. */
  fist: { ahead: 2.2, wide: 2.7, warn: 0.6 },
  sweep: { every: 3, wide: 3.7, warn: 0.75 },
  /** He has grown, and walks as fast as the hero: his steps are quicker by this much. */
  grown: 1.4,
  strides: 1.6,
  /** Whoever is hit flies so long (s), so high and so far (m); the next one comes after so long (s). */
  flies: 0.75,
  high: 3.2,
  far: 5.5,
  again: 1.1,
  /** So many of the banners they leave stay. */
  flags: 18,
} as const;

/** 鬼影迷宮: the maze, its lights and its four ghosts. */
export const MAZE = {
  /** So many cells, this wide (m); the hero keeps this far from the edge of one that is walled off. */
  wide: 9,
  deep: 7,
  cell: 2.7,
  near: 0.6,
  /** How often a cell has a way out more than it needs. */
  gaps: 0.18,
  /** A light this near is picked up (m). */
  reach: 0.8,
  /** The ghosts' pace after the hero and away from them (m/s), and how near is near enough (m). */
  haunts: 3.5,
  flees: 2.6,
  touch: 0.85,
  /** How little each of them cares for the shortest way (cells). */
  whims: [0.5, 2.5, 5, 9],
  /** They are afraid for so long after a big light (s); one eaten counts for so many, and is gone so long (s). */
  fear: 5,
  worth: 6,
  gone: 4,
  /** The hero, caught, is in the air for so long (s). */
  fling: 0.6,
} as const;

/** 棋盤王國: the board, and the beat its pieces move to. */
export const CHESS = {
  /** So many squares a side, this wide (m). */
  side: 8,
  cell: 2.2,
  /** So many pieces besides the king; kinds at least this big (m, radius) are knights. */
  pieces: 15,
  rides: 0.55,
  /** After so many seconds, and then every so many, half of them light up the squares they go to. */
  first: 0.6,
  beat: 1.5,
  moves: 7,
  /** They land so long after that, and are in the air so long before it (s). */
  warn: 1.05,
  hop: 0.32,
  /** How little they care for the shortest way (squares). */
  whim: 1.3,
  /** Taken, or taking: thrown for so long (s), so high (m), at least so many squares back. */
  fling: 0.5,
  high: 2.4,
  back: 3,
  /** So many of the taken stand in a file beside the board. */
  file: 11,
  /** The king: comes after so many seconds, and again; how many he counts for. */
  king: { first: 4, every: 3, worth: 4 },
} as const;

/** 滾雪球: the ball, and those who sit round their fires in the snow. */
export const SNOW = {
  /** How big the ball is at first and at most (m, its radius); its square grows by this for every body. */
  start: 0.75,
  most: 1.9,
  grows: 0.03,
  /** Rolling so far (m) picks up as much snow as a body is worth. */
  trail: 3,
  /** Whoever is this near to it sticks (m); so many of them are drawn. */
  sticks: 0.35,
  shown: 60,
  /** So many fires, this near and this far (m), this far apart, each with so many guests in a ring (m). */
  camps: 6,
  near: 7,
  far: 13,
  apart: 6.5,
  lost: 24,
  guests: 11,
  ring: [1.7, 2.9] as [number, number],
  /** With no more than so many guests left, a fire is not worth keeping once it is out of sight. */
  few: 3,
  /** They see the ball coming (m), and run (m/s). */
  sees: 2.6,
  runs: 2.4,
  /** A fire this big (m) goes out under the ball (at this share of its width), and takes so much of it. */
  fire: 0.5,
  sinks: 0.75,
  melts: 0.35,
} as const;

/** 小人國: the enemies of the hour, at a fraction of their size. */
export const LILLIPUT = {
  size: 0.4,
  /** They stand closer together than the big ones, by this much, and walk so much slower. */
  girth: 0.52,
  pace: 0.7,
  /** So many of them, this near and this far (m); whoever is left behind by more than `lost` is gone. */
  crowd: 270,
  near: 5,
  far: 14,
  lost: 18,
  /** Most who come up out of the ground in one step. */
  most: 14,
  /** Nearer than this they run from the hero. */
  panic: 3.4,
  /** The hero's feet: a step every so far (m), and what is flat after it (m). */
  stride: 0.9,
  foot: 1.3,
} as const;

/** 倒轉獵場: they run. */
export const HUNT = {
  /** Herds of so many, so many herds at a time, this near and this far (m). */
  herd: 5,
  herds: 6,
  near: 6,
  far: 11,
  lost: 21,
  /** They take fright this near to the hero (m), run so fast (m/s), so long (s), and then stop for breath. */
  sees: 7.5,
  speed: 4.1,
  breath: 2.6,
  rest: 1.3,
  winded: 0.25,
  /** The hero's hands (m). */
  reach: 1.35,
  /** Every so often one of gold: faster, and worth so many. */
  goldEvery: 6.5,
  gold: 4,
  goldSpeed: 4.7,
  goldSize: 1.35,
} as const;

/** 王的夢境: the battlefield's own master, whom nothing can hurt here. */
export const DREAM = {
  /** Where he stands at first (m), how fast he walks (m/s), and how much faster for every flame stolen. */
  off: 9.5,
  walk: 4.2,
  anger: 0.05,
  /** He strikes whoever is this near (m), for this share of the hero's life, and then stands still (s). */
  reach: 1.9,
  blow: 0.15,
  stands: 1.8,
  /** So many blows, and one is awake. */
  wakes: 3,
  /** 心火: so many at a time, this near and this far from the hero (m), and not nearer to him than `shy`. */
  flames: 3,
  near: 5,
  far: 10,
  shy: 5,
  hands: 1.2,
  lost: 17,
  /** Every so often he steps out of the dark ahead of the hero: seconds between, warning, how far, how wide (m). */
  leap: 6.2,
  warn: 1.2,
  ahead: 4.6,
  wide: 2.3,
  /** What every stolen flame takes off his life when he comes at last, and at most. */
  weakens: 0.02,
  most: 0.2,
} as const;
