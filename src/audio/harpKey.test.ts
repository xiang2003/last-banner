import { afterAll, describe, expect, it } from "vitest";
import { songFor } from "../content/music";
import { STAGE_IDS } from "../content/stages";
import { SCALES } from "./music/compile";
import { harpNote, tuneHarp } from "./harpKey";

afterAll(() => tuneHarp("graveyard"));

describe("the harp's strings", () => {
  it.each(STAGE_IDS)("are tuned to the song of %s, rising from its root to the octave", (id) => {
    tuneHarp(id);
    const { root, mode } = songFor(id);
    const notes = Array.from({ length: 6 }, (_, k) => harpNote(k));
    const steps = notes.map((note) => (((69 + note - root) % 12) + 12) % 12);
    expect(steps[0]).toBe(0);
    expect(steps[5]).toBe(0);
    expect(notes[5] - notes[0]).toBe(12);
    expect(notes).toEqual(notes.toSorted((a, b) => a - b));
    for (const step of steps) expect(SCALES[mode]).toContain(step);
    // (Never far from the note the recipe plays: a string is neither a bass nor a whistle.)
    expect(Math.abs(notes[0])).toBeLessThanOrEqual(6);
  });
});
