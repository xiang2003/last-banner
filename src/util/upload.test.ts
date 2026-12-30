import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { uploadUsed } from "./upload";

const buffer = () => new THREE.InstancedBufferAttribute(new Float32Array(3000 * 16), 16);

describe("what goes to the graphics card", () => {
  it("is only the part in use, and always the newest", () => {
    const attribute = buffer();
    uploadUsed(attribute, 80);
    uploadUsed(attribute, 32);
    expect(attribute.updateRanges).toEqual([{ start: 0, count: 32 }]);
    expect(attribute.version).toBe(2);
  });

  it("is nothing at all while none of it is in use", () => {
    const attribute = buffer();
    uploadUsed(attribute, 0);
    expect(attribute.version).toBe(0);
  });
});
