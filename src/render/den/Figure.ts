import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Someone } from "../../assets/GameAssets";
import { CLIPS, requireClip, type UnitSource } from "../../assets/unitLoader";
import { turnToward } from "../../game/angles";
import { dropBones } from "../bones";
import { applyUnitMaterials } from "../materials";
import { TEAM_HUES } from "../teamColor";

/** Whoever can be sent for, and comes when their model is in. */
export type Load = (who: Someone) => Promise<UnitSource>;

const FADE = 0.16;
/** How fast they turn (per second). */
const TURNS = 9;

const SHADE = new THREE.MeshBasicMaterial({
  color: 0x0a0610,
  transparent: true,
  opacity: 0.4,
  depthWrite: false,
});
const DISC = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2).translate(0, 0.015, 0);

/** A patch of shade `size` metres across under something that stands at the foot of `parent`. */
export function shadeUnder(parent: THREE.Object3D, size: number): THREE.Mesh {
  const mesh = new THREE.Mesh(DISC, SHADE);
  mesh.scale.setScalar(size / 2);
  mesh.renderOrder = -1;
  parent.add(mesh);
  return mesh;
}

/** Somebody at the den, in their own likeness: stands, turns, and does what they are told. */
export class Figure {
  /** Where they stand; empty until their model is in. */
  readonly object = new THREE.Group();
  /** The model alone, which may be raised, sunk or squeezed while its shade stays below. */
  readonly body = new THREE.Group();
  private readonly shade: THREE.Mesh;
  private mixer: THREE.AnimationMixer | null = null;
  private source: UnitSource | null = null;
  private active: THREE.AnimationAction | null = null;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly materials: THREE.Material[] = [];
  /** What they do over and over, and what they do once first. */
  private loop: string = CLIPS.idle;
  private once: string | null = null;
  private gone = false;
  /** Where they look (radians; 0: at the viewer). */
  yaw = 0;
  private facing: number | null = null;

  constructor(
    load: Load,
    who: Someone,
    readonly size = 1,
    /** Their cloth in this hue instead of their own side's. */
    hue?: number,
    private readonly fresh: (object: THREE.Object3D) => void = () => {},
  ) {
    this.object.add(this.body);
    this.shade = shadeUnder(this.object, size * 0.95);
    this.shade.visible = false;
    void load(who).then((source) => {
      if (!this.gone) this.come(source, hue ?? (who.kind === "enemy" ? TEAM_HUES.hostile : undefined));
    });
  }

  get ready(): boolean {
    return this.source !== null;
  }

  at(x: number, z: number, y = 0): this {
    this.object.position.set(x, y, z);
    return this;
  }

  /** Whether their shade is to be seen (their model being in). */
  set shaded(on: boolean) {
    this.shade.visible = on && this.ready;
  }

  /** Go on doing this from now on. */
  keep(clip: string, speed = 1): void {
    this.loop = clip;
    if (!this.once) this.play(clip, true);
    this.pace(clip, speed);
  }

  /** Do this once, and then go on as before. */
  act(clip: string, speed = 1): void {
    if (!this.source || !THREE.AnimationClip.findByName(this.source.animations, clip)) return;
    this.once = clip;
    this.play(clip, false);
    this.pace(clip, speed);
  }

  update(dt: number): void {
    this.facing =
      this.facing === null ? this.yaw : turnToward(this.facing, this.yaw, 1 - Math.exp(-dt * TURNS));
    // (The pack's models look away from the viewer.)
    this.body.rotation.y = this.facing + Math.PI;
    if (!this.mixer) return;
    const acting = this.once ? this.actions.get(this.once) : null;
    if (acting && acting.time >= acting.getClip().duration - FADE) {
      this.once = null;
      this.play(this.loop, true);
    }
    this.mixer.update(dt);
  }

  /** Gone for good. */
  dispose(): void {
    this.gone = true;
    this.object.removeFromParent();
    dropBones(this.object);
    this.mixer?.stopAllAction();
    for (const m of this.materials) {
      // (Only a cloth dyed for them is their own.)
      const { map } = m as THREE.MeshToonMaterial;
      if (map instanceof THREE.CanvasTexture) map.dispose();
      m.dispose();
    }
  }

  private come(source: UnitSource, hue: number | undefined): void {
    this.source = source;
    const model = cloneSkinned(source.scene);
    applyUnitMaterials(model, hue === undefined ? {} : { teamHue: hue });
    model.traverse((o) => {
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) this.materials.push(...[mesh.material].flat());
    });
    model.scale.setScalar(this.size);
    this.mixer = new THREE.AnimationMixer(model);
    this.body.add(model);
    this.shade.visible = true;
    this.play(this.loop, true);
    this.fresh(this.object);
  }

  private action(clip: string): THREE.AnimationAction {
    let action = this.actions.get(clip);
    if (!action) {
      const { animations } = this.source!;
      const found = THREE.AnimationClip.findByName(animations, clip) ?? requireClip(this.source!, CLIPS.idle);
      this.actions.set(clip, (action = this.mixer!.clipAction(found)));
    }
    return action;
  }

  private play(clip: string, over: boolean): void {
    if (!this.source) return;
    const next = this.action(clip);
    if (next === this.active && over) return;
    next.reset().setEffectiveWeight(1);
    next.setLoop(over ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.clampWhenFinished = !over;
    next.play();
    if (this.active && this.active !== next) this.active.crossFadeTo(next, FADE, false);
    this.active = next;
  }

  private pace(clip: string, speed: number): void {
    if (this.source) this.action(clip).setEffectiveTimeScale(speed);
  }
}
