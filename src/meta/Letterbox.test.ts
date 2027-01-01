import { describe, expect, it } from "vitest";
import { type Letter, sealLetter } from "./letter";
import { Letterbox, letterLink } from "./Letterbox";

const LETTER: Letter = {
  hero: "dancer",
  tale: true,
  stage: "forest",
  endless: false,
  rank: 0,
  school: null,
  seed: 77,
  won: true,
  score: 83,
  kills: 0,
  pace: [],
  banner: null,
};
const store = () => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
};
const forbidden = () => {
  throw new Error("no");
};
const link = new URL(letterLink(LETTER, "https://example.test/last-banner/"));

describe("Letterbox", () => {
  it("takes what stands behind the # of a link, and keeps it for the next visit", () => {
    const shelf = store();
    const box = new Letterbox(shelf);
    expect(box.take(link.hash)).toBe(true);
    expect([box.fresh, box.torn, box.waiting]).toEqual([true, false, LETTER]);
    const later = new Letterbox(shelf);
    expect([later.fresh, later.waiting]).toEqual([false, LETTER]);
  });

  it("does not mind what somebody hung on to the link", () => {
    const box = new Letterbox(undefined);
    expect(box.take(`${link.hash}&from=chat`)).toBe(true);
    expect(box.waiting).toEqual(LETTER);
  });

  it("tells a torn letter from none at all, and does not lose the one that waits for it", () => {
    const box = new Letterbox(store());
    expect([box.take(""), box.take("#about"), box.torn]).toEqual([false, false, false]);
    box.take(link.hash);
    expect(box.take(link.hash.slice(0, -3))).toBe(true);
    expect([box.fresh, box.torn, box.waiting]).toEqual([false, true, LETTER]);
  });

  it("is empty once the letter has been beaten, and only then", () => {
    const shelf = store();
    const box = new Letterbox(shelf);
    box.take(link.hash);
    box.settle({ ...LETTER, seed: 78 });
    expect(box.waiting).toEqual(LETTER);
    box.settle(LETTER);
    expect([box.waiting, shelf.kept.size]).toEqual([null, 0]);
  });

  it("works without a store that lets it write", () => {
    const box = new Letterbox({ getItem: forbidden, setItem: forbidden, removeItem: forbidden });
    box.take(link.hash);
    expect(box.waiting).toEqual(LETTER);
    box.settle(box.waiting ?? LETTER);
    expect(box.waiting).toBeNull();
  });

  it("writes a letter into 60 characters at most behind the #, so that a chat leaves the link whole", () => {
    expect(link.hash).toBe(`#d=${sealLetter(LETTER)}`);
    expect(link.hash.length).toBeLessThan(60);
  });
});
