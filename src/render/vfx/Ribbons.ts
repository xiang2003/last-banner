import * as THREE from "three";
import { vfxMaterial, type VfxUniforms } from "./InstanceRing";
import type { Tone } from "./palette";

/** Floats per vertex: place, side, colour, brightness. */
const FLOATS = 8;

const VERTEX = /* glsl */ `
attribute float aSide;
attribute vec4 aTint;
varying float vSide;
varying vec4 vTint;

void main() {
  vSide = aSide;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying float vSide;
varying vec4 vTint;

void main() {
  float heat = vTint.a * (1.0 - abs(vSide) * 0.8);
  if (heat < 0.1) discard;
  gl_FragColor = shown(ramp(heat, mix(vTint.rgb, vec3(1.0), 0.5), vTint.rgb), 0.35) * airy();
}
`;

/**
 * The streaks of light flying things leave behind: strips through the last places each has been,
 * rebuilt every frame (their shape keeps changing) and drawn in one call.
 */
export class Ribbons {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly data: Float32Array;
  private readonly buffer: THREE.InterleavedBuffer;
  private readonly index: Uint16Array;
  private readonly sinPitch: number;
  private vertices = 0;
  private indices = 0;

  /** `points`: how many a frame may use, over all strips. */
  constructor(
    uniforms: VfxUniforms,
    private readonly points: number,
    pitchDeg: number,
    renderOrder: number,
  ) {
    this.sinPitch = Math.sin((pitchDeg * Math.PI) / 180);
    this.data = new Float32Array(points * 2 * FLOATS);
    this.buffer = new THREE.InterleavedBuffer(this.data, FLOATS);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.index = new Uint16Array(points * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.InterleavedBufferAttribute(this.buffer, 3, 0));
    g.setAttribute("aSide", new THREE.InterleavedBufferAttribute(this.buffer, 1, 3));
    g.setAttribute("aTint", new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
    g.setIndex(new THREE.BufferAttribute(this.index, 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, vfxMaterial(uniforms, VERTEX, FRAGMENT));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
  }

  begin(): void {
    this.vertices = 0;
    this.indices = 0;
  }

  /**
   * A strip through `count` places (x, y, z, time; newest first), `width` m to each side at its head
   * and fading to nothing at its tail.
   */
  strip(trail: Float32Array, count: number, width: number, tone: Tone): void {
    if (count < 2 || this.vertices / 2 + count > this.points) return;
    const first = this.vertices;
    const r = ((tone.base >> 16) & 255) / 255;
    const g = ((tone.base >> 8) & 255) / 255;
    const b = (tone.base & 255) / 255;
    for (let k = 0; k < count; k++) {
      const a = Math.max(0, k - 1) * 4;
      const c = Math.min(count - 1, k + 1) * 4;
      // Across the way it went, as the tilted camera sees it, at the strip's own height.
      const dx = trail[a] - trail[c];
      const dy = (trail[c + 2] - trail[a + 2]) * this.sinPitch;
      const len = Math.hypot(dx, dy) || 1;
      const fade = 1 - k / (count - 1);
      const w = (width * (0.25 + 0.75 * fade)) / len;
      const ox = -dy * w;
      const oz = (-dx * w) / this.sinPitch;
      for (const side of [-1, 1]) {
        const o = this.vertices++ * FLOATS;
        const d = this.data;
        d[o] = trail[k * 4] + ox * side;
        d[o + 1] = trail[k * 4 + 1];
        d[o + 2] = trail[k * 4 + 2] + oz * side;
        d[o + 3] = side;
        d[o + 4] = r;
        d[o + 5] = g;
        d[o + 6] = b;
        d[o + 7] = fade;
      }
      if (k === 0) continue;
      const v = first + k * 2;
      for (const i of [v - 2, v - 1, v, v - 1, v + 1, v]) this.index[this.indices++] = i;
    }
  }

  /** Upload what was laid down since `begin`. */
  end(): void {
    const g = this.mesh.geometry;
    this.mesh.visible = this.indices > 0;
    if (this.indices === 0) return;
    g.setDrawRange(0, this.indices);
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.vertices * FLOATS);
    this.buffer.needsUpdate = true;
    const index = g.index!;
    index.clearUpdateRanges();
    index.addUpdateRange(0, this.indices);
    index.needsUpdate = true;
  }
}
