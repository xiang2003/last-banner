import { describe, expect, it } from "vitest";
import { planSync, staleFiles } from "./sync-units.mjs";

const manifest = {
  files: [
    { path: "glb/rts-units-footman.glb", bytes: 1, sha256: "aa" },
    { path: "dcc/rts-units-footman.glb", bytes: 1, sha256: "bb" },
    { path: "glb/rts-units-mage.glb", bytes: 1, sha256: "cc" },
  ],
};

describe("planSync", () => {
  it("takes the web (glb/) variant with its manifest hash", () => {
    const { jobs, errors } = planSync({ footman: { file: "rts-units-footman.glb", role: "ally" } }, manifest);
    expect(errors).toEqual([]);
    expect(jobs).toEqual([
      { id: "footman", file: "rts-units-footman.glb", source: "glb/rts-units-footman.glb", sha256: "aa" },
    ]);
  });

  it("reports units the pack does not contain", () => {
    const { jobs, errors } = planSync({ ghost: { file: "rts-units-ghost.glb", role: "enemy" } }, manifest);
    expect(jobs).toEqual([]);
    expect(errors[0]).toMatch(/ghost/);
  });
});

describe("staleFiles", () => {
  it("lists served files no unit needs", () => {
    const jobs = [{ id: "mage", file: "rts-units-mage.glb", source: "glb/rts-units-mage.glb", sha256: "cc" }];
    expect(staleFiles(["rts-units-mage.glb", "rts-units-old.glb"], jobs)).toEqual(["rts-units-old.glb"]);
  });
});
