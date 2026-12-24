import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameAssets } from "../assets/GameAssets";
import { COLOSSI } from "../content/colossi";
import { ENEMIES, type EnemyId } from "../content/enemies";
import { isGeneral } from "../content/generals";
import { isMount } from "../content/mounts";
import type { FactionId } from "../content/army";
import type { Colossus } from "../game/colossus/Colossus";
import type { Generals } from "../game/generals/Generals";
import type { Mounts } from "../game/mounts/Mounts";
import { makeHero } from "../test-support/fixtures";
import { ColossusView } from "./ColossusView";
import { GeneralView } from "./GeneralView";
import { MountView } from "./MountView";

/**
 * Without the pack (a clone of the repository, or a model whose download failed) everybody is a stand-in,
 * and those must be able to do what is asked of the model they stand for.
 */
describe("a game without the models", () => {
  beforeEach(() => {
    const context = {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: () => undefined,
    };
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => context }) });
  });
  afterEach(() => void vi.unstubAllGlobals());

  it("has somebody to ride, somebody to win over, and an avatar for every faction", async () => {
    const hero = makeHero();
    const mounts = new MountView({} as Mounts, hero);
    const generals = new GeneralView({} as Generals);
    const assets = new GameAssets(
      2,
      (id, source) => {
        mounts.add(id, source);
        generals.add(id, source);
      },
      () => Promise.resolve(null),
    );
    const enemies = (Object.keys(ENEMIES) as EnemyId[]).filter((id) => isMount(id) || isGeneral(id));
    const before = mounts.group.children.length + generals.group.children.length;
    await assets.prepare({ hero: "commander", enemies, soldiers: [] });
    // (A general both kneels and serves.)
    const figures = enemies.reduce((n, id) => n + (isMount(id) ? 1 : 0) + (isGeneral(id) ? 2 : 0), 0);
    expect(mounts.group.children.length + generals.group.children.length - before).toBe(figures);

    const avatars = new ColossusView({} as Colossus, hero, (id) => assets.colossus(id));
    const rings = avatars.group.children.length;
    const factions = Object.keys(COLOSSI) as FactionId[];
    for (const id of factions) avatars.prepare(id);
    expect(avatars.group.children.length - rings).toBe(factions.length);
  });
});
