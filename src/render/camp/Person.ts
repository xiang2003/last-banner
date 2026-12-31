import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, requireClip, type UnitSource } from "../../assets/unitLoader";
import { turnToward, yawToward } from "../../game/angles";
import { applyUnitMaterials } from "../materials";
import { warmth } from "./props";

/** Seconds to come out of the tent, to pass from one thing to the next, and how fast they turn. */
const COMES = 0.4;
const FADE = 0.22;
const TURNS = 7;
/** Whoever comes this near is looked at (m). */
const MINDS = 3.3;
/** Between two of the things they do now and then (s, give or take a half). */
const EVERY = 9;

export interface Role {
  x: number;
  z: number;
  /** What they look at when nobody is about. */
  toward: { x: number; z: number };
  /** 1 as the pack has them. */
  size: number;
  /** Their shadow (m across), and where words over their head begin (m). */
  shadow: number;
  tall: number;
  /** Their own clip: over and over while nobody is near (`busy`), else now and then. */
  act?: string;
  busy?: boolean;
  /** How high they stand (m). */
  y?: number;
  /** They do not move: this clip, so much of it gone. */
  pose?: readonly [clip: string, share: number];
  /** Everything about them in one colour: hewn of `stone`; or their own colours in this light (`tint`). */
  stone?: number;
  tint?: number;
  /** How near somebody has to be to be looked at (m; `MINDS` unless said). */
  minds?: number;
}

/** Somebody who lives in the camp: does their work, and looks up when the hero comes by. */
export class Person {
  readonly object: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly idle: THREE.AnimationAction;
  private readonly act: THREE.AnimationAction | null;
  private readonly materials: THREE.MeshToonMaterial[] = [];
  private active: THREE.AnimationAction;
  private readonly warm: number;
  private yaw: number;
  private came = 0;
  private minded = false;
  private actsUntil = 0;
  private nextAct: number;

  constructor(
    source: UnitSource,
    readonly role: Role,
    private readonly seed: number,
    /** There already, not just coming. */
    settled = false,
  ) {
    const { x, z, y = 0, toward, act, busy, pose, stone, tint } = role;
    if (settled) this.came = COMES;
    this.object = cloneSkinned(source.scene);
    applyUnitMaterials(this.object);
    this.object.traverse((o) => {
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) this.materials.push(mesh.material as THREE.MeshToonMaterial);
    });
    for (const m of this.materials) {
      if (stone !== undefined) {
        m.map = null;
        m.vertexColors = false;
      }
      if (stone !== undefined || tint !== undefined) m.color.setHex((stone ?? tint)!);
    }
    this.object.position.set(x, y, z);
    this.yaw = yawToward(toward.x - x, toward.z - z);
    this.object.rotation.y = this.yaw;
    this.warm = warmth(Math.hypot(x, z));
    this.mixer = new THREE.AnimationMixer(this.object);
    this.idle = this.mixer.clipAction(requireClip(source, CLIPS.idle));
    const clip = act ? THREE.AnimationClip.findByName(source.animations, act) : null;
    this.act = clip ? this.mixer.clipAction(clip) : null;
    if (this.act && !busy) {
      this.act.setLoop(THREE.LoopOnce, 1);
      this.act.clampWhenFinished = true;
    }
    const still = pose && THREE.AnimationClip.findByName(source.animations, pose[0]);
    this.active = (still ? this.mixer.clipAction(still) : this.idle).play();
    if (still) {
      this.active.time = still.duration * pose[1];
      this.active.paused = true;
    }
    // (Not all of them breathe as one.)
    else this.idle.time = (seed * 0.37) % this.idle.getClip().duration;
    this.nextAct = 2 + ((seed * 1.7) % EVERY);
  }

  /** `light` is what falls from the fire on whoever sits close to it. */
  update(dt: number, heroX: number, heroZ: number, light: THREE.Color): void {
    const { object, role, act, mixer } = this;
    this.came += dt;
    const k = Math.min(1, this.came / COMES);
    object.scale.setScalar(role.size * (k < 1 ? k * (1.5 - 0.5 * k) : 1));

    const dx = heroX - role.x;
    const dz = heroZ - role.z;
    const minds = !role.pose && Math.hypot(dx, dz) < (role.minds ?? MINDS);
    const { toward } = role;
    const to = minds ? yawToward(dx, dz) : yawToward(toward.x - role.x, toward.z - role.z);
    this.yaw = turnToward(this.yaw, to, 1 - Math.exp(-dt * TURNS));
    object.rotation.y = this.yaw;

    if (act && role.busy) this.play(minds ? this.idle : act);
    else if (act) {
      // They greet whoever comes up to them, and otherwise do it when they feel like it.
      const due = (minds && !this.minded) || this.came > this.nextAct;
      if (due && this.came > this.actsUntil) {
        this.actsUntil = this.came + act.getClip().duration;
        this.nextAct = this.actsUntil + EVERY * (0.5 + ((this.seed * 0.61 + this.came) % 1));
        this.play(act);
      } else if (this.came > this.actsUntil - FADE) this.play(this.idle);
    }
    this.minded = minds;
    mixer.update(dt);
    for (const m of this.materials) m.emissive.copy(light).multiplyScalar(this.warm);
  }

  /** They are gone for good (what they are made of but their colours belongs to whoever looks like them). */
  dispose(): void {
    this.mixer.stopAllAction();
    for (const m of this.materials) m.dispose();
  }

  /** Something to be glad of: they do what they do at once. */
  cheer(): void {
    this.nextAct = this.came;
  }

  private play(next: THREE.AnimationAction): void {
    if (next === this.active) return;
    next.reset().setEffectiveWeight(1).play();
    this.active.crossFadeTo(next, FADE, false);
    this.active = next;
  }
}
