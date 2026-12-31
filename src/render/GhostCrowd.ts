import * as THREE from "three";
import type { EnemySwarm } from "../game/EnemySwarm";
import { VAT_ANIM_ATTRIBUTE, VAT_FX_ATTRIBUTE } from "./vat";

/** Per-instance colour (as linear light) and opacity of a ghost. */
const GHOST_ATTRIBUTE = "aGhost";

/** How the light on a figure turns into the light it gives off: in the dark, and how much more at its brightest. */
type Glow = readonly [number, number];
const GHOSTLY: Glow = [0.5, 1.7];

/** A crowd kind's material, turned to one colour of light one can see through. */
function ghostMaterial(source: THREE.Material, [dark, light]: Glow): THREE.Material {
  const material = source.clone();
  material.transparent = true;
  // Its own far side stays hidden, so it reads as a figure and not as a tangle.
  material.depthWrite = true;
  const compile = source.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(source, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
attribute vec4 ${GHOST_ATTRIBUTE};
varying vec4 vGhost;`,
      )
      .replace("void main() {", /* glsl */ `void main() {\nvGhost = ${GHOST_ATTRIBUTE};`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>\nvarying vec4 vGhost;`)
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `#include <opaque_fragment>
float ghostLight = dot(gl_FragColor.rgb, vec3(0.3, 0.55, 0.15));
gl_FragColor = vec4(vGhost.rgb * (${dark.toFixed(2)} + ${light.toFixed(2)} * ghostLight), vGhost.a);`,
      );
  };
  material.customProgramCacheKey = () => `vat-toon-ghost ${dark} ${light}`;
  return material;
}

interface Layer {
  mesh: THREE.InstancedMesh;
  anim: THREE.InstancedBufferAttribute;
  fx: THREE.InstancedBufferAttribute;
  ghost: THREE.InstancedBufferAttribute;
  /** The walking clip: first frame, frames. */
  start: number;
  frames: number;
  n: number;
}

/** Ghosts of the crowd: figures of light in the shape of its kinds, one draw call for each kind. */
export class GhostCrowd {
  readonly group = new THREE.Group();
  private readonly layers = new Map<number, Layer>();
  private readonly m = new THREE.Matrix4();
  /** Which of its layer the last one placed is. */
  placed = 0;

  constructor(
    private readonly swarm: EnemySwarm,
    private readonly capacity: number,
    /** Not ghosts after all, but more of the crowd as it is. */
    private readonly solid = false,
    private readonly glow: Glow = GHOSTLY,
  ) {}

  has(kind: number): boolean {
    return this.layers.has(kind);
  }

  /** Have kind `kind` ready to draw; false while its model is not in. */
  prepare(kind: number): boolean {
    if (this.layers.has(kind)) return true;
    const look = this.swarm.lookOf(kind);
    if (!look) return false;
    // The crowd's own vertices, with instances of its own.
    const from = look.mesh.geometry;
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(from.getIndex());
    for (const name of Object.keys(from.attributes))
      if (name !== VAT_ANIM_ATTRIBUTE && name !== VAT_FX_ATTRIBUTE)
        geometry.setAttribute(name, from.getAttribute(name));
    const own = (name: string, size: number) => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(this.capacity * size), size);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      return attribute;
    };
    const anim = own(VAT_ANIM_ATTRIBUTE, 4);
    const fx = own(VAT_FX_ATTRIBUTE, 2);
    const ghost = own(GHOST_ATTRIBUTE, 4);
    const mesh = new THREE.InstancedMesh(
      geometry,
      this.solid ? look.mesh.material : ghostMaterial(look.mesh.material as THREE.Material, this.glow),
      this.capacity,
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    // Above the warnings on the ground, below sparks.
    if (!this.solid) mesh.renderOrder = 4.5;
    this.group.add(mesh);
    this.layers.set(kind, { mesh, anim, fx, ghost, start: look.walk.start, frames: look.walk.frames, n: 0 });
    return true;
  }

  begin(): void {
    for (const layer of this.layers.values()) layer.n = 0;
  }

  /** One ghost of kind `kind` for this frame; `seed` puts it out of step with the others. */
  add(
    kind: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale: number,
    color: THREE.Color,
    alpha: number,
    seed: number,
  ): void {
    this.m.makeRotationY(yaw);
    this.m.scale(SCALE.setScalar(scale)).setPosition(x, y, z);
    this.place(kind, this.m, seed)?.setXYZW(this.placed, color.r, color.g, color.b, alpha);
  }

  /** One of kind `kind` as `matrix` puts it; returns where its colour goes (null: no room, or no model yet). */
  place(kind: number, matrix: THREE.Matrix4, seed: number): THREE.InstancedBufferAttribute | null {
    if (!this.prepare(kind)) return null;
    const layer = this.layers.get(kind)!;
    if (layer.n >= this.capacity) return null;
    const k = (this.placed = layer.n++);
    layer.mesh.setMatrixAt(k, matrix);
    layer.anim.setXYZW(k, layer.start, layer.frames, -(seed % 1) * 3, 1.7);
    layer.fx.setXY(k, 1, -1);
    return layer.ghost;
  }

  commit(): void {
    for (const { mesh, anim, fx, ghost, n } of this.layers.values()) {
      mesh.count = n;
      mesh.visible = n > 0;
      if (n === 0) continue;
      mesh.instanceMatrix.needsUpdate = anim.needsUpdate = fx.needsUpdate = ghost.needsUpdate = true;
    }
  }
}

const SCALE = new THREE.Vector3();
