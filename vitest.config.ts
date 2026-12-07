import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

// `npm run sim` (vitest --mode sim) runs only the slow balance simulations (*.sim.test.ts).
export default defineConfig(({ mode }) => {
  const sim = mode === "sim";
  return mergeConfig(viteConfig, {
    test: {
      environment: "node",
      include: sim ? ["src/**/*.sim.test.ts"] : ["src/**/*.test.ts", "scripts/**/*.test.mjs"],
      exclude: sim ? [] : ["**/node_modules/**", "src/**/*.sim.test.ts"],
    },
  });
});
