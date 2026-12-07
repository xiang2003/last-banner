// Packs the nature models listed in src/content/scenery.json from the CC0 packs in vendor/nature
// into public/scenery/nature.glb, which is committed: run this only after changing the list.
//
// Each model keeps its name (the OBJ file's name without ".obj"), its metres and its origin at the
// foot of the trunk. Material colours come from the MTL files, or from scenery.json's "materials"
// where a pack's own colours are placeholders for textures it does not ship.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bounds, parseMtl, parseObj, writeGlb } from "./lib/scenery.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const packDir = join(root, "vendor/nature");
const outFile = join(root, "public/scenery/nature.glb");
const registry = JSON.parse(readFileSync(join(root, "src/content/scenery.json"), "utf8"));

if (!existsSync(packDir)) {
  console.error("build-scenery: vendor/nature not found. See docs/ASSETS.md for the packs.");
  process.exit(1);
}

const models = [];
for (const entry of registry.models) {
  const [pack] = entry.split("/");
  const obj = join(packDir, `${entry}.obj`);
  const mtl = join(packDir, `${entry}.mtl`);
  if (!existsSync(obj) || !existsSync(mtl)) {
    console.error(`build-scenery: ${entry}.obj or .mtl is missing from vendor/nature`);
    process.exit(1);
  }
  const own = parseMtl(readFileSync(mtl, "utf8"));
  const colorOf = (material) => {
    const color = registry.materials[`${pack}/${material}`] ?? own.get(material);
    if (!color) throw new Error(`${entry}: no colour for material "${material}"`);
    return color;
  };
  const mesh = parseObj(readFileSync(obj, "utf8"), colorOf);
  models.push({ name: basename(entry), ...mesh });
}

const glb = writeGlb(models);
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, glb);

let triangles = 0;
for (const m of models) {
  const { min, max } = bounds(m.positions);
  triangles += m.indices.length / 3;
  console.info(
    `  ${m.name.padEnd(20)} ${String(m.indices.length / 3).padStart(5)} tris  ` +
      `h ${(max[1] - min[1]).toFixed(2)} m  w ${(max[0] - min[0]).toFixed(2)} × ${(max[2] - min[2]).toFixed(2)} m`,
  );
}
console.info(
  `build-scenery: ${models.length} models, ${triangles} triangles, ${(glb.byteLength / 1024).toFixed(0)} KiB → public/scenery/nature.glb`,
);
