import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const pixelfx = fileURLToPath(new URL("./third_party/pixelfx/src/", import.meta.url));

export default defineConfig({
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
  resolve: {
    // pixelfx is vendored as plain JavaScript (see third_party/pixelfx/SOURCE.md); types in
    // src/render/pixelfx.d.ts.
    alias: [
      { find: /^pixelfx\/fx\/(.+)$/, replacement: `${pixelfx}fx/$1.js` },
      { find: /^pixelfx$/, replacement: `${pixelfx}core/index.js` },
    ],
  },
});
