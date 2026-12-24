import { DRUMS } from "../../content/rifts";
import { seededRng, type Rng } from "../../util/rng";

/** A drum struck once, by itself (seconds in there). */
export interface Stroke {
  drum: number;
  at: number;
}

/** A drum to be struck by the hero on a beat, or to be stood on until a later one. */
export interface Note extends Stroke {
  until: number;
  /** One of the last roll. */
  roll: boolean;
  /** No ring tells of it: it answers what the drums have played. */
  blind: boolean;
}

export interface Chart {
  /** When every beat falls (seconds in there; the first ones only count the hero in). */
  readonly beats: readonly number[];
  readonly notes: readonly Note[];
  /** What the drums play by themselves, for the hero to repeat. */
  readonly calls: readonly Stroke[];
  /** So many strokes are asked for: a held note is two of them. */
  readonly strokes: number;
}

/** Where the drums lie, from the middle of the camp (m): one there, and one in each direction. */
export const DRUM_SPOTS: readonly Readonly<{ x: number; z: number }>[] = [
  { x: 0, z: 0 },
  { x: 0, z: -DRUMS.along },
  { x: DRUMS.across, z: 0 },
  { x: 0, z: DRUMS.along },
  { x: -DRUMS.across, z: 0 },
];
/** Where a torch stands, and a drummer beside it: between two directions, a little farther out (m). */
export const CORNERS: readonly Readonly<{ x: number; z: number }>[] = [-1, 1].flatMap((x) =>
  [-1, 1].map((z) => ({ x: x * 3.3, z: z * 3.8 })),
);
const ALL = DRUM_SPOTS.map((_, k) => k);

/** How long a boom that carries `far` metres is on its way (s). */
export const waveTime = (far: number): number => DRUMS.runs[0] + far * DRUMS.runs[1];

/** Seconds a thumb needs from one drum to another: it sees, it runs, and it is on it. */
export function wayTime(from: number, to: number): number {
  const a = DRUM_SPOTS[from];
  const b = DRUM_SPOTS[to];
  const d = Math.hypot(a.x - b.x, a.z - b.z);
  return from === to ? 0 : DRUMS.blink + Math.max(0, d - DRUMS.wide) / DRUMS.walks;
}

/** Slow at first, and a little faster with every beat. */
function beatTimes(): number[] {
  const [slow, fast] = DRUMS.tempo;
  const times: number[] = [DRUMS.first];
  for (let k = 0; k < DRUMS.beats; k++)
    times.push(times[k] + 60 / (slow + ((fast - slow) * k) / (DRUMS.beats - 1)));
  return times;
}

const pick = <T>(from: readonly T[], rng: Rng): T => from[Math.floor(rng() * from.length)];

/** Writes a tune down, beat by beat. */
class Scribe {
  readonly beats = beatTimes();
  readonly notes: Note[] = [];
  readonly calls: Stroke[] = [];
  /** The beat it has come to, the drum the hero is on, and since when it may leave it. */
  b: number = DRUMS.countIn;
  private drum = 0;
  private left = this.when(1);

  constructor(private readonly rng: Rng) {}

  /** When beat `b` falls (a half one: between two). */
  when(b: number): number {
    const k = Math.min(this.beats.length - 2, Math.floor(b));
    return this.beats[k] + (this.beats[k + 1] - this.beats[k]) * (b - k);
  }

  private play(drum: number, from: number, to = from, mark: Partial<Note> = {}): void {
    const at = this.when(from);
    this.notes.push({ drum, at, until: this.when(to), roll: false, blind: false, ...mark });
    this.drum = drum;
    this.left = this.when(to);
  }

  /** Can the hero be on `drum` by the beat it has come to? */
  private inTime(drum: number): boolean {
    return wayTime(this.drum, drum) <= this.when(this.b) - this.left;
  }

  /** Another drum, and what is to be played on it: a stroke, two of them, a held one, or two close together. */
  figure(): void {
    const near = ALL.filter((k) => k !== this.drum && this.inTime(k));
    if (near.length === 0) {
      this.b++;
      return;
    }
    const drum = pick(near, this.rng);
    const [one, two, held] = DRUMS.figures;
    const roll = this.rng();
    this.play(drum, this.b, roll >= two && roll < held ? this.b + 2 : this.b);
    if (roll >= one && roll < two) this.play(drum, ++this.b);
    else if (roll >= two && roll < held) this.b += 2;
    else if (roll >= held) {
      this.play(drum, this.b + 0.5);
      this.b++;
    }
    this.b += 2;
  }

  /** The drums play a figure of four, and the hero plays it again without being shown. */
  callAndAnswer(): void {
    const drums: number[] = [];
    for (let k = 0, on = 1 + Math.floor(this.rng() * 4); k < 4; k++) {
      drums.push(on);
      this.calls.push({ drum: on, at: this.when(this.b + k) });
      // Back and forth over the middle; now and then the same one twice.
      if (k === 0 || on !== drums[k - 1] || drums.length > 2)
        on = this.rng() < 0.25 && on !== drums[k - 1] ? on : on === 0 ? 1 + Math.floor(this.rng() * 4) : 0;
    }
    this.b += 4 + DRUMS.rest;
    for (const drum of drums) {
      while (!this.inTime(drum)) this.b++;
      this.play(drum, this.b, this.b, { blind: true });
      this.b += 2;
    }
  }

  /** Round the camp, one drum after another, and to its middle. */
  roll(): void {
    const turn = this.rng() < 0.5 ? 1 : 3;
    let on = this.drum || 1 + Math.floor(this.rng() * 4);
    for (let k = 0; k < 5; k++) {
      if (k === 4) on = 0;
      while (!this.inTime(on)) this.b++;
      this.play(on, this.b, this.b, { roll: true });
      on = 1 + ((on - 1 + turn) % 4);
      this.b += 2;
    }
  }
}

/** What the drums play in one visit: the same seed, the same tune. Every drum can be walked to in time. */
export function chartOf(seed: number): Chart {
  const rng = seededRng(seed);
  const scribe = new Scribe(rng);
  const end = DRUMS.beats - DRUMS.roll - 2;
  // In every other tune the drums ask, and want an answer.
  let asks = rng() < DRUMS.asks ? DRUMS.countIn + 4 + 2 * Math.floor(rng() * 3) : Infinity;
  while (scribe.b <= end) {
    if (scribe.b >= asks) {
      asks = Infinity;
      scribe.callAndAnswer();
    } else scribe.figure();
  }
  scribe.roll();
  const { beats, notes, calls } = scribe;
  return { beats, notes, calls, strokes: notes.reduce((n, note) => n + (note.until > note.at ? 2 : 1), 0) };
}
