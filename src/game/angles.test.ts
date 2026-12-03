import { describe, expect, it } from "vitest";
import { turnToward, yawToward } from "./angles";

const TAU = Math.PI * 2;
const norm = (a: number) => ((a % TAU) + TAU) % TAU;

describe("yawToward", () => {
  it("leaves a −Z-facing model unrotated when moving toward −Z", () => {
    expect(norm(yawToward(0, -1))).toBeCloseTo(0);
  });

  it("turns half a circle to face +Z", () => {
    expect(norm(yawToward(0, 1))).toBeCloseTo(Math.PI);
  });

  it("faces +X after a quarter turn the right way", () => {
    // Rotating −Z by yaw θ about +Y gives (−sin θ, 0, −cos θ); for +X that needs θ = −π/2.
    const yaw = yawToward(1, 0);
    expect(-Math.sin(yaw)).toBeCloseTo(1);
    expect(-Math.cos(yaw)).toBeCloseTo(0);
  });
});

describe("turnToward", () => {
  it("reaches the target at t = 1", () => {
    expect(turnToward(0.2, 1.4, 1)).toBeCloseTo(1.4);
  });

  it("takes the short way across ±π", () => {
    const from = Math.PI - 0.1;
    const to = -Math.PI + 0.1;
    const halfway = turnToward(from, to, 0.5);
    expect(norm(halfway)).toBeCloseTo(Math.PI);
  });

  it("handles targets several turns away", () => {
    expect(norm(turnToward(0, 0.5 + TAU * 3, 1))).toBeCloseTo(0.5);
  });
});
