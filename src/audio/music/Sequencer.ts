import type { Heat } from "../../content/music";
import type { Rng } from "../../util/rng";
import { BARS_PER_PHRASE, pitchOf, type CompiledHarmony, type CompiledSong, type Start } from "./compile";

/** Where the sequencer's notes go. */
export interface NoteSink {
  /** Part `index` plays `midi` (0 for a drum) at `time` for `seconds`, `velocity` around 1. */
  note(index: number, midi: number, time: number, seconds: number, velocity: number): void;
  /** The music just jumped up to a fight (an elite, a boss): mark the bar's first beat. */
  impact(time: number): void;
}

/** Where in a song one is, for whoever reads along. */
export interface Reading {
  song: CompiledSong;
  harmony: CompiledHarmony;
  heat: Heat;
  /** Steps since the section began, with a fraction. */
  at: number;
}

/**
 * Everything that starts on `step` of bar `bar` when it is this hot: part `index` strikes `midis` (a drum: [0]).
 */
export function strikes(
  { song, harmony, heat }: Omit<Reading, "at">,
  bar: number,
  step: number,
  strike: (index: number, start: Start, midis: readonly number[]) => void,
): void {
  const phrase = Math.floor(bar / BARS_PER_PHRASE);
  const barIn = bar % BARS_PER_PHRASE;
  const chord = harmony.phrases[harmony.form[phrase % harmony.form.length]][barIn];
  song.parts.forEach((compiled, k) => {
    const { part, bars } = compiled;
    if (heat < part.heat[0] || heat > part.heat[1]) return;
    if (part.play && part.play[phrase % part.play.length] === 0) return;
    const variant = bars[phrase % bars.length];
    const start = variant[barIn % variant.length][step];
    if (!start) return;
    if (part.kind === "drum") strike(k, start, DRUM);
    else if (start.tone < 0)
      strike(
        k,
        start,
        [0, 1, 2].map((n) => pitchOf(compiled, chord, n)),
      );
    else strike(k, start, [pitchOf(compiled, chord, start.tone, start.passing)]);
  });
}
const DRUM: readonly number[] = [0];

/** The same band plays harder as the fight heats up (loudness factor per heat, about −3 to +1 dB). */
const FORCE: readonly number[] = [0.71, 0.78, 0.87, 0.96, 1.04, 1.12];

/** A stall longer than this moves the music on instead of playing the missed notes in a burst. */
const LATE = 0.02;
const RESTART_IN = 0.05;

/**
 * Walks one song step by step on the audio clock. Pure bookkeeping: `advance` hands every note that
 * starts before a given time to a sink, so tests run it without Web Audio.
 *
 * `ask(heat)` never cuts in: a rise lands on the next bar, a fall waits for the end of the phrase.
 */
export class Sequencer {
  /** The heat playing now. */
  heat: Heat;
  /** Bars played since the start, or since the final boss's section began or ended. */
  bar: number;
  /** When the next step starts (audio clock). */
  time: number;
  private step = 0;
  private wanted: Heat;
  harmony: CompiledHarmony;

  constructor(
    readonly song: CompiledSong,
    start: number,
    heat: Heat,
    private readonly rng: Rng,
    /** Where in the song to begin (a phrase's first bar). */
    bar = 0,
  ) {
    this.bar = bar;
    this.time = start;
    this.heat = this.wanted = song.song.tail ? 1 : heat;
    this.harmony = this.heat === 5 && song.final ? song.final : song.main;
  }

  ask(heat: Heat): void {
    if (!this.song.song.tail) this.wanted = heat;
  }

  /** The first beat at or after `time`, on this song's grid. */
  beatAfter(time: number): number {
    const { div } = this.song.song;
    const beat = this.harmony.step * div;
    const next = this.time + ((div - (this.step % div)) % div) * this.harmony.step;
    return next + Math.ceil((time - next) / beat - 1e-6) * beat;
  }

  /** Pick up again at the start of a bar at `time` (after the music was off). */
  resumeAt(time: number): void {
    if (this.step > 0) this.bar++;
    this.step = 0;
    this.time = Math.max(this.time, time);
  }

  /** What sounds at `now` (the notes are handed over a little before). */
  reading(now: number): Reading {
    const { song, harmony, heat } = this;
    const at = this.bar * song.stepsPerBar + this.step - (this.time - now) / harmony.step;
    return { song, harmony, heat, at: Math.max(0, at) };
  }

  /** Hand over every note starting before `until`; `now` is the audio clock. */
  advance(now: number, until: number, sink: NoteSink): void {
    if (this.time < now - LATE) this.time = now + RESTART_IN;
    while (this.time < until) {
      if (this.step === 0) this.beginBar(sink);
      this.playStep(sink);
      this.time += this.harmony.step;
      if (++this.step === this.song.stepsPerBar) {
        this.step = 0;
        this.bar++;
      }
    }
  }

  private beginBar(sink: NoteSink): void {
    const { tail } = this.song.song;
    if (tail && this.bar >= tail) this.wanted = 0;
    if (this.wanted === this.heat) return;
    if (this.wanted < this.heat && this.bar % BARS_PER_PHRASE !== 0) return;
    const from = this.heat;
    this.heat = this.wanted;
    const harmony = this.heat === 5 && this.song.final ? this.song.final : this.song.main;
    if (harmony !== this.harmony) {
      this.harmony = harmony;
      this.bar = 0;
    }
    if (this.heat >= 4 && this.heat > from) sink.impact(this.time);
  }

  private playStep(sink: NoteSink): void {
    const { harmony, heat, step, time } = this;
    const { div } = this.song.song;
    // The bar's first beat leads, the other beats follow, what falls between is lighter.
    const metre = step === 0 ? 1 : step % div === 0 ? 0.9 : 0.78;
    const force = this.song.song.tail ? 1 : FORCE[heat];
    strikes(this, this.bar, step, (k, start, midis) => {
      const drum = this.song.parts[k].part.kind === "drum";
      const velocity = force * start.accent * (drum ? 1 : metre) * (0.94 + this.rng() * 0.12);
      for (const midi of midis) sink.note(k, midi, time, start.length * harmony.step, velocity);
    });
  }
}
