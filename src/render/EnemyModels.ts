import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { UnitSource } from "../assets/unitLoader";
import { ENEMIES, ENEMY_CLIPS, ENEMY_IDS, type EnemyId } from "../content/enemies";
import { ANIM, type EnemySwarm } from "../game/EnemySwarm";
import { applyUnitMaterials } from "./materials";
import { TEAM_HUES } from "./teamColor";

const FLASH = new THREE.Color(0.9, 0.15, 0.1);
const WARD = new THREE.Color(0.15, 0.35, 0.9);
const NONE = new THREE.Color(0, 0, 0);
const FADE = 0.12;
const ENEMY_SCALE = ENEMY_IDS.map((id) => ENEMIES[id].scale);

interface View {
  kind: number;
  object: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  /** One action per animation slot (ANIM). */
  actions: THREE.AnimationAction[];
  materials: THREE.MeshToonMaterial[];
  active?: THREE.AnimationAction;
  slot: number;
  t0: number;
  seen: number;
}

/**
 * Elites and bosses: few, big and with more animation than the crowd, so each is a regular
 * skinned model with its own mixer. Follows the swarm by uid: position, facing, sink, clip and
 * hit flash all come from the simulation. Models are pooled per type and reused.
 */
export class EnemyModels {
  readonly group = new THREE.Group();
  private readonly views = new Map<number, View>();
  private readonly pool = new Map<number, View[]>();
  private readonly templates = new Map<number, { scene: THREE.Object3D; clips: THREE.AnimationClip[] }>();
  private readonly radius = new Map<number, number>();
  private frame = 0;

  constructor(sources: Record<EnemyId, UnitSource>) {
    ENEMY_IDS.forEach((id, kind) => {
      if (ENEMIES[id].render !== "skinned") return;
      const source = sources[id];
      const scene = cloneSkinned(source.scene);
      applyUnitMaterials(scene, { teamHue: TEAM_HUES.hostile });
      const find = (name: string) => THREE.AnimationClip.findByName(source.animations, name);
      const walk = find(ENEMY_CLIPS.walk);
      const death = find(ENEMY_CLIPS.death);
      if (!walk || !death) throw new Error(`EnemyModels: ${id} lacks Walk / Death1`);
      const attack = find(ENEMY_CLIPS.attack) ?? walk;
      const cast = find(ENEMY_CLIPS.cast) ?? attack;
      const clips: THREE.AnimationClip[] = [];
      clips[ANIM.walk] = walk;
      clips[ANIM.attack] = attack;
      clips[ANIM.cast] = cast;
      clips[ANIM.death] = death;
      this.templates.set(kind, { scene, clips });
      this.radius.set(kind, ENEMIES[id].radius);
    });
  }

  /** Match the models to the swarm. `dt` 0 freezes their animation (paused game). */
  update(swarm: EnemySwarm, dt: number, now: number): void {
    const frame = ++this.frame;
    for (let i = 0; i < swarm.count; i++) {
      const kind = swarm.kind[i];
      if (!this.templates.has(kind)) continue;
      const uid = swarm.uid[i];
      let view = this.views.get(uid);
      if (!view) {
        view = this.acquire(kind);
        this.views.set(uid, view);
      }
      view.seen = frame;
      view.object.position.set(swarm.x[i], swarm.sinkOffset(i, now), swarm.z[i]);
      view.object.rotation.y = swarm.yaw[i];
      view.object.scale.setScalar(swarm.scale[i]);
      const slot = swarm.anim[i];
      if (slot !== view.slot || swarm.animT0[i] !== view.t0) {
        view.slot = slot;
        view.t0 = swarm.animT0[i];
        this.play(view, slot, swarm.animSpeed[i]);
      }
      const glow = swarm.flashUntil[i] > now ? FLASH : swarm.invulnerable[i] ? WARD : NONE;
      for (const m of view.materials) m.emissive.copy(glow);
      view.mixer.update(dt);
    }
    for (const [uid, view] of this.views) {
      if (view.seen === frame) continue;
      this.views.delete(uid);
      view.object.visible = false;
      this.pool.get(view.kind)!.push(view);
    }
  }

  clear(): void {
    for (const view of this.views.values()) {
      view.object.visible = false;
      this.pool.get(view.kind)!.push(view);
    }
    this.views.clear();
  }

  private play(view: View, slot: number, speed: number): void {
    const next = view.actions[slot];
    const once = slot !== ANIM.walk;
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = once;
    next.timeScale = speed > 0 ? speed : 1;
    next.setEffectiveWeight(1).play();
    if (view.active && view.active !== next) view.active.crossFadeTo(next, FADE, false);
    view.active = next;
  }

  private acquire(kind: number): View {
    let free = this.pool.get(kind);
    if (!free) {
      free = [];
      this.pool.set(kind, free);
    }
    const reused = free.pop();
    if (reused) {
      reused.object.visible = true;
      reused.slot = -1;
      return reused;
    }
    const template = this.templates.get(kind)!;
    const object = cloneSkinned(template.scene);
    const materials: THREE.MeshToonMaterial[] = [];
    object.traverse((o) => {
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = (mesh.material as THREE.MeshToonMaterial).clone();
      materials.push(mesh.material as THREE.MeshToonMaterial);
    });
    // A dark red ring underfoot marks an elite at a glance.
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.95, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    ring.position.y = 0.04;
    // Sized to the body (the model's own scale is applied on top).
    ring.scale.setScalar(this.radius.get(kind)! / ENEMIES.boneGolem.radius / ENEMY_SCALE[kind]);
    object.add(ring);
    this.group.add(object);
    const mixer = new THREE.AnimationMixer(object);
    const actions = template.clips.map((clip) => mixer.clipAction(clip));
    return { kind, object, mixer, actions, materials, slot: -1, t0: -1, seen: 0 };
  }
}
