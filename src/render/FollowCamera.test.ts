import * as THREE from "three";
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

  it("looks at a stage from the side, all of its width in an upright window, and back at the field", () => {
    const follow = camera();
    follow.setViewport(482, 272);
    follow.snapTo(new THREE.Vector3(3, 0, 2));
    const field = follow.camera.position.clone();
    const { top, right } = follow.camera;
    const shot = { pitch: 8, tall: 13, across: 10, lift: 3.5 };
    follow.frame(shot);
    follow.snapTo(new THREE.Vector3(3, 0, 2));
    expect(follow.camera.top - follow.camera.bottom).toBeCloseTo(13, 1);
    // Low before it, and the middle of the picture above the ground.
    const { y, z } = follow.camera.position;
    expect((y - 3.5) / (z - 2)).toBeCloseTo(Math.tan((8 * Math.PI) / 180), 1);
    follow.setViewport(272, 590);
    expect(follow.camera.right - follow.camera.left).toBeCloseTo(10, 1);
    follow.setViewport(482, 272);
    follow.frame(null);
    follow.snapTo(new THREE.Vector3(3, 0, 2));
    expect(follow.camera.position.distanceTo(field)).toBeCloseTo(0, 5);
    expect(follow.camera).toMatchObject({ top, right });
  });

  it("fits the real window once it has a size", () => {
    const follow = camera();
    follow.setViewport(0, 0);
    follow.setViewport(482, 272);
    expect(follow.camera.top - follow.camera.bottom).toBeCloseTo(CONFIG.viewHeightMeters, 1);
    expect(follow.pixelsPerMeter).toBeCloseTo(272 / (follow.camera.top - follow.camera.bottom));
  });
});
