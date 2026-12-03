import * as THREE from "three";

/**
 * Renders the 3D scene at a low internal resolution and lets CSS scale the canvas up by a whole
 * number with nearest-neighbour filtering, so every game pixel is a crisp N×N block. The width
 * follows the window's aspect ratio; the height stays near `targetHeight`.
 */
export class PixelView {
  readonly renderer: THREE.WebGLRenderer;
  width = 0;
  height = 0;
  /** Device pixels per game pixel. */
  scale = 1;
  onResize?: (width: number, height: number) => void;

  constructor(
    container: HTMLElement,
    private readonly targetHeight: number,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
      stencil: false,
    });
    this.renderer.setPixelRatio(1);
    container.appendChild(this.renderer.domElement);
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const deviceW = window.innerWidth * dpr;
    const deviceH = window.innerHeight * dpr;
    this.scale = Math.max(1, Math.round(deviceH / this.targetHeight));
    this.width = Math.ceil(deviceW / this.scale);
    this.height = Math.ceil(deviceH / this.scale);
    this.renderer.setSize(this.width, this.height, false);
    const style = this.renderer.domElement.style;
    style.width = `${(this.width * this.scale) / dpr}px`;
    style.height = `${(this.height * this.scale) / dpr}px`;
    this.onResize?.(this.width, this.height);
  }
}
