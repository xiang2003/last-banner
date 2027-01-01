import { describe, expect, it } from "vitest";
import { HERO_IDS } from "../content/heroes";
import { medalsFor } from "../content/tales";
import { openLetter } from "../meta/letter";
import { taleLetters } from "./letters";

describe("the stories in the gallery", () => {
  it("has a letter for every story, each of them a link that opens", () => {
    const letters = taleLetters("https://example.test/last-banner/").map(({ href }) =>
      openLetter(new URL(href).hash.slice(3)),
    );
    expect(letters.map((letter) => letter?.hero).toSorted()).toEqual([...HERO_IDS].toSorted());
    expect(letters.every((letter) => letter?.tale && medalsFor(letter.hero, letter.score) > 0)).toBe(true);
  });
});
