import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MenuCamera, menuPose, strollPose, type MenuPose } from "./MenuCamera";

const MENUS = ["title", "camp", "heroes", "stages"] as const;
const SCREENS = [
  [1280, 800],
  [1920, 1080],
  [1024, 768],
  [375, 812],
  [812, 375],
] as const;

const onScreen = (menu: MenuCamera, point: THREE.Vector3) => menu.onScreen(point);

describe("MenuCamera", () => {
  const feet = new THREE.Vector3(12, 0, -7);
  const head = feet.clone().add(new THREE.Vector3(0, 2.1, 0));

  it("puts the hero where the menu wants them, whatever the window", () => {
    for (const [width, height] of SCREENS) {
      const pose: MenuPose = { x: 0.3, feet: 0.7, height: 0.4 };
      const menu = new MenuCamera();
      menu.update(feet, pose, width, height, 0);
      expect(onScreen(menu, feet).x).toBeCloseTo(0.3, 3);
      expect(onScreen(menu, feet).y).toBeCloseTo(0.7, 3);
      expect(onScreen(menu, head).y).toBeCloseTo(0.3, 3);
    }
  });

  it("glides from one menu to the next, and jumps after a cut", () => {
    const menu = new MenuCamera();
    menu.update(feet, { x: 0.5, feet: 0.6, height: 0.3 }, 1280, 800, 0);
    menu.update(feet, { x: 0.2, feet: 0.8, height: 0.5 }, 1280, 800, 1 / 60);
    const { x } = onScreen(menu, feet);
    expect(x).toBeLessThan(0.5);
    expect(x).toBeGreaterThan(0.4);
    menu.cut();
    menu.update(feet, { x: 0.2, feet: 0.8, height: 0.5 }, 1280, 800, 1 / 60);
    expect(onScreen(menu, feet).x).toBeCloseTo(0.2, 3);
  });

  it("finds the ground under a point of the picture, however one looks at it", () => {
    for (const [width, height] of SCREENS)
      for (const pose of [strollPose(width, height), menuPose("title", width, height)]) {
        const menu = new MenuCamera();
        menu.update(feet, pose, width, height, 0);
        const seen = menu.onScreen(new THREE.Vector3(14, 0, -9));
        const ground = menu.onGround(seen.x, seen.y);
        expect(ground.x).toBeCloseTo(14, 3);
        expect(ground.z).toBeCloseTo(-9, 3);
      }
  });

  it("shows enough of the camp on every window, and figures one can still tell apart", () => {
    for (const [width, height] of SCREENS) {
      const pose = strollPose(width, height);
      const menu = new MenuCamera();
      menu.update(feet, pose, width, height, 0);
      const across = menu.onGround(1, 0.5).x - menu.onGround(0, 0.5).x;
      expect(across).toBeGreaterThan(9);
      expect(across).toBeLessThan(23);
      // In a picture some 270 lines high (more on an upright phone).
      const lines = 270 * Math.max(1, height / width);
      expect(pose.height * lines).toBeGreaterThan(24);
    }
  });

  it("leaves the whole hero in the picture in every menu", () => {
    for (const menu of MENUS)
      for (const [width, height] of SCREENS) {
        const pose = menuPose(menu, width, height);
        expect(pose.feet).toBeLessThan(0.95);
        expect(pose.feet - pose.height).toBeGreaterThan(0.05);
        expect(pose.x).toBeGreaterThan(0.1);
        expect(pose.x).toBeLessThan(0.9);
      }
  });
});
