import { describe, expect, it } from "vitest";
import { GENERAL, GENERAL_IDS, MOVES } from "../content/generals";
import { GENERAL_ACTS } from "../game/generals/Generals";
import { GENERAL_LOOKS, greatAt } from "./generalLooks";
import { shareAt } from "./swings";

const STEP = 0.02;

describe("the generals' looks", () => {
  it("swing forward, and are down exactly when the blow lands", () => {
    for (const swing of GENERAL_IDS.flatMap((id) => GENERAL_LOOKS[id].sweeps)) {
      const { windup } = GENERAL;
      expect(shareAt(swing, 0, GENERAL_ACTS.sweep, windup)).toBeCloseTo(swing.from);
      expect(shareAt(swing, windup, GENERAL_ACTS.sweep, windup)).toBeCloseTo(swing.lands);
      expect(shareAt(swing, GENERAL_ACTS.sweep, GENERAL_ACTS.sweep, windup)).toBeCloseTo(swing.until);
      expect(swing.from).toBeLessThan(swing.lands);
      expect(swing.lands).toBeLessThan(swing.until);
      expect(swing.until).toBeLessThanOrEqual(1);
    }
  });

  it("keep both feet on the ground, but for him who stamps", () => {
    for (const id of GENERAL_IDS) {
      let highest = 0;
      for (let t = 0; t <= GENERAL_ACTS.great; t += STEP) {
        const { share, hop } = greatAt(id, t, GENERAL_ACTS.great);
        expect(share).toBeGreaterThanOrEqual(0);
        expect(share).toBeLessThanOrEqual(1);
        highest = Math.max(highest, hop);
      }
      expect(highest > 0).toBe(id === "ogreMercenary");
    }
  });

  it("bring the ogre's club down with every one of his three stamps", () => {
    const { lands } = GENERAL_LOOKS.ogreMercenary.great;
    for (const at of MOVES.ogreMercenary.at) {
      const { share, hop } = greatAt("ogreMercenary", GENERAL.windup + at, GENERAL_ACTS.great);
      expect(share).toBeCloseTo(lands);
      expect(hop).toBeCloseTo(0);
    }
  });

  it("have a light of their own each, told apart", () => {
    const lights = GENERAL_IDS.map((id) => GENERAL_LOOKS[id].light);
    expect(new Set(lights).size).toBe(lights.length);
  });
});
