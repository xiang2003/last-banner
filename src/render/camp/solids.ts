import * as THREE from "three";

/** Something built of simple solids, each in one colour; drawn as one mesh with all the others. */
export type Parts = THREE.BufferGeometry[];

export const WOOD = 0x7a5432;
export const DARK_WOOD = 0x553820;
export const GOLD = 0xffce50;
export const PAPER = 0xe8d8b0;

/** `geometry` in one colour. */
export function painted(geometry: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  return paintedBy(geometry, () => color);
}

/** …or each of its faces in the colour `pick` gives for the face's middle. */
export function paintedBy(
  geometry: THREE.BufferGeometry,
  pick: (middle: THREE.Vector3) => number,
): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position } = g.attributes;
  const colors = new Float32Array(position.count * 3);
  const middle = new THREE.Vector3();
  const color = new THREE.Color();
  for (let v = 0; v < position.count; v += 3) {
    middle.set(0, 0, 0);
    for (let k = v; k < v + 3; k++) {
      middle.x += position.getX(k) / 3;
      middle.y += position.getY(k) / 3;
      middle.z += position.getZ(k) / 3;
    }
    color.setHex(pick(middle));
    for (let k = v; k < v + 3; k++) color.toArray(colors, k * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

export const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) =>
  painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

/** An upright rod with its foot at (x, y, z). */
export const rod = (r: number, h: number, x: number, y: number, z: number, color: number, sides = 6) =>
  painted(new THREE.CylinderGeometry(r * 0.85, r, h, sides).translate(x, y + h / 2, z), color);

/** Turn a thing and put it in its place. */
export function put(parts: Parts, x: number, z: number, yaw = 0): Parts {
  for (const part of parts) part.rotateY(yaw).translate(x, 0, z);
  return parts;
}

export const ball = (r: number, x: number, y: number, z: number, color: number, detail = 1) =>
  painted(new THREE.IcosahedronGeometry(r, detail).translate(x, y, z), color);

/** A cone with the middle of its foot at (x, y, z). */
export const cone = (
  r: number,
  h: number,
  x: number,
  y: number,
  z: number,
  color: number,
  sides = 7,
): THREE.BufferGeometry => painted(new THREE.ConeGeometry(r, h, sides).translate(x, y + h / 2, z), color);

/** Whatever has come down lies on the faces that look up: on so many of them, but not on those in a colour of `not`. */
export function snowed(
  part: THREE.BufferGeometry,
  color: number,
  share: number,
  not: readonly number[] = [],
): void {
  const { position, color: colors } = part.attributes;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const white = new THREE.Color(color);
  const own = new THREE.Color();
  for (let v = 0; v < position.count; v += 3) {
    a.fromBufferAttribute(position, v);
    b.fromBufferAttribute(position, v + 1).sub(a);
    c.fromBufferAttribute(position, v + 2).sub(a);
    const up = b.cross(c);
    if (up.y < LOOKS_UP * up.length()) continue;
    const speck = Math.sin(a.x * 12.9898 + a.z * 78.233 + v) * 43758.5453;
    if (speck - Math.floor(speck) > share) continue;
    if (not.includes(own.fromBufferAttribute(colors as THREE.BufferAttribute, v).getHex())) continue;
    for (let k = v; k < v + 3; k++) white.toArray(colors.array, k * 3);
  }
}

/** How far up (1: straight up). */
const LOOKS_UP = 0.42;

export function crate(size: number, x: number, z: number, y = 0): Parts {
  const h = size * 0.86;
  return [
    box(size, h, size, x, y + h / 2, z, WOOD),
    box(size * 1.04, h * 0.14, size * 1.04, x, y + h * 0.12, z, DARK_WOOD),
    box(size * 1.04, h * 0.14, size * 1.04, x, y + h * 0.88, z, DARK_WOOD),
  ];
}
