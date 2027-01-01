import * as THREE from "three";
import { CONFIG } from "../config";
import { fitPixelView } from "./viewFit";

/** Spare game pixels rendered past each edge of the window. */
const MARGIN = 1;

/**
 * Renders the 3D scene at a low internal resolution and lets CSS scale the canvas up by a whole
 * number with nearest-neighbour filtering, so every game pixel is a crisp N×N block. The width
 * follows the window's aspect ratio; the height stays near `targetHeight` on a 16:9 window and
 * grows with the metres a taller window shows (viewFit), so a metre is the same size in game
 * pixels on every screen. One spare game pixel
 * on every side lets `shift` slide the picture by a fraction of a pixel without showing an edge.
 */
export class PixelView {
  readonly renderer: THREE.WebGLRenderer;
  width = 0;
  height = 0;
  /** Device pixels per game pixel. */
  scale = 1;
  onResize?: (width: number, height: number) => void;
  /** Canvases laid over this one that must move with it (the effects layer). */
  readonly layers: HTMLElement[] = [];
  private lastShift = "";

  constructor(
    container: HTMLElement,
    private readonly targetHeight: number,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
      // For the shadows: each dot of the ground is darkened once.
      stencil: true,
    });
    this.renderer.setPixelRatio(1);
    container.appendChild(this.renderer.domElement);
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    // A background tab or hidden pane reports a 0 × 0 window: the fit is a tiny canvas until the
    // window's resize event brings the real size.
    const fit = fitPixelView(
      window.innerWidth * dpr,
      window.innerHeight * dpr,
      this.targetHeight,
      CONFIG.viewHeightMeters,
      CONFIG.cameraPitchDeg,
      MARGIN,
    );
    this.scale = fit.scale;
    this.width = fit.width;
    this.height = fit.height;
    this.renderer.setSize(this.width, this.height, false);
    const style = this.renderer.domElement.style;
    style.width = `${(this.width * this.scale) / dpr}px`;
    style.height = `${(this.height * this.scale) / dpr}px`;
    this.lastShift = "";
    this.onResize?.(this.width, this.height);
  }

  /** Where the picture's corner is from the window's (game pixels): a little of it is always outside. */
  readonly corner = { x: -MARGIN, y: -MARGIN };
  /** What of it is seen (game pixels). */
  get seen(): { width: number; height: number } {
    return { width: this.width - 2 * MARGIN, height: this.height - 2 * MARGIN };
  }

  /** Slide the picture (and its layers) by (`x`, `y`) game pixels, right and down. */
  shift(x: number, y: number): void {
    this.corner.x = x - MARGIN;
    this.corner.y = y - MARGIN;
    const css = this.scale / (window.devicePixelRatio || 1);
    // Whole device pixels: the upscale stays crisp, and a still camera writes nothing.
    const tx = Math.round((x - MARGIN) * this.scale) * (css / this.scale);
    const ty = Math.round((y - MARGIN) * this.scale) * (css / this.scale);
    const transform = `translate(${tx}px, ${ty}px)`;
    if (transform === this.lastShift) return;
    this.lastShift = transform;
    this.renderer.domElement.style.transform = transform;
    for (const layer of this.layers) layer.style.transform = transform;
  }
}
