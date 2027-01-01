import { describe, expect, it } from "vitest";
import type { UnlockId } from "../content/armory";
import { SPEEDS } from "../content/speeds";
import { Pace } from "./Pace";
import { Settings, type Store } from "./Settings";

function memory(): Store {
  const kept = new Map<string, string>();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) };
}

/** A player who has bought `ids`, and what is picked one press after the other. */
function player(ids: readonly UnlockId[], store = memory()) {
  const bought = new Set(ids);
  const settings = new Settings(store);
  return { bought, settings, store, pace: new Pace(settings, (id) => bought.has(id)) };
}
const presses = (pace: Pace, n: number): number[] => Array.from({ length: n }, () => pace.next());

describe("倍速", () => {
  it("offers no choice before something was bought", () => {
    const { pace } = player([]);
    expect(pace.open).toBe(false);
    expect(presses(pace, 2)).toEqual([1, 1]);
  });

  it("goes round the speeds that were bought", () => {
    expect(presses(player(["hurry"]).pace, 3)).toEqual([1.5, 1, 1.5]);
    expect(presses(player(["gallop"]).pace, 3)).toEqual([2, 1, 2]);
    expect(presses(player(["hurry", "gallop"]).pace, 4)).toEqual([1.5, 2, 1, 1.5]);
  });

  it("keeps the speed for the next visit, but only while it is the player's", () => {
    const { pace, store } = player(["hurry", "gallop"]);
    presses(pace, 2);
    expect(player(["hurry", "gallop"], store).pace.rate).toBe(2);
    expect(player(["hurry"], store).pace.rate).toBe(1);
  });

  it("knows only the speeds in the list", () => {
    const { pace, settings } = player(["hurry", "gallop"]);
    settings.update({ speed: 50 });
    expect(pace.rate).toBe(1);
    expect(SPEEDS.map((s) => s.rate)).toEqual([1, 1.5, 2]);
  });
});
