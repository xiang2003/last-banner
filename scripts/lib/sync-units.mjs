// Decides which RTS Units files the game needs and verifies them against the pack's manifest.
// Pure functions over plain data, so they can be unit-tested without touching the disk.

/**
 * @typedef {{ path: string, bytes: number, sha256: string }} ManifestFile
 * @typedef {{ file: string, role: string }} UnitEntry
 * @typedef {{ id: string, file: string, source: string, sha256: string }} CopyJob
 */

/** Folder inside the pack that holds the web (Draco + WebP) variant. */
export const PACK_WEB_DIR = "glb";

/**
 * Map every unit in the registry to the pack file it needs.
 * @param {Record<string, UnitEntry>} registry - src/content/units.json
 * @param {{ files: ManifestFile[] }} manifest - the pack's manifest.json
 * @returns {{ jobs: CopyJob[], errors: string[] }}
 */
export function planSync(registry, manifest) {
  const byPath = new Map(manifest.files.map((f) => [f.path, f]));
  const jobs = [];
  const errors = [];
  for (const [id, entry] of Object.entries(registry)) {
    const source = `${PACK_WEB_DIR}/${entry.file}`;
    const listed = byPath.get(source);
    if (!listed) {
      errors.push(`${id}: ${source} is not in the pack's manifest`);
      continue;
    }
    jobs.push({ id, file: entry.file, source, sha256: listed.sha256 });
  }
  return { jobs, errors };
}

/**
 * Files present in the served folder that no unit needs any more.
 * @param {string[]} served - file names currently in public/units
 * @param {CopyJob[]} jobs
 */
export function staleFiles(served, jobs) {
  const wanted = new Set(jobs.map((j) => j.file));
  return served.filter((name) => !wanted.has(name));
}
