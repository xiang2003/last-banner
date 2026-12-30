import type { PixelArt } from "./icons";
import type { TokenId } from "./pusher";

const OUTLINE = 0x140d08;

/** 賭坊: a cup turned over, and the dice it hides. */
export const DEN_ICON: PixelArt = {
  rows: [
    "....kkkkk....",
    "...kyyyyok...",
    "...krrrrdk...",
    "..krrwrrrdk..",
    "..krrwrrrdk..",
    "..krrwrrrdk..",
    ".krrrrrrrrdk.",
    ".kyyyyyyyyok.",
    ".kkkkkkkkkkk.",
    "kwwwwk.kwwwwk",
    "kwkwwk.kwwkwk",
    "kwwkwk.kwkwwk",
    "kkkkkk.kkkkkk",
  ],
  palette: { k: OUTLINE, r: 0xa83246, d: 0x6e1c30, y: 0xf2c84a, o: 0xb8801e, w: 0xf6efe0 },
};

/** The faces of a die, 9 pixels wide; ones and fours are red, as they are where this game comes from. */
export const DIE_FACES: readonly PixelArt[] = [
  ["..r..", ".rrr.", "..r.."],
  ["p....", ".....", "....p"],
  ["p....", "..p..", "....p"],
  ["r...r", ".....", "r...r"],
  ["p...p", "..p..", "p...p"],
  ["p...p", "p...p", "p...p"],
].map((pips) => ({
  rows: [
    ".kkkkkkk.",
    "kwwwwwwwk",
    `kw${pips[0].replaceAll(".", "w")}wk`,
    "kwwwwwwwk",
    `kw${pips[1].replaceAll(".", "w")}wk`,
    "kwwwwwwwk",
    `kw${pips[2].replaceAll(".", "w")}wk`,
    "kssssssssk".slice(1),
    ".kkkkkkk.",
  ].map((row, k) => (k === 7 ? "ksssssssk" : row)),
  palette: { k: OUTLINE, w: 0xf8f2e2, s: 0xd0c4ae, p: 0x2a2030, r: 0xd03030 },
}));

/** What there is to play. */
export const TABLE_ICONS = {
  dice: DEN_ICON,
  /** A claw over a doll with a big head. */
  claw: {
    rows: [
      "......kk.....",
      "......ss.....",
      ".....kssk....",
      "...kksssskk..",
      "..ksk.kk.ksk.",
      ".ksk......ksk",
      ".ksk.kkkk.ksk",
      "..kskppppksk.",
      "...kpeppepk..",
      "...kppppppk..",
      "....krrrrk...",
      "...krrrrrrk..",
      "....kk..kk...",
    ],
    palette: { k: OUTLINE, s: 0xd4dcec, p: 0xf0c8a0, e: 0x2a1830, r: 0xc83a50 },
  },
  /** A mountain of coins, and one on its way down. */
  pusher: {
    rows: [
      "...kkk.......",
      "..kyyok......",
      "..kykok......",
      "..kyyok......",
      "...kkk..kk...",
      ".......kyok..",
      "...kk.kyyook.",
      "..kyokyykook.",
      ".kyyokyyyoook",
      "kyykyoyykyook",
      "kyyyyokyyyook",
      "kooookooooook",
      "kkkkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, y: 0xffd84a, o: 0xd0901e },
  },
  /** A steel ball on its way down between the pins. */
  pachinko: {
    rows: [
      ".kkkkkkkkkkk.",
      "kbbbbbbbbbbbk",
      "kbybbybbybbbk",
      "kbbbbbbbbbbbk",
      "kbbkkkbbbybbk",
      "kbkwwgkbbbbbk",
      "kbkwggkbybbbk",
      "kbkgggkbbbbbk",
      "kbbkkkbbbybbk",
      "kbybbbybbbbbk",
      "kbbbrrrrrbbbk",
      "kbbbbrrrbbbbk",
      ".kkkkkkkkkkk.",
    ],
    palette: { k: OUTLINE, b: 0x2c4a8c, y: 0xf2c84a, w: 0xffffff, g: 0xa8b4c8, r: 0xe04848 },
  },
  /** The flag at the finish. */
  race: {
    rows: [
      ".k...........",
      "ktkkkkkkkkkk.",
      "ktwwddwwddwk.",
      "ktwwddwwddwk.",
      "ktddwwddwwdk.",
      "ktddwwddwwdk.",
      "ktwwddwwddwk.",
      "ktwwddwwddwk.",
      "ktkkkkkkkkkk.",
      "ktk..........",
      "ktk..........",
      "ktk..........",
      ".k...........",
    ],
    palette: { k: OUTLINE, t: 0x9a6a3a, w: 0xf6efe0, d: 0x3a3040 },
  },
} as const satisfies Record<string, PixelArt>;

/** A bone to throw. */
export const BONE_ICON: PixelArt = {
  rows: [
    ".........kk..",
    "........kwwk.",
    "........kwwwk",
    ".......kwwwwk",
    "......kwwkkk.",
    ".....kwwsk...",
    "....kwwsk....",
    "...kwwsk.....",
    ".kkkwsk......",
    "kwwwwk.......",
    "kwwwsk.......",
    ".kwsk........",
    "..kk.........",
  ],
  palette: { k: OUTLINE, w: 0xf6efe0, s: 0xc8bba4 },
};

/** A flat hand, against the frame. */
export const SLAP_ICON: PixelArt = {
  rows: [
    "...kk.kk.....",
    "..kookook.kk.",
    "..kookookkook",
    "..kookookookk",
    "..kookookook.",
    "kkkooooooook.",
    "kookoooooook.",
    "kooooooooook.",
    ".koooooooodk.",
    "..kooooooddk.",
    "..koooooddk..",
    "...kddddkk...",
    "...kkkkk.....",
  ],
  palette: { k: OUTLINE, o: 0xf0b888, d: 0xc07c50 },
};

/** A steel ball by itself. */
export const BALL_ICON: PixelArt = {
  rows: [
    "...kkkkk...",
    ".kkwwwggkk.",
    ".kwwwwgggk.",
    "kwwwwgggggk",
    "kwwwggggggk",
    "kwgggggggsk",
    "kggggggggsk",
    "kgggggggssk",
    ".kggggsssk.",
    ".kkgsssskk.",
    "...kkkkk...",
  ],
  palette: { k: OUTLINE, w: 0xffffff, g: 0xb4bed0, s: 0x6e7890 },
};

/** The den's chest: of plain wood, bound in iron, in gold, and in what shines by itself. */
const BOUND = {
  rows: [
    "..kkkkkkkkk..",
    ".kwwwbwwwwwk.",
    "kwwwwbwwwwwdk",
    "kwwwwbwwwwddk",
    "kbbbbbbbbbbbk",
    "kkkkkgggkkkkk",
    "kwwwkgkgkwwdk",
    "kwwwkgggkwwdk",
    "kwwwwkkkwwddk",
    "kbbbbbbbbbbbk",
    "kwwwwbwwwwddk",
    "kkkkkkkkkkkkk",
  ],
};
export const CHEST_ICONS: readonly PixelArt[] = [
  { ...BOUND, palette: { k: OUTLINE, w: 0x9a6838, d: 0x6e4622, b: 0x6e4622, g: 0xb8a070 } },
  { ...BOUND, palette: { k: OUTLINE, w: 0x4f82b8, d: 0x345c8c, b: 0xb4c0d0, g: 0xe8eef8 } },
  { ...BOUND, palette: { k: OUTLINE, w: 0x8a4cb8, d: 0x5e2e88, b: 0xf2c84a, g: 0xfff0b0 } },
  { ...BOUND, palette: { k: OUTLINE, w: 0xe88a28, d: 0xb45a14, b: 0xffe27a, g: 0xffffff } },
];
/** One that is worth nothing yet. */
export const EMPTY_CHEST: PixelArt = {
  ...BOUND,
  palette: { k: OUTLINE, w: 0x5a5058, d: 0x443c44, b: 0x3a3238, g: 0x7a7078 },
};

/** What is on the pachinko's reels: big shapes, each in a colour of its own, for they are seen from afar. */
export const REEL_ICONS = {
  skull: {
    rows: [
      "..wwwwwww..",
      ".wwwwwwwww.",
      "wwwwwwwwwww",
      "wwkkwwwkkww",
      "wwkkkwkkkww",
      "wwkkwwwkkww",
      "wwwwwkwwwww",
      ".wwwkkkwww.",
      "..wwwwwww..",
      "..wkwkwkw..",
      "..wkwkwkw..",
    ],
    palette: { w: 0x9088a8, k: 0x1c1426 },
  },
  flame: {
    rows: [
      ".....r.....",
      "....rr.....",
      "....rrr..r.",
      ".r.rrrr.rr.",
      ".rrrrorrrr.",
      "rrrroorrrrr",
      "rrroooorrrr",
      "rrooyooorrr",
      "rrooyyoorrr",
      ".rroyyorrr.",
      "..rrrrrrr..",
    ],
    palette: { r: 0xe0481c, o: 0xf8942c, y: 0xffe45a },
  },
  gem: {
    rows: [
      "..bbbbbbb..",
      ".blllbbbbb.",
      "blllbbbbddb",
      "bbbbbbbbbbb",
      ".blbbbbbdb.",
      ".blbbbbbdb.",
      "..blbbbdb..",
      "..blbbbdb..",
      "...blbdb...",
      "....bdb....",
      ".....b.....",
    ],
    palette: { b: 0x2a7ae0, l: 0x9ad8ff, d: 0x1a4a9c },
  },
  seven: {
    rows: [
      "rrrrrrrrrr.",
      "rrrrrrrrrrr",
      "rrrrrrrrrrr",
      "rr....rrrrr",
      ".....rrrr..",
      "....rrrr...",
      "...rrrr....",
      "...rrrr....",
      "..rrrr.....",
      "..rrrr.....",
      "..rrrr.....",
    ],
    palette: { r: 0xd0202c },
  },
  eye: {
    rows: [
      "...........",
      "...ggggg...",
      ".ggggggggg.",
      "gggwwwwwggg",
      "ggwwkkkwwgg",
      "gwwkkykkwwg",
      "ggwwkkkwwgg",
      "gggwwwwwggg",
      ".ggggggggg.",
      "...ggggg...",
      "...........",
    ],
    palette: { g: 0x2f9a56, w: 0xf4f8d8, k: 0x14301c, y: 0xffe45a },
  },
  crown: {
    rows: [
      "y....y....y",
      "yy..yyy..yy",
      "yyy.yyy.yyy",
      "yyyyyyyyyyy",
      "yyyyyyyyyyy",
      "yryyybyyyry",
      "yyyyyyyyyyy",
      "yyyyyyyyyyy",
      "ooooooooooo",
      "yyyyyyyyyyy",
      "ooooooooooo",
    ],
    palette: { y: 0xf6b81c, o: 0xb06a10, r: 0xd0202c, b: 0x2a7ae0 },
  },
} satisfies Readonly<Record<string, PixelArt>>;

/** What comes up over a runner when something happens, and the arrow over the player's own. */
export const SIGN_ICONS = {
  mine: {
    rows: [
      "kkkkkkkkkkk",
      "kyyyyyyyyyk",
      "kywwwwwwyok",
      ".kywwwwyok.",
      "..kywwyok..",
      "...kyyok...",
      "....kok....",
      ".....k.....",
    ],
    palette: { k: OUTLINE, y: 0xffd23a, w: 0xfff0b0, o: 0xd08a1c },
  },
  dash: {
    rows: [
      ".kkk..kkk...",
      ".kook.kook..",
      "..kook.kook.",
      "...kook.kook",
      "...kook.kook",
      "..kook.kook.",
      ".kook.kook..",
      ".kkk..kkk...",
    ],
    palette: { k: OUTLINE, o: 0xffa63a },
  },
  wing: {
    rows: [
      ".......kkkk.",
      ".....kkwwwwk",
      "...kkwwwwwwk",
      "..kwwwwwwwk.",
      ".kwwwwwwwbk.",
      "kwwwwwwwbk..",
      "kwwbwwbbk...",
      ".kbkwbkk....",
      "..k.kk......",
    ],
    palette: { k: OUTLINE, w: 0xf4f8ff, b: 0x9ab8e8 },
  },
  fist: {
    rows: [
      ".kkkkkkkk..",
      "kookookook.",
      "kookookookk",
      "kookookookk",
      "koooooooook",
      "kooooooookk",
      ".kooooooodk",
      "..koooooodk",
      "...kddddk..",
      "...kkkkkk..",
    ],
    palette: { k: OUTLINE, o: 0xf0b888, d: 0xc07c50 },
  },
  tear: {
    rows: [
      "....kk....",
      "....kk....",
      "...kbbk...",
      "...kbbk...",
      "..kbbbbk..",
      ".kbwbbbbk.",
      ".kbwbbbbk.",
      ".kbbwbbbk.",
      "..kbbbbk..",
      "...kkkk...",
    ],
    palette: { k: OUTLINE, b: 0x4a9af0, w: 0xd8f0ff },
  },
  skull: {
    rows: [
      "..kkkkkk..",
      ".kggggggk.",
      "kggggggggk",
      "kgkkggkkgk",
      "kgkkggkkgk",
      "kggggggggk",
      ".kggkkggk.",
      "..kgggggk.",
      "..kgkgkgk.",
      "..kkkkkkk.",
    ],
    palette: { k: OUTLINE, g: 0x8ae06a },
  },
  sleep: {
    rows: [
      ".....kkkkkk",
      ".....kwwwwk",
      ".....kkkwwk",
      ".....kkwwk.",
      "kkkkkkwwkkk",
      "kwwwkkwwwwk",
      "kkkwkkkkkkk",
      ".kwkk......",
      "kwwwk......",
      "kkkkk......",
    ],
    palette: { k: OUTLINE, w: 0x9ac8ff },
  },
  stars: {
    rows: [
      "...kkk.....",
      "...kyk.....",
      "kkkkykkkk..",
      "kyyyyyyyk..",
      ".kkyyykk...",
      ".kyykyyk.kk",
      ".kkkkkkkkyk",
      "........kyk",
      ".......kyyk",
      ".......kkkk",
    ],
    palette: { k: OUTLINE, y: 0xffe24a },
  },
} satisfies Readonly<Record<string, PixelArt>>;

/** What sort of a day a runner has: up, as always, down. */
export const FORM_ICONS = {
  good: {
    rows: ["...kk...", "..kggk..", ".kggggk.", "kggggggk", "kkkggkkk", "..kggk..", "..kggk..", "..kkkk.."],
    palette: { k: OUTLINE, g: 0x7ae05a },
  },
  plain: {
    rows: ["........", "kkkkkkkk", "kwwwwwwk", "kwwwwwwk", "kkkkkkkk", "........"],
    palette: { k: OUTLINE, w: 0xb8b0a0 },
  },
  bad: {
    rows: ["..kkkk..", "..krrk..", "..krrk..", "kkkrrkkk", "krrrrrrk", ".krrrrk.", "..krrk..", "...kk..."],
    palette: { k: OUTLINE, r: 0xf0604a },
  },
} satisfies Readonly<Record<string, PixelArt>>;

/** What a ball can fall into on the pachinko board. */
export const POCKET_ICONS = {
  mouth: {
    rows: [
      "h.........h",
      "hh.kkkkk.hh",
      ".hkrrrrrkh.",
      ".krrrrrrrk.",
      "krkkrrrkkrk",
      "kryyrrryyrk",
      "krrrrrrrrrk",
      "krwkkkkkwrk",
      "krkkkkkkkrk",
      ".krkkkkkrk.",
      "..kkoookk..",
    ],
    palette: { k: OUTLINE, r: 0xc83a30, y: 0xffd840, w: 0xf6efe0, h: 0xe8d8b0, o: 0xf08a28 },
  },
  cup: {
    rows: [
      "kkkkkkkkkkk",
      "kyyyyyyyyyk",
      "kkkkkkkkkkk",
      ".krrrrrrdk.",
      ".krrrrrrdk.",
      "..krrrrdk..",
      "..krrrrdk..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, y: 0xf2c84a, r: 0xd03a48, d: 0x8a2436 },
  },
  gate: {
    rows: [
      "ky.......yk",
      "kyy.....yyk",
      ".kyy...yyk.",
      "..kkkkkkk..",
      ".ksooooosk.",
      ".kswwwwosk.",
      ".kswwwwosk.",
      ".ksooooosk.",
      ".ksooooosk.",
      ".kkkkkkkkk.",
    ],
    palette: { k: OUTLINE, y: 0xf2c84a, s: 0x6c6484, o: 0xffb040, w: 0xffe8a0 },
  },
} satisfies Readonly<Record<string, PixelArt>>;

/** What lies among the coins of 推金山 and has no picture elsewhere: a coin with a square hole, a golden bell. */
export const CASH_ICON: PixelArt = {
  rows: [
    "..kkkkk..",
    ".kyyyyyk.",
    "kywyyyyok",
    "kyykkkyok",
    "kyyk.kyok",
    "kyykkkyok",
    "kyyyyyook",
    ".kyooook.",
    "..kkkkk..",
  ],
  palette: { k: OUTLINE, y: 0xffd84a, o: 0xd0901e, w: 0xfff6c8 },
};
export const BELL_ICON: PixelArt = {
  rows: [
    "....kkk....",
    "....krk....",
    "...kyyyk...",
    "..kywyyok..",
    "..kywyyok..",
    "..kywyyok..",
    ".kyyyyyyok.",
    ".kyyyyyyok.",
    "kyyyyyyyyok",
    "kkkkkkkkkkk",
    "....kok....",
    ".....k.....",
  ],
  palette: { k: OUTLINE, y: 0xffd23a, o: 0xc8881c, w: 0xfff6c8, r: 0xe04a5a },
};

/** Everything that may lie on the table of 推金山. */
export const TOKEN_ART: Readonly<Record<TokenId, PixelArt>> = {
  coin: CASH_ICON,
  wood: CHEST_ICONS[0],
  iron: CHEST_ICONS[1],
  gold: CHEST_ICONS[3],
  doll: TABLE_ICONS.claw,
  bell: BELL_ICON,
  crown: REEL_ICONS.crown,
};
