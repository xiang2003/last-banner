// Pure helpers for scripts/sync-pixelfx.mjs (tested in sync-pixelfx.test.mjs).

/** Effect ids ("impacts/hit-spark") imported as "pixelfx/fx/<id>" in a source file, sorted. */
export function effectIds(source) {
  const ids = new Set();
  for (const m of source.matchAll(/from\s+"pixelfx\/fx\/([\w-]+\/[\w-]+)"/g)) ids.add(m[1]);
  return [...ids].toSorted();
}

/** Sibling files an effect imports ("./_lib.js" → "_lib.js"). */
export function siblingImports(code) {
  return [...new Set([...code.matchAll(/from\s+"\.\/([\w.-]+\.js)"/g)].map((m) => m[1]))].toSorted();
}

/**
 * Files to copy from the pixelfx repo, relative to its root: the licence and notice, all of
 * src/core, each effect and the category helpers it imports. `readFx(path)` returns an effect's
 * source. Never anything under gallery/ (its font is not MIT).
 */
export function planCopy(ids, coreFiles, readFx) {
  const files = new Set(["LICENSE", "NOTICE.md"]);
  for (const f of coreFiles) if (f.endsWith(".js")) files.add(`src/core/${f}`);
  for (const id of ids) {
    const path = `src/fx/${id}.js`;
    files.add(path);
    const category = id.split("/")[0];
    for (const dep of siblingImports(readFx(path))) files.add(`src/fx/${category}/${dep}`);
  }
  return [...files].toSorted();
}
