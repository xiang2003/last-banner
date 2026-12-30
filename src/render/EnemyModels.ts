import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, type UnitSource } from "../assets/unitLoader";
import { ENEMIES, ENEMY_CLIPS, ENEMY_IDS, ENEMY_INDEX, type EnemyId } from "../content/enemies";
import { ANIM, type EnemySwarm } from "../game/EnemySwarm";
import { applyUnitMaterials } from "./materials";
import { artSize, BOSS_CROWN, ELITE_ARROW, markerSprite } from "./markers";
import { HOSTILE_FX, TEAM_HUES } from "./teamColor";

const FLASH = new THREE.Color(0.9, 0.15, 0.1);
const WARD = new THREE.Color(0.15, 0.35, 0.9);
const NONE = new THREE.Color(0, 0, 0);
const VENOM = new THREE.Color(0.1, 0.45, 0.05);
const SHIELD = new THREE.Color(0.55, 0.42, 0.1);
const SHADE = new THREE.Color(0.07, 0.24, 0.46);
const FADE = 0.12;
const ENEMY_SCALE = ENEMY_IDS.map((id) => ENEMIES[id].scale);
const IS_BOSS = ENEMY_IDS.map((id) => "boss" in ENEMIES[id] && ENEMIES[id].boss === true);
/** Elites: a crimson ring underfoot and a crimson arrow overhead. Bosses add a gold ring and crown. */
const ELITE_MARK = HOSTILE_FX;
const BOSS_MARK = 0xffd040;
/** Marker height above the feet, in the model's own (unscaled) metres, and its bob. */
const MARK_Y = 2.5;
const MARK_BOB = 0.12;
const RING_Y = 0.04;

interface View {
  kind: number;
  object: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  /** One action per animation slot (ANIM). */
  actions: THREE.AnimationAction[];
  materials: THREE.MeshToonMaterial[];
  /** The marker floating overhead (bobs; its sprites always face the camera), and the ring underfoot. */
  marker: THREE.Object3D;
  ring: THREE.Object3D;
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
  /** By kind: the model, a clip for every animation slot, and how it stands about. */
  private readonly templates = new Map<
    number,
    { scene: THREE.Object3D; clips: THREE.AnimationClip[]; idle: THREE.AnimationClip }
  >();
  private readonly radius = new Map<number, number>();
  /** Who stands on something, by uid, and how high (m). Kept by whoever draws that thing. */
  readonly lifted = new Map<number, number>();
  private frame = 0;

  /** Add an elite or boss type once its model is loaded (types the swarm draws are ignored). */
  add(id: EnemyId, source: UnitSource): void {
    const def = ENEMIES[id];
    if (def.render !== "skinned") return;
    const kind = ENEMY_INDEX[id];
    const scene = cloneSkinned(source.scene);
    applyUnitMaterials(scene, { teamHue: TEAM_HUES.hostile });
    const find = (name: string) => THREE.AnimationClip.findByName(source.animations, name);
    const walk = find(ENEMY_CLIPS.walk);
    const death = find(ENEMY_CLIPS.death);
    if (!walk || !death) throw new Error(`EnemyModels: ${id} lacks Walk / Death1`);
    const attack = find(ENEMY_CLIPS.attack) ?? walk;
    const cast = find(("castClip" in def && def.castClip) || ENEMY_CLIPS.cast) ?? attack;
    const clips: THREE.AnimationClip[] = [];
    clips[ANIM.walk] = walk;
    clips[ANIM.attack] = attack;
    clips[ANIM.cast] = cast;
    clips[ANIM.death] = death;
    this.templates.set(kind, { scene, clips, idle: find(CLIPS.idle) ?? walk });
    this.radius.set(kind, def.radius);
  }

  /** Match the models to the swarm. `dt` 0 freezes their animation (paused game); `plain`: who is unmarked. */
  update(swarm: EnemySwarm, dt: number, now: number, plain?: (i: number) => boolean): void {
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
      const up = this.lifted.get(uid) ?? 0;
      view.object.position.set(swarm.x[i], swarm.sinkOffset(i, now) + up, swarm.z[i]);
      // (The ring stays on the ground.)
      view.ring.position.y = RING_Y - up / swarm.scale[i];
      view.object.rotation.y = swarm.yaw[i];
      view.object.scale.setScalar(swarm.scale[i]);
      const slot = swarm.anim[i];
      if (slot !== view.slot || swarm.animT0[i] !== view.t0) {
        view.slot = slot;
        view.t0 = swarm.animT0[i];
        this.play(view, slot, swarm.animSpeed[i]);
      }
      const glow =
        swarm.flashUntil[i] > now
          ? FLASH
          : swarm.invulnerable[i]
            ? WARD
            : swarm.isWarded(i)
              ? SHIELD
              : swarm.venomUntil[i] > now
                ? VENOM
                : swarm.shade[i]
                  ? SHADE
                  : NONE;
      for (const m of view.materials) m.emissive.copy(glow);
      // Dead ones keep no marker; live ones bob (on the shared clock, so pause stills them).
      const marked = !plain?.(i);
      view.ring.visible = marked;
      view.marker.visible = marked && swarm.isAlive(i);
      // 迷霧: a boss out in the mist shows only by its footsteps.
      view.object.visible = !swarm.hidden(i);
      view.marker.position.y = MARK_Y + Math.sin(now * 3 + uid) * MARK_BOB;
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

  /**
   * A see-through double of `id`'s model in the glow of `light`, casting or only standing there, for a view
   * that moves it by itself; null until the model is in.
   */
  double(
    id: EnemyId,
    light: number,
    does: "cast" | "idle" = "cast",
    { solid = 0.45, shade = 0xffffff } = {},
  ): { object: THREE.Object3D; mixer: THREE.AnimationMixer; action: THREE.AnimationAction } | null {
    const template = this.templates.get(ENEMY_INDEX[id]);
    if (!template) return null;
    const object = cloneSkinned(template.scene);
    object.scale.setScalar(ENEMIES[id].scale);
    object.visible = false;
    object.traverse((o) => {
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const material = (mesh.material as THREE.MeshToonMaterial).clone();
      material.transparent = true;
      material.opacity = solid;
      material.color.multiply(new THREE.Color(shade));
      material.emissive.setHex(light).multiplyScalar(0.6);
      mesh.material = material;
    });
    const mixer = new THREE.AnimationMixer(object);
    return {
      object,
      mixer,
      action: mixer.clipAction(does === "idle" ? template.idle : template.clips[ANIM.cast]),
    };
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
    // A ring underfoot marks an elite at a glance; a boss gets a second, gold one around it.
    const boss = IS_BOSS[kind];
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.95, 32).rotateX(-Math.PI / 2),
      ringMaterial(ELITE_MARK, 0.55),
    );
    if (boss)
      ring.add(
        new THREE.Mesh(
          new THREE.RingGeometry(1.08, 1.22, 40).rotateX(-Math.PI / 2),
          ringMaterial(BOSS_MARK, 0.7),
        ),
      );
    ring.position.y = RING_Y;
    // Sized to the body (the model's own scale is applied on top).
    ring.scale.setScalar(this.radius.get(kind)! / ENEMIES.boneGolem.radius / ENEMY_SCALE[kind]);
    object.add(ring);
    const marker = makeMarker(boss, ENEMY_SCALE[kind]);
    object.add(marker);
    this.group.add(object);
    const mixer = new THREE.AnimationMixer(object);
    const actions = template.clips.map((clip) => mixer.clipAction(clip));
    return { kind, object, mixer, actions, materials, marker, ring, slot: -1, t0: -1, seen: 0 };
  }
}

function ringMaterial(color: number, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
}

/**
 * The overhead marker: a crimson arrow pointing down at the enemy; a boss also wears a big gold
 * crown above it. Both are pixel-art sprites at a fixed size on screen whatever the model's scale.
 */
function makeMarker(boss: boolean, scale: number): THREE.Object3D {
  const marker = new THREE.Group();
  const arrow = markerSprite(ELITE_ARROW, scale);
  marker.add(arrow);
  if (boss) {
    const crown = markerSprite(BOSS_CROWN, scale);
    // Stacked just above the arrow, in the model's own (unscaled) metres.
    crown.position.y = (artSize(ELITE_ARROW).height / 2 + artSize(BOSS_CROWN).height / 2 + 0.05) / scale;
    marker.add(crown);
  }
  return marker;
}
