import type { HeroId } from "../heroes";
import type { Harmony, ModeId, Part, Song, VoiceId } from "../music";

/**
 * A theme for every hero: played while one looks at them before setting out, and its first line comes back when
 * they have won (it is written in chord tones, so it fits the chords of the fanfare, too).
 */
interface Theme extends Harmony {
  root: number;
  mode: ModeId;
  /** Who plays the tune, from which note on, and how loud. */
  voice: VoiceId;
  low: number;
  level: number;
  /** Two lines of four bars. */
  tune: readonly [readonly string[], readonly string[]];
  /** What goes along with it. */
  along: keyof typeof ALONG;
  trim: number;
}

const HOLD = "x---------------";
const chord = (voice: VoiceId, low: number, level: number, bar: string): Part => ({
  kind: "chord",
  voice,
  heat: [0, 5],
  low,
  level,
  echo: 0.2,
  bars: [[bar]],
});
const bass = (bar: string, voice: VoiceId = "bass", level = -13): Part => ({
  kind: "bass",
  voice,
  heat: [0, 5],
  low: 36,
  level,
  bars: [[bar]],
});
const drum = (
  voice: "taiko" | "snare" | "shaker" | "anvil" | "wood" | "kick",
  level: number,
  bar: string,
): Part => ({
  kind: "drum",
  voice,
  heat: [0, 5],
  level,
  pan: 0.15,
  bars: [[bar]],
});

const ALONG = {
  march: [
    chord("strings", 55, -21, "x---....x---...."),
    bass("0---2---0---2---"),
    drum("snare", -25, "x..ox.oox..ox.oo"),
    drum("taiko", -15, "x.......x......."),
  ],
  hymn: [chord("organ", 50, -19, HOLD), bass("0-------2-------"), chord("choir", 62, -25, HOLD)],
  dance: [
    chord("lute", 55, -21, "..x...x...x...x."),
    bass("0---..2-0---..2-"),
    drum("shaker", -25, "x.o.x.o.x.o.x.oo"),
  ],
  water: [chord("choir", 53, -23, HOLD), bass("0---------------", "bass", -15)],
  forge: [
    chord("brass", 50, -22, "x-......x-......"),
    bass("0---0---2---0---", "growl", -15),
    drum("anvil", -27, "....x.......x..."),
    drum("taiko", -13, "x.......x......."),
  ],
  night: [
    chord("organ", 48, -19, HOLD),
    bass("0-------....0---", "bass", -14),
    drum("wood", -26, "........o......."),
  ],
} as const;

const THEMES: Readonly<Record<HeroId, Theme>> = {
  commander: {
    root: 62,
    mode: "major",
    bpm: 104,
    phrases: ["1 4 1 5", "6 4 5s 1"],
    form: [0, 1],
    voice: "brass",
    low: 57,
    level: -15,
    tune: [
      ["0---0-1-2---3---", "4-------3---2---", "3---3-4-3---2---", "3---------------"],
      ["4---4-3-2---3---", "2-------3-------", "4---3---2---1---", "2---------------"],
    ],
    along: "march",
    trim: 1.8,
  },
  paladin: {
    root: 65,
    mode: "major",
    bpm: 76,
    phrases: ["1 5 6 4", "1 4 5s 1"],
    form: [0, 1],
    voice: "bell",
    low: 65,
    level: -13,
    tune: [
      ["2-------3-------", "4-------3-------", "2-------3-------", "2---------------"],
      ["4-------3---2---", "3-------2-------", "1-------2-------", "1---------------"],
    ],
    along: "hymn",
    trim: 0.9,
  },
  blademaster: {
    root: 64,
    mode: "minor",
    bpm: 138,
    phrases: ["1 1 7 1", "6 7 1 1"],
    form: [0, 1],
    voice: "lute",
    low: 64,
    level: -12,
    tune: [
      ["0.1.2.3.4---....", "3.2.1.0.2---....", "2.3.4.3.2.1.2---", "3---------------"],
      ["4.4.3.4.2---....", "3.3.2.3.1---....", "2.1.2.3.4.3.2.1.", "2---------------"],
    ],
    along: "dance",
    trim: 3.3,
  },
  thane: {
    root: 55,
    mode: "dorian",
    bpm: 88,
    phrases: ["1 4 1 7", "3 4 1 1"],
    form: [0, 1],
    voice: "brass",
    low: 50,
    level: -15,
    tune: [
      ["0---0---2-------", "1---1---3-------", "2---2---4---3---", "3---------------"],
      ["4---4---3---2---", "3---3---2-------", "1---1---2---1---", "0---------------"],
    ],
    along: "forge",
    trim: 4.7,
  },
  banner: {
    root: 67,
    mode: "mixolydian",
    bpm: 116,
    phrases: ["1 7 4 1", "1 4 7 1"],
    form: [0, 1],
    voice: "reed",
    low: 62,
    level: -16,
    tune: [
      ["0-0-2---2-2-4---", "3-3-2---1-------", "2-2-3---4---2---", "3---------------"],
      ["4-4-3-2-3---4---", "3-3-2-1-2---3---", "4---3---2---1---", "2---------------"],
    ],
    along: "march",
    trim: 1.1,
  },
  lich: {
    root: 61,
    mode: "minor",
    bpm: 68,
    phrases: ["1 6 4 5M", "1 4 6 5M"],
    form: [0, 1],
    voice: "glass",
    low: 68,
    level: -14,
    tune: [
      ["4-------2-------", "3-------1-------", "2-----1-2-----3-", "3---------------"],
      ["2-------4-------", "3-----2-1-------", "2-------0-------", "1---------------"],
    ],
    along: "night",
    trim: 2.5,
  },
  gambler: {
    root: 69,
    mode: "minor",
    bpm: 126,
    phrases: ["1 4 5M 1", "6 4 5M 1"],
    form: [0, 1],
    voice: "marimba",
    low: 64,
    level: -12,
    tune: [
      ["0..1..2..3..2...", "4..3..2..1..2...", "2..2..3..4..3...", "3---------------"],
      ["4..4..3..2..3...", "3..3..2..1..2...", "1..2..3..2..1...", "0---------------"],
    ],
    along: "dance",
    trim: 2.9,
  },
  sapper: {
    root: 58,
    mode: "major",
    bpm: 132,
    phrases: ["1 1 4 5", "6 4 5 1"],
    form: [0, 1],
    voice: "reed",
    low: 58,
    level: -16,
    tune: [
      ["0.0.0.2.0.0.0.2.", "1.1.1.3.1.1.1.3.", "2.2.3.3.4.4.5.5.", "3---------------"],
      ["4.4.4.2.4.4.4.2.", "3.3.3.1.3.3.3.1.", "2.2.1.1.2.2.3.3.", "3---........3.3."],
    ],
    along: "forge",
    trim: 3.9,
  },
  dancer: {
    root: 66,
    mode: "lydian",
    bpm: 108,
    phrases: ["1 2 1 5", "6 2 5 1"],
    form: [0, 1],
    voice: "flute",
    low: 66,
    level: -14,
    tune: [
      ["2-3-4-3-2---3---", "4-5-4-3-4-------", "2-3-2-1-2---3---", "3---------------"],
      ["4-3-2-3-4---2---", "3-2-1-2-3-------", "4---3---2-3-2-1-", "1---------------"],
    ],
    along: "dance",
    trim: -0.6,
  },
  harpist: {
    root: 63,
    mode: "major",
    bpm: 84,
    phrases: ["1 6 4 5", "1 3 4 1"],
    form: [0, 1],
    voice: "harp",
    low: 58,
    level: -12,
    tune: [
      ["0.1.2.3.4.5.4.3.", "1.2.3.4.5.6.5.4.", "2.3.4.5.4.3.4.5.", "6---5---4---3---"],
      ["6.5.4.3.2.3.4.5.", "5.4.3.2.1.2.3.4.", "4.3.2.1.2.3.4.3.", "3---------------"],
    ],
    along: "water",
    trim: 2,
  },
};

const tuneOf = ({ voice, low, level }: Theme): Omit<Part, "bars" | "heat"> => ({
  kind: "notes",
  voice,
  low,
  level,
  echo: 0.25,
});

function songOf(theme: Theme): Song {
  const { root, mode, bpm, phrases, form, tune, along, trim } = theme;
  return {
    root,
    mode,
    bpm,
    beats: 4,
    div: 4,
    trim,
    phrases,
    form,
    parts: [...ALONG[along], { ...tuneOf(theme), heat: [0, 5], bars: tune }],
  };
}

export const HERO_SONGS = Object.fromEntries(
  Object.entries(THEMES).map(([id, theme]) => [id, songOf(theme)]),
) as Record<HeroId, Song>;

/** The first line of a hero's theme, for the second phrase of the fanfare. */
export function heroLine(id: HeroId): Part {
  const theme = THEMES[id];
  return {
    ...tuneOf(theme),
    level: theme.level + theme.trim + 1.5,
    heat: [1, 1],
    play: [0, 1],
    bars: [theme.tune[0]],
  };
}
