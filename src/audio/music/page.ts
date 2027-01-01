import type { DrumId, VoiceId } from "../../content/music";
import { BARS_PER_PHRASE } from "./compile";
import { strikes, type Reading } from "./Sequencer";

/** A note as it stands on a page of the score. */
export interface Mark {
  voice: VoiceId | DrumId;
  kind: "chord" | "bass" | "notes" | "drum";
  /** Its pitch (0: a drum). */
  midi: number;
  /** When it starts and how long it lasts, in steps of the page. */
  at: number;
  length: number;
}

/** Four bars of a song: what the whole band plays in them. */
export interface Page {
  steps: number;
  marks: readonly Mark[];
}

const stepsOf = ({ song }: Omit<Reading, "at">): number => BARS_PER_PHRASE * song.stepsPerBar;

/** Which page is being read, and how far down it one is (in steps). */
export function pageAt(reading: Reading): { no: number; step: number } {
  const steps = stepsOf(reading);
  const no = Math.floor(reading.at / steps);
  return { no, step: reading.at - no * steps };
}

/** Page `no` of the section being read, as it is played this hot. */
export function pageOf(reading: Omit<Reading, "at">, no: number): Page {
  const { parts, stepsPerBar } = reading.song;
  const steps = stepsOf(reading);
  const marks: Mark[] = [];
  for (let at = 0; at < steps; at++)
    strikes(
      reading,
      no * BARS_PER_PHRASE + Math.floor(at / stepsPerBar),
      at % stepsPerBar,
      (k, { length }, midis) => {
        const { voice, kind } = parts[k].part;
        for (const midi of midis) marks.push({ voice, kind, midi, at, length });
      },
    );
  return { steps, marks };
}
