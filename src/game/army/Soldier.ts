import * as THREE from "three";
import {
  ARMY,
  SOLDIERS,
  traitsAt,
  type FactionId,
  type SoldierDef,
  type SoldierId,
  type TraitFx,
} from "../../content/army";
import { GUARDS } from "../../content/schools";
import { dropBones } from "../../render/bones";
import { asSign } from "../../render/signLayer";
import { turnToward, yawToward } from "../angles";
import { wayOf } from "./ways";
import type { Way } from "./ways/Way";

export interface SoldierClips {
  idle: THREE.AnimationClip;
  run: THREE.AnimationClip;
  attack: THREE.AnimationClip;
  death: THREE.AnimationClip;
  /** What its own way of fighting looks like, if it has one. */
  art?: THREE.AnimationClip;
}

/** Where soldiers' looks come from; main.ts supplies real models, tests supply placeholders. */
export interface SoldierKit {
  /** A fresh body for a soldier of `type` at `star`, materials applied, facing −Z. */
  body(type: SoldierId, star: number): THREE.Object3D;
  clips(type: SoldierId): SoldierClips;
}

const FADE = 0.12;
const TURN_RATE = 12;
/** Stars make a soldier a little bigger, on top of the colour change. */
const STAR_SCALE = 0.1;
const HURT_FLASH = 0.1;
const BANNER_COLORS = {
  kingdom: 0x2f5fb3,
  horde: 0x4f8a2b,
  dwarf: 0xc0782a,
  sylvan: 0x6fd6c0,
  demon: 0xb02a1a,
  lizard: 0x5aa83a,
  heaven: 0xf0d070,
} as const;
/** Health bar over the head: size in metres and height above the ground (× the star scale). */
const BAR_WIDTH = 0.9;
const BAR_HEIGHT = 0.1;
const BAR_Y = 2.05;
const BAR_BACK = 0x1a0f0a;

let barBack: THREE.SpriteMaterial | undefined;

/** A sprite bar that always faces the camera: a dark back and a fill anchored at its left end. */
function makeHealthBar(): { bar: THREE.Group; fill: THREE.Sprite } {
  barBack ??= new THREE.SpriteMaterial({ color: BAR_BACK, depthTest: false });
  const bar = new THREE.Group();
  const back = asSign(new THREE.Sprite(barBack));
  back.scale.set(BAR_WIDTH + 0.06, BAR_HEIGHT + 0.06, 1);
  back.renderOrder = 20;
  const fill = asSign(new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x5fd35f, depthTest: false })));
  fill.center.set(0, 0.5);
  fill.position.x = -BAR_WIDTH / 2;
  fill.scale.set(BAR_WIDTH, BAR_HEIGHT, 1);
  fill.renderOrder = 21;
  bar.add(back, fill);
  bar.visible = false;
  return { bar, fill };
}

/**
 * Factions that march in the enemy's own models (the demon legion wears the abyss demons' bodies,
 * the lizardfolk the swamp's, the heavenly host the gate's, and most of them carry almost no team trim to recolour). A ring on the ground in the player's
 * colour marks them as ours, as it does the single soldiers who are `ringed`.
 */
const RINGED = new Set<FactionId>(["demon", "lizard", "heaven"]);
const RING_COLOR = 0x3f6cff;
const KNIGHT_COLOR = 0xffc83a;

let ringParts: { geometry: THREE.RingGeometry; material: THREE.MeshBasicMaterial } | undefined;
let knightParts: { geometry: THREE.RingGeometry; material: THREE.MeshBasicMaterial } | undefined;

/** 親衛: a double ring of gold under each. */
function makeKnightRing(): THREE.Mesh {
  knightParts ??= {
    geometry: new THREE.RingGeometry(0.6, 0.74, 32).rotateX(-Math.PI / 2),
    material: new THREE.MeshBasicMaterial({
      color: KNIGHT_COLOR,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  };
  const ring = new THREE.Mesh(knightParts.geometry, knightParts.material);
  ring.position.y = 0.032;
  ring.renderOrder = 1;
  return ring;
}

function makeAllyRing(): THREE.Mesh {
  ringParts ??= {
    geometry: new THREE.RingGeometry(0.42, 0.56, 24).rotateX(-Math.PI / 2),
    material: new THREE.MeshBasicMaterial({
      color: RING_COLOR,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  };
  const ring = new THREE.Mesh(ringParts.geometry, ringParts.material);
  ring.position.y = 0.03;
  ring.renderOrder = 1;
  return ring;
}

let bannerParts:
  | { pole: THREE.BoxGeometry; cloth: THREE.BoxGeometry; tail: THREE.BoxGeometry; wood: THREE.Material }
  | undefined;

/** The fallen soldier's banner: a pole and a cloth in its faction's colour. */
function makeBanner(color: number): THREE.Object3D {
  bannerParts ??= {
    pole: new THREE.BoxGeometry(0.06, 1.5, 0.06).translate(0, 0.75, 0),
    cloth: new THREE.BoxGeometry(0.46, 0.34, 0.03).translate(0.25, 1.28, 0),
    tail: new THREE.BoxGeometry(0.5, 0.14, 0.035).translate(0.27, 1.18, 0),
    wood: new THREE.MeshBasicMaterial({ color: 0x6b4a2b }),
  };
  const banner = new THREE.Group();
  banner.add(new THREE.Mesh(bannerParts.pole, bannerParts.wood));
  banner.add(new THREE.Mesh(bannerParts.cloth, new THREE.MeshBasicMaterial({ color })));
  banner.visible = false;
  return banner;
}

/** …and in an army with a banner of its own: that one's colour over the faction's, which is left as a hem. */
function dyeBanner(banner: THREE.Object3D, color: number): void {
  const cloth = banner.children[1] as THREE.Mesh;
  banner.add(new THREE.Mesh(bannerParts!.tail, cloth.material));
  cloth.material = new THREE.MeshBasicMaterial({ color });
}

/**
 * One recruited soldier: a skinned mesh with its own AnimationMixer (an army is at most a dozen,
 * so per-unit skinning is affordable), plus the banner it leaves when it falls.
 */
export class Soldier {
  readonly object = new THREE.Group();
  readonly position: THREE.Vector3;
  /** Where the last step left it. */
  readonly stood = new THREE.Vector3();
  readonly def: SoldierDef;
  /** What its star changes in how it fights (empty at ★1). */
  readonly baseFx: TraitFx;
  /** Its star traits with the class synergies laid over them (the army sets this). */
  fx: TraitFx;
  /** Max HP and damage at this star, before upgrades and synergies (see `setMultipliers`). */
  readonly baseMaxHp: number;
  readonly baseDamage: number;
  maxHp: number;
  damage: number;
  hp: number;
  shield = 0;
  fallen = false;
  fallenAt = 0;
  /** How often it has fallen: each time it takes longer to get up again. */
  falls = 0;
  /** When a fallen soldier rises again by the hero (set by the army when it falls). */
  respawnAt = 0;
  /** Last time damage got through the shield (regeneration waits for a quiet moment). */
  hurtAt = -Infinity;
  /** Seconds until the next attack may start. */
  cooldown = 0;
  /** 行軍曲: what its next blow is worth (1: no more than usual). */
  roused = 1;
  berserkUntil = 0;
  /** Attacks (or support pulses) so far, for every-n-th empowered ones. */
  attacks = 0;
  /** 戰地急救: takes no damage until then (just back on its feet). */
  guardUntil = 0;
  /** 鋼鐵方陣: braced (damage halved) until then, and when it may brace again. */
  braceUntil = 0;
  braceReadyAt = 0;
  /** Next thorns tick, and when it may next leave a ground zone. */
  thornNext = 0;
  zoneReadyAt = 0;
  /** Index in the formation's slot list (set by the army each frame). */
  slot = 0;
  /** On its way to its slot or its foe (set by the army each frame). */
  walking = false;
  /** How it fights, if not like everybody else. */
  readonly way: Way | null;
  /** In the air, over everybody's heads: nothing on the field reaches it. */
  aloof = false;
  /** It rides through the crowd: nobody holds it up, and nobody gets hold of it. */
  rushes = false;
  /** 沙盤推演: what its place on the table makes of its blows and its life. */
  post = 1;
  stout = 1;
  /** How it glows with what is in it (0–1: 獸人蠻兵's rage). */
  glow = 0;
  /** 風琴師's melody: until when it attacks `tune` times as fast. */
  tuneUntil = -Infinity;
  tune = 1;
  /** 葉語者's leaves round it, what the next of them still takes, when they wither, and who hung them there. */
  leaves = 0;
  leafLeft = 0;
  leafUntil = 0;
  leafBy: Soldier | null = null;
  /** 新芽 has hurried it back already since it fell. */
  sprouted = false;
  private readonly body: THREE.Object3D;
  private readonly banner: THREE.Object3D;
  /** The ally ring under a soldier in an enemy's model (see RINGED), if it has one. */
  private ring?: THREE.Mesh;
  private readonly bar: THREE.Group;
  private readonly barFill: THREE.Sprite;
  private readonly mixer: THREE.AnimationMixer;
  private readonly idle: THREE.AnimationAction;
  private readonly run: THREE.AnimationAction;
  private readonly attack: THREE.AnimationAction;
  private readonly death: THREE.AnimationAction;
  private readonly art: THREE.AnimationAction;
  private readonly materials: THREE.Material[] = [];
  private active?: THREE.AnimationAction;
  private attackUntil = 0;
  private hurtUntil = 0;
  private yaw = 0;
  private sunk = false;

  constructor(
    readonly uid: number,
    readonly type: SoldierId,
    readonly star: number,
    kit: SoldierKit,
  ) {
    this.def = SOLDIERS[type];
    this.way = wayOf(type);
    this.baseFx = traitsAt(type, star);
    this.fx = this.baseFx;
    const mul = ARMY.starMul[star - 1];
    this.baseMaxHp = this.def.maxHp * mul;
    this.baseDamage = this.def.damage * mul;
    this.maxHp = this.baseMaxHp;
    this.damage = this.baseDamage;
    this.hp = this.maxHp;

    this.body = kit.body(type, star);
    this.body.scale.setScalar(1 + STAR_SCALE * (star - 1));
    this.body.traverse((o) => {
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) this.materials.push(mesh.material as THREE.Material);
    });
    this.banner = makeBanner(BANNER_COLORS[this.def.faction]);
    ({ bar: this.bar, fill: this.barFill } = makeHealthBar());
    this.bar.position.y = BAR_Y * (1 + STAR_SCALE * (star - 1));
    this.object.add(this.body, this.banner, this.bar);
    if (this.def.ringed || RINGED.has(this.def.faction)) {
      this.ring = makeAllyRing();
      this.ring.scale.setScalar(1 + STAR_SCALE * (star - 1));
      this.object.add(this.ring);
    }
    this.position = this.object.position;

    const clips = kit.clips(type);
    this.mixer = new THREE.AnimationMixer(this.body);
    this.idle = this.mixer.clipAction(clips.idle);
    this.run = this.mixer.clipAction(clips.run);
    this.attack = this.mixer.clipAction(clips.attack);
    this.attack.setLoop(THREE.LoopOnce, 1);
    this.art = clips.art ? this.mixer.clipAction(clips.art) : this.attack;
    this.art.setLoop(THREE.LoopOnce, 1);
    this.death = this.mixer.clipAction(clips.death);
    this.death.setLoop(THREE.LoopOnce, 1);
    this.death.clampWhenFinished = true;
    this.play(this.idle);
  }

  get alive(): boolean {
    return !this.fallen;
  }

  /** Under the ground: out of sight, and out of everybody's reach. */
  get under(): boolean {
    return this.sunk;
  }

  set under(on: boolean) {
    this.sunk = on;
    this.object.visible = !on;
  }

  /** Not in the crowd just now: nobody bumps into it, and it holds nobody up. */
  get apart(): boolean {
    return this.aloof || this.rushes || this.sunk;
  }

  /** Whatever it was about is over: it stands on the ground again, as it does with the others. */
  settle(): void {
    this.way?.forget?.(this);
    this.aloof = this.rushes = false;
    if (this.sunk) this.under = false;
    this.position.y = 0;
  }

  /** It has left the army for good. */
  leave(): void {
    this.object.removeFromParent();
    dropBones(this.body);
  }

  /** Whoever fights under a banner sewn in the camp leaves its colour where they fall. */
  fightUnder(color: number): void {
    dyeBanner(this.banner, color);
  }

  /** 親衛: one of the picked few stands taller, in a ring of gold. */
  knight(): void {
    this.body.scale.multiplyScalar(GUARDS.size);
    this.bar.position.y *= GUARDS.size;
    // (It says whose they are as well.)
    if (this.ring) this.object.remove(this.ring);
    this.ring = makeKnightRing();
    this.ring.scale.setScalar(this.body.scale.x);
    this.object.add(this.ring);
  }

  /** Take `amount` damage (shield first). Returns true if this knocked the soldier down. */
  takeDamage(amount: number, now: number): boolean {
    if (this.fallen || amount <= 0) return false;
    const absorbed = Math.min(this.shield, amount);
    this.shield -= absorbed;
    this.hp -= amount - absorbed;
    if (absorbed < amount) {
      this.hurtUntil = now + HURT_FLASH;
      this.hurtAt = now;
    }
    if (this.hp > 0) return false;
    this.hp = 0;
    this.fallen = true;
    this.fallenAt = now;
    this.falls++;
    this.shield = 0;
    this.leaves = 0;
    this.berserkUntil = 0;
    this.banner.visible = true;
    if (this.ring) this.ring.visible = false;
    this.play(this.death, 0.1);
    return true;
  }

  /**
   * Scale max HP and damage from upgrades and synergies. Current HP keeps its share of the max, so
   * an upgrade never heals or hurts.
   */
  setMultipliers(hpMul: number, damageMul: number): void {
    const share = this.hp / this.maxHp;
    this.maxHp = this.baseMaxHp * hpMul;
    this.damage = this.baseDamage * damageMul;
    this.hp = this.fallen ? 0 : this.maxHp * share;
  }

  /** Back on its feet (its banner was picked up, or its respawn came up). */
  revive(hpShare: number): void {
    this.fallen = this.sprouted = false;
    this.hp = this.maxHp * hpShare;
    this.banner.visible = false;
    if (this.ring) this.ring.visible = true;
    this.cooldown = 0.5;
    this.play(this.idle, 0.2);
  }

  /** As it was when it joined: whole and rested, with nothing of the last fight about it. */
  renew(): void {
    this.settle();
    if (this.fallen) this.revive(1);
    this.hp = this.maxHp;
    this.shield = this.falls = this.attacks = this.leaves = this.glow = 0;
    this.cooldown = this.thornNext = this.zoneReadyAt = 0;
    this.berserkUntil = this.guardUntil = this.braceUntil = this.braceReadyAt = 0;
    this.attackUntil = this.hurtUntil = 0;
    this.hurtAt = this.tuneUntil = -Infinity;
    this.roused = this.tune = 1;
    this.leafBy = null;
    this.walking = false;
    this.play(this.idle, 0.2);
  }

  addShield(amount: number): void {
    if (!this.fallen) this.shield = Math.max(this.shield, amount);
  }

  /** Start the attack animation (or, for its own `art`, that one), sped up to fit in `seconds`. */
  swing(now: number, seconds: number, art = false): void {
    const action = art ? this.art : this.attack;
    const clip = action.getClip().duration;
    const fit = Math.min(clip, seconds * 0.9);
    action.timeScale = clip / fit;
    this.attackUntil = now + fit;
    action.reset();
    this.play(action, 0.06, true);
  }

  face(dx: number, dz: number, dt: number): void {
    if (dx === 0 && dz === 0) return;
    this.yaw = turnToward(this.yaw, yawToward(dx, dz), 1 - Math.exp(-dt * TURN_RATE));
    this.object.rotation.y = this.yaw;
  }

  /** Advance animation; `moving` picks run or idle when not attacking or fallen. */
  animate(dt: number, now: number, moving: boolean): void {
    this.updateBar();
    if (!this.fallen && now >= this.attackUntil) this.play(moving ? this.run : this.idle);
    const hurt = now < this.hurtUntil;
    // (It throbs, and never drowns the look of him.)
    const heat = this.glow * (0.13 + 0.05 * Math.sin(now * 9));
    for (const m of this.materials) {
      const emissive = (m as THREE.MeshToonMaterial).emissive;
      if (emissive) emissive.setRGB(hurt ? 0.8 : heat, hurt ? 0.1 : heat * 0.24, hurt ? 0.05 : 0);
    }
    this.mixer.update(dt);
  }

  /** Show the bar only when hurt; it stays level however the soldier faces. */
  private updateBar(): void {
    const share = this.fallen ? 1 : Math.max(0, this.hp / this.maxHp);
    this.bar.visible = share < 0.995;
    if (!this.bar.visible) return;
    this.bar.rotation.y = -this.object.rotation.y;
    this.barFill.scale.x = BAR_WIDTH * share;
    this.barFill.material.color.setHex(share > 0.6 ? 0x5fd35f : share > 0.3 ? 0xf0c040 : 0xe8483a);
  }

  private play(next: THREE.AnimationAction, fade = FADE, restart = false): void {
    if (next === this.active && !restart) return;
    if (next !== this.active) next.reset();
    next.setEffectiveWeight(1).play();
    if (this.active && this.active !== next) this.active.crossFadeTo(next, fade, false);
    this.active = next;
  }
}
