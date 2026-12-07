import { describe, expect, it } from "vitest";
import { effectIds, planCopy, siblingImports } from "./sync-pixelfx.mjs";

describe("sync-pixelfx", () => {
  it("finds the effects a module imports, once each", () => {
    const src = `import * as a from "pixelfx/fx/impacts/hit-spark";
import * as b from "pixelfx/fx/ice/frost-nova";
import type { FxModule } from "pixelfx";
import * as c from "pixelfx/fx/impacts/hit-spark";`;
    expect(effectIds(src)).toEqual(["ice/frost-nova", "impacts/hit-spark"]);
  });

  it("lists an effect's sibling helpers", () => {
    expect(
      siblingImports(`import { x } from "../../core/index.js";\nimport { y } from "./_lib.js";`),
    ).toEqual(["_lib.js"]);
  });

  it("copies the licence, the core, each effect and its helpers, and nothing from the gallery", () => {
    const sources = {
      "src/fx/impacts/hit-spark.js": `import { a } from "../../core/index.js";`,
      "src/fx/ice/frost-nova.js": `import { b } from "./_lib.js";`,
    };
    const files = planCopy(
      ["impacts/hit-spark", "ice/frost-nova"],
      ["index.js", "fx.js", "notes.md"],
      (p) => sources[p],
    );
    expect(files).toEqual([
      "LICENSE",
      "NOTICE.md",
      "src/core/fx.js",
      "src/core/index.js",
      "src/fx/ice/_lib.js",
      "src/fx/ice/frost-nova.js",
      "src/fx/impacts/hit-spark.js",
    ]);
    expect(files.some((f) => f.startsWith("gallery"))).toBe(false);
  });
});
