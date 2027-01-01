import * as THREE from "three";
import type { Shot } from "../content/rifts";
import type { Panorama } from "../game/rift/world";
import { SIGN_LAYER } from "./signLayer";
import { atLeastOne, viewHeightFor } from "./viewFit";

/** What is in the picture: its middle on the ground, its height (m), and how much of a step away from the camera shows. */
export interface Sight {
  x: number;
  z: number;
  metres: number;
  flat: number;
}

/** 留影: the camera stands over (`x`, `z`) and has `zoom` times as much in the picture as otherwise. */
export interface Pose {
  x: number;
  z: number;
  zoom: number;
}

/**
 * Fixed-angle orthographic camera that eases toward a target. The camera itself is snapped to the
 * pixel grid so the static world does not shimmer as it scrolls; moving units stay sub-pixel.
 * What snapping leaves over is `subPixel`: shifting the upscaled picture by it scrolls smoothly.
 * Without that shift the picture steps a whole game pixel at a time, and on a diagonal the two
 * axes step out of rhythm (screen-up runs at sin(pitch) of the speed), so it judders.
 */
export class FollowCamera {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private readonly focus = new THREE.Vector3();
  private readonly snapped = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private sinPitch = 1;
  private unitsPerPixel = 0.05;
  /** Screen metres from top to bottom for the current viewport's shape. */
  private viewHeight: number;
  /** The scene is looked at like this for now (null: as the battlefield is). */
  private shot: Shot | null = null;
  /** It has drawn back so far to have something large in the picture (null: it has not). */
  private panorama: Panorama | null = null;
  private drawn = 0;
  /** It has come so much closer to somebody, and what the picture shows when it is there (m). */
  private near = 0;
  private closeUp: { tall: number; across: number } | null = null;
  /** Somebody holds it just so (null: it follows). */
  private held: Pose | null = null;
  private width = 16;
  private height = 9;
  private shakeX = 0;
  private shakeY = 0;
  /** Game pixels (right, down) to move the rendered picture by to put the camera back on its focus. */
  readonly subPixel = { x: 0, y: 0 };

  constructor(
    private readonly baseHeight: number,
    private readonly pitchDeg: number,
    private readonly distance: number,
    private readonly followRate: number,
  ) {
    this.viewHeight = baseHeight;
    this.camera.layers.enable(SIGN_LAYER);
    this.tilt(pitchDeg);
  }

  private tilt(pitchDeg: number): void {
    const pitch = THREE.MathUtils.degToRad(pitchDeg);
    this.sinPitch = Math.sin(pitch);
    this.offset.set(0, this.sinPitch * this.distance, Math.cos(pitch) * this.distance);
  }

  /** Look at the scene as `shot` says from the next `snapTo` on; without one as at the battlefield. */
  frame(shot: Shot | null): void {
    this.shot = shot;
    this.tilt(shot?.pitch ?? this.pitchDeg);
    this.setViewport(this.width, this.height);
  }

  /** Draw back as far as `panorama` says, or be as near as ever. */
  drawBack(panorama: Panorama | null): void {
    const share = panorama?.share ?? 0;
    if (share === this.drawn) return;
    this.drawn = share;
    this.panorama = panorama;
    this.setViewport(this.width, this.height);
  }

  /** Come closer, `share` of the way to a picture this tall that shows at least this much across. */
  closeIn(share: number, to: { tall: number; across: number }): void {
    if (share === this.near) return;
    this.near = share;
    this.closeUp = to;
    this.setViewport(this.width, this.height);
  }

  /** Stay as `pose` says, whoever moves; without one go on from where it was. */
  hold(pose: Pose | null): void {
    this.held = pose;
    // (What only tells the player something is not in a picture.)
    if (pose) this.camera.layers.disable(SIGN_LAYER);
    else this.camera.layers.enable(SIGN_LAYER);
    this.setViewport(this.width, this.height);
    this.apply();
  }

  setViewport(rawWidth: number, rawHeight: number): void {
    // A viewport with no size must not put NaN into the projection.
    const width = (this.width = atLeastOne(rawWidth));
    const height = (this.height = atLeastOne(rawHeight));
    const { shot, panorama } = this;
    this.viewHeight = shot
      ? Math.max(shot.tall, (shot.across * height) / width)
      : viewHeightFor(width / height, this.baseHeight, this.pitchDeg);
    if (panorama) {
      const { share, wide, deep } = panorama;
      const all = Math.max(this.viewHeight, deep * this.sinPitch, (wide * height) / width);
      this.viewHeight += (all - this.viewHeight) * THREE.MathUtils.smoothstep(share, 0, 1);
    }
    if (this.near > 0) {
      const { tall, across } = this.closeUp!;
      const there = Math.min(this.viewHeight, Math.max(tall, (across * height) / width));
      this.viewHeight += (there - this.viewHeight) * THREE.MathUtils.smoothstep(this.near, 0, 1);
    }
    this.viewHeight *= this.held?.zoom ?? 1;
    const halfH = this.viewHeight / 2;
    const halfW = (halfH * width) / height;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
    this.unitsPerPixel = this.viewHeight / height;
  }

  /** Jump straight to the target (on spawn or teleport). */
  snapTo(target: THREE.Vector3): void {
    this.focus.copy(target);
    this.apply();
  }

  /** Throw the picture by whole game pixels (right, down) on the next update. */
  setShake(pixelsX: number, pixelsY: number): void {
    this.shakeX = pixelsX;
    this.shakeY = pixelsY;
  }

  get sight(): Sight {
    const { x, z } = this.held ?? this.focus;
    return { x, z, metres: this.viewHeight, flat: this.sinPitch };
  }

  /** Game pixels per metre along the ground's screen-right axis. */
  get pixelsPerMeter(): number {
    return 1 / this.unitsPerPixel;
  }

  update(target: Readonly<{ x: number; z: number }>, dt: number): void {
    const near = 1 - Math.exp(-dt * this.followRate);
    this.focus.x += (target.x - this.focus.x) * near;
    this.focus.z += (target.z - this.focus.z) * near;
    this.apply();
  }

  private apply(): void {
    const upp = this.unitsPerPixel;
    // Screen-right is world +X; screen-up on the ground plane is world -Z scaled by sin(pitch).
    // Shake moves the camera by whole pixels, so the shaken picture stays on the pixel grid.
    const { x: atX, z: atZ } = this.held ?? this.focus;
    const px = atX / upp;
    const py = (-atZ * this.sinPitch) / upp;
    const x = (Math.round(px) - this.shakeX) * upp;
    const screenUp = (Math.round(py) + this.shakeY) * upp;
    // The camera sits short of its focus by the rounding; the picture moves the other way.
    this.subPixel.x = Math.round(px) - px;
    this.subPixel.y = py - Math.round(py);
    this.snapped.set(x, this.shot?.lift ?? 0, -screenUp / this.sinPitch);
    this.camera.position.copy(this.snapped).add(this.offset);
    this.camera.lookAt(this.snapped);
  }
}
