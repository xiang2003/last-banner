import { describe, expect, it } from "vitest";
import { makeField, record } from "../test-support/tapes";
import type { Chest } from "./Shelf";
import { ONCE, REELS, TapeShelf, type KeptTape } from "./TapeShelf";

const { tape } = record(makeField(1), { seconds: 2 });
const reel = (id: number, rules = "today"): KeptTape => ({ ...tape, begin: { ...tape.begin, rules }, id });

function memory(): Chest<KeptTape> & { held: Map<number, KeptTape> } {
  const held = new Map<number, KeptTape>();
  return {
    held,
    all: async () => [...held.values()],
    put: async (one) => held.set(one.id, structuredClone(one)),
    remove: async (id) => held.delete(id),
  };
}

describe("the shelf of tapes", () => {
  it("has only what today's rules can play, and throws the others out", async () => {
    const chest = memory();
    const shelf = new TapeShelf(chest);
    await shelf.keep(reel(1, "yesterday"));
    await shelf.keep(reel(2));
    await shelf.keep(reel(3));
    expect((await shelf.fit("today")).map(({ id }) => id)).toEqual([3, 2]);
    expect([...chest.held.keys()]).toEqual([2, 3]);
  });

  it("still has what the same rules played under another mark, and only for them", async () => {
    const [now, before] = Object.entries(ONCE)[0];
    const shelf = new TapeShelf(memory());
    await shelf.keep(reel(1, before[0]));
    await shelf.keep(reel(2, before[1]));
    await shelf.keep(reel(3, now));
    expect((await shelf.fit(now)).map(({ id }) => id)).toEqual([3, 2, 1]);
    expect(await shelf.fit("others")).toEqual([]);
  });

  it("keeps the last dozen, whole", async () => {
    const chest = memory();
    const shelf = new TapeShelf(chest);
    for (let id = 1; id <= REELS + 2; id++) {
      // oxlint-disable-next-line no-await-in-loop -- one run after the other
      await shelf.keep(reel(id));
    }
    const kept = await shelf.fit("today");
    expect(kept).toHaveLength(REELS);
    expect(kept[0]).toEqual(reel(REELS + 2));
  });
});
