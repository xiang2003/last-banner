// Draws the icons in public/icons (npm run build-icons); the results are committed.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { iconPng, ICONS } from "./lib/icons.mjs";

const out = join(dirname(fileURLToPath(import.meta.url)), "../public/icons");
mkdirSync(out, { recursive: true });
for (const { file, size, scale } of ICONS) {
  const png = iconPng(size, scale);
  writeFileSync(join(out, file), png);
  console.info(`${file}: ${size} × ${size}, ${png.length} bytes`);
}
