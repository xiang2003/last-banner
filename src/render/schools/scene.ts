import * as THREE from "three";

export interface Spot {
  readonly x: number;
  readonly z: number;
}

/** What of a school lies, flies or circles on the field. It reads the school's rule and nothing else. */
export interface SchoolScene {
  readonly group: THREE.Group;
  /** `now`: the run's clock (s). */
  update(now: number, hero: Spot): void;
}

export const TAU = Math.PI * 2;

/** `most` of one thing, none of them there yet. */
export function many(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  most: number,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

/** Built of simple solids (camp/solids.ts), each face in its own colour. */
export const plain = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/** So many of them are there, and have moved. */
export function show(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** How large a thing is that was put down `age` seconds ago: it springs up a little too far, and settles. */
export const popped = (age: number, over = 0.25): number =>
  age < over ? Math.sin((age / over) * 1.9) : 1 - Math.max(0, 0.054 - (age - over) * 0.4);
