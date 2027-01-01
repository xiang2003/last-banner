import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, requireClip, type UnitSource } from "../assets/unitLoader";
import { turnToward, yawToward } from "../game/angles";
import { dropBones } from "./bones";
import { applyUnitMaterials } from "./materials";

const TURN_RATE = 14;
/** Seconds from standing to running. */
const FADE = 0.14;
/** Slower than this it stands (m/s). */
const STANDS = 0.5;

export interface DoubleLook {
  /** The hue of its trim (degrees); the hero's own unless said. */
  teamHue?: number;
  /** Its left is the hero's right. */
  mirrored?: boolean;
  dress(material: THREE.MeshToonMaterial): void;
}

/** Another of the hero on the field (its reflection, its echo): the hero's shape in another light, on its own feet. */
export class HeroDouble {
  readonly object = new THREE.Group();
  readonly materials: THREE.MeshToonMaterial[] = [];
  private model: THREE.Object3D | null = null;
  private mixer!: THREE.AnimationMixer;
  private idle!: THREE.AnimationAction;
  private run!: THREE.AnimationAction;
  private source: UnitSource | null = null;
  /** The hero it is to look like: put on when it is next seen. */
  private wanted: UnitSource | null = null;
  private pace = 0;
  private yaw = 0;

  constructor(private readonly look: DoubleLook) {
    this.object.visible = false;
  }

  /** Look like the hero whose model `source` is, from its next appearance on. */
  wear(source: UnitSource): void {
    this.wanted = source;
  }

  /** It is there from now on, at (x, z), looking toward (toX, toZ). */
  appear(x: number, z: number, toX: number, toZ: number): void {
    this.dress();
    this.object.position.set(x, 0, z);
    this.yaw = this.object.rotation.y = yawToward(toX - x, toZ - z);
    this.pace = 0;
    this.object.visible = this.model !== null;
  }

  /** It has come to (x, z) within `dt`, and looks where it goes, or toward `to`. */
  moveTo(x: number, z: number, dt: number, to?: Readonly<{ x: number; z: number }>): void {
    if (!this.model || dt <= 0) return;
    const { position } = this.object;
    const dx = x - position.x;
    const dz = z - position.z;
    const runs = Math.hypot(dx, dz) > STANDS * dt;
    position.x = x;
    position.z = z;
    if (to) this.yaw = turnToward(this.yaw, yawToward(to.x - x, to.z - z), TURN_RATE * dt);
    else if (runs) this.yaw = turnToward(this.yaw, yawToward(dx, dz), TURN_RATE * dt);
    this.object.rotation.y = this.yaw;
    const step = dt / FADE;
    this.pace = Math.min(1, Math.max(0, this.pace + (runs ? step : -step)));
    this.idle.setEffectiveWeight(1 - this.pace);
    this.run.setEffectiveWeight(this.pace);
    this.mixer.update(dt);
  }

  hide(): void {
    this.object.visible = false;
  }

  /** Nobody will see it again: its bones and colours are let go (its shape is the hero's own). */
  drop(): void {
    if (!this.model) return;
    this.mixer.stopAllAction();
    this.object.remove(this.model);
    dropBones(this.model);
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
    this.model = this.source = null;
  }

  private dress(): void {
    const { wanted, look } = this;
    if (!wanted || wanted === this.source) return;
    this.drop();
    this.source = wanted;
    this.model = cloneSkinned(wanted.scene);
    applyUnitMaterials(this.model, { teamHue: look.teamHue });
    this.model.traverse((o) => {
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as THREE.MeshToonMaterial;
      look.dress(material);
      this.materials.push(material);
    });
    if (look.mirrored) this.model.scale.x *= -1;
    this.object.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.idle = this.mixer.clipAction(requireClip(wanted, CLIPS.idle)).play();
    this.run = this.mixer.clipAction(requireClip(wanted, CLIPS.run)).setEffectiveWeight(0).play();
  }
}
