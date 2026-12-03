import * as THREE from "three";
import { recolorTeam } from "./teamColor";

let toonGradient: THREE.DataTexture | undefined;

/**
 * Three hard light bands: reads as hand-shaded pixel art at low resolution. The darkest band stays
 * fairly bright because the pack's atlases already paint their own shading.
 */
function gradientMap(): THREE.DataTexture {
  if (!toonGradient) {
    toonGradient = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat);
    toonGradient.magFilter = THREE.NearestFilter;
    toonGradient.minFilter = THREE.NearestFilter;
    toonGradient.generateMipmaps = false;
    toonGradient.needsUpdate = true;
  }
  return toonGradient;
}

export function pixelateTexture(texture: THREE.Texture): THREE.Texture {
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

type SourceMaterial = THREE.Material & {
  map?: THREE.Texture | null;
  color?: THREE.Color;
};

export interface UnitMaterialOptions {
  /** Recolour the atlas's team trim to this hue (degrees); see teamColor.ts. */
  teamHue?: number;
}

/** Toon material carrying over a source material's atlas, colour and vertex colours. */
export function makeUnitMaterial(
  source?: THREE.Material,
  options: UnitMaterialOptions = {},
): THREE.MeshToonMaterial {
  const src = source as SourceMaterial | undefined;
  let map = src?.map ?? null;
  if (map && options.teamHue !== undefined) map = recolorTeam(map, options.teamHue);
  if (map) pixelateTexture(map);
  return new THREE.MeshToonMaterial({
    map,
    color: src?.color ? src.color.clone() : new THREE.Color(0xffffff),
    vertexColors: src?.vertexColors ?? false,
    alphaTest: src?.alphaTest ?? 0,
    gradientMap: gradientMap(),
  });
}

/** Replace every mesh material under `root` with a pixel-ready toon material. */
export function applyUnitMaterials(root: THREE.Object3D, options: UnitMaterialOptions = {}): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map((m) => makeUnitMaterial(m, options))
      : makeUnitMaterial(mesh.material, options);
  });
}
