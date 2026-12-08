import { clearFrame, composite, createFrame, type Frame } from "pixelfx";
import * as THREE from "three";
import type { FxPool } from "./FxPool";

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
  resize(width: number, height: number, cssWidth: string, cssHeight: string): void {
    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.style.width = cssWidth;
    this.canvas.style.height = cssHeight;
    this.frame = createFrame(width, height);
    this.image = new ImageData(width, height);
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
    composite(this.frame, this.image.data, null);
    this.ctx.putImageData(this.image, 0, 0);
    this.dirty = true;
  }
}
