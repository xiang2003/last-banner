import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, requireClip, type UnitSource } from "../assets/unitLoader";
import { applyUnitMaterials } from "../render/materials";
import { turnToward, yawToward } from "./angles";
import type { MoveVector } from "./Input";

const FADE = 0.15;
const TURN_RATE = 14;

/** The player's unit: a regular skinned mesh with an AnimationMixer (there is only one). */
export class Hero {
  readonly object: THREE.Object3D;
  readonly position: THREE.Vector3;
  private readonly mixer: THREE.AnimationMixer;
  private readonly idle: THREE.AnimationAction;
  private readonly run: THREE.AnimationAction;
  private active?: THREE.AnimationAction;
  private yaw = 0;

  constructor(
    asset: UnitSource,
    private readonly speed: number,
  ) {
    this.object = cloneSkinned(asset.scene);
    applyUnitMaterials(this.object);
    this.object.traverse((o) => {
      // The hero always stays on screen; skip per-frame culling of its skinned bounds.
      o.frustumCulled = false;
    });
    this.position = this.object.position;
    this.mixer = new THREE.AnimationMixer(this.object);
    this.idle = this.mixer.clipAction(requireClip(asset, CLIPS.idle));
    this.run = this.mixer.clipAction(requireClip(asset, CLIPS.run));
    this.play(this.idle);
  }

  update(dt: number, move: MoveVector): void {
    const moving = move.x !== 0 || move.z !== 0;
    if (moving) {
      this.position.x += move.x * this.speed * dt;
      this.position.z += move.z * this.speed * dt;
      this.yaw = turnToward(this.yaw, yawToward(move.x, move.z), 1 - Math.exp(-dt * TURN_RATE));
      this.object.rotation.y = this.yaw;
      this.run.timeScale = Math.max(0.5, Math.hypot(move.x, move.z));
    }
    this.play(moving ? this.run : this.idle);
    this.mixer.update(dt);
  }

  private play(next: THREE.AnimationAction): void {
    if (next === this.active) return;
    next.reset().setEffectiveWeight(1).play();
    if (this.active) this.active.crossFadeTo(next, FADE, false);
    this.active = next;
  }
}
