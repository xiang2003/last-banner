import * as THREE from "three";

const ARC_PARTS = 72;

/** Light lying on something: added to what is there, hides nothing. */
export const lightMaterial = (opacity: number) =>
  new THREE.MeshBasicMaterial({
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

/** A flat ring of radius 1 round the ground, of which an arc can be shown (`drawArc`). */
export type GroundRing = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

export function groundRing(inner: number, opacity: number): GroundRing {
  // From its far side round: an arc of it starts at the top on screen.
  const ring = new THREE.RingGeometry(inner, 1, ARC_PARTS, 1, Math.PI / 2, -Math.PI * 2);
  return new THREE.Mesh(ring.rotateX(-Math.PI / 2), lightMaterial(opacity));
}

/** Show the first `share` (0–1) of the ring. */
export function drawArc(ring: GroundRing, share: number): void {
  ring.geometry.setDrawRange(0, 6 * Math.ceil(Math.max(0, share) * ARC_PARTS));
}
