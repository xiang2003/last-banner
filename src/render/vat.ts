import * as THREE from "three";
import { makeUnitMaterial, type UnitMaterialOptions } from "./materials";

/**
 * Vertex animation textures (VAT).
 *
 * A skinned unit's clips are sampled once at load: for every frame, every vertex's skinned position
 * and normal are written into two textures. Swarm enemies then draw as one InstancedMesh with
 * a vertex shader that reads their frame from those textures, so 400 animated enemies cost one draw
 * call and no per-frame skeleton work on the CPU.
 *
 * Positions are half floats (under a millimetre off for a unit a couple of metres tall, far below a
 * game pixel) and normals are bytes: 12 bytes per vertex per frame instead of 32 with full floats,
 * which matters for integrated GPUs and phones (all enemies' textures went from about 38 MB to 14).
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
  const posData = new Uint16Array(TEXTURE_WIDTH * height * 4);
  const nrmData = new Uint8Array(TEXTURE_WIDTH * height * 4);
  const one = THREE.DataUtils.toHalfFloat(1);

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
        posData[o] = THREE.DataUtils.toHalfFloat(position.x);
        posData[o + 1] = THREE.DataUtils.toHalfFloat(position.y);
        posData[o + 2] = THREE.DataUtils.toHalfFloat(position.z);
        posData[o + 3] = one;

        if (normalAttr) {
          normal.set(normalAttr.getX(v), normalAttr.getY(v), normalAttr.getZ(v), 0);
          skinned.applyBoneTransform(v, normal);
          n3.set(normal.x, normal.y, normal.z).applyMatrix3(normalMatrix).normalize();
        } else {
          n3.set(0, 1, 0);
        }
        nrmData[o] = toByte(n3.x);
        nrmData[o + 1] = toByte(n3.y);
        nrmData[o + 2] = toByte(n3.z);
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
    positions: dataTexture(posData, height, THREE.HalfFloatType),
    normals: dataTexture(nrmData, height, THREE.UnsignedByteType),
    textureWidth: TEXTURE_WIDTH,
    vertexCount,
    fps,
    clips: out,
  };
}

/** A unit-vector component (−1…1) as a byte; the shader reads it back as `byte / 255 * 2 − 1`. */
function toByte(v: number): number {
  return Math.round((Math.min(1, Math.max(-1, v)) * 0.5 + 0.5) * 255);
}

function dataTexture(
  data: Uint16Array | Uint8Array,
  height: number,
  type: THREE.TextureDataType,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, TEXTURE_WIDTH, height, THREE.RGBAFormat, type);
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
/**
 * Per-instance effects: x = 1 to loop the clip, 0 to hold its last frame, plus 2 × a tint (1 =
 * warded, gold; 2 = poisoned, green; 3 = roused, red; 4 = a shade, cold and pale; 5 = hard to make out;
 * 6 = asleep, still and dark; 7 = a figure of ink; 8 = of stone, stiff in its steps); y = flash until (s).
 */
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
varying float vVatTint;
ivec2 vatCoord(int frame) {
  int i = frame * uVatVertexCount + gl_VertexID;
  return ivec2(i % uVatWidth, i / uVatWidth);
}
int vatFrame() {
  float local = max(0.0, floor((uTime - ${VAT_ANIM_ATTRIBUTE}.z) * ${VAT_ANIM_ATTRIBUTE}.w * uVatFps));
  float count = max(${VAT_ANIM_ATTRIBUTE}.y, 1.0);
  // (Whoever sleeps stands as it stood in the middle of a step.)
  if (${VAT_FX_ATTRIBUTE}.x > 11.5 && ${VAT_FX_ATTRIBUTE}.x < 13.5) local = floor(fract(${VAT_ANIM_ATTRIBUTE}.z * 7.31) * count);
  if (${VAT_FX_ATTRIBUTE}.x > 15.5) local = floor(local / 6.0) * 6.0;
  float f = mod(${VAT_FX_ATTRIBUTE}.x, 2.0) > 0.5 ? mod(local, count) : min(local, count - 1.0);
  return int(${VAT_ANIM_ATTRIBUTE}.x + f);
}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        /* glsl */ `ivec2 vatTexel = vatCoord(vatFrame());
vec3 objectNormal = texelFetch(uVatNrm, vatTexel, 0).xyz * 2.0 - 1.0;
vVatFlash = step(uTime, ${VAT_FX_ATTRIBUTE}.y);
vVatTint = floor(${VAT_FX_ATTRIBUTE}.x / 2.0 + 0.01);`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `vec3 transformed = texelFetch(uVatPos, vatTexel, 0).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
varying float vVatFlash;
varying float vVatTint;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
if (vVatTint > 4.5 && vVatTint < 5.5 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;
if (vVatTint > 7.5) diffuseColor.rgb = vec3(0.56, 0.54, 0.5) * (0.3 + dot(diffuseColor.rgb, vec3(0.75)));
else if (vVatTint > 6.5) diffuseColor.rgb = vec3(0.035, 0.045, 0.09) + vec3(0.1, 0.12, 0.17) * dot(diffuseColor.rgb, vec3(0.6));
else if (vVatTint > 5.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.4))), 0.45) * vec3(0.5, 0.58, 0.86);
if (vVatTint > 3.5 && vVatTint < 4.5) diffuseColor.rgb = vec3(0.3, 0.48, 0.72) * (0.08 + dot(diffuseColor.rgb, vec3(0.6)));
totalEmissiveRadiance += vec3(0.85) * vVatFlash;
totalEmissiveRadiance += vVatTint > 6.5 ? vec3(0.0) : vVatTint > 5.5 ? vec3(0.0, 0.02, 0.09) : vVatTint > 4.5 ? vec3(0.0) : vVatTint > 3.5 ? vec3(0.03, 0.11, 0.22) : vVatTint > 2.5 ? vec3(0.38, 0.04, 0.03) : vVatTint > 1.5 ? vec3(0.08, 0.35, 0.04) : vVatTint > 0.5 ? vec3(0.45, 0.34, 0.08) : vec3(0.0);`,
      );
  };
  material.customProgramCacheKey = () => "vat-toon-fx";
  return material;
}
