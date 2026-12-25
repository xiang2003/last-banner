import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, requireClip, type UnitSource } from "../assets/unitLoader";
import type { EnemyId } from "../content/enemies";
import { ELDER_TREANT_SEAT } from "../content/lands/forest/bosses";
import { MOUNTAIN_BRUTE_SEAT } from "../content/lands/frost/bosses";
import { isMount, MOUNT, type MountId } from "../content/mounts";
import { STABLE } from "../content/stable";
import type { Hero } from "../game/Hero";
import type { Coming, Kneeling, Mounts } from "../game/mounts/Mounts";
import { drawArc, groundRing, lightMaterial } from "./groundLight";
import { markerSprite, MOUNT_ARROW } from "./markers";
import { applyUnitMaterials } from "./materials";

/**
 * How far into its fall (a share of the clip) each of them is on its knees, and where the hero stands:
 * so far above and behind its head's joint (m), so that one sees who rides it from every side.
 */
const LOOKS: Readonly<Record<MountId, { knees: number; up: number; back: number }>> = {
  boneGolem: { knees: 0.24, up: 0.4, back: 0.25 },
  magmaColossus: { knees: 0.24, up: 0.1, back: 0.25 },
  swampBulwark: { knees: 0.2, up: 0.1, back: 0.3 },
  marbleColossus: { knees: 0.2, up: 0.15, back: 0.25 },
  armoredGiant: { knees: 0.3, up: 0.1, back: 0.25 },
  elderTreant: ELDER_TREANT_SEAT,
  mountainBrute: MOUNTAIN_BRUTE_SEAT,
};
/** Its size with the hero on it (1 as it was). */
const SIZE = 1.5;
/** Seconds: the hero jumps up, or down; it falls apart and sinks. */
const HOP = 0.34;
const HOP_HEIGHT = 1.1;
const LEAVES = 1.5;
const SINKS = 0.7;
const FADE = 0.16;
/** How fast it goes down (times the clip's own speed). */
const KNEEL_SPEED = 1.15;
const MARK_Y = 3.1;

const GOLD = new THREE.Color(0xffd060);
const LOW = new THREE.Color(0xff5040);
const HURT = new THREE.Color(0.7, 0.12, 0.08);
/** At full charge: warm at its edges, but still made of steel. */
const HEAT = new THREE.Color(0.14, 0.045, 0.01);
/** Always there: dark stone on dark ground would be lost without it. */
const SHEEN = new THREE.Color(0.01, 0.015, 0.035);
/** Its strength is running out: the ring blinks. */
const LAST = 0.25;
/** The ring of its strength, and the light it stands in (m). */
const FEET = 1.9;
const POOL = 2.7;

interface Beast {
  object: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  idle: THREE.AnimationAction;
  run: THREE.AnimationAction;
  fall: THREE.AnimationAction;
  head: THREE.Object3D;
  materials: THREE.MeshToonMaterial[];
}

type Phase = "none" | "knees" | "coming" | "ridden" | "leaving";

/** A flat disc of radius 1 in the player's blue, fading to nothing at its rim. */
function pool(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const disc = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
  const colors = new Float32Array(disc.getAttribute("position").count * 3);
  colors.set([0.05, 0.16, 0.5]);
  disc.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = lightMaterial(0.55);
  material.vertexColors = true;
  return new THREE.Mesh(disc, material);
}

/**
 * 坐騎 on the field: a beaten giant in the player's own colours, on its knees in a ring of light that
 * runs out, then under the hero, who stands on its head, and at the end in pieces. The ring at its
 * feet shows how long it waits, and later how much of its strength is left. Reads `Mounts` only.
 */
export class MountView {
  readonly group = new THREE.Group();
  /** Its shadow (null: there is none), for whoever draws the shadows. */
  readonly shadow = { x: 0, z: 0, size: 0 };
  private readonly beasts = new Map<MountId, Beast>();
  private readonly ring = groundRing(0.95, 0.5);
  private readonly arc = groundRing(0.92, 1);
  private readonly pool = pool();
  private readonly marker = markerSprite(MOUNT_ARROW, 1);
  private beast: Beast | null = null;
  private id: MountId = "boneGolem";
  private phase: Phase = "none";
  /** Since when it is in this phase, and where it was then. */
  private since = 0;
  private fromX = 0;
  private fromZ = 0;
  private knelt: Kneeling | null = null;
  private last = 0;
  private readonly seat = new THREE.Vector3();

  constructor(
    private readonly mounts: Mounts,
    private readonly hero: Hero,
  ) {
    this.group.add(this.ring, this.arc, this.pool, this.marker);
    this.group.visible = false;
  }

  /** A giant's model has arrived (others are not ridden). */
  add(id: EnemyId, source: UnitSource): void {
    if (!isMount(id) || this.beasts.has(id)) return;
    const object = cloneSkinned(source.scene);
    applyUnitMaterials(object);
    const materials: THREE.MeshToonMaterial[] = [];
    object.traverse((o) => {
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) materials.push(mesh.material as THREE.MeshToonMaterial);
    });
    const mixer = new THREE.AnimationMixer(object);
    const action = (name: string) => mixer.clipAction(requireClip(source, name));
    const head = object.getObjectByName("Head") ?? object;
    object.visible = false;
    this.group.add(object);
    this.beasts.set(id, {
      object,
      mixer,
      idle: action(CLIPS.idle),
      run: action(CLIPS.run),
      fall: action(CLIPS.death),
      head,
      materials,
    });
  }

  update(now: number): void {
    const { mounts } = this;
    // (The clock starts over with a new run.)
    const restarted = now < this.last;
    const dt = restarted ? 0 : Math.min(0.1, now - this.last);
    this.last = now;
    if (restarted) this.enter("none", now);
    if (mounts.coming) {
      if (this.phase !== "coming") this.enter("coming", now, mounts.coming.id);
    } else if (mounts.riding) {
      if (this.phase !== "ridden") this.enter("ridden", now, mounts.riding);
    } else if (mounts.kneeling) {
      if (this.knelt !== mounts.kneeling) this.enter("knees", now, mounts.kneeling.id);
    } else if (this.phase !== "none" && this.phase !== "leaving") this.enter("leaving", now);
    this.knelt = mounts.kneeling;

    const { beast, phase } = this;
    this.group.visible = beast !== null;
    this.shadow.size = 0;
    if (!beast) return;
    const age = now - this.since;
    if (phase === "knees") this.kneel(beast, mounts.kneeling!, age, now);
    else if (phase === "coming") this.come(beast, mounts.coming!);
    else if (phase === "ridden") this.ride(beast, age, now);
    else if (age > LEAVES) return this.enter("none", now);
    else this.leave(beast, age);
    beast.mixer.update(dt);
    if (phase === "ridden") this.carry(beast, age);
  }

  /** Something begins: `id` goes down, is mounted, or goes. */
  private enter(phase: Phase, now: number, id: MountId = this.id): void {
    const same = this.beast !== null && this.id === id;
    if (this.beast && (!same || phase === "none")) this.beast.object.visible = false;
    if (phase === "none") this.beast = null;
    else if (!same) this.beast = this.beasts.get(id) ?? null;
    this.id = id;
    this.phase = phase;
    this.since = now;
    this.ring.visible = this.marker.visible = phase === "knees";
    this.arc.visible = this.pool.visible = phase === "knees" || phase === "ridden";
    if (phase !== "ridden") this.hero.seat(0, 0, 0);
    const { beast } = this;
    if (!beast) return;
    beast.object.visible = true;
    const { fall, idle, run } = beast;
    if (phase === "knees") {
      beast.mixer.stopAllAction();
      beast.object.position.set(this.mounts.kneeling!.x, 0, this.mounts.kneeling!.z);
      beast.object.rotation.set(0, this.mounts.kneeling!.yaw, 0);
      fall.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1).play();
      fall.clampWhenFinished = true;
    }
    if (phase === "coming") {
      beast.mixer.stopAllAction();
      beast.object.position.y = 0;
      beast.object.scale.setScalar(1);
      run.reset().setEffectiveWeight(1).play();
      run.timeScale = (STABLE.pace / (2 * MOUNT.stride)) * run.getClip().duration;
      for (const m of beast.materials) m.emissive.copy(SHEEN);
    }
    if (phase === "ridden") {
      this.fromX = beast.object.position.x;
      this.fromZ = beast.object.position.z;
      fall.fadeOut(HOP);
      for (const action of [idle, run]) action.reset().play();
      run.setEffectiveWeight(0);
      idle.setEffectiveWeight(1).fadeIn(HOP);
    }
    if (phase === "leaving") {
      // From its knees on down.
      for (const action of [idle, run]) action.fadeOut(FADE);
      fall.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1).fadeIn(FADE).play();
      fall.clampWhenFinished = true;
      fall.paused = false;
      fall.time = LOOKS[id].knees * fall.getClip().duration;
      fall.timeScale = 1.8;
    }
  }

  /** The hero's own, at a run towards them. */
  private come({ object }: Beast, { x, z }: Coming): void {
    const { heading } = this.mounts;
    object.position.set(x, 0, z);
    // (Models face −Z.)
    object.rotation.y = Math.atan2(-Math.cos(heading), -Math.sin(heading));
    this.shadowAt(x, z, 2.1);
  }

  /** On its knees: it breathes, and the ring runs out. */
  private kneel(beast: Beast, { x, z, left }: Kneeling, age: number, now: number): void {
    const { fall, object } = beast;
    const length = fall.getClip().duration;
    const down = LOOKS[this.id].knees * length;
    fall.paused = true;
    fall.time =
      Math.min(down, age * KNEEL_SPEED) + (age * KNEEL_SPEED > down ? 0.05 * Math.sin(now * 2.4) : 0);
    object.scale.setScalar(1);
    for (const m of beast.materials) m.emissive.copy(SHEEN);
    const share = Math.min(1, left / MOUNT.waits);
    const calls = 0.5 + 0.5 * Math.sin(now * (share < 0.3 ? 14 : 5));
    this.ring.position.set(x, 0.03, z);
    this.ring.scale.setScalar(MOUNT.reach);
    this.ring.material.color.copy(GOLD).multiplyScalar(0.35 + 0.35 * calls);
    this.circleAt(x, z, MOUNT.reach, share, 0.55 + 0.45 * calls);
    this.marker.visible = left <= MOUNT.waits;
    this.marker.position.set(x, MARK_Y + 0.16 * Math.sin(now * 5), z);
    this.shadowAt(x, z, 2.1);
  }

  /** Under the hero. */
  private ride(beast: Beast, age: number, now: number): void {
    const { mounts, hero } = this;
    const { object, idle, run, materials } = beast;
    const { x, z } = hero.position;
    const near = Math.min(1, age / (HOP * 0.7));
    object.position.set(this.fromX + (x - this.fromX) * near, 0, this.fromZ + (z - this.fromZ) * near);
    object.rotation.y = hero.object.rotation.y;
    // It swells as it gets up, a little past its size.
    const grown = Math.min(1, age / HOP);
    object.scale.setScalar(1 + (SIZE - 1) * grown + 0.12 * Math.sin(grown * Math.PI));

    // Its feet go with the ground: two strides to a turn of the clip.
    const pace = hero.speed * hero.speedMul;
    run.timeScale = (pace / (2 * MOUNT.stride)) * run.getClip().duration;
    const runs = mounts.moving ? 1 : 0;
    const w = run.getEffectiveWeight();
    if (age > HOP || runs) {
      const step = w + Math.sign(runs - w) * Math.min(Math.abs(runs - w), 0.14);
      run.stopFading().setEffectiveWeight(step);
      idle.stopFading().setEffectiveWeight(1 - step);
    }
    const heat = this.id === "armoredGiant" ? mounts.charge : 0;
    const hurt = now - mounts.hurtAt < 0.12;
    for (const m of materials) {
      if (hurt) m.emissive.copy(HURT);
      else m.emissive.copy(SHEEN).lerp(HEAT, heat * (0.7 + 0.2 * Math.sin(now * 30)));
    }
    const blink = mounts.strength < LAST ? 0.55 + 0.45 * Math.sin(now * 16) : 1;
    this.circleAt(x, z, FEET, mounts.strength, blink);
    this.shadowAt(x, z, 2.5);
  }

  /** The hero on its head, jumping there at first. */
  private carry(beast: Beast, age: number): void {
    const { hero, seat } = this;
    const { up, back } = LOOKS[this.id];
    beast.head.updateWorldMatrix(true, false);
    hero.object.updateWorldMatrix(true, false);
    hero.object.worldToLocal(beast.head.getWorldPosition(seat));
    const k = Math.min(1, age / HOP);
    const hop = Math.sin(k * Math.PI) * HOP_HEIGHT;
    hero.seat(seat.x * k, (seat.y + up) * k + hop, (seat.z - back) * k);
  }

  /** It falls apart where it is. */
  private leave(beast: Beast, age: number): void {
    const sunk = Math.max(0, (age - (LEAVES - SINKS)) / SINKS);
    beast.object.position.y = -2.2 * sunk * sunk;
    for (const m of beast.materials) m.emissive.copy(SHEEN);
    this.shadowAt(beast.object.position.x, beast.object.position.z, 2.2 * (1 - sunk));
  }

  /** The arc at its feet: how much is left. */
  private circleAt(x: number, z: number, radius: number, share: number, level: number): void {
    this.arc.position.set(x, 0.04, z);
    this.arc.scale.setScalar(radius);
    this.pool.position.set(x, 0.025, z);
    this.pool.scale.setScalar(POOL);
    this.arc.material.color
      .copy(LOW)
      .lerp(GOLD, Math.min(1, share / 0.45))
      .multiplyScalar(level);
    drawArc(this.arc, share);
  }

  private shadowAt(x: number, z: number, size: number): void {
    this.shadow.x = x;
    this.shadow.z = z;
    this.shadow.size = size;
  }
}
