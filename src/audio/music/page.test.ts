import { describe, expect, it } from "vitest";
import { SONG_IDS, SONGS } from "../../content/music";
import { compileSong } from "./compile";
import { pageAt, pageOf } from "./page";
import { Sequencer } from "./Sequencer";

describe("a page of the score", () => {
  it.each(SONG_IDS)("%s: shows what is played, and when", (id) => {
    const song = compileSong(SONGS[id]);
    const seq = new Sequencer(song, 0, 3, () => 0.5);
    const { step } = song.main;
    const length = 4 * song.stepsPerBar * step;
    const played: string[][] = [[], []];
    seq.advance(0, 2 * length - step / 2, {
      note: (k, midi, time, seconds) =>
        played[time < length - step / 2 ? 0 : 1].push(
          `${k} ${midi} ${Math.round((time % length) / step) % (length / step)} ${Math.round(seconds / step)}`,
        ),
      impact: () => undefined,
    });
    const order = new Map(song.parts.map(({ part }, k) => [`${part.voice} ${part.kind}`, k]));
    const shown = [0, 1].map((no) =>
      pageOf({ song, harmony: song.main, heat: 3 }, no).marks.map(
        ({ voice, midi, at, length: steps }) => `${voice} ${midi} ${at} ${steps}`,
      ),
    );
    expect(order.size).toBeGreaterThan(0);
    const named = played.map((notes) =>
      notes.map((n) => n.replace(/^\d+/, (k) => song.parts[Number(k)].part.voice)),
    );
    expect(shown).toEqual(named);
  });

  it("is turned with every phrase", () => {
    const song = compileSong(SONGS.graveyard);
    const seq = new Sequencer(song, 10, 0, () => 0.5);
    const { step } = song.main;
    expect(pageAt(seq.reading(10))).toEqual({ no: 0, step: 0 });
    // (Before it has begun, one waits at the top of the first page.)
    expect(pageAt(seq.reading(9))).toEqual({ no: 0, step: 0 });
    const page = 4 * song.stepsPerBar;
    const late = pageAt(seq.reading(10 + (page + 3.5) * step));
    expect(late.no).toBe(1);
    expect(late.step).toBeCloseTo(3.5, 6);
    // Handed over ahead of time, the notes do not hurry the reader.
    seq.advance(10, 10 + 2 * step, { note: () => undefined, impact: () => undefined });
    expect(pageAt(seq.reading(10 + 0.5 * step)).step).toBeCloseTo(0.5, 6);
  });
});
