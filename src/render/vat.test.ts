import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { placeholderSkeletonWarrior } from "../assets/placeholderUnit";
import { bakeVat } from "./vat";

function bakedPosition(vat: ReturnType<typeof bakeVat>, frame: number, vertex: number): THREE.Vector3 {
  const o = (frame * vat.vertexCount + vertex) * 4;
  const d = vat.positions.image.data as Uint16Array;
  const half = THREE.DataUtils.fromHalfFloat;
  return new THREE.Vector3(half(d[o]), half(d[o + 1]), half(d[o + 2]));
}

function bakedNormal(vat: ReturnType<typeof bakeVat>, frame: number, vertex: number): THREE.Vector3 {
  const o = (frame * vat.vertexCount + vertex) * 4;
  const d = vat.normals.image.data as Uint8Array;
  return new THREE.Vector3(d[o], d[o + 1], d[o + 2]).divideScalar(255).multiplyScalar(2).subScalar(1);
}

describe("bakeVat", () => {
  const unit = placeholderSkeletonWarrior();
  const walk = THREE.AnimationClip.findByName(unit.animations, "Walk")!;
  const idle = THREE.AnimationClip.findByName(unit.animations, "Idle1")!;
  const fps = 15;
  const vat = bakeVat(unit.scene, [walk, idle], fps);

  it("lays clips out one after another at the sample rate", () => {
    const w = vat.clips.get("Walk")!;
    const i = vat.clips.get("Idle1")!;
    expect(w.start).toBe(0);
    expect(w.frames).toBe(Math.round(walk.duration * fps));
    expect(i.start).toBe(w.frames);
    expect(i.frames).toBe(Math.round(idle.duration * fps));
  });

  it("allocates enough texels for every frame of every vertex", () => {
    const totalFrames = [...vat.clips.values()].reduce((n, c) => n + c.frames, 0);
    const { width, height } = vat.positions.image;
    expect(width * height).toBeGreaterThanOrEqual(totalFrames * vat.vertexCount);
  });

  it("matches the skinned mesh posed by the clip", () => {
    const mesh = unit.scene.getObjectByProperty("isSkinnedMesh", true) as THREE.SkinnedMesh;
    const mixer = new THREE.AnimationMixer(unit.scene);
    mixer.clipAction(walk).play();
    const frame = 4;
    mixer.setTime(frame / fps);
    unit.scene.updateMatrixWorld(true);
    for (const v of [0, 101, vat.vertexCount - 1]) {
      const expected = mesh.getVertexPosition(v, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
      // Half floats: under a millimetre off at this size.
      expect(bakedPosition(vat, frame, v).distanceTo(expected)).toBeLessThan(1e-3);
    }
  });

  it("stores unit normals as bytes", () => {
    for (const v of [0, 101, vat.vertexCount - 1]) {
      expect(bakedNormal(vat, 4, v).length()).toBeCloseTo(1, 1);
    }
  });

  it("actually animates: frames differ", () => {
    const moved = bakedPosition(vat, 0, 0).distanceTo(bakedPosition(vat, 3, 0));
    expect(moved).toBeGreaterThan(0.01);
  });

  it("strips skinning attributes from the instanced geometry", () => {
    expect(vat.geometry.getAttribute("skinIndex")).toBeUndefined();
    expect(vat.geometry.getAttribute("skinWeight")).toBeUndefined();
  });
});
