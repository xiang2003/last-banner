import type { HeroId } from "./heroes";
import type { RiftId } from "./rifts";
import { HERO_SONGS } from "./songs/heroes";
import { DEN_SONG, FATE_SONG, RAID_SONG, SAND_SONG, THRONE_SONG, TOWER_SONG } from "./songs/places";
import { WORLD_SONGS } from "./songs/worlds";
import type { StageId } from "./stages";

/**
 * The whole score, as data, written for this game: one song per battlefield and the camp's here, those of the
 * worlds behind the rifts, of other places and of the heroes in `songs/`. To give a new battlefield its own music,
 * add one entry to SONGS under its stage id; until then `songFor` plays a fallback.
 *
 * Notation. A bar has `beats × div` steps, one character each:
 * - `.` nothing starts here; `-` the note before it keeps sounding.
 * - `0`–`8` a chord tone. For a `bass` part 0 is the chord's root, 1 its third, 2 its fifth, 3 the root
 *   an octave up… For `notes` they count upward from the lowest chord tone at or above `low`, so a
 *   line moves by small steps when the chord changes.
 * - `a`–`i` the scale note just above chord tone 0–8: a passing note, never on a bar's first step.
 * - In a `chord` part `x` strikes the chord; in a `drum` part `X`, `x`, `o` are loud, normal, soft.
 *
 * Chords are written by scale degree, four to a phrase (one a bar): `"1 6 3 7"`. `M` raises the third
 * to major (`5M` in minor), `s` suspends the fourth.
 */

export type ModeId = "major" | "minor" | "dorian" | "phrygian" | "lydian" | "mixolydian";

export type VoiceId =
  | "organ"
  | "choir"
  | "strings"
  | "brass"
  | "reed"
  | "flute"
  | "bell"
  | "glass"
  | "harp"
  | "marimba"
  | "lute"
  | "bass"
  | "growl";

export type DrumId = "kick" | "taiko" | "tom" | "wood" | "anvil" | "snare" | "hat" | "shaker" | "crash";

/**
 * How hot the music runs, from the fight (see audio/music/mood.ts): 0–3 with time and the crowd, 4
 * while an elite or a mini-boss is on the field, 5 for the final boss.
 */
export type Heat = 0 | 1 | 2 | 3 | 4 | 5;

export interface Part {
  kind: "chord" | "bass" | "notes" | "drum";
  voice: VoiceId | DrumId;
  /** Lowest and highest heat it plays at. */
  heat: readonly [Heat, Heat];
  /** The lowest note it may play (MIDI number); unused by drums. */
  low?: number;
  /** dB, before the song's own `trim`. */
  level: number;
  /** -1 (left) … 1 (right). */
  pan?: number;
  /** How much of it goes to the echo (0–1). */
  echo?: number;
  /** Which phrases it plays, cycling: `[1, 1, 0]` rests every third one. */
  play?: readonly (0 | 1)[];
  /** Variants, one per phrase in turn; each is one bar, or two or four bars that repeat to fill it. */
  bars: readonly (readonly string[])[];
}

export interface Harmony {
  bpm: number;
  /** Four-bar phrases of chords. */
  phrases: readonly string[];
  /** The order the phrases come in, cycling. */
  form: readonly number[];
}

export interface Song extends Harmony {
  /** The key's root (MIDI number; only its pitch class matters). */
  root: number;
  mode: ModeId;
  /** Beats in a bar and steps in a beat (3: a triplet feel). */
  beats: number;
  div: number;
  /** dB, set from offline measurements so every song plays equally loud. */
  trim: number;
  parts: readonly Part[];
  /** The final boss's own chords and tempo (heat 5). */
  final?: Harmony;
  /** An ending: starts at heat 1, and after this many bars only its heat 0 parts go on, quietly. */
  tail?: number;
}

const HOLD = "x---------------";

const GRAVEYARD: Song = {
  root: 62, // D
  mode: "minor",
  bpm: 84,
  beats: 4,
  div: 4,
  trim: 0,
  phrases: ["1 6 3 7", "1 4 6 5M", "6 7 1 1", "4 1 6 5s"],
  form: [0, 1, 0, 2, 3, 1],
  final: { bpm: 104, phrases: ["1 1 6 7", "1 4 6 5M", "4 6 1 5M"], form: [0, 1, 0, 2] },
  parts: [
    { kind: "chord", voice: "organ", heat: [0, 5], low: 53, level: -15, echo: 0.2, bars: [[HOLD]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [0, 1],
      low: 36,
      level: -11,
      bars: [["0---------------"], ["0-------2-------"]],
    },
    { kind: "bass", voice: "bass", heat: [2, 3], low: 36, level: -10, bars: [["0-----0-2---0---"]] },
    { kind: "bass", voice: "bass", heat: [4, 5], low: 36, level: -10, bars: [["0-0.0-0.2-0.0-2-"]] },
    {
      kind: "notes",
      voice: "bell",
      heat: [0, 3],
      low: 69,
      level: -14,
      pan: 0.2,
      echo: 0.45,
      play: [1, 1, 0, 1, 1, 0, 0],
      bars: [
        ["2-----3-4---3---", "2-------1-------", "3-----4-3---2---", "1---------------"],
        ["4---3---2-----b-", "2-------........", "4---3---2-----1-", "2---------------"],
        ["1-----2-3-------", "4-----3-2-------", "3---c-3-2---1---", "2---------------"],
        ["........4---3---", "2-----1-2-------", "........3---4---", "3-------2-------"],
      ],
    },
    {
      kind: "notes",
      voice: "lute",
      heat: [1, 3],
      low: 57,
      level: -17,
      pan: -0.35,
      echo: 0.25,
      bars: [["0.1.2.3.2.1.2.1."], ["0..1..2.3..2..1."], ["2.1.0.1.2.3.2.1."]],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [2, 5],
      low: 62,
      level: -17,
      pan: 0.3,
      echo: 0.2,
      play: [1, 1, 1, 0],
      bars: [
        ["1---------------", "2---------------", "2-------1-------", "2-------3-------"],
        ["2-------1-------", "1---------------", "1-------2-------", "1---------------"],
      ],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [4, 5],
      low: 55,
      level: -18,
      pan: -0.3,
      bars: [["0.0.1.0.2.1.0.1."], ["2.2.1.2.0.1.2.1."]],
    },
    {
      kind: "notes",
      voice: "brass",
      heat: [5, 5],
      low: 60,
      level: -14,
      echo: 0.2,
      play: [0, 1, 1],
      bars: [
        ["0-------2-----1-", "2---------------", "3-------2-----1-", "2---------------"],
        ["2-----1-0-------", "1-------2-------", "3-----2-1-------", "2---------------"],
      ],
    },
    {
      kind: "drum",
      voice: "kick",
      heat: [2, 3],
      level: -11,
      bars: [["x.........o....."], ["x.......x......."]],
    },
    { kind: "drum", voice: "shaker", heat: [2, 3], level: -23, pan: 0.4, bars: [["..o...o...o...oo"]] },
    {
      kind: "drum",
      voice: "taiko",
      heat: [4, 5],
      level: -10,
      bars: [["X.....x.X...x..."], ["X..x..x.X...x.x."]],
    },
    { kind: "drum", voice: "snare", heat: [4, 5], level: -20, pan: 0.1, bars: [["....x.......x..."]] },
    { kind: "drum", voice: "hat", heat: [3, 5], level: -26, pan: 0.4, bars: [["x.o.x.o.x.o.x.oo"]] },
  ],
};

const ABYSS: Song = {
  root: 64, // E
  mode: "phrygian",
  bpm: 100,
  beats: 4,
  div: 4,
  trim: 4,
  phrases: ["1 1 2 1", "1 6 2 1", "4 1 2 7", "6 7 1 1"],
  form: [0, 1, 0, 2, 1, 3],
  final: { bpm: 120, phrases: ["1 2 1 7", "6 2 1 1", "4 3 2 1"], form: [0, 1, 0, 2] },
  parts: [
    { kind: "chord", voice: "brass", heat: [0, 5], low: 52, level: -20, echo: 0.1, bars: [[HOLD]] },
    { kind: "bass", voice: "growl", heat: [0, 1], low: 33, level: -14, bars: [["0-------0---2---"]] },
    { kind: "bass", voice: "growl", heat: [2, 3], low: 33, level: -13, bars: [["0---0-0-0---2-0-"]] },
    { kind: "bass", voice: "growl", heat: [4, 5], low: 33, level: -13, bars: [["0-000-000-002-0-"]] },
    {
      kind: "notes",
      voice: "reed",
      heat: [0, 3],
      low: 62,
      level: -16,
      pan: -0.2,
      echo: 0.4,
      play: [0, 1, 1, 0, 1],
      bars: [
        ["2---------b-2-1-", "2---------------", "3-------2---1---", "2---------------"],
        ["1-------2---b-2-", "1---------------", "2-------3---2---", "1---------------"],
        ["........3---2---", "3-------2-----1-", "2---------------", "1---------------"],
      ],
    },
    {
      kind: "notes",
      voice: "lute",
      heat: [1, 4],
      low: 52,
      level: -17,
      pan: 0.35,
      echo: 0.15,
      bars: [["0..0..1.0..0..2."], ["0..1..0.2..1..0."]],
    },
    {
      kind: "notes",
      voice: "choir",
      heat: [3, 5],
      low: 60,
      level: -16,
      echo: 0.3,
      bars: [
        ["1---------------", "2---------------", "2---------------", "1---------------"],
        ["2---------------", "2-------3-------", "3---------------", "2---------------"],
      ],
    },
    {
      kind: "notes",
      voice: "brass",
      heat: [4, 5],
      low: 55,
      level: -15,
      pan: 0.15,
      echo: 0.15,
      play: [1, 0, 1],
      bars: [
        ["0-----1-2-------", "2-----1-0-------", "1-----2-3-------", "2---------------"],
        ["2---2-2-1---0---", "1---------------", "2---2-2-3---2---", "1---------------"],
      ],
    },
    {
      kind: "drum",
      voice: "taiko",
      heat: [0, 1],
      level: -13,
      bars: [["x..............."], ["x.........o....."]],
    },
    {
      kind: "drum",
      voice: "taiko",
      heat: [2, 5],
      level: -10,
      bars: [["X..x..x.x..x..x."], ["X..x..x.x.x.x..."]],
    },
    {
      kind: "drum",
      voice: "anvil",
      heat: [2, 5],
      level: -25,
      pan: -0.4,
      echo: 0.2,
      bars: [["....x..........."], ["....x.......o..."]],
    },
    { kind: "drum", voice: "tom", heat: [4, 5], level: -15, pan: 0.3, bars: [["......x.......xx"]] },
    { kind: "drum", voice: "hat", heat: [3, 5], level: -25, pan: 0.35, bars: [["o.xoo.xoo.xoo.xo"]] },
  ],
};

const SWAMP: Song = {
  root: 55, // G
  mode: "dorian",
  bpm: 72,
  beats: 4,
  div: 3,
  trim: -0.3,
  phrases: ["1 4 1 7", "1 3 4 1", "2 4 1 1", "7 4 1 5"],
  form: [0, 1, 0, 2, 3, 1],
  final: { bpm: 92, phrases: ["1 4 1 4", "1 3 4 5", "7 4 1 1"], form: [0, 1, 0, 2] },
  parts: [
    { kind: "chord", voice: "reed", heat: [0, 5], low: 53, level: -23, echo: 0.2, bars: [["x-----------"]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [0, 1],
      low: 38,
      level: -11,
      bars: [["0-----..2---"], ["0--------..."]],
    },
    { kind: "bass", voice: "bass", heat: [2, 3], low: 38, level: -10, bars: [["0-.0-.2-.0-."]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [4, 5],
      low: 38,
      level: -10,
      bars: [["0-00-02-20-0"], ["0-00-02-23-2"]],
    },
    {
      kind: "notes",
      voice: "marimba",
      heat: [0, 5],
      low: 55,
      level: -14,
      pan: -0.3,
      echo: 0.2,
      bars: [["0.12.1..2.1."], ["0.12.3..2.1."], ["..12.1..2.3."], ["0.21.2..1.2."]],
    },
    {
      kind: "notes",
      voice: "marimba",
      heat: [2, 5],
      low: 67,
      level: -18,
      pan: 0.35,
      echo: 0.2,
      bars: [["..2..1..2..3"], [".1..2..1..2."]],
    },
    {
      kind: "notes",
      voice: "flute",
      heat: [0, 4],
      low: 67,
      level: -16,
      pan: 0.15,
      echo: 0.45,
      play: [0, 1, 1, 0, 1, 1, 0],
      bars: [
        ["2-----3--2--", "1-----------", "2-----3-----", "2-----------"],
        ["3--2--1--b--", "2-----------", "3--2--1-----", "1-----------"],
        ["......1--2--", "3-----2-----", "......2--1--", "2-----------"],
      ],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [3, 5],
      low: 60,
      level: -18,
      echo: 0.2,
      bars: [["1-----------", "2-----------", "2-----1-----", "1-----------"]],
    },
    {
      kind: "notes",
      voice: "reed",
      heat: [5, 5],
      low: 62,
      level: -15,
      echo: 0.25,
      play: [0, 1, 1],
      bars: [
        ["2--1--2--3--", "2-----------", "3--2--1--2--", "1-----------"],
        ["1-----2--3--", "3-----2-----", "1-----2--1--", "2-----------"],
      ],
    },
    {
      kind: "drum",
      voice: "wood",
      heat: [1, 5],
      level: -21,
      pan: 0.3,
      bars: [["x..o..x.o..."], ["x.o..ox....o"]],
    },
    { kind: "drum", voice: "tom", heat: [2, 3], level: -13, bars: [["x.....o..x.."]] },
    { kind: "drum", voice: "taiko", heat: [4, 5], level: -11, bars: [["X..x..X.xx.."], ["X..x.xX..x.x"]] },
    { kind: "drum", voice: "shaker", heat: [2, 5], level: -23, pan: -0.4, bars: [["x.ox.ox.ox.o"]] },
  ],
};

const HEAVEN: Song = {
  root: 69, // A
  mode: "lydian",
  bpm: 112,
  beats: 3,
  div: 4,
  trim: 0.8,
  phrases: ["1 2 1 2", "6 3 2 1", "1 5 6 2", "3 6 2 5"],
  form: [0, 1, 0, 2, 3, 1],
  final: { bpm: 132, phrases: ["6 2 6 3", "1 2 3 6", "6 1 2 3"], form: [0, 1, 0, 2] },
  parts: [
    { kind: "chord", voice: "choir", heat: [0, 5], low: 57, level: -17, echo: 0.3, bars: [["x-----------"]] },
    { kind: "bass", voice: "bass", heat: [0, 1], low: 41, level: -13, bars: [["0-----------"]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [2, 5],
      low: 41,
      level: -12,
      bars: [["0---2---3---"], ["0---3---2---"]],
    },
    {
      kind: "notes",
      voice: "harp",
      heat: [0, 3],
      low: 60,
      level: -16,
      pan: -0.35,
      echo: 0.35,
      bars: [["0.1.2.3.4.3."], ["0.2.1.3.2.4."], ["4.3.2.1.2.3."]],
    },
    {
      kind: "notes",
      voice: "glass",
      heat: [0, 4],
      low: 76,
      level: -18,
      pan: 0.3,
      echo: 0.5,
      play: [1, 0, 1, 1, 0],
      bars: [
        ["2-------1---", "2-----------", "3-------2---", "1-----------"],
        ["1---2---3---", "2-----------", "1---2---1---", "2-----------"],
        ["3-------b---", "2-------1---", "2-----------", "............"],
      ],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [2, 5],
      low: 65,
      level: -17,
      pan: 0.15,
      echo: 0.2,
      play: [1, 1, 0],
      bars: [
        ["1-----------", "2-------1---", "2-----------", "3-------2---"],
        ["2-------3---", "2-----------", "1-------2---", "1-----------"],
      ],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [4, 5],
      low: 57,
      level: -18,
      pan: -0.3,
      bars: [["0.1.2.1.2.1."], ["2.1.0.1.2.3."]],
    },
    {
      kind: "notes",
      voice: "brass",
      heat: [5, 5],
      low: 60,
      level: -15,
      echo: 0.2,
      play: [0, 1, 1],
      bars: [
        ["1-------2---", "3-----------", "2-------1---", "2-----------"],
        ["2---1---2---", "2-----------", "3---2---1---", "1-----------"],
      ],
    },
    { kind: "drum", voice: "tom", heat: [2, 3], level: -14, bars: [["x.......o..."], ["x...o......."]] },
    { kind: "drum", voice: "taiko", heat: [4, 5], level: -11, bars: [["X.....x.x..."], ["X...x...x.x."]] },
    { kind: "drum", voice: "snare", heat: [4, 5], level: -22, bars: [["....x...x..."], ["....x...x.oo"]] },
    { kind: "drum", voice: "hat", heat: [3, 5], level: -26, pan: 0.4, bars: [["o...x...x.o."]] },
  ],
};

/** The burned royal city, retaken from the usurper (stage five): a broken march, snares and brass. */
const CITADEL: Song = {
  root: 63, // E flat: far from the others' keys
  mode: "minor",
  bpm: 92,
  beats: 4,
  div: 4,
  trim: 1.6,
  phrases: ["1 5M 1 4", "6 3 4 5M", "1 7 6 5M", "4 1 5s 5M"],
  form: [0, 1, 0, 2, 3, 1],
  final: { bpm: 112, phrases: ["1 6 4 5M", "1 7 6 5M", "6 3 7 1"], form: [0, 1, 0, 2] },
  parts: [
    { kind: "chord", voice: "strings", heat: [0, 5], low: 51, level: -19, echo: 0.15, bars: [[HOLD]] },
    { kind: "bass", voice: "bass", heat: [0, 1], low: 36, level: -11, bars: [["0-------2-------"]] },
    { kind: "bass", voice: "bass", heat: [2, 3], low: 36, level: -10, bars: [["0---2---0---2---"]] },
    { kind: "bass", voice: "bass", heat: [4, 5], low: 36, level: -10, bars: [["0-0.2-2.0-0.2-3-"]] },
    {
      kind: "notes",
      voice: "brass",
      heat: [0, 5],
      low: 58,
      level: -16,
      pan: 0.1,
      echo: 0.35,
      play: [1, 0, 1, 1, 0],
      bars: [
        ["0-----0-1---2---", "2-------1-------", "2-----2-3---2---", "1---------------"],
        ["2-------1---2---", "1---------------", "0-----1-2-------", "1---------------"],
        ["3-----2-1-------", "2-------........", "2-----1-0-------", "1---------------"],
      ],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [1, 3],
      low: 60,
      level: -20,
      pan: -0.35,
      bars: [["0...1...2...1..."], ["2...1...0...1..."]],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [4, 5],
      low: 60,
      level: -18,
      pan: -0.35,
      bars: [["0.001.112.221.11"], ["2.221.110.001.11"]],
    },
    {
      kind: "notes",
      voice: "choir",
      heat: [3, 5],
      low: 63,
      level: -17,
      echo: 0.3,
      play: [1, 1, 0],
      bars: [["1---------------", "2---------------", "2---------------", "1-------2-------"]],
    },
    {
      kind: "drum",
      voice: "snare",
      heat: [0, 1],
      level: -26,
      bars: [["o.......o..ooo.."], ["o.......o......."]],
    },
    {
      kind: "drum",
      voice: "snare",
      heat: [2, 5],
      level: -20,
      bars: [["x..ox.o.x..ox.oo"], ["x..ox.o.x.oox..."]],
    },
    {
      kind: "drum",
      voice: "kick",
      heat: [2, 5],
      level: -11,
      bars: [["X.......x......."], ["X.......x.....o."]],
    },
    { kind: "drum", voice: "taiko", heat: [4, 5], level: -12, bars: [["X.....x...x.x..."]] },
  ],
};

/**
 * 千年古森 (after the war for the throne): three beats and two, like somebody walking round an old tree.
 * A harp that never stops, a flute in the crowns; drums from the roots once the crowd is there.
 */
const FOREST: Song = {
  root: 57, // A, with the seventh of the old modes
  mode: "mixolydian",
  bpm: 126,
  beats: 5,
  div: 2,
  trim: 0,
  phrases: ["1 7 4 1", "6 4 7 1", "1 5 4 7", "2 4 6 7"],
  form: [0, 1, 0, 2, 3, 1],
  final: { bpm: 148, phrases: ["6 4 1 7", "6 2 4 5", "2 4 7 1"], form: [0, 1, 0, 2] },
  parts: [
    {
      kind: "chord",
      voice: "strings",
      heat: [0, 5],
      low: 52,
      level: -20,
      echo: 0.25,
      bars: [["x---------"]],
    },
    {
      kind: "bass",
      voice: "bass",
      heat: [0, 1],
      low: 38,
      level: -12,
      bars: [["0-----2---"], ["0-----0-2-"]],
    },
    { kind: "bass", voice: "bass", heat: [2, 3], low: 38, level: -10, bars: [["0-.0..2-0."]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [4, 5],
      low: 38,
      level: -10,
      bars: [["0-00.02-20"], ["0-00.02-32"]],
    },
    {
      kind: "notes",
      voice: "harp",
      heat: [0, 5],
      low: 57,
      level: -13,
      pan: -0.3,
      echo: 0.3,
      bars: [["0.1.2.3.2."], ["0.2.1.3.1."], ["0.1.3.2.1."], ["0.12..3.21"]],
    },
    {
      kind: "notes",
      voice: "glass",
      heat: [1, 4],
      low: 69,
      level: -21,
      pan: 0.35,
      echo: 0.45,
      play: [1, 0, 1],
      bars: [["...2...3.."], [".1...2...."], ["....3..2.."]],
    },
    {
      kind: "notes",
      voice: "flute",
      heat: [0, 4],
      low: 69,
      level: -15,
      pan: 0.15,
      echo: 0.45,
      play: [0, 1, 1, 0, 1, 1, 0],
      bars: [
        ["2-----3-4-", "3-------2-", "2---b-1-2-", "1---------"],
        ["4---3-2---", "3-----2-1-", "2---1-2-3-", "2---------"],
        ["......1-2-", "3-----2-1-", "2---c-3---", "4---------"],
      ],
    },
    {
      kind: "notes",
      voice: "choir",
      heat: [3, 5],
      low: 60,
      level: -19,
      echo: 0.3,
      play: [1, 1, 0],
      bars: [["1---------", "2---------", "2---------", "1-----2---"]],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [4, 5],
      low: 60,
      level: -19,
      pan: -0.35,
      bars: [["0.012.1221"], ["2.210.0112"]],
    },
    {
      kind: "notes",
      voice: "reed",
      heat: [5, 5],
      low: 64,
      level: -15,
      echo: 0.25,
      play: [0, 1, 1],
      bars: [
        ["2-----3---", "2---1-----", "3-----4-3-", "2---------"],
        ["4---3-2-3-", "2---------", "1-----2-3-", "2---------"],
      ],
    },
    {
      kind: "drum",
      voice: "wood",
      heat: [1, 5],
      level: -22,
      pan: 0.3,
      bars: [["x..o..x.o."], ["x.o...x..o"]],
    },
    { kind: "drum", voice: "tom", heat: [2, 3], level: -13, bars: [["x.....x..."], ["x..o..x.o."]] },
    { kind: "drum", voice: "taiko", heat: [4, 5], level: -11, bars: [["X..x..X.x."], ["X.xx..X.xx"]] },
    { kind: "drum", voice: "shaker", heat: [2, 5], level: -24, pan: -0.4, bars: [["x.o.x.x.o."]] },
  ],
};

/**
 * 霜嶺雪原 (beyond the forest): a long march through deep snow, three and three and then two by two. Wide and
 * bright, but it never quite comes home. Ice in glass and bells, the dwarves' picks on an anvil; the horns
 * of the mountain only for the last of them.
 */
const FROST: Song = {
  root: 58, // B flat, and most of the time its minor
  mode: "major",
  bpm: 138,
  beats: 6,
  div: 2,
  trim: 1.8,
  phrases: ["6 3 4 1", "6 3 2 3", "4 1 2 6", "2 4 3 5s"],
  form: [0, 1, 0, 2, 3, 1],
  final: { bpm: 160, phrases: ["6 4 2 3M", "6 3 4 3M", "4 1 2 3M"], form: [0, 1, 0, 2] },
  parts: [
    {
      kind: "chord",
      voice: "strings",
      heat: [0, 5],
      low: 50,
      level: -20,
      echo: 0.3,
      bars: [["x-----------"]],
    },
    {
      kind: "bass",
      voice: "bass",
      heat: [0, 1],
      low: 34,
      level: -11,
      bars: [["0-----------"], ["0-----2-----"]],
    },
    {
      kind: "bass",
      voice: "bass",
      heat: [2, 3],
      low: 34,
      level: -10,
      bars: [["0--0--0-2-0-"], ["0--0--0-2-3-"]],
    },
    {
      kind: "bass",
      voice: "bass",
      heat: [4, 5],
      low: 34,
      level: -9,
      bars: [["0.00.00.2.0."], ["0.00.00.2.3."]],
    },
    {
      kind: "notes",
      voice: "glass",
      heat: [0, 5],
      low: 69,
      level: -19,
      pan: 0.35,
      echo: 0.5,
      bars: [["0..2..1.3.2."], ["1..3..2.1.0."], ["0..1..2.3.4."]],
    },
    {
      kind: "notes",
      voice: "bell",
      heat: [0, 3],
      low: 64,
      level: -18,
      pan: -0.3,
      echo: 0.5,
      play: [1, 0, 1, 1, 0],
      bars: [
        ["4-----------", "......3-----", "2-----------", "......3-----"],
        ["3-----------", "......2-----", "1-----2-----", "3-----------"],
      ],
    },
    {
      kind: "notes",
      voice: "choir",
      heat: [1, 4],
      low: 62,
      level: -17,
      echo: 0.35,
      play: [0, 1, 1, 0, 1, 1],
      bars: [
        ["1-----2-3---", "2---------1-", "3-----2-b---", "1-----------"],
        ["2--3--4-----", "3-----2-----", "1--2--3---2-", "2-----------"],
        ["......2-3---", "4-----3-2---", "3-----------", "2-----------"],
      ],
    },
    {
      kind: "notes",
      voice: "harp",
      heat: [2, 4],
      low: 58,
      level: -16,
      pan: -0.4,
      echo: 0.25,
      bars: [["0..1..2.1.0."], ["2..1..0.1.2."]],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [4, 5],
      low: 58,
      level: -17,
      pan: -0.35,
      bars: [["0.12.12.3.2."], ["3.21.21.0.1."]],
    },
    {
      kind: "notes",
      voice: "brass",
      heat: [5, 5],
      low: 55,
      level: -13,
      echo: 0.25,
      play: [0, 1, 1],
      bars: [
        ["2-----3-4---", "3-----------", "2--1--2-3---", "2-----------"],
        ["4--3--2-----", "3-----2-1---", "2-----3-4---", "3-----------"],
      ],
    },
    {
      kind: "drum",
      voice: "shaker",
      heat: [1, 5],
      level: -24,
      pan: -0.4,
      bars: [["x.ox.ox.x.o."]],
    },
    {
      kind: "drum",
      voice: "anvil",
      heat: [2, 5],
      level: -25,
      pan: 0.3,
      bars: [["......x....."], ["...x....x..."], ["......x...o."]],
    },
    { kind: "drum", voice: "tom", heat: [2, 3], level: -13, bars: [["x..o..x...o."], ["x..x..x.o.o."]] },
    { kind: "drum", voice: "taiko", heat: [4, 5], level: -9, bars: [["X..x..X.x.x."], ["X..X..X.x.xx"]] },
  ],
};

/** A phrase from its last note to its first: every note as long as it was, and on the bar it was on. */
const backwards = (phrase: readonly string[]): string[] =>
  phrase.toReversed().map((bar) =>
    bar
      .match(/[^-]-*/g)!
      .toReversed()
      .join(""),
  );

const HERE = ["2---3-2---1---", "1---2-3-----2-", "3---2-1---2---", "1-----2-1-----"];
const THERE = ["3-2-3---4---3-", "2---3-4---3---", "3-2-1---2---3-", "2-----3-2-----"];

/**
 * 鏡中擂台 (the ring): a piece that is its own reflection. Seven beats, two and three and two, so that every
 * bar reads the same from either end; each phrase is followed by itself backwards, chords and all, and what
 * the harp climbs the glass comes down. In the last bout the tune and its reflection play at once.
 */
const ARENA: Song = {
  root: 60, // C
  mode: "dorian",
  bpm: 146,
  beats: 7,
  div: 2,
  trim: 1.2,
  phrases: ["1 7 4 5", "5 4 7 1", "1 3 7 4", "4 7 3 1"],
  form: [0, 1, 2, 3],
  final: { bpm: 170, phrases: ["1 3 4 5M", "5M 4 3 1", "1 7 3 5M", "5M 3 7 1"], form: [0, 1, 2, 3] },
  parts: [
    {
      kind: "chord",
      voice: "strings",
      heat: [0, 5],
      low: 53,
      level: -20,
      echo: 0.3,
      bars: [["x-------------"]],
    },
    { kind: "bass", voice: "bass", heat: [0, 1], low: 36, level: -11, bars: [["0---2-----2---"]] },
    { kind: "bass", voice: "bass", heat: [2, 3], low: 36, level: -10, bars: [["0-0-2-0-0-2-0-"]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [4, 5],
      low: 36,
      level: -9,
      bars: [["00..2.0.0.2..0"], ["0.0.2.000.2.0."]],
    },
    {
      kind: "notes",
      voice: "harp",
      heat: [0, 3],
      low: 55,
      level: -20,
      pan: -0.4,
      echo: 0.3,
      bars: [["0.1.2.3.3.2.1."]],
    },
    {
      kind: "notes",
      voice: "glass",
      heat: [0, 5],
      low: 67,
      level: -24,
      pan: 0.4,
      echo: 0.5,
      bars: [["3.2.1.0.0.1.2."]],
    },
    {
      kind: "notes",
      voice: "flute",
      heat: [0, 3],
      low: 67,
      level: -22,
      echo: 0.4,
      bars: [HERE, backwards(HERE), THERE, backwards(THERE)],
    },
    {
      kind: "notes",
      voice: "strings",
      heat: [4, 5],
      low: 60,
      level: -14,
      pan: -0.35,
      bars: [["0.121.232.121."], ["3.212.101.212."]],
    },
    {
      kind: "notes",
      voice: "brass",
      heat: [4, 5],
      low: 58,
      level: -10,
      pan: -0.1,
      echo: 0.25,
      bars: [HERE, backwards(HERE), THERE, backwards(THERE)],
    },
    {
      kind: "notes",
      voice: "bell",
      heat: [5, 5],
      low: 70,
      level: -17,
      pan: 0.25,
      echo: 0.5,
      bars: [backwards(HERE), HERE, backwards(THERE), THERE],
    },
    { kind: "drum", voice: "taiko", heat: [0, 1], level: -15, bars: [["x...o.....o..."]] },
    { kind: "drum", voice: "tom", heat: [2, 3], level: -13, bars: [["x...x.o.o.x..."]] },
    {
      kind: "drum",
      voice: "taiko",
      heat: [4, 5],
      level: -10,
      bars: [["Xx..X.x.x.X..x"], ["X.xxX.....Xxx."]],
    },
    { kind: "drum", voice: "wood", heat: [1, 5], level: -22, pan: 0.3, bars: [["..x...x.x...x."]] },
    { kind: "drum", voice: "hat", heat: [4, 5], level: -26, pan: 0.4, bars: [["x.o.x.o.o.x.o."]] },
    // The onlookers beat time.
    { kind: "drum", voice: "snare", heat: [4, 5], level: -22, pan: -0.2, bars: [["....x.....x..."]] },
  ],
};

const CAMP: Song = {
  root: 67, // G
  mode: "mixolydian",
  bpm: 76,
  beats: 4,
  div: 4,
  trim: 1,
  phrases: ["1 7 4 1", "6 4 1 5", "4 1 7 1", "6 5 4 4"],
  form: [0, 1, 0, 2, 3, 0, 1, 2],
  parts: [
    { kind: "chord", voice: "strings", heat: [0, 5], low: 55, level: -20, echo: 0.2, bars: [[HOLD]] },
    {
      kind: "bass",
      voice: "bass",
      heat: [0, 5],
      low: 38,
      level: -13,
      bars: [["0-------2-------"], ["0-----------2---"]],
    },
    {
      kind: "notes",
      voice: "harp",
      heat: [0, 5],
      low: 57,
      level: -13,
      pan: -0.3,
      echo: 0.3,
      bars: [["0.1.2.3.2...1..."], ["0...2.1.3...2..."], ["0.2.3.2.1.2.1..."]],
    },
    {
      kind: "notes",
      voice: "flute",
      heat: [0, 5],
      low: 69,
      level: -15,
      pan: 0.2,
      echo: 0.45,
      play: [0, 1, 1, 0, 1],
      bars: [
        ["1-------2-----b-", "2-------1-------", "3-------2---1---", "2---------------"],
        ["2-----3-2---1---", "1---------------", "2-----3-4-------", "3---------------"],
        ["3-----2-1-------", "2---------------", "1-----2-1-------", "1---------------"],
      ],
    },
  ],
};

/** What a song is called in here: where it is played, or whose it is. (鼓陣 has none: the hero drums himself.) */
export type SongId =
  | StageId
  | HeroId
  | Exclude<RiftId, "drums">
  | "arena"
  | "throne"
  | "tower"
  | "sand"
  | "raid"
  | "fate"
  | "den"
  | "camp";

export const SONGS: Readonly<Record<SongId, Song>> = {
  graveyard: GRAVEYARD,
  abyss: ABYSS,
  swamp: SWAMP,
  heaven: HEAVEN,
  citadel: CITADEL,
  forest: FOREST,
  frost: FROST,
  arena: ARENA,
  camp: CAMP,
  throne: THRONE_SONG,
  tower: TOWER_SONG,
  sand: SAND_SONG,
  raid: RAID_SONG,
  fate: FATE_SONG,
  den: DEN_SONG,
  ...WORLD_SONGS,
  ...HERO_SONGS,
};
export const SONG_IDS = Object.keys(SONGS) as SongId[];

/** The song of a place; one without an entry borrows the graveyard's. */
export function songFor(id: string): Song {
  return Object.hasOwn(SONGS, id) ? SONGS[id as keyof typeof SONGS] : SONGS.graveyard;
}

/** How a run ends: played in the battlefield's own key (audio/music/Music.ts fills in the root). */
export type Ending = Omit<Song, "root">;

export const VICTORY: Ending = {
  tail: 8,
  mode: "major",
  bpm: 100,
  beats: 4,
  div: 4,
  trim: 0,
  phrases: ["1 4 5 1", "6 4 5s 1", "4 1 5 1"],
  form: [0, 1, 2],
  parts: [
    { kind: "chord", voice: "strings", heat: [0, 1], low: 55, level: -18, echo: 0.25, bars: [[HOLD]] },
    { kind: "bass", voice: "bass", heat: [0, 1], low: 36, level: -12, bars: [["0-------2-------"]] },
    {
      kind: "notes",
      voice: "harp",
      heat: [0, 1],
      low: 60,
      level: -17,
      pan: -0.3,
      echo: 0.3,
      bars: [["0.1.2.3.4.3.2.1."]],
    },
    {
      kind: "notes",
      voice: "brass",
      heat: [1, 1],
      low: 60,
      level: -13,
      echo: 0.25,
      bars: [
        ["0---0-1-2-------", "2-----3-4-------", "3---3-2-3-------", "4---------------"],
        ["4-----3-2-------", "3-----4-3-------", "2---2-3-2-------", "3---------------"],
      ],
    },
    { kind: "drum", voice: "taiko", heat: [1, 1], level: -12, bars: [["X.......x...x.x."]] },
    {
      kind: "drum",
      voice: "crash",
      heat: [1, 1],
      level: -20,
      bars: [["x...............", "................"]],
    },
  ],
};

export const DEFEAT: Ending = {
  tail: 8,
  mode: "minor",
  bpm: 66,
  beats: 4,
  div: 4,
  trim: 0,
  phrases: ["1 6 4 1", "4 1 6 5s", "6 4 1 1"],
  form: [0, 1, 2],
  parts: [
    { kind: "chord", voice: "strings", heat: [0, 1], low: 50, level: -15, echo: 0.3, bars: [[HOLD]] },
    { kind: "bass", voice: "bass", heat: [0, 1], low: 36, level: -13, bars: [["0---------------"]] },
    {
      kind: "notes",
      voice: "bell",
      heat: [1, 1],
      low: 65,
      level: -13,
      echo: 0.5,
      bars: [
        ["4-------3-------", "2-------1-------", "2-------1-------", "0---------------"],
        ["3-------2-------", "1---------------", "2-------1-------", "1---------------"],
      ],
    },
  ],
};
