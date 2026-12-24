import { describe, expect, it } from "vitest";
import { MARCH } from "../../content/march";
import { STAGE_IDS } from "../../content/stages";
import { drawRoute } from "./Route";
import { wordsFor } from "./words";

const stops = Array.from({ length: 40 }, (_, seed) => drawRoute(seed + 1, STAGE_IDS).stops).flat();

describe("what a card of the map says", () => {
  it("names whatever waits at a stop", () => {
    for (const stop of stops) {
      const { who, text, gain } = wordsFor(stop);
      expect(who).not.toBe("");
      expect(text).not.toBe("");
      expect(gain).not.toBe("");
    }
  });

  it("is short enough for a card", () => {
    for (const stop of stops) {
      const { text, gain } = wordsFor(stop);
      expect(text.length).toBeLessThanOrEqual(34);
      expect(gain.length).toBeLessThanOrEqual(20);
    }
  });

  it("knows a place on every layer", () => {
    expect(new Set(stops.map(({ layer }) => layer)).size).toBe(MARCH.stops + 1);
  });
});
