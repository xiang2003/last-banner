import * as THREE from "three";

/** Seconds a patch takes to appear, and the share of its life spent fading out. */
const FADE_IN = 0.15;
const FADE_OUT = 0.3;
const Y = 0.03;

interface Slot {
  x: number;
  z: number;
  radius: number;
  color: number;
  age: number;
  duration: number;
  opacity: number;
  alive: boolean;
}

/**
 * Lasting patches of ground (poison clouds, fire trails), all drawn in one call: an instanced disc
 * with its own colour and opacity per patch. A poison-and-fire build keeps dozens on screen at once,
 * and one mesh each cost one draw call each (docs/DECISIONS.md, 48).
 *
 * MeshBasicMaterial has per-instance colour but not per-instance opacity, so the shader is patched
 * to multiply its alpha by an `instanceAlpha` attribute.
 */
export class GroundPatches {
  readonly mesh: THREE.InstancedMesh;
  private readonly slots: Slot[] = [];
  private readonly alpha: THREE.InstancedBufferAttribute;
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();

  constructor(readonly capacity: number) {
    const geometry = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    this.alpha.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("instanceAlpha", this.alpha);
    const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float instanceAlpha;\nvarying float vInstanceAlpha;",
        )
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvInstanceAlpha = instanceAlpha;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vInstanceAlpha;")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= vInstanceAlpha;");
    };
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    // Creates the per-instance colour buffer.
    for (let i = 0; i < capacity; i++) this.mesh.setColorAt(i, this.color.setHex(0xffffff));
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Patches lie all over the field; per-mesh bounds would cull them wrongly.
    this.mesh.frustumCulled = false;
    // Under everything else on the ground (bursts, and the enemies' danger markings, which must stay
    // readable), blending normally: a stain on the ground, not a flash.
    this.mesh.renderOrder = 0;
    this.mesh.count = 0;
    for (let i = 0; i < capacity; i++) {
      this.slots.push({ x: 0, z: 0, radius: 0, color: 0, age: 0, duration: 0, opacity: 0, alive: false });
    }
  }

  /**
   * A patch of `radius` at (x, z) that stays `duration` seconds, fading in and out. When all are in
   * use, the one nearest its end makes room.
   */
  add(x: number, z: number, radius: number, color: number, duration: number, opacity: number): void {
    let pick = this.slots[0];
    for (const s of this.slots) {
      if (!s.alive) {
        pick = s;
        break;
      }
      if (s.age / s.duration > pick.age / pick.duration) pick = s;
    }
    pick.x = x;
    pick.z = z;
    pick.radius = radius;
    pick.color = color;
    pick.age = 0;
    pick.duration = duration;
    pick.opacity = opacity;
    pick.alive = true;
  }

  /** Patches showing right now. */
  get shown(): number {
    let n = 0;
    for (const s of this.slots) if (s.alive) n++;
    return n;
  }

  /** Age the patches and write the living ones into the instance buffers. */
  update(dt: number): void {
    let n = 0;
    for (const s of this.slots) {
      if (!s.alive) continue;
      s.age += dt;
      if (s.age >= s.duration) {
        s.alive = false;
        continue;
      }
      const fadeIn = Math.min(1, s.age / FADE_IN);
      const fadeOut = Math.min(1, (s.duration - s.age) / (s.duration * FADE_OUT));
      this.matrix.makeScale(s.radius, 1, s.radius).setPosition(s.x, Y, s.z);
      this.mesh.setMatrixAt(n, this.matrix);
      this.mesh.setColorAt(n, this.color.setHex(s.color));
      this.alpha.setX(n, s.opacity * Math.min(fadeIn, fadeOut));
      n++;
    }
    this.mesh.count = n;
    if (n > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor!.needsUpdate = true;
      this.alpha.needsUpdate = true;
    }
  }

  clear(): void {
    for (const s of this.slots) s.alive = false;
    this.mesh.count = 0;
  }
}
