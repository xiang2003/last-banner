import type * as THREE from "three";

/**
 * The first `floats` of a buffer have been written anew: only they go to the graphics card, and with none of
 * them in use nothing does. (Marked as changed without a range, a buffer is sent whole, however long it is.)
 */
export function uploadUsed(attribute: THREE.BufferAttribute, floats: number): void {
  if (floats <= 0) return;
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, floats);
  attribute.needsUpdate = true;
}
