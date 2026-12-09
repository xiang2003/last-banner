import { describe, expect, it } from "vitest";
import { FramePacer } from "./framePacer";

/** Frames drawn in `seconds` on a `hz` display, with the pacer capped at `fps` (0: no cap). */
function drawn(hz: number, fps: number, seconds = 10, start = 5000): number {
  const pacer = new FramePacer();
  pacer.minFrameMs = fps > 0 ? 1000 / fps : 0;
  let count = 0;
  for (let i = 0; i < hz * seconds; i++) if (pacer.due(start + (i * 1000) / hz)) count++;
  return count / seconds;
}

describe("FramePacer", () => {
  it("draws every refresh when uncapped", () => {
    expect(drawn(120, 0)).toBe(120);
  });

  it("draws every refresh of a 60 Hz display", () => {
    expect(drawn(60, 60)).toBeCloseTo(60, 0);
  });

  it("draws about 60 a second on 90, 120 and 144 Hz displays", () => {
    for (const hz of [90, 120, 144]) {
      expect(drawn(hz, 60)).toBeGreaterThan(58);
      expect(drawn(hz, 60)).toBeLessThanOrEqual(61);
    }
  });

  it("draws every other refresh of a 120 Hz display", () => {
    const pacer = new FramePacer();
    pacer.minFrameMs = 1000 / 60;
    const pattern = Array.from({ length: 12 }, (_, i) => pacer.due(1000 + (i * 1000) / 120));
    expect(pattern.slice(4)).toEqual([true, false, true, false, true, false, true, false]);
  });

  it("does not burst after a long gap (a paused tab)", () => {
    const pacer = new FramePacer();
    pacer.minFrameMs = 1000 / 60;
    for (let t = 0; t < 1000; t += 1000 / 120) pacer.due(t);
    const after = Array.from({ length: 8 }, (_, i) => pacer.due(60_000 + (i * 1000) / 120));
    expect(after.filter(Boolean).length).toBeLessThanOrEqual(5);
  });

  it("draws on a slow display whatever the cap", () => {
    expect(drawn(30, 60)).toBe(30);
  });
});
