import { describe, expect, it } from "vitest";
import { SoulCrystals } from "./SoulCrystals";

const STEP = 1 / 60;

describe("the magnet on soul crystals (the pickups that evolve skills)", () => {
  it("pulls a crystal inside the pickup radius to the hero, and 引力場 pulls one from anywhere", () => {
    const crystals = new SoulCrystals();
    crystals.drop(3, 0, "whirl");
    crystals.drop(-25, 0, "fireball");
    // The near one is inside a 磁石-widened radius; the far one waits for 引力場.
    let souls: string[] = [];
    for (let t = 0; t < 1; t += STEP) souls.push(...crystals.update(STEP, t, 0, 0, 3.5));
    expect(souls).toEqual(["whirl"]);
    crystals.magnetAll();
    souls = [];
    for (let t = 1; t < 4; t += STEP) souls.push(...crystals.update(STEP, t, 0, 0, 3.5));
    expect(souls).toEqual(["fireball"]);
  });
});
