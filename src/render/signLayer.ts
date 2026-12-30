import type * as THREE from "three";

/**
 * What is told to the player and is no thing in the world (life bars, arrows, icons over heads) is drawn on
 * a layer of its own: the camera of the battlefield sees it, a mirror does not.
 */
export const SIGN_LAYER = 2;

export function asSign<T extends THREE.Object3D>(object: T): T {
  object.layers.set(SIGN_LAYER);
  return object;
}
