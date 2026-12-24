import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WornGear } from "../content/gear";
import { GearView } from "./GearView";

const FULL: readonly WornGear[] = [
  { id: "charge", quality: 3 },
  { id: "bulwark", quality: 1 },
  { id: "echo", quality: 2 },
];
const never = () => false;

/** A hero to hang things on, and what hangs there: the banner on its pole, the charm, the light about the feet. */
function dressed(worn: readonly WornGear[]) {
  const hero = { object: new THREE.Group(), seated: new THREE.Vector3() };
  const view = new GearView(hero);
  view.wear(worn);
  view.update(0, never);
  const [banner, charm, light] = view.group.children;
  return { hero, view, banner, charm: charm as THREE.Sprite, light: light as THREE.Mesh };
}

describe("裝備 on the hero", () => {
  beforeEach(() => {
    const context = {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: () => undefined,
    };
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => context }) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows the piece in each slot, and nothing for an empty one", () => {
    const { banner, charm, light, view } = dressed([]);
    const seen = () => [banner, charm, light].map(({ visible }) => visible);
    expect(seen()).toEqual([false, false, false]);
    view.wear(FULL);
    view.update(0.1, never);
    expect(seen()).toEqual([true, true, true]);
    view.wear([FULL[2]]);
    view.update(0.2, never);
    expect(seen()).toEqual([false, true, false]);
  });

  it("flies the banner sewn in the camp, whatever is worn, and lower under a title", () => {
    const { banner, view } = dressed([]);
    view.fly("1.1.03.02.05.02");
    expect(banner.visible).toBe(true);
    const high = banner.position.y;
    view.bow(true);
    expect(banner.position.y).toBeLessThan(high);
    view.bow(false);
    expect(banner.position.y).toBe(high);
    // Taken down, only what is worn is left, where it always was.
    view.fly(null);
    expect(banner.visible).toBe(false);
    view.wear(FULL);
    expect([banner.visible, banner.position.y]).toEqual([true, 0]);
  });

  it("gets on a mount with the hero, and leaves the light on the ground behind", () => {
    const { hero, view, banner, light } = dressed(FULL);
    hero.seated.set(0, 2.4, 0.3);
    view.update(0.1, never);
    expect(view.group.position).toEqual(hero.seated);
    expect(banner.visible).toBe(true);
    expect(light.visible).toBe(false);
    hero.seated.set(0, 0, 0);
    view.update(0.2, never);
    expect(light.visible).toBe(true);
  });

  it("a piece at work shines, and settles down again", () => {
    const { view, charm } = dressed(FULL);
    const calm = charm.scale.x;
    let now = 0;
    const run = (seconds: number, atWork: (slot: string) => boolean) => {
      for (const end = now + seconds; now < end; now += 1 / 60) view.update(now, atWork);
    };
    run(0.6, (slot) => slot === "charm");
    expect(charm.scale.x).toBeGreaterThan(calm * 1.2);
    expect(charm.material.color.r).toBeGreaterThan(1.5);
    run(0.8, never);
    expect(charm.scale.x).toBeCloseTo(calm, 2);
  });
});
