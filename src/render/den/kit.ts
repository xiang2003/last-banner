import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PixelArt } from "../../content/icons";
import { drawPixelArt } from "../markers";
import type { Parts } from "../camp/solids";

/** What of the den is to be seen: the middle of it, how much has to fit (m), and how far down one looks. */
export interface Shot {
  x: number;
  y: number;
  z: number;
  wide: number;
  tall: number;
  /** Degrees. */
  pitch: number;
  /** What has to fit instead of `wide` where there is more height than width (an upright phone). */
  must?: number;
}

/** One of the den's tables, as one sees it. */
export interface DenSet {
  readonly group: THREE.Group;
  readonly shot: Shot;
  /** `now` runs on whatever is played; `dt` seconds of it have gone by. */
  update(dt: number, now: number): void;
}

/** Solids that stand still, as one mesh in the light of the place. */
export function standing(parts: Parts): THREE.Mesh {
  const mesh = new THREE.Mesh(
    merged(parts),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }),
  );
  return mesh;
}

/** …or as one that shines by itself. */
export function shining(parts: Parts): THREE.Mesh {
  return new THREE.Mesh(
    merged(parts),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
}

export function merged(parts: Parts): THREE.BufferGeometry {
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

const drawings = new WeakMap<PixelArt, THREE.CanvasTexture>();

/** A drawing of the game as a texture, made once. */
export function artTexture(art: PixelArt): THREE.CanvasTexture {
  let texture = drawings.get(art);
  if (!texture) {
    texture = crisp(drawPixelArt(art));
    drawings.set(art, texture);
  }
  return texture;
}

/** A canvas as a texture with hard pixels. */
export function crisp(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A drawing that hangs in the air and always looks at the viewer, `size` metres high. */
export function sign(art: PixelArt, size: number): THREE.Sprite {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: artTexture(art), transparent: true, depthTest: false }),
  );
  sprite.scale.set((size * art.rows[0].length) / art.rows.length, size, 1);
  sprite.renderOrder = 9;
  return sprite;
}

/** A number of its own (0–1) for the `k`th of many. */
export const own = (k: number, salt = 0): number => {
  const s = Math.sin(k * 12.9898 + salt * 78.233 + 1) * 43758.5453;
  return s - Math.floor(s);
};

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
/** From 0 to 1 without a jerk at either end. */
export const eased = (v: number): number => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
