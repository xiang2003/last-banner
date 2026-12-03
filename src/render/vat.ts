import * as THREE from "three";
import { makeUnitMaterial, type UnitMaterialOptions } from "./materials";

/**
 * Vertex animation textures (VAT).
 *
 * A skinned unit's clips are sampled once at load: for every frame, every vertex's skinned position
 * and normal are written into two float textures. Swarm enemies then draw as one InstancedMesh with
 * a vertex shader that reads their frame from those textures, so 400 animated enemies cost one draw
 * call and no per-frame skeleton work on the CPU.
 */

export interface VatClip {
  name: string;
  /** First frame of the clip in the texture. */
  start: number;
  frames: number;
  duration: number;
}

export interface VatData {
  geometry: THREE.BufferGeometry;
  sourceMaterial: THREE.Material;
  positions: THREE.DataTexture;
  normals: THREE.DataTexture;
  textureWidth: number;
  vertexCount: number;
  fps: number;
  clips: Map<string, VatClip>;
}

const TEXTURE_WIDTH = 2048;

export function bakeVat(root: THREE.Object3D, clips: THREE.AnimationClip[], fps: number): VatData {
  let mesh: THREE.SkinnedMesh | undefined;
  root.traverse((o) => {
    if (!mesh && (o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh;
  });
  if (!mesh) throw new Error("bakeVat: no SkinnedMesh in unit");
  if (clips.length === 0) throw new Error("bakeVat: no clips to bake");
  const skinned = mesh;

  const vertexCount = skinned.geometry.attributes.position.count;
  const plan = clips.map((clip) => ({
    clip,
    frames: Math.max(1, Math.round(clip.duration * fps)),
  }));
  const totalFrames = plan.reduce((n, p) => n + p.frames, 0);
  const texels = totalFrames * vertexCount;
  const height = Math.ceil(texels / TEXTURE_WIDTH);
  const posData = new Float32Array(TEXTURE_WIDTH * height * 4);
  const nrmData = new Float32Array(TEXTURE_WIDTH * height * 4);

  const mixer = new THREE.AnimationMixer(root);
  const rootInverse = new THREE.Matrix4();
  const toRoot = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const position = new THREE.Vector3();
  const normal = new THREE.Vector4();
  const n3 = new THREE.Vector3();
  const normalAttr = skinned.geometry.attributes.normal;
  const out = new Map<string, VatClip>();

  let frame = 0;
  for (const { clip, frames } of plan) {
    mixer.stopAllAction();
    const action = mixer.clipAction(clip);
    action.play();
    out.set(clip.name, { name: clip.name, start: frame, frames, duration: frames / fps });

    for (let f = 0; f < frames; f++, frame++) {
      mixer.setTime(f / fps);
      root.updateMatrixWorld(true);
      rootInverse.copy(root.matrixWorld).invert();
      toRoot.multiplyMatrices(rootInverse, skinned.matrixWorld);
      normalMatrix.getNormalMatrix(toRoot);

      for (let v = 0; v < vertexCount; v++) {
        const o = (frame * vertexCount + v) * 4;
        skinned.getVertexPosition(v, position).applyMatrix4(toRoot);
        posData[o] = position.x;
        posData[o + 1] = position.y;
        posData[o + 2] = position.z;
        posData[o + 3] = 1;

        if (normalAttr) {
          normal.set(normalAttr.getX(v), normalAttr.getY(v), normalAttr.getZ(v), 0);
          skinned.applyBoneTransform(v, normal);
          n3.set(normal.x, normal.y, normal.z).applyMatrix3(normalMatrix).normalize();
        } else {
          n3.set(0, 1, 0);
        }
        nrmData[o] = n3.x;
        nrmData[o + 1] = n3.y;
        nrmData[o + 2] = n3.z;
      }
    }
    action.stop();
  }
  mixer.uncacheRoot(root);

  const geometry = skinned.geometry.clone();
  geometry.deleteAttribute("skinIndex");
  geometry.deleteAttribute("skinWeight");
  geometry.morphAttributes = {};

  return {
    geometry,
    sourceMaterial: Array.isArray(skinned.material) ? skinned.material[0] : skinned.material,
    positions: floatTexture(posData, height),
    normals: floatTexture(nrmData, height),
    textureWidth: TEXTURE_WIDTH,
    vertexCount,
    fps,
    clips: out,
  };
}

function floatTexture(data: Float32Array, height: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, TEXTURE_WIDTH, height, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Per-instance animation state, written by the swarm:
 * x = first frame of the clip, y = frame count, z = start time t0 (s, on the shared clock),
 * w = playback speed. A looping clip can start "in the middle" by moving t0 into the past.
 */
export const VAT_ANIM_ATTRIBUTE = "aAnim";
/** Per-instance effects: x = 1 to loop the clip, 0 to hold its last frame; y = flash until (s). */
export const VAT_FX_ATTRIBUTE = "aFx";

/**
 * Toon material whose vertex stage reads position and normal from the VAT. `time` is shared so
 * every swarm animates from the same clock; pausing that clock freezes every swarm.
 */
export function createVatMaterial(
  vat: VatData,
  time: THREE.IUniform<number>,
  options: UnitMaterialOptions = {},
): THREE.MeshToonMaterial {
  const material = makeUnitMaterial(vat.sourceMaterial, options);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uVatPos = { value: vat.positions };
    shader.uniforms.uVatNrm = { value: vat.normals };
    shader.uniforms.uVatWidth = { value: vat.textureWidth };
    shader.uniforms.uVatVertexCount = { value: vat.vertexCount };
    shader.uniforms.uVatFps = { value: vat.fps };
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
uniform highp sampler2D uVatPos;
uniform highp sampler2D uVatNrm;
uniform int uVatWidth;
uniform int uVatVertexCount;
uniform float uVatFps;
uniform float uTime;
attribute vec4 ${VAT_ANIM_ATTRIBUTE};
attribute vec2 ${VAT_FX_ATTRIBUTE};
varying float vVatFlash;
ivec2 vatCoord(int frame) {
  int i = frame * uVatVertexCount + gl_VertexID;
  return ivec2(i % uVatWidth, i / uVatWidth);
}
int vatFrame() {
  float local = max(0.0, floor((uTime - ${VAT_ANIM_ATTRIBUTE}.z) * ${VAT_ANIM_ATTRIBUTE}.w * uVatFps));
  float count = max(${VAT_ANIM_ATTRIBUTE}.y, 1.0);
  float f = ${VAT_FX_ATTRIBUTE}.x > 0.5 ? mod(local, count) : min(local, count - 1.0);
  return int(${VAT_ANIM_ATTRIBUTE}.x + f);
}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        /* glsl */ `ivec2 vatTexel = vatCoord(vatFrame());
vec3 objectNormal = texelFetch(uVatNrm, vatTexel, 0).xyz;
vVatFlash = step(uTime, ${VAT_FX_ATTRIBUTE}.y);`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `vec3 transformed = texelFetch(uVatPos, vatTexel, 0).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
varying float vVatFlash;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(0.85) * vVatFlash;`,
      );
  };
  material.customProgramCacheKey = () => "vat-toon-fx";
  return material;
}
