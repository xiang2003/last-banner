import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { serviceWorker } from "./scripts/lib/offline.mjs";

const root = fileURLToPath(new URL("./", import.meta.url));
const three = dirname(dirname(createRequire(import.meta.url).resolve("three")));
const pixelfx = fileURLToPath(new URL("./third_party/pixelfx/src/", import.meta.url));

/** Adds sw.js to a build: the service worker that names its files (the preview page's own are left out). */
const offline = (): Plugin => ({
  name: "offline",
  apply: "build",
  generateBundle: {
    order: "post",
    handler(_, bundle) {
      const files = Object.keys(bundle).filter((f) => f.startsWith("assets/") && !f.includes("fxPreview"));
      // (Not everybody who builds the game has the soldiers' models.)
      const stock = ["units", "scenery"].flatMap((folder) => {
        const there = new URL(`./public/${folder}/`, import.meta.url);
        return existsSync(there) ? readdirSync(there).map((f) => `${folder}/${f}`) : [];
      });
      this.emitFile({ type: "asset", fileName: "sw.js", source: serviceWorker(files, stock) });
    },
  },
});

/**
 * A mark of the rules as they are: of everything in src/game but the camp (where nobody fights) and the chronicle
 * (which only looks on), and of what that takes from elsewhere. 重演 plays a run again only by the rules it was played by.
 */
function rulesMark(): string {
  const files = new Map<string, string>();
  const read = (path: string) => {
    const file = [path, `${path}.ts`, `${path}/index.ts`].find((f) => /\.\w+$/.test(f) && existsSync(f));
    if (!file) throw new Error(`${path}: no such part of the rules`);
    if (files.has(file)) return;
    const text = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
    files.set(file, text);
    // (Of another file's types nothing is left in the rules.)
    for (const [, from] of text.matchAll(/^(?:import|export)(?! type\b)[^"';=]*? from ["'](\.[^"']+)["']/gm))
      read(resolve(dirname(file), from));
  };
  const game = `${root}src/game`;
  for (const name of readdirSync(game, { recursive: true, encoding: "utf8" }))
    if (name.endsWith(".ts") && !name.endsWith(".test.ts") && !/^(?:camp[\\/]|Chronicle\.ts$)/.test(name))
      read(resolve(game, name));
  const hash = createHash("sha256");
  for (const [, text] of [...files].toSorted(([a], [b]) => (a < b ? -1 : 1))) hash.update(text);
  return hash.digest("hex").slice(0, 12);
}

export default defineConfig({
  plugins: [offline()],
  define: { RULES_MARK: JSON.stringify(rulesMark()) },
  // "/" locally; scripts/deploy-pages.mjs builds with "/<repo>/" for GitHub Pages.
  base: process.env.BASE_PATH ?? "/",
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1300,
    // The game, and the effects preview page (fx-preview.html: every skill's look, live).
    rolldownOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        fxPreview: fileURLToPath(new URL("./fx-preview.html", import.meta.url)),
      },
      output: {
        // What an update seldom touches gets files of its own, so returning players keep them cached.
        codeSplitting: {
          groups: [
            { name: "three", test: /[\\/]node_modules[\\/]three[\\/]/ },
            { name: "pixelfx", test: /[\\/]third_party[\\/]pixelfx[\\/]/ },
          ],
        },
      },
    },
  },
  server: {
    // A worktree inside the main checkout uses that one's node_modules. Unless its three.js is allowed
    // here, the dev server refuses the Draco decoder and every unit is a placeholder.
    fs: { allow: [root, three] },
  },
  resolve: {
    // pixelfx is vendored as plain JavaScript (see third_party/pixelfx/SOURCE.md); types in
    // src/render/pixelfx.d.ts.
    alias: [
      { find: /^pixelfx\/fx\/(.+)$/, replacement: `${pixelfx}fx/$1.js` },
      { find: /^pixelfx$/, replacement: `${pixelfx}core/index.js` },
    ],
  },
});
