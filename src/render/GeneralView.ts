import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, requireClip, type UnitSource } from "../assets/unitLoader";
import { ENEMIES, type EnemyId } from "../content/enemies";
import { GENERAL, isGeneral, WHITE_FLAG, type GeneralId } from "../content/generals";
import { turnToward, yawToward } from "../game/angles";
import { GENERAL_ACTS, type Generals, type Offer } from "../game/generals/Generals";

import { GENERAL_LOOKS, greatAt, KNEEL_CLIP } from "./generalLooks";
import { drawArc, groundRing } from "./groundLight";
import { markerSprite } from "./markers";
import { applyUnitMaterials } from "./materials";
import { shareAt, type Swing } from "./swings";
import { TEAM_HUES } from "./teamColor";

/** His size in service (1 as the pack has him; as a boss he is bigger). */
const SIZE = 1.3;
/** What a turn of his run covers (m). */
const STRIDE = 3.4;
/** Seconds into a blow and out of it again, and to stand up into his run. */
const TAKES = 0.07;
const LETS_GO = 0.2;
/** Seconds he is seen after he has turned away: he goes in a flash of light. */
const LEAVES = 0.4;
/** How fast he goes down (times the clip's own speed). */
const KNEEL_SPEED = 1.4;
const FLAG_Y = 3;
/** The ring at his feet in service (m). */
const FEET = 1.05;

const WHITE = new THREE.Color(0xf2f4ff);
const LOW = new THREE.Color(0xff5040);
const HURT = new THREE.Color(0.7, 0.12, 0.08);
/** Always there: dark steel on dark ground would be lost without it. */
const SHEEN = new THREE.Color(0.012, 0.016, 0.03);

interface Figure {
  object: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  idle: THREE.AnimationAction;
  run: THREE.AnimationAction;
  /** On his knee: a moment of his fall, held. */
  fall: THREE.AnimationAction;
  /** His blows, by the clip they are taken from (a stand-in has none of them). */
  blows: Map<string, THREE.AnimationAction>;
  materials: THREE.MeshToonMaterial[];
}

/** Its shadow, for whoever draws the shadows (size 0: there is none). */
export interface FigureShadow {
  x: number;
  z: number;
  size: number;
}

/**
 * 降將 on the field: the beaten mini-boss on one knee under a white flag, in the colours he fought in,
 * and the one in service, in the player's. Reads `Generals` only.
 */
export class GeneralView {
  readonly group = new THREE.Group();
  readonly shadows: readonly [FigureShadow, FigureShadow] = [
    { x: 0, z: 0, size: 0 },
    { x: 0, z: 0, size: 0 },
  ];
  private readonly kneelers = new Map<GeneralId, Figure>();
  private readonly servants = new Map<GeneralId, Figure>();
  /** The ring round the one who waits: how long still, and how far he is won. */
  private readonly place = groundRing(0.96, 0.4);
  private readonly time = groundRing(0.95, 1);
  private readonly pledge = groundRing(0.84, 1);
  private readonly flag = markerSprite(WHITE_FLAG, 1);
  /** The ring at the feet of the one in service: what he can still take. */
  private readonly feet = groundRing(0.94, 0.3);
  private readonly strength = groundRing(0.91, 1);

  private offer: Offer | null = null;
  private kneeler: Figure | null = null;
  private kneltAt = 0;
  private kneelYaw = 0;
  private leftAt = -Infinity;
  private id: GeneralId | null = null;
  private servant: Figure | null = null;
  private joinedAt = 0;
  private yaw = 0;
  private walks = 0;
  private knee = 0;
  private hop = 0;
  private x = 0;
  private z = 0;
  private last = 0;

  constructor(private readonly generals: Generals) {
    this.group.add(this.place, this.time, this.pledge, this.flag, this.feet, this.strength);
    for (const o of this.group.children) o.visible = false;
  }

  /** A mini-boss's model has arrived (nobody else serves). */
  add(id: EnemyId, source: UnitSource): void {
    if (!isGeneral(id) || this.servants.has(id)) return;
    this.kneelers.set(id, this.figure(id, source, TEAM_HUES.hostile));
    this.servants.set(id, this.figure(id, source));
  }

  update(now: number): void {
    // (The clock starts over with a new run.)
    const restarted = now < this.last;
    const dt = restarted ? 0 : Math.min(0.1, now - this.last);
    this.last = now;
    if (restarted) {
      this.leftAt = -Infinity;
      this.offer = null;
      this.id = null;
    }
    this.kneel(dt, now);
    this.serve(dt, now);
  }

  private figure(id: GeneralId, source: UnitSource, teamHue?: number): Figure {
    const object = cloneSkinned(source.scene);
    applyUnitMaterials(object, { teamHue });
    const materials: THREE.MeshToonMaterial[] = [];
    object.traverse((o) => {
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) materials.push(mesh.material as THREE.MeshToonMaterial);
    });
    const mixer = new THREE.AnimationMixer(object);
    const start = (clip: THREE.AnimationClip) => mixer.clipAction(clip).setEffectiveWeight(0).play();
    const idle = start(requireClip(source, CLIPS.idle)).setEffectiveWeight(1);
    const run = start(requireClip(source, CLIPS.run));
    const kneels = THREE.AnimationClip.findByName(source.animations, KNEEL_CLIP);
    const fall = start(kneels ?? requireClip(source, CLIPS.death));
    run.paused = fall.paused = true;
    const blows = new Map<string, THREE.AnimationAction>();
    const { sweeps, great } = GENERAL_LOOKS[id];
    for (const { clip: name } of [...sweeps, great]) {
      const clip = THREE.AnimationClip.findByName(source.animations, name);
      if (!clip || blows.has(name)) continue;
      const action = start(clip);
      action.paused = true;
      blows.set(name, action);
    }
    object.visible = false;
    this.group.add(object);
    return { object, mixer, idle, run, fall, blows, materials };
  }

  /** The one who waits for an answer. */
  private kneel(dt: number, now: number): void {
    const { offer } = this.generals;
    if (offer !== this.offer) {
      if (this.kneeler) this.kneeler.object.visible = false;
      // Taken into service, it is the other figure that gets up; else he is seen a moment longer.
      if (offer) {
        this.kneeler = this.kneelers.get(offer.id) ?? null;
        this.kneltAt = now;
        this.kneelYaw = offer.yaw;
      } else if (this.generals.phase === "rising") this.kneeler = null;
      else this.leftAt = now;
      this.offer = offer;
    }
    const figure = this.kneeler;
    const going = (now - this.leftAt) / LEAVES;
    const shown = figure !== null && (offer !== null || going < 1);
    for (const o of [this.place, this.time, this.pledge, this.flag]) o.visible = offer !== null;
    const shadow = this.shadows[0];
    shadow.size = shown ? 1.5 : 0;
    if (!figure) return;
    figure.object.visible = shown;
    if (!shown) return;
    const size = ENEMIES[offer?.id ?? "deathKnight"].scale;
    if (offer) {
      const { x, z, left, pledge } = offer;
      const { x: hx, z: hz } = this.generals.hero.position;
      shadow.x = x;
      shadow.z = z;
      figure.object.position.set(x, 0, z);
      // It is before the hero that he kneels.
      this.kneelYaw = turnToward(this.kneelYaw, yawToward(hx - x, hz - z), 1 - Math.exp(-dt * 5));
      figure.object.rotation.y = this.kneelYaw;
      figure.object.scale.setScalar(size);
      this.hold(figure, offer.id, now - this.kneltAt, now);
      const share = Math.min(1, left / GENERAL.waits);
      const calls = 0.5 + 0.5 * Math.sin(now * (share < 0.3 ? 14 : 5));
      this.ringAt(this.place, x, z, GENERAL.reach, 0.03, WHITE, 0.3 + 0.25 * calls);
      this.ringAt(this.time, x, z, GENERAL.reach, 0.04, WHITE, 0.6 + 0.4 * calls);
      drawArc(this.time, share);
      this.ringAt(this.pledge, x, z, GENERAL.reach * 0.93, 0.045, GENERAL_LOOKS[offer.id].light, 1);
      drawArc(this.pledge, pledge);
      this.flag.visible = left <= GENERAL.waits;
      this.flag.position.set(x, FLAG_Y + 0.14 * Math.sin(now * 4), z);
      for (const m of figure.materials)
        m.emissive.copy(SHEEN).lerp(WHITE, 0.03 * calls + 0.35 * pledge * pledge);
    } else {
      // He goes: drawn up into the light.
      figure.object.scale.set(size * (1 - going) ** 2, size * (1 + going), size * (1 - going) ** 2);
      shadow.size = 1.5 * (1 - going);
      for (const m of figure.materials) m.emissive.copy(WHITE).multiplyScalar(0.3 + going);
    }
    figure.mixer.update(dt);
  }

  /** Down on his knee since `age` seconds, breathing. */
  private hold(figure: Figure, id: GeneralId, age: number, now: number): void {
    const { fall, idle, run } = figure;
    const down = GENERAL_LOOKS[id].knee * fall.getClip().duration;
    const at = age * KNEEL_SPEED;
    fall.time = Math.min(down, at) + (at > down ? 0.03 * Math.sin(now * 2.2) : 0);
    fall.setEffectiveWeight(1);
    idle.setEffectiveWeight(0);
    run.setEffectiveWeight(0);
    for (const blow of figure.blows.values()) blow.setEffectiveWeight(0);
  }

  /** The one in service. */
  private serve(dt: number, now: number): void {
    const { generals } = this;
    const { id, phase, x, z, lift, hp, hurtAt } = generals;
    if (id !== this.id || (phase === "rising" && this.joinedAt < now - 1 && generals.left > 0.5)) {
      if (this.servant) this.servant.object.visible = false;
      this.servant = id ? (this.servants.get(id) ?? null) : null;
      this.id = id;
      this.joinedAt = now;
      this.knee = 1;
      this.walks = 0;
      this.x = x;
      this.z = z;
      this.yaw = this.kneelYaw;
    }
    const figure = this.servant;
    this.feet.visible = this.strength.visible = figure !== null;
    const shadow = this.shadows[1];
    shadow.size = figure ? 1.35 : 0;
    if (!figure || !id) return;
    figure.object.visible = true;
    shadow.x = x;
    shadow.z = z;
    this.move(figure, id, dt, now);
    this.yaw = turnToward(this.yaw, this.heading(), 1 - Math.exp(-dt * 14));
    figure.object.position.set(x, lift + this.hop, z);
    figure.object.rotation.y = this.yaw;
    // As he gets up in his new colours he comes down to the size of the hero's men.
    const settles = Math.min(1, (now - this.joinedAt) / 0.8);
    figure.object.scale.setScalar(ENEMIES[id].scale + (SIZE - ENEMIES[id].scale) * settles);
    const { light } = GENERAL_LOOKS[id];
    const fresh = 1 - settles;
    for (const m of figure.materials) {
      if (now - hurtAt < 0.12) m.emissive.copy(HURT);
      else m.emissive.copy(SHEEN).lerp(WHITE, 0.5 * fresh * fresh);
    }
    const down = phase === "down";
    this.ringAt(this.feet, x, z, FEET, 0.03, light, down ? 0.25 : 0.45);
    this.ringAt(this.strength, x, z, FEET, 0.04, light, down ? 0.5 : 0.95);
    if (!down && hp < 0.3) this.strength.material.color.copy(LOW);
    drawArc(this.strength, down ? generals.recovered : hp);
  }

  /** What he does at this moment: he stands, runs, strikes, or is down on his knee. */
  private move(figure: Figure, id: GeneralId, dt: number, now: number): void {
    const { act, actFor, swing, walking, lift, x, z, phase } = this.generals;
    const { sweeps, great, knee } = GENERAL_LOOKS[id];
    const { idle, run, fall, blows, mixer } = figure;
    const kneels = phase === "down" || phase === "rising";
    const wanted = phase === "down" ? 1 : 0;
    this.knee += Math.sign(wanted - this.knee) * Math.min(Math.abs(wanted - this.knee), dt / GENERAL.rises);
    let blow: Swing | null = null;
    let strikes = 0;
    this.hop = 0;
    if (act !== "none") {
      blow = act === "great" ? great : sweeps[swing > 0 ? 0 : 1];
      const seconds = GENERAL_ACTS[act];
      strikes = Math.min(1, actFor / TAKES, Math.max(0, seconds - actFor) / LETS_GO);
      let share = shareAt(blow, actFor, seconds, GENERAL.windup);
      if (act === "great") ({ share, hop: this.hop } = greatAt(id, actFor, seconds));
      const action = blows.get(blow.clip);
      if (action) action.time = share * action.getClip().duration;
      else strikes = 0;
    }
    for (const [clip, action] of blows) action.setEffectiveWeight(blow?.clip === clip ? strikes : 0);
    // Up from his knee the way he went down.
    const bent = kneels || this.knee > 0 ? Math.min(1, this.knee * 4) : 0;
    fall.time =
      knee * fall.getClip().duration * this.knee + (this.knee >= 1 ? 0.03 * Math.sin(now * 2.2) : 0);
    fall.setEffectiveWeight(bent);
    this.walks += ((walking ? 1 : 0) - this.walks) * (1 - Math.exp(-dt * 12));
    const free = (1 - strikes) * (1 - bent);
    run.setEffectiveWeight(this.walks * free);
    idle.setEffectiveWeight((1 - this.walks) * free);
    // His feet go with the ground.
    const { duration } = run.getClip();
    const far = lift > 0 ? 0 : Math.hypot(x - this.x, z - this.z);
    run.time = (run.time + (far / STRIDE) * duration) % duration;
    this.x = x;
    this.z = z;
    mixer.update(dt);
  }

  private heading(): number {
    return yawToward(Math.cos(this.generals.aim), Math.sin(this.generals.aim));
  }

  private ringAt(
    ring: ReturnType<typeof groundRing>,
    x: number,
    z: number,
    radius: number,
    y: number,
    color: THREE.Color | number,
    level: number,
  ): void {
    ring.position.set(x, y, z);
    ring.scale.setScalar(radius);
    ring.material.color.set(color).multiplyScalar(level);
  }
}
