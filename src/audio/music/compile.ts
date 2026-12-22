import type { Harmony, ModeId, Part, Song } from "../../content/music";

/** Turns the score's text notation (content/music.ts) into tables the sequencer only looks up. */

export const BARS_PER_PHRASE = 4;

/** Semitones of each scale degree above the key's root. */
export const SCALES: Readonly<Record<ModeId, readonly number[]>> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};

export interface Chord {
  /** The text it was written as, unique within a song. */
  name: string;
  /** Pitch classes (0–11): root, third (or fourth), fifth. */
  tones: readonly [number, number, number];
}

/** One start in a bar. `tone` −1 strikes the whole chord; drums use only `accent`. */
export interface Start {
  tone: number;
  /** The scale note just above the chord tone instead of the tone itself. */
  passing: boolean;
  /** Length in steps. */
  length: number;
  /** Loudness factor. */
  accent: number;
}

export interface CompiledPart {
  part: Part;
  /** variant → bar → step. */
  bars: readonly (readonly (readonly (Start | null)[])[])[];
  /** Chord name → MIDI notes of tones 0–8, then of the passing notes above them. */
  pitches: ReadonlyMap<string, readonly number[]>;
}

export interface CompiledHarmony {
  /** Seconds per step. */
  step: number;
  phrases: readonly (readonly Chord[])[];
  form: readonly number[];
}

export interface CompiledSong {
  song: Song;
  stepsPerBar: number;
  main: CompiledHarmony;
  final?: CompiledHarmony;
  parts: readonly CompiledPart[];
}

/** Chord tones a line can name (`0`–`8`). */
const TONES = 9;
const mod12 = (n: number): number => ((n % 12) + 12) % 12;
export const midiToHz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

export function parseChord(text: string, root: number, mode: ModeId): Chord {
  const m = /^([1-7])([Ms]?)$/.exec(text);
  if (!m) throw new Error(`music: bad chord "${text}"`);
  const degree = Number(m[1]) - 1;
  const scale = SCALES[mode];
  const at = (steps: number): number =>
    scale[(degree + steps) % 7] + 12 * Math.floor((degree + steps) / 7) - scale[degree];
  const third = m[2] === "M" ? 4 : m[2] === "s" ? 5 : at(2);
  const base = root + scale[degree];
  return { name: text, tones: [mod12(base), mod12(base + third), mod12(base + at(4))] };
}

/** One bar of a part, step by step. */
export function parseBar(text: string, kind: Part["kind"], steps: number): (Start | null)[] {
  if (text.length !== steps) throw new Error(`music: "${text}" is not ${steps} steps long`);
  const out: (Start | null)[] = [];
  let last: Start | null = null;
  for (let i = 0; i < steps; i++) {
    const c = text[i];
    let start: Start | null = null;
    if (c === "-") {
      if (!last) throw new Error(`music: "${text}" holds nothing at step ${i}`);
      last.length++;
    } else if (c === ".") last = null;
    else if (kind === "drum" && "Xxo".includes(c)) {
      start = { tone: 0, passing: false, length: 1, accent: c === "X" ? 1.25 : c === "x" ? 0.9 : 0.55 };
    } else if (kind === "chord" && c === "x") start = { tone: -1, passing: false, length: 1, accent: 1 };
    else if ((kind === "notes" || kind === "bass") && /[0-8]/.test(c)) {
      start = { tone: Number(c), passing: false, length: 1, accent: 1 };
    } else if (kind === "notes" && /[a-i]/.test(c)) {
      start = { tone: c.charCodeAt(0) - 97, passing: true, length: 1, accent: 0.85 };
    } else throw new Error(`music: "${c}" in "${text}" means nothing to a ${kind} part`);
    if (start) last = start;
    out.push(start);
  }
  return out;
}

function pitchesOf(part: Part, chord: Chord, root: number, mode: ModeId): number[] {
  const low = part.low ?? 48;
  const tones: number[] = [];
  if (part.kind === "bass") {
    const base = low + mod12(chord.tones[0] - low);
    for (let k = 0; k < TONES; k++) {
      tones.push(base + mod12(chord.tones[k % 3] - chord.tones[0]) + 12 * Math.floor(k / 3));
    }
  } else {
    for (let midi = low; tones.length < TONES; midi++)
      if (chord.tones.includes(mod12(midi))) tones.push(midi);
  }
  const scale = new Set(SCALES[mode].map((s) => mod12(root + s)));
  const passing = tones.map((tone) => {
    let midi = tone + 1;
    while (!scale.has(mod12(midi))) midi++;
    return midi;
  });
  return [...tones, ...passing];
}

export function compileSong(song: Song): CompiledSong {
  const { root, mode, div } = song;
  const stepsPerBar = song.beats * div;
  const chords = new Map<string, Chord>();
  const harmony = (h: Harmony): CompiledHarmony => ({
    step: 60 / h.bpm / div,
    form: h.form,
    phrases: h.phrases.map((phrase) => {
      const bars = phrase.split(" ").map((text) => {
        let chord = chords.get(text);
        if (!chord) chords.set(text, (chord = parseChord(text, root, mode)));
        return chord;
      });
      if (bars.length !== BARS_PER_PHRASE) throw new Error(`music: "${phrase}" is not four bars`);
      return bars;
    }),
  });
  const main = harmony(song);
  const final = song.final && harmony(song.final);
  const parts = song.parts.map((part): CompiledPart => {
    const pitches = new Map<string, number[]>();
    if (part.kind !== "drum") {
      for (const c of chords.values()) pitches.set(c.name, pitchesOf(part, c, root, mode));
    }
    return {
      part,
      pitches,
      bars: part.bars.map((variant) => variant.map((bar) => parseBar(bar, part.kind, stepsPerBar))),
    };
  });
  return { song, stepsPerBar, main, final, parts };
}

/** The MIDI note a start names over a chord. */
export function pitchOf(part: CompiledPart, chord: Chord, tone: number, passing = false): number {
  return part.pitches.get(chord.name)![tone + (passing ? TONES : 0)];
}
