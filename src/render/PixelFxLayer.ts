import { clearFrame, composite, createFrame, type Frame } from "pixelfx";
import * as THREE from "three";
import type { FxPool } from "./FxPool";
import { atLeastOne } from "./viewFit";

/**
 * Draws pixelfx effects on a 2D canvas laid exactly over the WebGL canvas, at the same internal
 * resolution and the same whole-number upscale, so effect pixels and 3D pixels are the same size.
 * Effects sit on top of the 3D scene (pixelfx's back/front layers both go in front).
 */
export class PixelFxLayer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private frame: Frame = createFrame(1, 1);
  private image = new ImageData(1, 1);
  private words = new Uint32Array(this.image.data.buffer);
  private readonly v = new THREE.Vector3();
  /** Whether the canvas holds pixels that must be wiped when the pool empties. */
  private dirty = false;
  private readonly project = (x: number, z: number, out: { x: number; y: number }): void => {
    this.v.set(x, 0, z).project(this.camera);
    out.x = Math.round((this.v.x + 1) * 0.5 * this.frame.w);
    out.y = Math.round((1 - this.v.y) * 0.5 * this.frame.h);
  };

  constructor(
    container: HTMLElement,
    private readonly pool: FxPool,
    private readonly camera: THREE.Camera,
  ) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "fx-layer";
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext("2d")!;
  }

  /** Match the WebGL canvas: `width` × `height` game pixels, shown at `cssWidth` × `cssHeight`. */
  resize(rawWidth: number, rawHeight: number, cssWidth: string, cssHeight: string): void {
    // ImageData throws on a zero or NaN size, which would stop the game from starting at all.
    const width = Math.floor(atLeastOne(rawWidth));
    const height = Math.floor(atLeastOne(rawHeight));
    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.style.width = cssWidth;
    this.canvas.style.height = cssHeight;
    this.frame = createFrame(width, height);
    this.image = new ImageData(width, height);
    this.words = new Uint32Array(this.image.data.buffer);
    this.dirty = true;
  }

  render(): void {
    if (this.pool.count === 0) {
      if (this.dirty) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.dirty = false;
      }
      return;
    }
    clearFrame(this.frame);
    const t0 = performance.now();
    this.pool.draw(this.frame, this.project);
    this.pool.measured(performance.now() - t0);
    compositeOver(this.frame, this.words, this.image.data);
    this.ctx.putImageData(this.image, 0, 0);
    this.dirty = true;
  }
}

/**
 * pixelfx's `composite(frame, out, null)`, the same pixels, faster. Most of the frame is empty or
 * unlit, and there a frame's colour word is already the canvas's RGBA word on a little-endian
 * machine (red in the low byte), so the colour plane is copied whole; only lit pixels take the
 * library's path.
 * Compositing the whole frame was about a millisecond a frame on a laptop, more than many effects.
 */
export function compositeOver(frame: Frame, words: Uint32Array, bytes: Uint8ClampedArray): void {
  const color = frame.color;
  const light = frame.light;
  const n = frame.w * frame.h;
  if (!LITTLE_ENDIAN) {
    composite(frame, bytes, null);
    return;
  }
  // Copy every colour word at once, then redo the few lit pixels.
  words.set(color.subarray(0, n));
  for (let i = 0; i < n; i++) {
    const l = light[i];
    if (l !== 0 && (l & 0xffffff) !== 0) litPixel(color[i], l, bytes, i * 4);
  }
}

const LITTLE_ENDIAN = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

/** One lit pixel, as pixelfx's composite does it with no background and lightK = 1. */
function litPixel(c: number, light: number, out: Uint8ClampedArray, j: number): void {
  let r = c & 255;
  let g = (c >>> 8) & 255;
  let b = (c >>> 16) & 255;
  let a = c >>> 24;
  const lr = light & 255;
  const lg = (light >>> 8) & 255;
  const lb = (light >>> 16) & 255;
  if (a < 255) {
    // Over transparency: premultiply what is there, add the light, divide by the new alpha.
    const pa = a / 255;
    const pr = r * pa + lr;
    const pg = g * pa + lg;
    const pb = b * pa + lb;
    const na = Math.min(1, Math.max(pa, Math.max(lr, lg, lb) / 255));
    if (na > 0) {
      r = Math.min(255, pr / na);
      g = Math.min(255, pg / na);
      b = Math.min(255, pb / na);
      a = na * 255;
    }
  } else {
    r = Math.min(255, r + lr);
    g = Math.min(255, g + lg);
    b = Math.min(255, b + lb);
  }
  out[j] = r;
  out[j + 1] = g;
  out[j + 2] = b;
  out[j + 3] = a;
}
