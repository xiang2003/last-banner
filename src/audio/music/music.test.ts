import { describe, expect, it } from "vitest";
import { SONGS, VICTORY, type Heat } from "../../content/music";
import { compileSong } from "./compile";
import { Mood, trackFor, type FightView } from "./mood";
import { Sequencer, type NoteSink } from "./Sequencer";

interface Heard {
  index: number;
  midi: number;
  time: number;
  seconds: number;
}

function band() {
  const notes: Heard[] = [];
  const impacts: number[] = [];
  const sink: NoteSink = {
    note: (index, midi, time, seconds) => void notes.push({ index, midi, time, seconds }),
    impact: (time) => void impacts.push(time),
  };
  return { notes, impacts, sink };
}

const song = compileSong(SONGS.graveyard);
const BAR = (60 / SONGS.graveyard.bpm) * 4;
const steady = () => 0.5;

/** Run like the frame loop: small steps, a look-ahead each. */
function drive(seq: Sequencer, sink: NoteSink, from: number, to: number, each?: (now: number) => void): void {
  for (let now = from; now < to; now += 0.05) {
    each?.(now);
    seq.advance(now, now + 0.4, sink);
  }
}

describe("Sequencer", () => {
  it("hands over every note once, in order, before it is due", () => {
    const { notes, sink } = band();
    const seq = new Sequencer(song, 1, 3, steady);
    drive(seq, sink, 0.9, 30);
    const small = notes.map((n) => `${n.index} ${n.midi} ${n.time.toFixed(4)}`);
    expect(new Set(small).size).toBe(small.length);
    expect(notes.every((n, k) => k === 0 || n.time >= notes[k - 1].time)).toBe(true);

    const all = band();
    new Sequencer(song, 1, 3, steady).advance(0.9, seq.time, all.sink);
    expect(notes).toHaveLength(all.notes.length);
  });

  it("raises the heat on the next bar and marks a fight's arrival", () => {
    const { impacts, sink } = band();
    const seq = new Sequencer(song, 0, 0, steady);
    seq.advance(0, BAR * 0.5, sink);
    seq.ask(4);
    seq.advance(BAR * 0.5, BAR * 0.99, sink);
    expect(seq.heat).toBe(0);
    seq.advance(BAR, BAR * 1.1, sink);
    expect(seq.heat).toBe(4);
    expect(impacts).toHaveLength(1);
    expect(impacts[0]).toBeCloseTo(BAR, 6);
  });

  it("lets the heat fall only at the end of a phrase", () => {
    const { impacts, sink } = band();
    const seq = new Sequencer(song, 0, 3, steady);
    seq.advance(0, BAR * 0.5, sink);
    seq.ask(1);
    seq.advance(BAR * 0.5, BAR * 3.9, sink);
    expect(seq.heat).toBe(3);
    seq.advance(BAR * 3.9, BAR * 4.1, sink);
    expect(seq.heat).toBe(1);
    expect(impacts).toHaveLength(0);
  });

  it("starts the final boss's own section from its first bar, at its tempo", () => {
    const { notes, sink } = band();
    const seq = new Sequencer(song, 0, 2, steady);
    seq.advance(0, BAR * 1.5, sink);
    seq.ask(5);
    seq.advance(BAR * 1.5, BAR * 2.01, sink);
    expect([seq.heat, seq.bar]).toEqual([5, 0]);
    notes.length = 0;
    const bossBar = (60 / SONGS.graveyard.final!.bpm) * 4;
    seq.advance(BAR * 2, BAR * 2 + bossBar * 1.01, sink);
    expect(seq.bar).toBe(1);
  });

  it("moves on after a stall instead of playing the missed notes at once", () => {
    const { notes, sink } = band();
    const seq = new Sequencer(song, 0, 3, steady);
    seq.advance(0, 0.4, sink);
    notes.length = 0;
    seq.advance(20, 20.4, sink);
    expect(notes.length).toBeLessThan(12);
    expect(notes.every((n) => n.time >= 20)).toBe(true);
  });

  it("finds the next beat of the grid, ahead or behind what it has scheduled", () => {
    const beat = 60 / SONGS.graveyard.bpm;
    const seq = new Sequencer(song, 0, 0, steady);
    seq.advance(0, beat * 2.6, band().sink);
    for (const t of [0.3, beat * 1.2, beat * 2.7, beat * 9.5]) {
      const at = seq.beatAfter(t);
      expect(at).toBeGreaterThanOrEqual(t - 1e-6);
      expect(at - t).toBeLessThan(beat);
      expect(Math.abs(at / beat - Math.round(at / beat))).toBeLessThan(1e-6);
    }
  });

  it("plays an ending through, then settles, whatever heat is asked for", () => {
    const seq = new Sequencer(compileSong({ ...VICTORY, root: 62 }), 0, 0, steady);
    const bar = (60 / VICTORY.bpm) * 4;
    seq.ask(5);
    const { sink } = band();
    seq.advance(0, bar * 7.5, sink);
    expect(seq.heat).toBe(1);
    seq.advance(bar * 7.5, bar * 8.5, sink);
    expect(seq.heat).toBe(0);
  });

  it.each(["graveyard", "abyss", "swamp", "heaven", "citadel", "forest"] as const)(
    "%s goes a long time without repeating the same four bars of everything",
    (id) => {
      const compiled = compileSong(SONGS[id]);
      const phrase = (60 / SONGS[id].bpm) * SONGS[id].beats * 4;
      const seen = new Set<string>();
      const seq = new Sequencer(compiled, 0, 1, steady);
      for (let k = 0; k < 12; k++) {
        const { notes, sink } = band();
        const from = seq.time;
        seq.advance(from, from + phrase - 0.01, sink);
        seen.add(notes.map((n) => `${n.index}:${n.midi}@${(n.time - from).toFixed(2)}`).join(" "));
      }
      expect(seen.size).toBeGreaterThanOrEqual(10);
    },
  );
});

const view = (v: Partial<FightView> = {}): FightView => ({
  elapsed: 0,
  bossAt: 600,
  alive: 10,
  foe: "none",
  ...v,
});
const settle = (mood: Mood, v: FightView): Heat => {
  let heat: Heat = 0;
  for (let k = 0; k < 600; k++) heat = mood.update(1 / 20, v);
  return heat;
};

describe("Mood", () => {
  it("picks the track from the screen and the run's state", () => {
    expect(trackFor(false, "dead")).toBe("camp");
    expect(trackFor(true, "playing")).toBe("battle");
    expect(trackFor(true, "levelup")).toBe("battle");
    expect(trackFor(true, "won")).toBe("victory");
    expect(trackFor(true, "dead")).toBe("defeat");
  });

  it("heats up with the clock and with the crowd", () => {
    expect(settle(new Mood(), view())).toBe(0);
    expect(settle(new Mood(), view({ elapsed: 200, alive: 60 }))).toBe(1);
    expect(settle(new Mood(), view({ elapsed: 300, alive: 150 }))).toBe(2);
    expect(settle(new Mood(), view({ elapsed: 540, alive: 250 }))).toBe(3);
  });

  it("puts elites over the crowd and the final boss over everything", () => {
    const mood = new Mood();
    expect(mood.update(0.05, view({ foe: "elite" }))).toBe(4);
    expect(mood.update(0.05, view({ foe: "final" }))).toBe(5);
  });

  it("holds the fight music a moment after the last elite falls", () => {
    const mood = new Mood();
    mood.update(0.05, view({ foe: "elite" }));
    expect(mood.update(1, view())).toBe(4);
    expect(mood.update(2.5, view())).toBe(0);
  });

  it("does not flicker around a threshold, nor while time stands still", () => {
    const mood = new Mood();
    const at = (alive: number) => settle(mood, view({ elapsed: 300, alive }));
    expect(at(70)).toBe(2);
    expect(at(50)).toBe(2);
    expect(mood.update(0, view({ elapsed: 300, alive: 0 }))).toBe(2);
    expect(at(10)).toBe(1);
  });
});
