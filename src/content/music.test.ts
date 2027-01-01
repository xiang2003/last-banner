import { describe, expect, it } from "vitest";
import {
  BARS_PER_PHRASE,
  SCALES,
  compileSong,
  parseBar,
  parseChord,
  pitchOf,
  type CompiledSong,
} from "../audio/music/compile";
import { trackSong } from "../audio/music/Music";
import { HERO_IDS } from "./heroes";
import { SONG_IDS, SONGS, songFor, type Song } from "./music";
import { CHAPTERS, SHEETS } from "./songs/book";
import { WORLD_SONGS } from "./songs/worlds";
import { STAGE_IDS } from "./stages";

const mod12 = (n: number): number => ((n % 12) + 12) % 12;
const ENDINGS = [
  ...[...STAGE_IDS, "arena", "throne"].flatMap((id) => [
    [`${id} victory`, trackSong("victory", id)] as const,
    [`${id} defeat`, trackSong("defeat", id)] as const,
  ]),
  ...HERO_IDS.map((id) => [`victory of the ${id}`, trackSong("victory", "graveyard", id)] as const),
];
const ALL: (readonly [string, CompiledSong])[] = [
  ...Object.entries(SONGS).map(([id, song]) => [id, compileSong(song)] as const),
  ...ENDINGS,
];

/** What is struck at each step of a bar, and how hard. */
const struck = (bar: readonly ({ tone: number; accent: number } | null)[]): string[] =>
  bar.map((s) => (s ? `${s.tone}:${s.accent}` : ""));

describe("score notation", () => {
  it("reads chords by scale degree, with a raised third and a suspended fourth", () => {
    // D minor: Dm, A minor, A major, A sus4.
    expect(parseChord("1", 62, "minor").tones).toEqual([2, 5, 9]);
    expect(parseChord("5", 62, "minor").tones).toEqual([9, 0, 4]);
    expect(parseChord("5M", 62, "minor").tones).toEqual([9, 1, 4]);
    expect(parseChord("5s", 62, "minor").tones).toEqual([9, 2, 4]);
    expect(() => parseChord("8", 62, "minor")).toThrow(/bad chord/);
  });

  it("reads notes, passing notes, holds and rests", () => {
    const bar = parseBar("0--b.2..", "notes", 8);
    expect(bar[0]).toMatchObject({ tone: 0, passing: false, length: 3 });
    expect(bar[3]).toMatchObject({ tone: 1, passing: true, length: 1 });
    expect(bar[5]).toMatchObject({ tone: 2, length: 1 });
    expect(bar.filter((s) => s !== null)).toHaveLength(3);
  });

  it("rejects a bar of the wrong length, a hold of nothing and foreign characters", () => {
    expect(() => parseBar("0...", "notes", 8)).toThrow(/8 steps/);
    expect(() => parseBar("-...", "notes", 4)).toThrow(/holds nothing/);
    expect(() => parseBar("x...", "notes", 4)).toThrow(/means nothing/);
    expect(() => parseBar("0...", "drum", 4)).toThrow(/means nothing/);
  });
});

/** What the bells of `song` play, bar by bar. */
const bells = (song: Song) =>
  song.parts
    .find(({ voice }) => voice === "bell")!
    .bars.slice(0, 2)
    .flat();
/** A note in passing, whichever: it goes up in a tune and in its reflection. */
const plain = (bar: string) => bar.replaceAll(/[a-i]/g, "~");

describe("the songs", () => {
  it("every battlefield has one of its own, and an unknown one still gets music", () => {
    for (const id of [...STAGE_IDS, "arena"]) expect(Object.hasOwn(SONGS, id)).toBe(true);
    expect(songFor("citadel")).toBe(SONGS.citadel);
    expect(songFor("nowhere")).toBe(SONGS.graveyard);
    expect(songFor("toString")).toBe(SONGS.graveyard);
  });

  it("the battlefields differ in key, scale and tempo", () => {
    const battles = [...STAGE_IDS, "arena" as const].map((id) => SONGS[id]);
    // There are only six scales.
    const scales = Object.keys(SCALES).length;
    for (const [key, least] of [
      ["root", battles.length],
      ["mode", Math.min(scales, battles.length)],
      ["bpm", battles.length],
    ] as const) {
      expect(new Set(battles.map((s) => s[key])).size).toBeGreaterThanOrEqual(least);
    }
  });

  it("the ring's is its own reflection: every bar of its drums, and its tunes over two phrases", () => {
    const { main, final, parts } = compileSong(SONGS.arena);
    for (const { part, bars } of parts) {
      if (part.kind !== "drum" && part.kind !== "bass") continue;
      // The first beat is the axis: what comes one step after it comes one step before the next.
      for (const bar of bars.flat().map(struck)) expect([bar[0], ...bar.slice(1).toReversed()]).toEqual(bar);
    }
    const tunes = parts.filter(({ part }) => part.kind === "notes" && part.bars[0].length === 4);
    expect(tunes.length).toBeGreaterThan(1);
    for (const harmony of [main, final!]) {
      for (const tune of tunes) {
        const heard = (phrase: number): string[] =>
          harmony.phrases[harmony.form[phrase]].flatMap((chord, bar) =>
            tune.bars[phrase][bar].flatMap((s) =>
              s ? [`${pitchOf(tune, chord, s.tone, s.passing)}:${s.length}`] : [],
            ),
          );
        expect(heard(1)).toEqual(heard(0).toReversed());
        expect(heard(3)).toEqual(heard(2).toReversed());
      }
    }
  });

  it.each(ALL)("%s: chords are consonant (a perfect fifth, no diminished ones)", (_, { main, final }) => {
    for (const phrase of [...main.phrases, ...(final?.phrases ?? [])]) {
      for (const { tones } of phrase) {
        expect(mod12(tones[2] - tones[0])).toBe(7);
        expect([3, 4, 5]).toContain(mod12(tones[1] - tones[0]));
      }
    }
  });

  it.each(ALL)("%s: every note is in the key or the chord, and in a sensible register", (_, compiled) => {
    const { song, main, final, parts } = compiled;
    const scale = SCALES[song.mode].map((s) => mod12(song.root + s));
    const chords = [...main.phrases, ...(final?.phrases ?? [])].flat();
    for (const p of parts) {
      if (p.part.kind === "drum") continue;
      for (const start of p.bars.flat(2)) {
        if (!start || start.tone < 0) continue;
        for (const chord of chords) {
          const midi = pitchOf(p, chord, start.tone, start.passing);
          expect(start.passing ? scale : chord.tones).toContain(mod12(midi));
          expect(midi).toBeGreaterThanOrEqual(p.part.low!);
          expect(midi).toBeLessThanOrEqual(96);
        }
      }
    }
  });

  it.each(ALL)("%s: passing notes never start a bar; variants fill a phrase", (_, { parts }) => {
    for (const { bars } of parts) {
      for (const variant of bars) {
        expect(BARS_PER_PHRASE % variant.length).toBe(0);
        for (const bar of variant) expect(bar[0]?.passing ?? false).toBe(false);
      }
    }
  });

  it.each(ALL)("%s: forms name phrases that exist, and every heat has a chord and a bass", (_, compiled) => {
    for (const h of [compiled.main, compiled.final]) {
      for (const k of h?.form ?? []) expect(h!.phrases[k]).toBeDefined();
    }
    for (const heat of compiled.song.tail ? [0, 1] : [0, 1, 2, 3, 4, 5]) {
      const kinds = compiled.parts
        .filter(({ part }) => part.heat[0] <= heat && heat <= part.heat[1])
        .map(({ part }) => part.kind);
      expect(kinds).toContain("chord");
      expect(kinds).toContain("bass");
    }
  });

  it("no two are in the same key at the same pace", () => {
    const seen = Object.values(SONGS).map(({ root, mode, bpm }) => `${root % 12} ${mode} ${bpm}`);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it.each(SONG_IDS)("%s: its tunes can be sung: no leap wider than an octave", (id) => {
    const { main, final, parts } = compileSong(SONGS[id]);
    for (const p of parts) {
      // (A tune is as long as a phrase; what is shorter is a figure of the band.)
      if (p.part.kind !== "notes" || p.part.bars[0].length !== BARS_PER_PHRASE) continue;
      for (const phrase of [...main.phrases, ...(final?.phrases ?? [])]) {
        for (const bars of p.bars) {
          const line = bars.flatMap((bar, k) =>
            bar.flatMap((s) => (s ? [pitchOf(p, phrase[k], s.tone, s.passing)] : [])),
          );
          for (let k = 1; k < line.length; k++)
            expect(Math.abs(line[k] - line[k - 1])).toBeLessThanOrEqual(12);
        }
      }
    }
  });

  it.each(Object.keys(WORLD_SONGS) as (keyof typeof WORLD_SONGS)[])(
    "%s: every star brings another voice",
    (id) => {
      const voices = [0, 1, 2, 3].map(
        (heat) => WORLD_SONGS[id].parts.filter((p) => p.heat[0] <= heat && heat <= p.heat[1]).length,
      );
      for (let k = 1; k < 4; k++) expect(voices[k]).toBeGreaterThan(voices[k - 1]);
    },
  );

  it("the king of the night hears the first battlefield's tune upside down", () => {
    const turned = bells(SONGS.graveyard).map((bar) =>
      bar.replaceAll(/\d/g, (tone) => String(4 - Number(tone))),
    );
    expect(bells(SONGS.throne).map(plain)).toEqual(turned.map(plain));
  });
});

describe("曲譜", () => {
  it("has a sheet with a name of its own for every song, in one chapter", () => {
    expect(Object.keys(SHEETS).toSorted()).toEqual(SONG_IDS.toSorted());
    expect(CHAPTERS.flatMap(({ songs }) => songs).toSorted()).toEqual(SONG_IDS.toSorted());
    const sheets = Object.values(SHEETS);
    expect(new Set(sheets.map(({ name }) => name)).size).toBe(sheets.length);
    for (const { name, note } of sheets) {
      expect(name.length).toBeLessThanOrEqual(6);
      expect(note.length).toBeLessThanOrEqual(22);
    }
  });
});
