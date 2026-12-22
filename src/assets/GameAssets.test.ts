import { describe, expect, it } from "vitest";
import { SOLDIERS } from "../content/army";
import { ENEMIES, type EnemyId } from "../content/enemies";
import { heroDef } from "../content/heroes";
import type { UnitId } from "../content/units";
import { GameAssets, type RunNeeds } from "./GameAssets";

/** Assets without a pack (every model is a stand-in), recording what is asked for. */
function bare() {
  const asked: UnitId[] = [];
  const dressed = new Map<EnemyId, boolean>();
  const assets = new GameAssets(
    2,
    (id, _source, vat) => dressed.set(id, vat !== null),
    (id) => {
      asked.push(id);
      return Promise.resolve(null);
    },
  );
  return { assets, asked, dressed };
}

const NEEDS: RunNeeds = { hero: "commander", enemies: ["skeleton", "boneGolem"], soldiers: ["footman"] };

describe("GameAssets", () => {
  it("prepares exactly what a run needs and dresses its enemies", async () => {
    const { assets, asked, dressed } = bare();
    expect(assets.ready(NEEDS)).toBe(false);
    expect(assets.progress(NEEDS)).toBe(0);
    await assets.prepare(NEEDS);
    expect(assets.ready(NEEDS)).toBe(true);
    expect(assets.progress(NEEDS)).toBeCloseTo(1);
    expect(asked.toSorted()).toEqual(
      [
        heroDef("commander").unit,
        SOLDIERS.footman.unit,
        ENEMIES.skeleton.unit,
        ENEMIES.boneGolem.unit,
      ].toSorted(),
    );
    // The crowd is baked; an elite is not.
    expect(Object.fromEntries(dressed)).toEqual({ skeleton: true, boneGolem: false });
  });

  it("bakes ahead one enemy at a time, and each only once", async () => {
    const { assets, dressed } = bare();
    assets.wantEnemies(NEEDS.enemies);
    assets.bakeAhead();
    expect(dressed.size).toBe(0);
    await assets.loadHero("commander");
    assets.bakeAhead();
    expect(dressed.size).toBe(1);
    assets.bakeAhead();
    assets.bakeAhead();
    expect(dressed.size).toBe(2);
  });

  it("knows which soldiers' models are in", async () => {
    const { assets } = bare();
    expect(assets.soldiersReady([])).toBe(true);
    expect(assets.soldiersReady(["archer"])).toBe(false);
    await assets.loadSoldiers(["archer"]);
    expect(assets.soldiersReady(["archer"])).toBe(true);
  });
});
