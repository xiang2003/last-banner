import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PixelArt } from "../../content/icons";
import type { EnemySwarm } from "../../game/EnemySwarm";
import type { Hero } from "../../game/Hero";
import type { Tale } from "../../game/tale/Tale";
import type { UnitSource } from "../../assets/unitLoader";
import type { Parts } from "../camp/solids";
import { drawArc, groundRing, type GroundRing } from "../groundLight";
import { markerSprite } from "../markers";

/** What a story's picture is drawn from. */
export interface SceneContext {
  readonly tale: Tale;
  readonly swarm: EnemySwarm;
  readonly hero: Hero;
  /** The hero's own model. */
  readonly source: UnitSource | null;
  /** The cloth of the hero's banner. */
  readonly cloth: THREE.Texture | null;
}

/** What is to be seen of one story, built when it begins. */
export interface TaleScene {
  readonly group: THREE.Group;
  /** `t` is the shared clock. */
  update(t: number, dt: number): void;
  /** Nobody will see it again: what it borrowed goes back (the rest is thrown away for it). */
  drop?(): void;
}

/** Everything a story builds of solids shares one material. */
const solidMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

/** One mesh of many solids. */
export function solid(parts: Parts): THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> {
  const mesh = new THREE.Mesh(mergeGeometries(parts), solidMaterial);
  mesh.castShadow = false;
  return mesh;
}

const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const S = new THREE.Vector3();

/** Many of the same thing; what is not placed in a step is not drawn. */
export class Many {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;

  constructor(parts: Parts | THREE.BufferGeometry, most: number, material: THREE.Material = solidMaterial) {
    this.mesh = new THREE.InstancedMesh(
      Array.isArray(parts) ? mergeGeometries(parts) : parts,
      material,
      most,
    );
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  begin(): void {
    this.n = 0;
  }

  /** One more, turned by `yaw`, and leaning by `pitch` and `roll`. */
  put(x: number, y: number, z: number, yaw = 0, size = 1, pitch = 0, roll = 0, tall = size): void {
    if (this.n >= this.mesh.instanceMatrix.count) return;
    Q.setFromEuler(E.set(pitch, yaw, roll, "YXZ"));
    this.mesh.setMatrixAt(this.n++, M.compose(P.set(x, y, z), Q, S.set(size, tall, size)));
  }

  /** The colour of the one put last (it is multiplied with the solids' own). */
  tint(color: THREE.Color): void {
    this.mesh.setColorAt(this.n - 1, color);
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Signs that stand over things (at most `most` at once). */
export class Signs {
  readonly group = new THREE.Group();
  private readonly all: THREE.Sprite[] = [];
  private n = 0;

  constructor(art: PixelArt, most: number, size = 1) {
    for (let k = 0; k < most; k++) {
      const sprite = markerSprite(art, 1 / size);
      sprite.visible = false;
      this.all.push(sprite);
      this.group.add(sprite);
    }
  }

  begin(): void {
    this.n = 0;
  }

  put(x: number, y: number, z: number): THREE.Sprite | null {
    const sprite = this.all[this.n];
    if (!sprite) return null;
    this.n++;
    sprite.visible = true;
    sprite.position.set(x, y, z);
    return sprite;
  }

  end(): void {
    for (let k = this.n; k < this.all.length; k++) this.all[k].visible = false;
  }
}

/** A gauge lying round something: a faint ring, and as much of a bright one as there is. */
export class Gauge {
  readonly group = new THREE.Group();
  private readonly all = groundRing(0.9, 0.22);
  private readonly part = groundRing(0.86, 0.95);

  constructor(color: number, x = 0, z = 0, r = 1) {
    this.all.material.color.setHex(color);
    this.part.material.color.setHex(color);
    this.all.position.y = 0.05;
    this.part.position.y = 0.06;
    this.group.add(this.all, this.part);
    this.at(x, z, r);
  }

  at(x: number, z: number, r: number): void {
    this.group.position.set(x, 0, z);
    this.group.scale.set(r, 1, r);
  }

  show(share: number, color?: THREE.Color): void {
    drawArc(this.part as GroundRing, share);
    if (!color) return;
    this.all.material.color.copy(color);
    this.part.material.color.copy(color);
  }
}

/** All that was made for one story goes with it (what several share stays). */
export function throwAway(group: THREE.Object3D): void {
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const material of [mesh.material].flat()) if (material !== solidMaterial) material.dispose();
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  });
  group.removeFromParent();
}

/** What a ground of its own needs in its shaders: where it is in the world, and coarse noise. */
export const WORLDLY = {
  vertexShader: /* glsl */ `
    varying vec2 vAt;
    void main() {
      vec4 at = modelMatrix * vec4(position, 1.0);
      vAt = at.xz;
      gl_Position = projectionMatrix * viewMatrix * at;
    }`,
  noise: /* glsl */ `
    float taleHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float taleNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(taleHash(i), taleHash(i + vec2(1.0, 0.0)), f.x),
                 mix(taleHash(i + vec2(0.0, 1.0)), taleHash(i + vec2(1.0, 1.0)), f.x), f.y);
    }`,
} as const;

/** A flat piece of ground with a look of its own, over the land's. */
export function ground(
  wide: number,
  deep: number,
  y: number,
  fragment: string,
  uniforms: Record<string, THREE.IUniform> = {},
  transparent = false,
): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, ...uniforms },
      vertexShader: WORLDLY.vertexShader,
      fragmentShader: `varying vec2 vAt; uniform float uTime;${WORLDLY.noise}${fragment}`,
      transparent,
      depthWrite: !transparent,
    }),
  );
  mesh.position.y = y;
  mesh.frustumCulled = false;
  if (transparent) mesh.renderOrder = -2;
  return mesh;
}
