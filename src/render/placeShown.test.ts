import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { placeOnlyShown } from "./placeShown";

/** A scene with a group in it, and in that a thing that never moves of its own accord. */
function stand() {
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  const thing = new THREE.Object3D();
  thing.position.x = 1;
  thing.updateMatrix();
  thing.matrixAutoUpdate = false;
  scene.add(group.add(thing));
  const renderer = { render: (of: THREE.Object3D, _by: THREE.Camera) => of.updateMatrixWorld() };
  placeOnlyShown(renderer);
  const draw = () => renderer.render(scene, new THREE.Camera());
  const at = () => new THREE.Vector3().setFromMatrixPosition(thing.matrixWorld).x;
  return { scene, group, thing, draw, at };
}

describe("what is hidden", () => {
  it("is left where it was while pictures are drawn, and is in its place once it shows again", () => {
    const { group, draw, at } = stand();
    draw();
    expect(at()).toBe(1);
    group.visible = false;
    group.position.x = 10;
    draw();
    expect(at()).toBe(1);
    group.visible = true;
    draw();
    expect(at()).toBe(11);
  });

  it("is put right as well if only something above it has moved meanwhile", () => {
    const { scene, group, thing, draw, at } = stand();
    draw();
    thing.visible = false;
    group.position.x = 5;
    draw();
    draw();
    thing.visible = true;
    draw();
    expect(at()).toBe(6);
    expect(scene.visible).toBe(true);
  });

  it("is worked out as ever when somebody asks for it outside a picture, and bones always", () => {
    const { scene, group, draw, at } = stand();
    group.visible = false;
    group.position.x = 3;
    scene.updateMatrixWorld();
    expect(at()).toBe(4);
    const bone = new THREE.Bone();
    bone.visible = false;
    bone.position.x = 7;
    scene.add(bone);
    draw();
    expect(bone.matrixWorld.elements[12]).toBe(7);
  });
});
