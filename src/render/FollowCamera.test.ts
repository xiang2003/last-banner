import { describe, expect, it } from "vitest";
import { CONFIG } from "../config";
import { FollowCamera } from "./FollowCamera";

const camera = () =>
  new FollowCamera(
    CONFIG.viewHeightMeters,
    CONFIG.cameraPitchDeg,
    CONFIG.cameraDistance,
    CONFIG.cameraFollowRate,
  );

describe("follow camera viewport", () => {
  it("keeps a finite projection for a window with no size (a background tab)", () => {
    for (const [w, h] of [
      [0, 0],
      [Number.NaN, Number.NaN],
    ]) {
      const follow = camera();
      follow.setViewport(w, h);
      const { left, right, top, bottom } = follow.camera;
      for (const n of [left, right, top, bottom, follow.pixelsPerMeter])
        expect(Number.isFinite(n)).toBe(true);
      expect(follow.camera.projectionMatrix.elements.every(Number.isFinite)).toBe(true);
    }
  });

  it("fits the real window once it has a size", () => {
    const follow = camera();
    follow.setViewport(0, 0);
    follow.setViewport(482, 272);
    expect(follow.camera.top - follow.camera.bottom).toBeCloseTo(CONFIG.viewHeightMeters, 1);
    expect(follow.pixelsPerMeter).toBeCloseTo(272 / (follow.camera.top - follow.camera.bottom));
  });
});
