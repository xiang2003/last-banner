import type * as THREE from "three";
import { SECTIONS, type FrameProfile } from "./FrameProfile";

export interface HudStats {
  enemies: number;
  width: number;
  height: number;
  scale: number;
  heroSource: string;
  enemySource: string;
  vatTexels: number;
  /** CPU time per section; `roll()` is called at each HUD refresh. */
  profile: FrameProfile;
}

/**
 * Performance overlay, refreshed twice a second. Frame time is CPU work per frame (simulation +
 * issuing draw calls), which is what the swarm size mostly drives.
 */
export class Hud {
  private readonly el: HTMLDivElement;
  private frames = 0;
  private cpuMs = 0;
  private worstMs = 0;
  private elapsed = 0;
  private fps = 0;
  private avgCpu = 0;
  private worst = 0;
  visible: boolean;

  constructor(parent: HTMLElement, visible: boolean) {
    this.el = parent.appendChild(document.createElement("div"));
    this.el.className = "hud";
    this.visible = visible;
    this.el.style.display = visible ? "block" : "none";
  }

  toggle(): void {
    this.visible = !this.visible;
    this.el.style.display = this.visible ? "block" : "none";
  }

  frame(dt: number, cpuMs: number, renderer: THREE.WebGLRenderer, stats: HudStats): void {
    this.frames++;
    this.cpuMs += cpuMs;
    this.worstMs = Math.max(this.worstMs, cpuMs);
    this.elapsed += dt;
    if (this.elapsed < 0.5) return;
    stats.profile.roll();
    this.fps = this.frames / this.elapsed;
    this.avgCpu = this.cpuMs / this.frames;
    this.worst = this.worstMs;
    this.frames = 0;
    this.cpuMs = 0;
    this.worstMs = 0;
    this.elapsed = 0;
    if (!this.visible) return;

    const info = renderer.info.render;
    const fpsClass = this.fps < 55 ? ' class="warn"' : "";
    const placeholder =
      stats.heroSource === "placeholder" || stats.enemySource === "placeholder"
        ? '\n<span class="warn">placeholder units (pack not in public/vendor)</span>'
        : "";
    this.el.innerHTML =
      `<span${fpsClass}>FPS   ${this.fps.toFixed(0)}</span>\n` +
      `CPU   ${this.avgCpu.toFixed(2)} ms (worst ${this.worst.toFixed(1)})\n` +
      `      ${SECTIONS.map((k) => `${k} ${stats.profile.average[k].toFixed(2)}`).join("  ")}\n` +
      `draws ${info.calls}   tris ${(info.triangles / 1000).toFixed(0)}k\n` +
      `enemy ${stats.enemies}\n` +
      `res   ${stats.width}×${stats.height} ×${stats.scale}\n` +
      `VAT   ${(stats.vatTexels / 1000).toFixed(0)}k texels\n` +
      `hero  ${stats.heroSource}  enemy ${stats.enemySource}` +
      placeholder;
  }
}
