import * as THREE from "three";
import { atLeastOne } from "./viewFit";

/** Where the hero stands in the picture behind a menu, in shares of the screen from its top left corner. */
export interface MenuPose {
  x: number;
  /** The line the feet stand on. */
  feet: number;
  /** How much of the screen's height a figure takes up. */
  height: number;
  /** How far down one looks (degrees), if it is not a menu's low view. */
  pitch?: number;
}

/** What the menus show of the world; everything else (enemies, effects) is on the default layer only. */
export const MENU_LAYER = 1;

/** How tall the portraits and the card are together on a phone held upright (CSS pixels). */
const DOCK = { heroes: 550, stages: 518 } as const;

/** Where each menu leaves room for the hero, on a window of this size in CSS pixels. */
export function menuPose(
  menu: "title" | "camp" | "heroes" | "stages",
  width: number,
  height: number,
): MenuPose {
  // A phone held sideways: the panels stand on the right.
  if (height <= 520 && width > height && menu !== "camp") return { x: 0.2, feet: 0.82, height: 0.56 };
  // Held upright the card is tall and narrow: the hero stands in what is left above the two rows of portraits.
  if (width <= 600 && (menu === "heroes" || menu === "stages")) {
    const feet = THREE.MathUtils.clamp(1 - DOCK[menu] / height, 0.2, 0.43);
    return { x: 0.5, feet, height: Math.min(0.29, feet - 0.1) };
  }
  if (menu === "heroes") return { x: 0.5, feet: 0.5, height: 0.36 };
  if (menu === "stages") return { x: 0.5, feet: 0.46, height: 0.26 };
  // In the room the camp's panel leaves at the left (it covers a narrow window whole).
  if (menu === "camp") return { x: Math.max(0.12, (width - 940) / 2 / width), feet: 0.8, height: 0.46 };
  // The title: those round the fire behind the hero belong to the picture.
  return { x: 0.5, feet: 0.66, height: width > height ? 0.31 : 0.27 };
}

/**
 * The view while the hero walks about in the camp, about a point on the ground there: near enough to know
 * everybody, and on a wide window the whole camp.
 */
export function strollPose(width: number, height: number): MenuPose {
  // As much of the camp as fits: at least so many metres across, and never more than it is worth.
  const across = THREE.MathUtils.clamp((width / height) * 12.5, 9.2, 22);
  const tall = (across * height) / width;
  const pitch = 38;
  return { x: 0.5, feet: 0.56, height: (FIGURE * Math.cos(THREE.MathUtils.degToRad(pitch))) / tall, pitch };
}

/** Metres a figure stands tall (heroes with their helmets and banners are about this). */
const FIGURE = 2.1;
/** Much lower than the game's own view: a menu is for looking the hero in the face. */
const PITCH = 24;
const DISTANCE = 60;
/** How fast the picture glides from one menu's pose to the next (per second). */
const EASE = 7;

/**
 * The view behind the menus: near the ground and close to the hero, who stands wherever the panels leave
 * room. The game's camera is untouched; a run simply draws with that one again.
 */
export class MenuCamera {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private readonly pose: Required<MenuPose> = { x: 0.5, feet: 0.6, height: 0.3, pitch: PITCH };
  private settled = false;
  private readonly forward = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly centre = new THREE.Vector3();
  private readonly ray = new THREE.Vector3();

  constructor() {
    this.camera.layers.set(MENU_LAYER);
  }

  /** Forget where the picture was: the next pose is taken at once (coming back from a run). */
  cut(): void {
    this.settled = false;
  }

  /** Bring the figure at `target` to `pose` on a screen of this shape. */
  update(target: THREE.Vector3, to: MenuPose, width: number, height: number, dt: number): void {
    const k = this.settled ? 1 - Math.exp(-dt * EASE) : 1;
    this.settled = true;
    const { pose, camera } = this;
    pose.x += (to.x - pose.x) * k;
    pose.feet += (to.feet - pose.feet) * k;
    pose.height += (to.height - pose.height) * k;
    pose.pitch += ((to.pitch ?? PITCH) - pose.pitch) * k;
    const pitch = THREE.MathUtils.degToRad(pose.pitch);
    this.forward.set(0, -Math.sin(pitch), -Math.cos(pitch));
    this.up.set(0, Math.cos(pitch), -Math.sin(pitch));

    const tall = (FIGURE * Math.cos(pitch)) / pose.height;
    const wide = (tall * atLeastOne(width)) / atLeastOne(height);
    camera.left = -wide / 2;
    camera.right = wide / 2;
    camera.top = tall / 2;
    camera.bottom = -tall / 2;
    camera.updateProjectionMatrix();
    this.centre
      .copy(target)
      .addScaledVector(this.up, (pose.feet - 0.5) * tall)
      .add(new THREE.Vector3((0.5 - pose.x) * wide, 0, 0));
    camera.position.copy(this.centre).addScaledVector(this.forward, -DISTANCE);
    camera.up.copy(this.up);
    camera.lookAt(this.centre);
    camera.updateMatrixWorld();
  }

  /** Where a point of the world is in the picture, in shares of it from its top left corner. */
  onScreen(point: THREE.Vector3): { x: number; y: number } {
    const p = this.ray.copy(point).project(this.camera);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }

  /** The point on the ground that is seen at (x, y) of the picture (in shares of it). */
  onGround(x: number, y: number): { x: number; z: number } {
    const p = this.ray.set(x * 2 - 1, 1 - y * 2, 0).unproject(this.camera);
    const far = p.y / this.forward.y;
    return { x: p.x - this.forward.x * far, z: p.z - this.forward.z * far };
  }
}
