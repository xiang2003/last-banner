import { composite, createFrame } from "pixelfx";
import { describe, expect, it } from "vitest";
import { seededRng } from "../util/rng";
import { compositeOver } from "./PixelFxLayer";

describe("compositeOver", () => {
  it("gives exactly pixelfx's composite, lit or not, opaque or translucent", () => {
    const rand = seededRng(7);
    const frame = createFrame(64, 48);
    const word = () => Math.floor(rand() * 0x100000000) >>> 0;
    for (let i = 0; i < frame.color.length; i++) {
      const kind = Math.floor(rand() * 5);
      // Empty, opaque, translucent, faint, and the same with or without light.
      const alpha = [0, 255, 128, 3, Math.floor(rand() * 256)][kind];
      frame.color[i] = kind === 0 ? 0 : ((word() & 0xffffff) | (alpha << 24)) >>> 0;
      frame.light[i] = rand() < 0.4 ? word() : rand() < 0.5 ? word() & 0xff000000 : 0;
    }
    const want = new Uint8ClampedArray(frame.w * frame.h * 4);
    composite(frame, want, null);
    const got = new Uint8ClampedArray(frame.w * frame.h * 4);
    got.fill(99); // Stale pixels from the last frame must all be overwritten.
    compositeOver(frame, new Uint32Array(got.buffer), got);
    expect(Array.from(got)).toEqual(Array.from(want));
  });
});
