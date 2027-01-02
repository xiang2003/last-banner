import type { Song } from "../music";

/** The songs of places that are no battlefields (notation: see content/music.ts). */

const HOLD = "x---------------";

/**
 * 換你當魔王: the song of the first battlefield as its king hears it. The bells play its tune upside down, and
 * every line that climbed there sinks here.
 */
export const THRONE_SONG: Song = {
  root: 62, // D, as the graveyard's
  mode: "phrygian",
  bpm: 76,
  beats: 4,
  div: 4,
  trim: 3.9,
  phrases: ["1 2 1 7", "1 6 2 1", "4 3 2 1"],
  form: [0, 1, 0, 2],
  final: { bpm: 98, phrases: ["1 1 2 1", "6 7 1 1", "4 2 1 1"], form: [0, 1, 0, 2] },
  parts: [
    { kind: "chord", voice: "organ", heat: [0, 5], low: 50, level: -18, echo: 0.2, bars: [[HOLD]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [0, 1],
      low: 36,
      level: -11,
      bars: [["0.......2......."], ["0...........2..."]],
    },
    { kind: "bass", voice: "bass", heat: [2, 3], low: 36, level: -10, bars: [["0.....0.2...0..."]] },
    { kind: "bass", voice: "growl", heat: [4, 5], low: 36, level: -13, bars: [["0.0.0.2.0.0.3.2."]] },
    {
      kind: "notes",
      voice: "bell",
      heat: [0, 3],
      low: 62,
      level: -14,
      pan: 0.2,
      echo: 0.45,
      play: [1, 1, 0],
      bars: [
        ["2-----1-0---1---", "2-------3-------", "1-----0-1---2---", "3---------------"],
        ["0---1---2-----a-", "2-------........", "0---1---2-----3-", "2---------------"],
      ],
    },
    {
      kind: "notes",
      voice: "reed",
      heat: [1, 3],
      low: 57,
      level: -18,
      pan: 0.3,
      echo: 0.2,
      bars: [["....0.1.2...1...", "....2.1.0.......", "....2.1.2...3...", "....2.1.0......."]],
    },
    {
      kind: "notes",
      voice: "marimba",
      heat: [2, 5],
      low: 62,
      level: -20,
      pan: -0.3,
      bars: [["0...1...2...1..."], ["2...1...0...1..."]],
    },
    {
      kind: "notes",
      voice: "brass",
      heat: [4, 5],
      low: 50,
      level: -15,
      echo: 0.2,
      bars: [["0-------1-----2-", "2---------------", "3-------2-----1-", "0---------------"]],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [4, 5],
      low: 57,
      level: -19,
      pan: 0.3,
      bars: [["0.0.1.0.2.1.0.1."]],
    },
    { kind: "drum", voice: "wood", heat: [0, 3], level: -24, pan: 0.3, bars: [["....o.......o..."]] },
    { kind: "drum", voice: "taiko", heat: [2, 3], level: -14, bars: [["x.........o....."]] },
    { kind: "drum", voice: "taiko", heat: [4, 5], level: -10, bars: [["X..x..x.X...x..."]] },
    { kind: "drum", voice: "snare", heat: [5, 5], level: -21, bars: [["....x.......x..."]] },
  ],
};

/** 奇遇: somebody sits at the roadside, and there is time. */
export const FATE_SONG: Song = {
  root: 62, // D
  mode: "dorian",
  bpm: 72,
  beats: 3,
  div: 4,
  trim: 0.9,
  phrases: ["1 4 1 7", "3 7 1 1"],
  form: [0, 1],
  parts: [
    {
      kind: "chord",
      voice: "strings",
      heat: [0, 5],
      low: 50,
      level: -22,
      echo: 0.3,
      bars: [["x-----------"]],
    },
    { kind: "bass", voice: "bass", heat: [0, 5], low: 36, level: -15, bars: [["0-----------"]] },
    {
      kind: "notes",
      voice: "lute",
      heat: [0, 5],
      low: 57,
      level: -15,
      pan: -0.2,
      echo: 0.35,
      bars: [["0.1.2.3.2.1."], ["0...2...1..."]],
    },
    {
      kind: "notes",
      voice: "flute",
      heat: [0, 5],
      low: 69,
      level: -16,
      pan: 0.15,
      echo: 0.4,
      bars: [
        ["2-----3-4---", "3-------2---", "2-----1-2---", "1-------...."],
        ["4-----3-2---", "3---2---1---", "2-------1---", "1-------...."],
      ],
    },
    {
      kind: "notes",
      voice: "bell",
      heat: [0, 5],
      low: 62,
      level: -22,
      echo: 0.5,
      bars: [["0-----------", "............", "............", "............"]],
    },
    { kind: "drum", voice: "taiko", heat: [3, 5], level: -12, bars: [["X.....o...o."]] },
  ],
};

/** 賭坊: a clarinet that knows how this will end, strings that are glad to see you, and dice. */
export const DEN_SONG: Song = {
  root: 64, // E
  mode: "minor",
  bpm: 122,
  beats: 4,
  div: 4,
  trim: 0,
  phrases: ["1 1 4 1", "4 1 5M 1", "6 3 4 5M"],
  form: [0, 1, 0, 2],
  parts: [
    { kind: "chord", voice: "lute", heat: [0, 5], low: 52, level: -19, bars: [["....x.......x..."]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [0, 5],
      low: 36,
      level: -11,
      bars: [["0-------2-------"], ["0-------1---2---"]],
    },
    {
      kind: "notes",
      voice: "reed",
      heat: [0, 5],
      low: 64,
      level: -16,
      echo: 0.15,
      bars: [
        ["0-1-2-b-2---1-0-", "2---....2-3-4---", "3-2-1-2-3---2---", "1---0---........"],
        ["4---3-4-3-2-1---", "2-3-2-1-0-------", "2---2-3-4-3-2-3-", "4-------........"],
      ],
    },
    {
      kind: "notes",
      voice: "glass",
      heat: [0, 5],
      low: 83,
      level: -24,
      pan: 0.4,
      echo: 0.3,
      bars: [["............2.1.", "................", "........0.1.2...", "................"]],
    },
    {
      kind: "notes",
      voice: "harp",
      heat: [1, 5],
      low: 64,
      level: -20,
      pan: -0.3,
      bars: [["0.1.2.1.0.1.2.1."]],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [2, 5],
      low: 59,
      level: -19,
      echo: 0.15,
      bars: [["2-------1-------", "1-------0-------"]],
    },
    { kind: "drum", voice: "shaker", heat: [0, 5], level: -24, pan: 0.3, bars: [["x.oox.oox.oox.oo"]] },
    { kind: "drum", voice: "wood", heat: [1, 5], level: -21, pan: -0.2, bars: [["....x.......x..."]] },
    { kind: "drum", voice: "kick", heat: [2, 5], level: -15, bars: [["x.......x......."]] },
  ],
};

/** 通天塔: a ground that goes round and round like the stairs, and bells that count the steps. */
export const TOWER_SONG: Song = {
  root: 60, // C
  mode: "minor",
  bpm: 90,
  beats: 4,
  div: 4,
  trim: 0.8,
  phrases: ["1 7 6 5M", "1 4 6 5M", "4 1 6 7"],
  form: [0, 1, 0, 2],
  final: { bpm: 116, phrases: ["1 7 6 5M", "1 1 4 5M", "6 7 1 1"], form: [0, 1, 0, 2] },
  parts: [
    { kind: "chord", voice: "organ", heat: [0, 5], low: 48, level: -17, echo: 0.2, bars: [[HOLD]] },
    { kind: "bass", voice: "bass", heat: [0, 1], low: 36, level: -12, bars: [["0---------------"]] },
    { kind: "bass", voice: "bass", heat: [2, 3], low: 36, level: -11, bars: [["0-----0-2---0---"]] },
    { kind: "bass", voice: "growl", heat: [4, 5], low: 36, level: -11, bars: [["0-0.0-2.0-0.3-2-"]] },
    {
      kind: "notes",
      voice: "choir",
      heat: [0, 5],
      low: 60,
      level: -19,
      echo: 0.3,
      bars: [["2---------------", "1-------2-------"]],
    },
    {
      kind: "notes",
      voice: "bell",
      heat: [0, 3],
      low: 72,
      level: -17,
      pan: 0.2,
      echo: 0.5,
      bars: [["0...1...2...3...", "4-------3-------", "2...3...4...5...", "4---------------"]],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [4, 5],
      low: 60,
      level: -16,
      pan: 0.3,
      bars: [["0.1.2.1.2.3.2.3."], ["2.3.4.3.4.5.4.5."]],
    },
    {
      kind: "notes",
      voice: "brass",
      heat: [4, 5],
      low: 55,
      level: -13,
      echo: 0.2,
      bars: [
        ["0---1---2-------", "1---2---3-------", "2---3---4-------", "4-------3---2---"],
        ["4-------3-------", "2-------3-------", "4---3---2---3---", "2---------------"],
      ],
    },
    { kind: "drum", voice: "kick", heat: [2, 3], level: -13, bars: [["x.........o....."]] },
    { kind: "drum", voice: "taiko", heat: [4, 5], level: -9, bars: [["X.....x.X.x.x..."]] },
    { kind: "drum", voice: "snare", heat: [4, 5], level: -20, bars: [["....x.......x..."]] },
    { kind: "drum", voice: "hat", heat: [5, 5], level: -26, pan: 0.4, bars: [["x.o.x.o.x.o.x.oo"]] },
  ],
};

/** 沙盤推演: stones are set down one by one, and a lute thinks it over. When the drum is struck, brass plays it. */
export const SAND_SONG: Song = {
  root: 57, // A
  mode: "dorian",
  bpm: 92,
  beats: 4,
  div: 4,
  trim: 5,
  phrases: ["1 4 1 7", "3 4 1 5", "3 7 4 1", "1 7 3 5M"],
  form: [0, 1, 0, 2, 3],
  final: { bpm: 112, phrases: ["1 7 3 4", "3 4 1 5M", "1 7 4 5M"], form: [0, 1, 0, 2] },
  parts: [
    { kind: "chord", voice: "strings", heat: [0, 5], low: 50, level: -23, echo: 0.3, bars: [[HOLD]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [0, 1],
      low: 33,
      level: -13,
      bars: [["0---------------"], ["0-----------2---"]],
    },
    { kind: "bass", voice: "bass", heat: [2, 3], low: 33, level: -10, bars: [["0-----0-2---0---"]] },
    { kind: "bass", voice: "bass", heat: [4, 5], low: 33, level: -10, bars: [["0-0.0-0.2-0.3-2-"]] },
    // The one who thinks: a question, and hardly an answer.
    {
      kind: "notes",
      voice: "lute",
      heat: [0, 1],
      low: 64,
      level: -13,
      echo: 0.3,
      play: [1, 1, 0, 1, 1],
      bars: [
        ["4-----3-2---....", "3---2-1-........", "4-----3-4---5---", "4---------------"],
        ["2---3---4-------", "........3-2-1---", "2---1---2-----3-", "1---------------"],
      ],
    },
    {
      kind: "notes",
      voice: "harp",
      heat: [0, 3],
      low: 57,
      level: -20,
      pan: -0.3,
      echo: 0.2,
      bars: [["0...2...1...2..."], ["0...2...3...2..."]],
    },
    // The stones.
    {
      kind: "drum",
      voice: "wood",
      heat: [0, 1],
      level: -17,
      pan: 0.25,
      echo: 0.35,
      bars: [["x...............", "......x.......o.", "x...............", "..........x....."]],
    },
    // The drum has been struck: the same tune.
    {
      kind: "notes",
      voice: "brass",
      heat: [2, 5],
      low: 52,
      level: -14,
      pan: 0.1,
      echo: 0.15,
      play: [1, 1, 0, 1, 1],
      bars: [
        ["4-----3-2---....", "3---2-1-........", "4-----3-4---5---", "4---------------"],
        ["2---3---4-------", "........3-2-1---", "2---1---2-----3-", "1---------------"],
      ],
    },
    {
      kind: "notes",
      voice: "lute",
      heat: [3, 5],
      low: 69,
      level: -19,
      pan: 0.35,
      bars: [["0.2.1.2.0.2.1.2."], ["3.2.1.2.3.2.1.0."]],
    },
    {
      kind: "drum",
      voice: "taiko",
      heat: [2, 5],
      level: -11,
      bars: [["X.....x.x...o.o.", "X.....x.x.x.o.oo"]],
    },
    { kind: "drum", voice: "shaker", heat: [2, 5], level: -25, pan: -0.3, bars: [["o.x.o.x.o.x.o.xo"]] },
    { kind: "drum", voice: "tom", heat: [4, 5], level: -16, pan: 0.2, bars: [["..x...x...x.x.xx"]] },
    { kind: "drum", voice: "anvil", heat: [5, 5], level: -21, bars: [["....x.......x..."]] },
  ],
};

/**
 * 夜襲營地: the camp's own tune (〈營火〉, music.ts), the same notes over other chords: by night it is in the minor.
 * A reed hums it while one waits; when they come over the wall the horns take it up, and the war drums with them.
 */
export const RAID_SONG: Song = {
  root: 55, // G, as in the camp
  mode: "dorian",
  bpm: 104,
  beats: 4,
  div: 4,
  trim: 2,
  phrases: ["1 7 4 1", "3 4 1 5", "4 1 7 1", "3 7 4 5M"],
  form: [0, 1, 0, 2, 3, 0, 1, 2],
  final: { bpm: 120, phrases: ["1 7 4 1", "3 7 4 5M", "1 3 7 4"], form: [0, 1, 0, 2, 1] },
  parts: [
    { kind: "chord", voice: "strings", heat: [0, 5], low: 50, level: -22, echo: 0.25, bars: [[HOLD]] },
    { kind: "chord", voice: "choir", heat: [4, 5], low: 55, level: -24, echo: 0.35, bars: [[HOLD]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [0, 1],
      low: 36,
      level: -12,
      bars: [["0-------2-------"], ["0-----------2---"]],
    },
    { kind: "bass", voice: "bass", heat: [2, 3], low: 36, level: -10, bars: [["0---0-0-2---0-0-"]] },
    { kind: "bass", voice: "bass", heat: [4, 5], low: 36, level: -10, bars: [["0-000-0-2-000-2-"]] },
    {
      kind: "notes",
      voice: "harp",
      heat: [0, 2],
      low: 57,
      level: -17,
      pan: -0.3,
      echo: 0.3,
      bars: [["0.1.2.3.2...1..."], ["0...2.1.3...2..."], ["0.2.3.2.1.2.1..."]],
    },
    // Whoever has the watch hums it to himself.
    {
      kind: "notes",
      voice: "reed",
      heat: [0, 1],
      low: 62,
      level: -17,
      pan: 0.2,
      echo: 0.4,
      play: [0, 1, 1, 0, 1],
      bars: [
        ["1-------2-----b-", "2-------1-------", "3-------2---1---", "2---------------"],
        ["2-----3-2---1---", "1---------------", "2-----3-4-------", "3---------------"],
        ["3-----2-1-------", "2---------------", "1-----2-1-------", "1---------------"],
      ],
    },
    // They are over the wall.
    {
      kind: "notes",
      voice: "brass",
      heat: [2, 5],
      low: 55,
      level: -13,
      echo: 0.15,
      play: [1, 1, 0, 1, 1],
      bars: [
        ["1-------2-----b-", "2-------1-------", "3-------2---1---", "2---------------"],
        ["2-----3-2---1---", "1---------------", "2-----3-4-------", "3---------------"],
        ["3-----2-1-------", "2---------------", "1-----2-1-------", "1---------------"],
      ],
    },
    {
      kind: "notes",
      voice: "lute",
      heat: [3, 5],
      low: 67,
      level: -20,
      pan: 0.35,
      bars: [["0.2.1.2.0.2.1.2."], ["3.2.1.2.3.2.1.0."]],
    },
    // One far drum, and then all of them.
    {
      kind: "drum",
      voice: "taiko",
      heat: [0, 1],
      level: -17,
      echo: 0.3,
      bars: [["x...............", "x...........o.o."]],
    },
    {
      kind: "drum",
      voice: "taiko",
      heat: [2, 5],
      level: -9,
      bars: [["X..x..x.X...x.x.", "X..x..x.X.x.x.xx"]],
    },
    { kind: "drum", voice: "shaker", heat: [2, 5], level: -25, pan: -0.3, bars: [["o.x.o.x.o.x.o.xo"]] },
    { kind: "drum", voice: "snare", heat: [3, 5], level: -20, pan: 0.15, bars: [["....x..o....x.oo"]] },
    { kind: "drum", voice: "tom", heat: [4, 5], level: -15, pan: 0.2, bars: [["..x...x...x.x.xx"]] },
    { kind: "drum", voice: "anvil", heat: [5, 5], level: -21, bars: [["....x.......x..."]] },
  ],
};
