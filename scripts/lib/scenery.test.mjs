import { describe, expect, it } from "vitest";
import { bounds, parseMtl, parseObj, readGlbJson, writeGlb } from "./scenery.mjs";

const MTL = `# Blender MTL
newmtl Bark
Ns 96
Kd 0.1 0.2 0.3
newmtl Leaves
Kd 0.5 0.6 0.7
`;

// A unit quad (Bark) and a triangle (Leaves) sharing vertex 2; faces use v/vt/vn and a negative index.
const OBJ = `o Tree
v 0 0 0
v 1 0 0
v 1 1 0
v 0 1 0
v 2 2 0
vt 0 0
vn 0 0 1
usemtl Bark
f 1/1/1 2/1/1 3/1/1 4/1/1
usemtl Leaves
f 2/1/1 5/1/1 -3/1/1
`;

describe("parseMtl", () => {
  it("reads each material's diffuse colour", () => {
    const colors = parseMtl(MTL);
    expect(colors.get("Bark")).toEqual([0.1, 0.2, 0.3]);
    expect(colors.get("Leaves")).toEqual([0.5, 0.6, 0.7]);
  });
});

describe("parseObj", () => {
  const colors = parseMtl(MTL);
  const mesh = parseObj(OBJ, (m) => colors.get(m));

  it("fans polygons into triangles", () => {
    expect(mesh.indices).toEqual([0, 1, 2, 0, 2, 3, 4, 5, 6]);
  });

  it("splits a vertex shared by two materials, so each face keeps its colour", () => {
    expect(mesh.positions.length / 3).toBe(7);
    expect(mesh.positions.slice(12, 15)).toEqual([1, 0, 0]);
    expect(mesh.colors.slice(0, 3)).toEqual([0.1, 0.2, 0.3]);
    expect(mesh.colors.slice(12, 15)).toEqual([0.5, 0.6, 0.7]);
  });

  it("resolves negative (relative) indices", () => {
    expect(mesh.positions.slice(18, 21)).toEqual([1, 1, 0]);
  });
});

describe("writeGlb", () => {
  const mesh = {
    name: "Tree",
    positions: [0, 0, 0, 1, 0, 0, 0, 2, 0],
    colors: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    indices: [0, 1, 2],
  };
  const glb = writeGlb([mesh, { ...mesh, name: "Rock" }]);
  const json = readGlbJson(glb);

  it("writes a valid binary glTF header with a 4-byte aligned length", () => {
    const view = new DataView(glb.buffer);
    expect(view.getUint32(0, true)).toBe(0x46546c67);
    expect(view.getUint32(8, true)).toBe(glb.byteLength);
    expect(glb.byteLength % 4).toBe(0);
  });

  it("names a node and mesh after each model, with positions, colours and indices", () => {
    expect(json.nodes.map((n) => n.name)).toEqual(["Tree", "Rock"]);
    const prim = json.meshes[0].primitives[0];
    const position = json.accessors[prim.attributes.POSITION];
    expect(position.min).toEqual([0, 0, 0]);
    expect(position.max).toEqual([1, 2, 0]);
    expect(json.accessors[prim.attributes.COLOR_0]).toMatchObject({ type: "VEC4", normalized: true });
    expect(json.accessors[prim.indices].count).toBe(3);
  });

  it("keeps every buffer view inside the binary chunk and 4-byte aligned", () => {
    for (const v of json.bufferViews) {
      expect(v.byteOffset % 4).toBe(0);
      expect(v.byteOffset + v.byteLength).toBeLessThanOrEqual(json.buffers[0].byteLength);
    }
  });
});

describe("bounds", () => {
  it("spans every vertex", () => {
    expect(bounds([1, 2, 3, -1, 5, 0])).toEqual({ min: [-1, 2, 0], max: [1, 5, 3] });
  });
});
