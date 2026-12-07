import * as THREE from "three";
import { ARMY, SOLDIERS, type SoldierDef, type SoldierId } from "../../content/army";
import { turnToward, yawToward } from "../angles";

export interface SoldierClips {
  idle: THREE.AnimationClip;
  run: THREE.AnimationClip;
  attack: THREE.AnimationClip;
  death: THREE.AnimationClip;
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
const BANNER_COLORS = { kingdom: 0x2f5fb3, horde: 0x4f8a2b } as const;

let bannerParts: { pole: THREE.BoxGeometry; cloth: THREE.BoxGeometry; wood: THREE.Material } | undefined;

/** The fallen soldier's banner: a pole and a cloth in its faction's colour. */
function makeBanner(color: number): THREE.Object3D {
  bannerParts ??= {
    pole: new THREE.BoxGeometry(0.06, 1.5, 0.06).translate(0, 0.75, 0),
    cloth: new THREE.BoxGeometry(0.46, 0.34, 0.03).translate(0.25, 1.28, 0),
    wood: new THREE.MeshBasicMaterial({ color: 0x6b4a2b }),
  };
  const banner = new THREE.Group();
  banner.add(new THREE.Mesh(bannerParts.pole, bannerParts.wood));
  banner.add(new THREE.Mesh(bannerParts.cloth, new THREE.MeshBasicMaterial({ color })));
  banner.visible = false;
  return banner;
}

/**
 * One recruited soldier: a skinned mesh with its own AnimationMixer (an army is at most a dozen,
 * so per-unit skinning is affordable), plus the banner it leaves when it falls.
 */
export class Soldier {
  readonly object = new THREE.Group();
  readonly position: THREE.Vector3;
  readonly def: SoldierDef;
  readonly maxHp: number;
  readonly damage: number;
  hp: number;
  shield = 0;
  fallen = false;
  fallenAt = 0;
  /** Seconds until the next attack may start. */
  cooldown = 0;
  berserkUntil = 0;
  /** Index in the formation's slot list (set by the army each frame). */
  slot = 0;
  private readonly body: THREE.Object3D;
  private readonly banner: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly idle: THREE.AnimationAction;
  private readonly run: THREE.AnimationAction;
  private readonly attack: THREE.AnimationAction;
  private readonly death: THREE.AnimationAction;
  private readonly materials: THREE.Material[] = [];
  private active?: THREE.AnimationAction;
  private attackUntil = 0;
  private hurtUntil = 0;
  private yaw = 0;

  constructor(
    readonly uid: number,
    readonly type: SoldierId,
    readonly star: number,
    kit: SoldierKit,
  ) {
    this.def = SOLDIERS[type];
    const mul = ARMY.starMul[star - 1];
    this.maxHp = this.def.maxHp * mul;
    this.damage = this.def.damage * mul;
    this.hp = this.maxHp;

    this.body = kit.body(type, star);
    this.body.scale.setScalar(1 + STAR_SCALE * (star - 1));
    this.body.traverse((o) => {
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) this.materials.push(mesh.material as THREE.Material);
    });
    this.banner = makeBanner(BANNER_COLORS[this.def.faction]);
    this.object.add(this.body, this.banner);
    this.position = this.object.position;

    const clips = kit.clips(type);
    this.mixer = new THREE.AnimationMixer(this.body);
    this.idle = this.mixer.clipAction(clips.idle);
    this.run = this.mixer.clipAction(clips.run);
    this.attack = this.mixer.clipAction(clips.attack);
    this.attack.setLoop(THREE.LoopOnce, 1);
    this.death = this.mixer.clipAction(clips.death);
    this.death.setLoop(THREE.LoopOnce, 1);
    this.death.clampWhenFinished = true;
    this.play(this.idle);
  }

  get alive(): boolean {
    return !this.fallen;
  }

  /** Take `amount` damage (shield first). Returns true if this knocked the soldier down. */
  takeDamage(amount: number, now: number): boolean {
    if (this.fallen || amount <= 0) return false;
    const absorbed = Math.min(this.shield, amount);
    this.shield -= absorbed;
    this.hp -= amount - absorbed;
    if (absorbed < amount) this.hurtUntil = now + HURT_FLASH;
    if (this.hp > 0) return false;
    this.hp = 0;
    this.fallen = true;
    this.fallenAt = now;
    this.shield = 0;
    this.berserkUntil = 0;
    this.banner.visible = true;
    this.play(this.death, 0.1);
    return true;
  }

  /** Back on its feet (its banner was picked up). */
  revive(hpShare: number): void {
    this.fallen = false;
    this.hp = this.maxHp * hpShare;
    this.banner.visible = false;
    this.cooldown = 0.5;
    this.play(this.idle, 0.2);
  }

  addShield(amount: number): void {
    if (!this.fallen) this.shield = Math.max(this.shield, amount);
  }

  /** Start the attack animation, sped up to fit in `seconds`. */
  swing(now: number, seconds: number): void {
    const clip = this.attack.getClip().duration;
    const fit = Math.min(clip, seconds * 0.9);
    this.attack.timeScale = clip / fit;
    this.attackUntil = now + fit;
    this.attack.reset();
    this.play(this.attack, 0.06, true);
  }

  face(dx: number, dz: number, dt: number): void {
    if (dx === 0 && dz === 0) return;
    this.yaw = turnToward(this.yaw, yawToward(dx, dz), 1 - Math.exp(-dt * TURN_RATE));
    this.object.rotation.y = this.yaw;
  }

  /** Advance animation; `moving` picks run or idle when not attacking or fallen. */
  animate(dt: number, now: number, moving: boolean): void {
    if (!this.fallen && now >= this.attackUntil) this.play(moving ? this.run : this.idle);
    const hurt = now < this.hurtUntil;
    for (const m of this.materials) {
      const emissive = (m as THREE.MeshToonMaterial).emissive;
      if (emissive) emissive.setRGB(hurt ? 0.8 : 0, hurt ? 0.1 : 0, hurt ? 0.05 : 0);
    }
    this.mixer.update(dt);
  }

  private play(next: THREE.AnimationAction, fade = FADE, restart = false): void {
    if (next === this.active && !restart) return;
    if (next !== this.active) next.reset();
    next.setEffectiveWeight(1).play();
    if (this.active && this.active !== next) this.active.crossFadeTo(next, fade, false);
    this.active = next;
  }
}
