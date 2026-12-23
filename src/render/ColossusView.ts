import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, requireClip, type UnitSource } from "../assets/unitLoader";
import type { FactionId } from "../content/army";
import { BLOWS, COLOSSUS } from "../content/colossi";
import { turnToward, yawToward } from "../game/angles";
import { ACT_SECONDS, type Colossus } from "../game/colossus/Colossus";
import type { Hero } from "../game/Hero";
import { COLOSSUS_LOOKS } from "./colossusLooks";
import { drawArc, groundRing } from "./groundLight";
import { applyUnitMaterials } from "./materials";
import { shareAt, type Swing } from "./swings";

/** A soldier's height (m); the giant's is `colossus.size` of them. */
const SOLDIER = 1.7;
/** How solid it looks, and when the hero would be behind it. */
const SOLID = 0.94;
const FAINT = 0.3;
/** Seconds it takes to burst into light. */
const BURST = 0.4;
/** Seconds into a blow and out of it again. */
const TAKES = 0.07;
const LETS_GO = 0.22;
/** What a turn of the walk covers, in heights of the giant. */
const STRIDE = 1.05;
/** The ring at its feet: how wide next to its body; it blinks over the last seconds. */
const FEET = 1.35;
const LAST = 2.5;

const LIGHT = new THREE.Color();
const HSL = { h: 0, s: 0, l: 0 };

interface Body {
  object: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  idle: THREE.AnimationAction;
  walk: THREE.AnimationAction;
  /** Its blows, by the clip they are taken from (a stand-in has none of them). */
  blows: Map<string, THREE.AnimationAction>;
  materials: THREE.MeshToonMaterial[];
  /** Its own height (m). */
  height: number;
}

/**
 * 萬軍化身 on the field: its faction's model, several times a soldier's size, with edges of light. It
 * rises out of the ground, walks, strikes with what it holds, and bursts into light. The ring at its
 * feet shows how long it still stands. Reads `Colossus` only.
 */
export class ColossusView {
  readonly group = new THREE.Group();
  private readonly bodies = new Map<UnitSource, Body>();
  private readonly ring = groundRing(0.95, 0.4);
  private readonly arc = groundRing(0.9, 1);
  private readonly shine = { value: new THREE.Color() };
  private body: Body | null = null;
  private yaw = 0;
  /** How much of it walks (0–1), and where it was. */
  private walks = 0;
  private x = 0;
  private z = 0;
  private alpha = SOLID;
  /** Seconds since it burst. */
  private gone = BURST;
  private last = 0;

  /** `sourceOf` gives a faction's model as far as it is there. */
  constructor(
    private readonly colossus: Colossus,
    private readonly hero: Hero,
    private readonly sourceOf: (faction: FactionId) => UnitSource,
  ) {
    this.group.add(this.ring, this.arc);
    this.group.visible = false;
  }

  /** Have the giant of `faction` ready before it is called. */
  prepare(faction: FactionId): void {
    this.bodyOf(faction);
  }

  update(now: number): void {
    const { colossus } = this;
    // (The clock starts over with a new run, which begins without one.)
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    const restarted = now < this.last;
    this.last = now;
    const arrives = colossus.stands && !this.group.visible;
    if (colossus.stands) this.gone = 0;
    else this.gone = restarted ? BURST : this.gone + dt;
    this.group.visible = this.gone < BURST;
    if (!this.group.visible) return;

    const { faction, phase, left } = colossus;
    if (arrives) this.appear(faction);
    const { body } = this;
    if (!body) return;
    const risen = phase === "rising" ? 1 - Math.max(0, left) / COLOSSUS.rise : 1;
    const burst = this.gone / BURST;
    this.move(body, dt, risen);
    this.place(body, dt, risen, burst);

    // Seen through where the hero would be behind it, and as it comes and goes.
    const clear = this.covers() ? FAINT : SOLID;
    this.alpha += (clear - this.alpha) * (1 - Math.exp(-dt * 9));
    const alpha = this.alpha * (1 - burst);
    const flare = (1 - risen) ** 1.5 + 1.3 * burst;
    const { light } = COLOSSUS_LOOKS[faction];
    this.shine.value.set(light).multiplyScalar(0.62 + 0.1 * Math.sin(now * 4) + 0.6 * flare);
    for (const material of body.materials) {
      material.opacity = alpha;
      material.emissive.set(light).multiplyScalar(0.02 + 0.75 * flare);
    }
    this.circle(now, light, phase === "standing" ? left / COLOSSUS.seconds : risen, 1 - burst);
  }

  /** It is called: the body of `faction`, as it stands at rest. */
  private appear(faction: FactionId): void {
    if (this.body) this.body.object.visible = false;
    this.body = this.bodyOf(faction);
    this.body.object.visible = true;
    this.yaw = this.heading();
    this.walks = 0;
    this.alpha = SOLID;
    this.x = this.colossus.x;
    this.z = this.colossus.z;
  }

  private bodyOf(faction: FactionId): Body {
    const source = this.sourceOf(faction);
    let body = this.bodies.get(source);
    if (body) return body;
    const object = cloneSkinned(source.scene);
    // Its trim is of the light it is made of: it is nobody's soldier.
    const { h } = LIGHT.set(COLOSSUS_LOOKS[faction].light).getHSL(HSL);
    applyUnitMaterials(object, { teamHue: h * 360 });
    const materials: THREE.MeshToonMaterial[] = [];
    const meshes: THREE.Mesh[] = [];
    object.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    for (const mesh of meshes) {
      const material = mesh.material as THREE.MeshToonMaterial;
      edged(material, this.shine);
      materials.push(material);
      mesh.renderOrder = 4.42;
      mesh.frustumCulled = false;
      // Its depth first, so that one sees through the whole of it, not into it.
      const depth = twin(mesh);
      depth.renderOrder = 4.4;
      depth.frustumCulled = false;
      mesh.parent!.add(depth);
    }
    const mixer = new THREE.AnimationMixer(object);
    const start = (clip: THREE.AnimationClip) => mixer.clipAction(clip).setEffectiveWeight(0).play();
    const idle = start(requireClip(source, CLIPS.idle)).setEffectiveWeight(1);
    const walk = start(requireClip(source, CLIPS.walk));
    walk.paused = true;
    const { sweeps, great } = COLOSSUS_LOOKS[faction];
    const blows = new Map<string, THREE.AnimationAction>();
    for (const { clip: name } of [...sweeps, great]) {
      const clip = THREE.AnimationClip.findByName(source.animations, name);
      if (!clip || blows.has(name)) continue;
      const action = start(clip);
      action.paused = true;
      blows.set(name, action);
    }
    mixer.update(0);
    object.updateMatrixWorld(true);
    const height = new THREE.Box3().setFromObject(object, true).max.y;
    object.visible = false;
    this.group.add(object);
    body = { object, mixer, idle, walk, blows, materials, height };
    this.bodies.set(source, body);
    return body;
  }

  private heading(): number {
    return yawToward(Math.cos(this.colossus.aim), Math.sin(this.colossus.aim));
  }

  /** What it does at this moment: it stands, walks as far as it gets, and strikes. */
  private move(body: Body, dt: number, risen: number): void {
    const { act, actFor, swing, walking, faction, lift, x, z } = this.colossus;
    const { sweeps, great } = COLOSSUS_LOOKS[faction];
    const { idle, walk, blows } = body;
    let blow: Swing | null = null;
    let share = 0;
    let strikes = 0;
    if (act !== "none") {
      blow = act === "great" ? great : sweeps[swing > 0 ? 0 : 1];
      const seconds = ACT_SECONDS[act];
      share = shareAt(blow, actFor, seconds, COLOSSUS.windup);
      strikes = Math.min(1, actFor / TAKES, Math.max(0, seconds - actFor) / LETS_GO);
    } else if (risen < 1) {
      // It comes up with its arm raised for the first blow.
      blow = great;
      share = blow.from + (blow.lands - blow.from) * 0.7 * Math.sin(risen * Math.PI * 0.75);
      strikes = Math.min(1, (1 - risen) / 0.25);
    }
    for (const [clip, action] of blows) {
      const on = blow?.clip === clip;
      action.setEffectiveWeight(on ? strikes : 0);
      if (on) action.time = share * action.getClip().duration;
    }
    if (!blow || !blows.has(blow.clip)) strikes = 0;
    this.walks += ((walking ? 1 : 0) - this.walks) * (1 - Math.exp(-dt * 10));
    walk.setEffectiveWeight(this.walks * (1 - strikes));
    idle.setEffectiveWeight((1 - this.walks) * (1 - strikes));
    // Its feet go with the ground.
    const { duration } = walk.getClip();
    const far = lift > 0 ? 0 : Math.hypot(x - this.x, z - this.z);
    walk.time = (walk.time + (far / (STRIDE * SOLDIER * this.colossus.size)) * duration) % duration;
    this.x = x;
    this.z = z;
    body.mixer.update(dt);
  }

  private place(body: Body, dt: number, risen: number, burst: number): void {
    const { x, z, lift, size, faction, act, actFor } = this.colossus;
    const high = SOLDIER * size;
    this.yaw = turnToward(this.yaw, this.heading(), 1 - Math.exp(-dt * 14));
    // 血斧旋風: twice round while the axes cut.
    const { cuts, every } = BLOWS.horde;
    const whirls = faction === "horde" && act === "great" && actFor > COLOSSUS.windup;
    const round = whirls ? Math.min(1, (actFor - COLOSSUS.windup) / (cuts * every)) * Math.PI * 4 : 0;
    const { hovers = 0 } = COLOSSUS_LOOKS[faction];
    const floats = hovers * (1 + 0.35 * Math.sin(this.last * 2.2));
    // Out of the ground, quickly at first.
    const under = (1 - risen) ** 2 * high;
    body.object.position.set(x, lift + floats - under, z);
    body.object.rotation.y = this.yaw + round;
    body.object.scale.setScalar((high / body.height) * (1 + 0.3 * burst));
  }

  /** The ring at its feet, and as much of it bright as it has time left. */
  private circle(now: number, light: number, share: number, level: number): void {
    const { x, z, radius, phase, left } = this.colossus;
    const blink = phase === "standing" && left < LAST ? 0.55 + 0.45 * Math.sin(now * 14) : 1;
    for (const [ring, y, bright] of [
      [this.ring, 0.03, 0.4],
      [this.arc, 0.04, blink],
    ] as const) {
      ring.position.set(x, y, z);
      ring.scale.setScalar(radius * FEET);
      ring.material.color.set(light).multiplyScalar(bright * level);
    }
    drawArc(this.arc, share);
  }

  /** Whether the hero is behind it, as the camera sees them. */
  private covers(): boolean {
    const { x, z, size } = this.colossus;
    const { position } = this.hero;
    const high = SOLDIER * size;
    const dz = z - position.z;
    return dz > -0.3 && dz < 0.75 * high && Math.abs(x - position.x) < 0.32 * high;
  }
}

/** Let `material` be seen through, with light along the edges of the body. */
function edged(material: THREE.MeshToonMaterial, shine: { value: THREE.Color }): void {
  material.transparent = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uShine = shine;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uShine;")
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `
float edge = 1.0 - max(0.0, dot(normal, geometryViewDir));
outgoingLight += uShine * smoothstep(0.7, 0.95, edge);
#include <opaque_fragment>`,
      );
  };
}

/** The same mesh moving with it, that leaves nothing but its depth. */
function twin(mesh: THREE.Mesh): THREE.Mesh {
  const material = new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false });
  let same: THREE.Mesh;
  if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
    const { skeleton, bindMatrix, bindMode } = mesh as THREE.SkinnedMesh;
    const skinned = new THREE.SkinnedMesh(mesh.geometry, material);
    skinned.bindMode = bindMode;
    skinned.bind(skeleton, bindMatrix);
    same = skinned;
  } else same = new THREE.Mesh(mesh.geometry, material);
  same.position.copy(mesh.position);
  same.quaternion.copy(mesh.quaternion);
  same.scale.copy(mesh.scale);
  return same;
}
