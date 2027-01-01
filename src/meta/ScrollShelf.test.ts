import { describe, expect, it } from "vitest";
import { ScrollShelf, SHELF, type KeptScroll } from "./ScrollShelf";
import type { Chest } from "./Shelf";

const scroll = (id: number): KeptScroll => ({
  id,
  facts: {
    hero: "paladin",
    stage: "swamp",
    rank: 0,
    endless: false,
    ending: "lost",
    seconds: 200,
    kills: 500,
    date: new Date(id),
  },
  leaves: [],
});

function memory(): Chest<KeptScroll> & { held: Map<number, KeptScroll> } {
  const held = new Map<number, KeptScroll>();
  return {
    held,
    all: async () => [...held.values()],
    put: async (one) => held.set(one.id, one),
    remove: async (id) => held.delete(id),
  };
}

const refuse = async () => {
  throw new Error("no room");
};

describe("the shelf of scrolls", () => {
  it("has the newest first, and the oldest makes room", async () => {
    const chest = memory();
    const shelf = new ScrollShelf(chest);
    for (let id = 1; id <= SHELF + 3; id++) {
      // oxlint-disable-next-line no-await-in-loop -- one run after the other
      await shelf.keep(scroll(id));
    }
    const ids = (await shelf.list()).map(({ id }) => id);
    expect(ids).toHaveLength(SHELF);
    expect([ids[0], ids.at(-1)]).toEqual([SHELF + 3, 4]);
    expect(chest.held.size).toBe(SHELF);
  });

  it("is empty where nothing can be kept, and nobody hears of it", async () => {
    const shelf = new ScrollShelf({ all: refuse, put: refuse, remove: refuse });
    await expect(shelf.keep(scroll(1))).resolves.toBeUndefined();
    await expect(shelf.list()).resolves.toEqual([]);
  });
});
