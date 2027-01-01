import type * as THREE from "three";

/** A cloned figure nobody will draw again: the textures with the pose of its bones are let go. */
export function dropBones(figure: THREE.Object3D): void {
  figure.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh) mesh.skeleton.dispose();
  });
}
