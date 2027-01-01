import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { dropBones } from "./bones";

describe("dropBones", () => {
  it("lets go of the pose textures of everything in a figure, and leaves its shape alone", () => {
    const figure = new THREE.Group();
    const geometry = new THREE.BoxGeometry();
    let disposed = 0;
    geometry.addEventListener("dispose", () => disposed++);
    const meshes = [0, 1].map(() => {
      const bone = new THREE.Bone();
      const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
      mesh.add(bone);
      mesh.bind(new THREE.Skeleton([bone]));
      mesh.skeleton.computeBoneTexture();
      figure.add(mesh);
      return mesh;
    });
    expect(meshes.every(({ skeleton }) => skeleton.boneTexture !== null)).toBe(true);
    dropBones(figure);
    expect(meshes.every(({ skeleton }) => skeleton.boneTexture === null)).toBe(true);
    expect(disposed).toBe(0);
  });
});
