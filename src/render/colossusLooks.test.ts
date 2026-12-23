import { describe, expect, it } from "vitest";
import { COLOSSI, COLOSSUS, COLOSSUS_IDS } from "../content/colossi";
import { UNITS } from "../content/units";
import { ACT_SECONDS } from "../game/colossus/Colossus";
import { COLOSSUS_LOOKS } from "./colossusLooks";
import { shareAt } from "./swings";

const blowsOf = (id: (typeof COLOSSUS_IDS)[number]) => {
  const { sweeps, great } = COLOSSUS_LOOKS[id];
  return [
    { swing: sweeps[0], seconds: ACT_SECONDS.sweep },
    { swing: sweeps[1], seconds: ACT_SECONDS.sweep },
    { swing: great, seconds: ACT_SECONDS.great },
  ];
};

describe("the giants' looks", () => {
  it("give every faction's giant a model of its own", () => {
    const units = COLOSSUS_IDS.map((id) => COLOSSI[id].unit);
    expect(new Set(units).size).toBe(units.length);
    for (const unit of units) expect(UNITS[unit].file).toContain(unit);
  });

  it("play each blow forward, down exactly when it lands and over when the act is", () => {
    for (const { swing, seconds } of COLOSSUS_IDS.flatMap(blowsOf)) {
      const at = swing.at ?? COLOSSUS.windup;
      expect(shareAt(swing, 0, seconds, COLOSSUS.windup)).toBeCloseTo(swing.from);
      expect(shareAt(swing, at, seconds, COLOSSUS.windup)).toBeCloseTo(swing.lands);
      expect(shareAt(swing, seconds, seconds, COLOSSUS.windup)).toBeCloseTo(swing.until);
      let last = -1;
      for (let t = 0; t <= seconds; t += 0.02) {
        const share = shareAt(swing, t, seconds, COLOSSUS.windup);
        expect(share).toBeGreaterThan(last);
        expect(share).toBeLessThanOrEqual(1);
        last = share;
      }
    }
  });
});
