import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, requireClip, type UnitSource } from "../../assets/unitLoader";
import { SWING, type Guard } from "../../game/raid/Guards";
import { dropBones } from "../bones";
import { applyUnitMaterials } from "../materials";

/** From one movement into the next (s). */
const FADE = 0.12;
/** What they strike with, one blow after the other. */
const BLOWS = ["Attack1", "Attack2"] as const;

type Move = "idle" | "run" | "art" | "fall" | (typeof BLOWS)[number];

/** One of the heroes from the fire, fighting along: in their own shape and colours. */
export class GuardFigure {
  readonly object: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly moves = new Map<Move, THREE.AnimationAction>();
  private readonly materials: THREE.MeshToonMaterial[] = [];
  private active: THREE.AnimationAction;
  /** The last blow and the last art that were seen, and how many blows there have been. */
  private hitAt = -Infinity;
  private artAt = -Infinity;
  private blows = 0;

  constructor(source: UnitSource, art: string) {
    this.object = cloneSkinned(source.scene);
    applyUnitMaterials(this.object);
    this.object.traverse((o) => {
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) this.materials.push(mesh.material as THREE.MeshToonMaterial);
    });
    this.mixer = new THREE.AnimationMixer(this.object);
    const once = (move: Move, name: string, within = 0) => {
      const clip = THREE.AnimationClip.findByName(source.animations, name);
      if (!clip) return;
      const action = this.mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      // (However long the clip is: the blow is over when the next may come.)
      if (within > 0) action.timeScale = Math.max(1, clip.duration / within);
      this.moves.set(move, action);
    };
    for (const name of BLOWS) once(name, name, SWING.hit);
    once("art", art, SWING.art);
    once("fall", CLIPS.death);
    this.moves.set("run", this.mixer.clipAction(requireClip(source, CLIPS.run)));
    this.active = this.mixer.clipAction(requireClip(source, CLIPS.idle)).play();
    this.moves.set("idle", this.active);
  }

  /** As `guard` is now, in the fire's `light`. */
  update(dt: number, guard: Guard, light: THREE.Color): void {
    const { object } = this;
    object.position.set(guard.x, 0, guard.z);
    object.rotation.y = guard.yaw;
    if (!guard.up) this.play("fall");
    else if (guard.artAt > this.artAt) {
      this.artAt = guard.artAt;
      this.play("art", true);
    } else if (guard.hitAt > this.hitAt) {
      this.hitAt = guard.hitAt;
      this.play(BLOWS[this.blows++ % BLOWS.length], true);
    } else if (guard.moving) this.play("run");
    // (A blow is seen to its end.)
    else if (!this.active.isRunning() || this.active === this.moves.get("run")) this.play("idle");
    this.mixer.update(dt);
    for (const m of this.materials) m.emissive.copy(light);
  }

  private play(move: Move, again = false): void {
    const next = this.moves.get(move);
    if (!next || (next === this.active && !again)) return;
    next.reset().setEffectiveWeight(1).play();
    if (next !== this.active) this.active.crossFadeTo(next, FADE, false);
    this.active = next;
  }

  /** Nobody will see them again (their shape belongs to whoever looks like them). */
  drop(): void {
    this.mixer.stopAllAction();
    this.object.removeFromParent();
    dropBones(this.object);
    for (const m of this.materials) m.dispose();
  }
}
