// Pure helpers for scripts/build-scenery.mjs (tested in scenery.test.mjs): read the nature packs'
// OBJ/MTL files and pack the models into one binary glTF the game loads.

/** Diffuse colour (linear RGB, 0..1) of each material in an MTL file. */
export function parseMtl(text) {
  const colors = new Map();
  let current = null;
  for (const raw of text.split(/\r?\n/)) {
    const [key, ...rest] = raw.trim().split(/\s+/);
    if (key === "newmtl") current = rest.join(" ");
    else if (key === "Kd" && current !== null) colors.set(current, rest.slice(0, 3).map(Number));
  }
  return colors;
}

/**
 * An OBJ model as an indexed triangle mesh with one colour per vertex, taken from the material
 * of the face it belongs to. A vertex used by faces of two materials is split in two; texture
 * coordinates and normals are dropped (the game shades scenery flat). Polygons become fans.
 * `colorOf(material)` gives a material's linear RGB.
 */
export function parseObj(text, colorOf) {
  const source = [];
  const positions = [];
  const colors = [];
  const indices = [];
  const seen = new Map();
  let material = "";
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("v ")) {
      const [, x, y, z] = line.split(/\s+/);
      source.push([Number(x), Number(y), Number(z)]);
    } else if (line.startsWith("usemtl ")) {
      material = line.slice(7).trim();
    } else if (line.startsWith("f ")) {
      const corners = line
        .split(/\s+/)
        .slice(1)
        .map((token) => {
          const n = Number(token.split("/")[0]);
          const v = n < 0 ? source.length + n : n - 1;
          const key = `${v}|${material}`;
          let index = seen.get(key);
          if (index === undefined) {
            index = positions.length / 3;
            seen.set(key, index);
            positions.push(...source[v]);
            colors.push(...colorOf(material));
          }
          return index;
        });
      for (let i = 1; i + 1 < corners.length; i++) indices.push(corners[0], corners[i], corners[i + 1]);
    }
  }
  return { positions, colors, indices };
}

/** Axis-aligned bounds of a flat xyz array. */
export function bounds(positions) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], positions[i + k]);
      max[k] = Math.max(max[k], positions[i + k]);
    }
  }
  return { min, max };
}

const FLOAT = 5126;
const UNSIGNED_SHORT = 5123;
const UNSIGNED_INT = 5125;
const ARRAY_BUFFER = 34962;
const ELEMENT_ARRAY_BUFFER = 34963;

/**
 * A binary glTF with one node and mesh per model, named after it. Positions are float, colours
 * normalised unsigned shorts (RGBA, so each vertex stays 4-byte aligned), indices 16- or 32-bit.
 */
export function writeGlb(models) {
  const chunks = [];
  let offset = 0;
  const bufferViews = [];
  const accessors = [];
  const push = (bytes, target) => {
    const padded = Math.ceil(bytes.byteLength / 4) * 4;
    const out = new Uint8Array(padded);
    out.set(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    chunks.push(out);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.byteLength, target });
    offset += padded;
    return bufferViews.length - 1;
  };

  const meshes = models.map((model) => {
    const count = model.positions.length / 3;
    const { min, max } = bounds(model.positions);
    const position = accessors.length;
    accessors.push({
      bufferView: push(new Float32Array(model.positions), ARRAY_BUFFER),
      componentType: FLOAT,
      count,
      type: "VEC3",
      min,
      max,
    });

    const rgba = new Uint16Array(count * 4);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) {
        const c = Math.min(1, Math.max(0, model.colors[i * 3 + k]));
        rgba[i * 4 + k] = Math.round(c * 65535);
      }
      rgba[i * 4 + 3] = 65535;
    }
    const color = accessors.length;
    accessors.push({
      bufferView: push(rgba, ARRAY_BUFFER),
      componentType: UNSIGNED_SHORT,
      normalized: true,
      count,
      type: "VEC4",
    });

    const wide = count > 65535;
    const index = accessors.length;
    accessors.push({
      bufferView: push(
        wide ? new Uint32Array(model.indices) : new Uint16Array(model.indices),
        ELEMENT_ARRAY_BUFFER,
      ),
      componentType: wide ? UNSIGNED_INT : UNSIGNED_SHORT,
      count: model.indices.length,
      type: "SCALAR",
    });
    return {
      name: model.name,
      primitives: [{ attributes: { POSITION: position, COLOR_0: color }, indices: index }],
    };
  });

  const json = {
    asset: { version: "2.0", generator: "last-banner build-scenery" },
    scene: 0,
    scenes: [{ nodes: models.map((_, i) => i) }],
    nodes: models.map((model, i) => ({ name: model.name, mesh: i })),
    meshes,
    accessors,
    bufferViews,
    buffers: [{ byteLength: offset }],
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonLength = Math.ceil(jsonBytes.length / 4) * 4;
  const jsonChunk = new Uint8Array(jsonLength).fill(0x20);
  jsonChunk.set(jsonBytes);

  const total = 12 + 8 + jsonLength + 8 + offset;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  out.set(jsonChunk, 20);
  let at = 20 + jsonLength;
  view.setUint32(at, offset, true);
  view.setUint32(at + 4, 0x004e4942, true); // "BIN\0"
  at += 8;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.byteLength;
  }
  return out;
}

/** The JSON chunk of a binary glTF (for tests and the build summary). */
export function readGlbJson(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const length = view.getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)));
}
