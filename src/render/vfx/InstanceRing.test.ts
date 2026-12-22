import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { InstanceRing, STRIDE } from "./InstanceRing";

const make = (capacity: number) =>
  new InstanceRing(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(), capacity, 0);

/** The pieces of the buffer (in instances) waiting to be sent to the GPU. */
function pending(ring: InstanceRing): [number, number][] {
  const { data } = ring.mesh.geometry.getAttribute("a0") as THREE.InterleavedBufferAttribute;
  return data.updateRanges.map((r) => [r.start / STRIDE, r.count / STRIDE]);
}

describe("InstanceRing", () => {
  it("draws what was taken, until the last of it has ended", () => {
    const ring = make(8);
    ring.commit(0);
    expect(ring.mesh.visible).toBe(false);
    ring.take(1);
    ring.take(3);
    ring.commit(0.5);
    expect(ring.mesh.visible).toBe(true);
    expect(ring.mesh.geometry.instanceCount).toBe(2);
    ring.commit(2);
    expect(ring.count).toBe(2);
    ring.commit(3);
    expect(ring.count).toBe(0);
    expect(ring.mesh.visible).toBe(false);
  });

  it("makes room by dropping the oldest", () => {
    const ring = make(3);
    const at = [1, 2, 3, 4, 5].map((end) => ring.take(end) / STRIDE);
    expect(at).toEqual([0, 1, 2, 0, 1]);
    ring.commit(0);
    expect(ring.mesh.geometry.instanceCount).toBe(3);
  });

  it("uploads only what is new, in two pieces when it wraps round", () => {
    const ring = make(4);
    ring.take(9);
    ring.take(9);
    ring.take(9);
    ring.commit(0);
    expect(pending(ring)).toEqual([[0, 3]]);
    ring.take(9);
    ring.take(9);
    ring.commit(0);
    expect(pending(ring).slice(1)).toEqual([
      [0, 1],
      [3, 1],
    ]);
  });

  it("sends the whole buffer rather than an endless list when nobody drew for a while", () => {
    const ring = make(64);
    for (let k = 0; k < 40; k++) {
      ring.take(9);
      ring.commit(0);
    }
    expect(pending(ring).length).toBeLessThan(12);
    expect(pending(ring)[0]).toEqual([0, 64]);
  });

  it("can be cleared at any time, twice over", () => {
    const ring = make(4);
    ring.take(9);
    ring.clear();
    ring.clear();
    ring.commit(0);
    expect(ring.mesh.visible).toBe(false);
    expect(ring.take(9)).toBe(0);
  });
});
