import { composite, createFrame } from "pixelfx";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { seededRng } from "../util/rng";
import type { FxPool } from "./FxPool";
import { compositeOver, PixelFxLayer } from "./PixelFxLayer";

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

/** ImageData as browsers have it: a zero or NaN size throws. */
class StrictImageData {
  readonly data: Uint8ClampedArray;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    if (!(width > 0) || !(height > 0)) {
      throw new DOMException("The source width is zero or not a number.", "IndexSizeError");
    }
    this.data = new Uint8ClampedArray(width * height * 4);
  }
}

function layer(): PixelFxLayer {
  vi.stubGlobal("ImageData", StrictImageData);
  vi.stubGlobal("document", {
    createElement: () => ({ style: {}, width: 0, height: 0, getContext: () => ({}) }),
  });
  const container = { appendChild: (c: unknown) => c } as unknown as HTMLElement;
  return new PixelFxLayer(container, {} as FxPool, new THREE.OrthographicCamera());
}

describe("PixelFxLayer.resize", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("survives a window with no size (a background tab) and fits the real one after", () => {
    const fx = layer();
    expect(() => fx.resize(0, 0, "0px", "0px")).not.toThrow();
    expect(() => fx.resize(Number.NaN, Number.NaN, "", "")).not.toThrow();
    expect(fx.canvas.width).toBe(1);
    expect(fx.canvas.height).toBe(1);
    fx.resize(482, 272, "1928px", "1088px");
    expect(fx.canvas.width).toBe(482);
    expect(fx.canvas.height).toBe(272);
    expect(fx.canvas.style.width).toBe("1928px");
  });
});
