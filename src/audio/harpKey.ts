import { songFor, type ModeId } from "../content/music";

/**
 * The harpist's strings are tuned to the song of the battlefield: 宮商角徵羽 of its key, and 宮 once more above.
 * (Semitones above the root; the five notes of a minor key are those of its relative major.)
 */
const BRIGHT = [0, 2, 4, 7, 9, 12];
const DARK = [0, 3, 5, 7, 10, 12];
const MODES: Record<ModeId, readonly number[]> = {
  major: BRIGHT,
  lydian: BRIGHT,
  mixolydian: BRIGHT,
  minor: DARK,
  dorian: DARK,
  phrygian: DARK,
};
/** The recipes in sounds.ts play an A (MIDI 69). */
const RECIPE = 69;

let tuned = "";
let notes: readonly number[] = BRIGHT;

/** Tune the harp to the song of battlefield `id`. */
export function tuneHarp(id: string): void {
  if (id === tuned) return;
  tuned = id;
  const { root, mode } = songFor(id);
  // The root next to the recipe's note, above it or below.
  const from = ((((root - RECIPE + 6) % 12) + 12) % 12) - 6;
  notes = MODES[mode].map((step) => from + step);
}

/** How many semitones above the recipe's note string `k` sounds. */
export function harpNote(k: number): number {
  return notes[k % notes.length];
}
