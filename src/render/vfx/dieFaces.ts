import * as THREE from "three";

/** Where the pips of every number lie on its face (−1 to 1 across them). */
export const PIPS: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0]],
  [
    [-1, 1],
    [1, -1],
  ],
  [
    [-1, 1],
    [0, 0],
    [1, -1],
  ],
  [
    [-1, 1],
    [1, -1],
    [-1, -1],
    [1, 1],
  ],
  [
    [-1, 1],
    [1, -1],
    [-1, -1],
    [1, 1],
    [0, 0],
  ],
  [
    [-1, 1],
    [1, -1],
    [-1, -1],
    [1, 1],
    [-1, 0],
    [1, 0],
  ],
];

const H = Math.PI / 2;
/** For every number, the turn that brings it to the top of the die (opposite faces add up to 7). */
export const TOPS: readonly THREE.Quaternion[] = [
  [0, 0],
  [0, H],
  [-H, 0],
  [H, 0],
  [0, -H],
  [Math.PI, 0],
].map(([x, z]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, z)));

const UP = new THREE.Vector3(0, 1, 0);
/** A die at rest lies a little askew: its sides show. */
const ASKEW = 0.3;
const axis = new THREE.Vector3();
const turn = new THREE.Quaternion();

/**
 * Lie a die down with `pips` on top; `left` (radians) is how far it still has to roll the way of `heading`
 * (0: to the right, a quarter turn on: toward the viewer).
 */
export function showFace(into: THREE.Quaternion, pips: number, heading: number, left: number): void {
  into.copy(TOPS[pips - 1]).premultiply(turn.setFromAxisAngle(UP, ASKEW));
  if (left === 0) return;
  // Rolling on, its top goes forward.
  axis.set(Math.sin(heading), 0, -Math.cos(heading));
  into.premultiply(turn.setFromAxisAngle(axis, -left));
}
