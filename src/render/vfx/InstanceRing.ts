import * as THREE from "three";
import { COMMON, ON_SCREEN } from "./shaders";

/** Floats in one instance's record: four vec4 attributes, a0 to a3. */
export const STRIDE = 16;
/** Pieces of a buffer to upload one by one; past that, all of it. */
const MAX_RANGES = 8;

/** What every effect shader reads. */
export interface VfxUniforms {
  [name: string]: THREE.IUniform;
  /** The effects' own clock (seconds): it stops when the game does. */
  uTime: THREE.IUniform<number>;
  /** One game pixel, in metres. */
  uPixel: THREE.IUniform<number>;
  /** Where the hero stands (x, z): what is marked `follow` moves with them. */
  uHero: THREE.IUniform<THREE.Vector2>;
  /** Where the hero is on the screen (game pixels): middle, half the width, half the height (0: nowhere). */
  uClear: THREE.IUniform<THREE.Vector4>;
  /** How full the air is of effects (0–1). */
  uCrowd: THREE.IUniform<number>;
  /** How much of the ground burns or bubbles (0–1). */
  uFloor: THREE.IUniform<number>;
  /** How strongly the player wants to see them (0–1). */
  uStrength: THREE.IUniform<number>;
}

export function vfxUniforms(): VfxUniforms {
  return {
    uTime: { value: 0 },
    uPixel: { value: 0.045 },
    uHero: { value: new THREE.Vector2() },
    uClear: { value: new THREE.Vector4() },
    uCrowd: { value: 0 },
    uFloor: { value: 0 },
    uStrength: { value: 1 },
  };
}

/**
 * The material of an effect batch. Shaders write colours as they appear on screen, premultiplied, by way of
 * `shown` (shaders.ts): one draw can hold a fireball's glow and its smoke.
 */
export function vfxMaterial(
  uniforms: VfxUniforms,
  vertexShader: string,
  fragmentShader: string,
  depthTest = true,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    // The same uniform objects in every material: one write moves them all.
    uniforms: { ...uniforms },
    vertexShader: COMMON + vertexShader,
    fragmentShader: COMMON + ON_SCREEN + fragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

/**
 * A pool of instances drawn in one call. An instance's record is written once, when it appears: its
 * whole life (motion, growth, fading) is worked out in the shader from the shared clock, so a
 * thousand sparks in the air cost the CPU nothing. Records form a ring: when all are in use, the
 * oldest makes room.
 */
export class InstanceRing {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material>;
  readonly data: Float32Array;
  private readonly buffer: THREE.InstancedInterleavedBuffer;
  private next = 0;
  private used = 0;
  /** Records written since the last upload (they end just before `next`). */
  private fresh = 0;
  private lastEnd = -Infinity;

  constructor(
    shape: THREE.BufferGeometry,
    material: THREE.Material,
    readonly capacity: number,
    renderOrder: number,
  ) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(shape.getIndex());
    for (const name of Object.keys(shape.attributes)) geometry.setAttribute(name, shape.getAttribute(name));
    this.data = new Float32Array(capacity * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    for (let k = 0; k < 4; k++)
      geometry.setAttribute(`a${k}`, new THREE.InterleavedBufferAttribute(this.buffer, 4, k * 4));
    geometry.instanceCount = 0;
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.visible = false;
    // Instances lie all over the field; the unit shape's own bounds would cull them wrongly.
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
  }

  /** Room for a new instance that lives until `end`: the offset of its record in `data`. */
  take(end: number): number {
    const k = this.next;
    this.next = (k + 1) % this.capacity;
    this.used = Math.max(this.used, k + 1);
    this.fresh = Math.min(this.capacity, this.fresh + 1);
    if (end > this.lastEnd) this.lastEnd = end;
    return k * STRIDE;
  }

  /** Send what was written since the last frame to the GPU; draw nothing once all have ended. */
  commit(now: number): void {
    if (now >= this.lastEnd) this.clear();
    this.mesh.visible = this.used > 0;
    this.mesh.geometry.instanceCount = this.used;
    if (this.fresh === 0) return;
    const from = this.next - this.fresh;
    this.upload(Math.max(0, from), this.next);
    if (from < 0) this.upload(this.capacity + from, this.capacity);
    this.fresh = 0;
  }

  clear(): void {
    this.next = 0;
    this.used = 0;
    this.fresh = 0;
    this.lastEnd = -Infinity;
    this.mesh.visible = false;
  }

  /** Records in use (ended ones are only dropped once all have ended). */
  get count(): number {
    return this.used;
  }

  private upload(from: number, to: number): void {
    if (to <= from) return;
    if (this.buffer.updateRanges.length > MAX_RANGES) {
      // Frames nobody drew (a skipped stretch): send the lot rather than list every piece.
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, this.data.length);
    } else this.buffer.addUpdateRange(from * STRIDE, (to - from) * STRIDE);
    this.buffer.needsUpdate = true;
  }
}
