// Copies the RTS Units models listed in src/content/units.json from the pack in vendor/rts-units
// to public/units, which the dev server and the build serve. Every file is checked against the
// pack's sha256 manifest. Runs before `dev` and `build`.
//
// Without the pack the game still runs on procedural placeholder units, so a missing pack is a
// warning, not an error. A listed unit that the pack does not contain, or a corrupt file, fails.

import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { planSync, staleFiles } from "./lib/sync-units.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const packDir = join(root, "vendor/rts-units");
const outDir = join(root, "public/units");
const registry = JSON.parse(readFileSync(join(root, "src/content/units.json"), "utf8"));

const sha256 = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

if (!existsSync(join(packDir, "manifest.json"))) {
  console.warn(
    "sync-units: vendor/rts-units not found; the game will use placeholder units.\n" +
      "            See docs/ASSETS.md for how to add the pack.",
  );
  process.exit(0);
}

const manifest = JSON.parse(readFileSync(join(packDir, "manifest.json"), "utf8"));
const { jobs, errors } = planSync(registry, manifest);
if (errors.length) {
  for (const e of errors) console.error(`sync-units: ${e}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
let copied = 0;
for (const job of jobs) {
  const src = join(packDir, job.source);
  const dest = join(outDir, job.file);
  if (!existsSync(src)) {
    console.error(`sync-units: ${job.id}: ${job.source} is missing from vendor/rts-units`);
    process.exit(1);
  }
  if (sha256(src) !== job.sha256) {
    console.error(`sync-units: ${job.id}: ${job.source} does not match the manifest's sha256`);
    process.exit(1);
  }
  if (existsSync(dest) && sha256(dest) === job.sha256) continue;
  copyFileSync(src, dest);
  copied++;
}
const stale = staleFiles(readdirSync(outDir), jobs);
for (const name of stale) rmSync(join(outDir, name));

console.info(`sync-units: ${jobs.length} units ready (${copied} copied, ${stale.length} removed)`);
