import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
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

export default defineConfig({
  plugins: [offline()],
  // "/" locally; scripts/deploy-pages.mjs builds with "/<repo>/" for GitHub Pages.
  base: process.env.BASE_PATH ?? "/",
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1200,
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
