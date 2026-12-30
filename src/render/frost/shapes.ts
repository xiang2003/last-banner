import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** `g` in one colour, without anything but its triangles: ready to be put together with others. */
export function dyed(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const plain = g.index ? g.toNonIndexed() : g;
  plain.deleteAttribute("uv");
  const { r, g: green, b } = new THREE.Color(hex);
  const count = plain.getAttribute("position").count;
  const rgb = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) rgb.set([r, green, b], k * 3);
  plain.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
  return plain;
}

/** Several `dyed` shapes as one. */
export const joined = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts);

/** Flat on the ground instead of standing before the camera. */
export const flat = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-Math.PI / 2);

/** An instanced mesh with nothing in it yet; its bounds are the whole field. */
export function pool<M extends THREE.Material>(
  shape: THREE.BufferGeometry,
  material: M,
  capacity: number,
  colored = false,
): THREE.InstancedMesh<THREE.BufferGeometry, M> {
  const mesh = new THREE.InstancedMesh(shape, material, capacity);
  // Instance colours need their attribute before the shaders compile.
  if (colored) mesh.setColorAt(0, new THREE.Color(0, 0, 0));
  mesh.count = 0;
  mesh.frustumCulled = false;
  return mesh;
}

/** Something that shows on snow, where light that is only added would not. (`groundRing` lies face down.) */
export const cinder = (color: number, opacity: number): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
