import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, requireClip, type UnitSource } from "../assets/unitLoader";
import { applyUnitMaterials } from "../render/materials";
import { turnToward, yawToward } from "./angles";
import type { Cues } from "./cues";
import type { MoveVector } from "./Input";

const FADE = 0.15;
const TURN_RATE = 14;
const HURT_FLASH = 0.12;
const HURT_COLOR = new THREE.Color(0.9, 0.15, 0.1);
const NO_GLOW = new THREE.Color(0, 0, 0);

export interface HeroStats {
  maxHp: number;
  speed: number;
  invulnerableFor: number;
  /** Base HP regained per second (passives add to it). */
  regen: number;
}

/**
 * The player's unit: a regular skinned mesh with an AnimationMixer (there is only one). The model
 * sits inside a fixed group, so the hero can change (another model and stats) between runs while
 * `position` stays the same object.
 */
export class Hero {
  readonly object = new THREE.Group();
  readonly position: THREE.Vector3;
  maxHp: number;
  hp: number;
  speed: number;
  /** Multiplies `speed` (passives). */
  speedMul = 1;
  /** Multiplies speed this frame (slowing zones); set by the session every frame. */
  slowMul = 1;
  /** Absorbs damage before HP does (army synergy). */
  shield = 0;
  /** Multiplies the base max HP (the camp's armory); kept across resets. */
  maxHpMul = 1;
  /** Subtracted from every hit, down to 1 (passive). */
  armor = 0;
  /** HP regained per second (base plus passives). */
  regen = 0;
  /**
   * Asked when a hit would kill the hero; returning true means something took the blow (the
   * kingdom's last-stand synergy) and has set `hp` itself.
   */
  onLethal?: () => boolean;
  /** Where hits are reported as moments to feel (set by the session). */
  cues?: Cues;
  private invulnerableUntil = 0;
  private hurtUntil = 0;
  private model!: THREE.Object3D;
  private mixer!: THREE.AnimationMixer;
  private idle!: THREE.AnimationAction;
  private run!: THREE.AnimationAction;
  private death!: THREE.AnimationAction;
  private materials: THREE.MeshToonMaterial[] = [];
  private active?: THREE.AnimationAction;
  private yaw = 0;

  constructor(
    asset: UnitSource,
    private stats: HeroStats,
  ) {
    this.position = this.object.position;
    this.maxHp = stats.maxHp;
    this.hp = stats.maxHp;
    this.speed = stats.speed;
    this.setModel(asset);
  }

  /** Wear another unit's model (a different hero); takes effect at once. */
  setModel(asset: UnitSource): void {
    if (this.model) {
      this.mixer.stopAllAction();
      this.object.remove(this.model);
    }
    this.model = cloneSkinned(asset.scene);
    applyUnitMaterials(this.model);
    this.materials = [];
    this.model.traverse((o) => {
      // The hero always stays on screen; skip per-frame culling of its skinned bounds.
      o.frustumCulled = false;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) this.materials.push(mesh.material as THREE.MeshToonMaterial);
    });
    this.object.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.idle = this.mixer.clipAction(requireClip(asset, CLIPS.idle));
    this.run = this.mixer.clipAction(requireClip(asset, CLIPS.run));
    this.death = this.mixer.clipAction(requireClip(asset, CLIPS.death));
    this.death.setLoop(THREE.LoopOnce, 1);
    this.death.clampWhenFinished = true;
    this.reset();
  }

  /** Use another hero's base stats; the next reset applies them. */
  setStats(stats: HeroStats): void {
    this.stats = stats;
  }

  /** Max HP before passives. */
  private get baseMaxHp(): number {
    return Math.round(this.stats.maxHp * this.maxHpMul);
  }

  get alive(): boolean {
    return this.hp > 0;
  }

  reset(): void {
    this.maxHp = this.baseMaxHp;
    this.hp = this.maxHp;
    this.speed = this.stats.speed;
    this.speedMul = 1;
    this.slowMul = 1;
    this.shield = 0;
    this.armor = 0;
    this.regen = this.stats.regen;
    this.invulnerableUntil = 0;
    this.hurtUntil = 0;
    this.position.set(0, 0, 0);
    this.mixer.stopAllAction();
    this.active = undefined;
    this.play(this.idle);
  }

  /** Apply damage unless still invulnerable from the last hit. Returns true if it landed. */
  takeDamage(amount: number, now: number): boolean {
    if (!this.alive || now < this.invulnerableUntil) return false;
    amount = Math.max(1, amount - this.armor);
    const absorbed = Math.min(this.shield, amount);
    this.shield -= absorbed;
    this.hp = Math.max(0, this.hp - (amount - absorbed));
    if (amount > absorbed)
      this.cues?.emit("heroHurt", this.position.x, this.position.z, 0, amount - absorbed);
    if (this.hp <= 0) this.onLethal?.();
    this.invulnerableUntil = now + this.stats.invulnerableFor;
    this.hurtUntil = now + HURT_FLASH;
    if (!this.alive) this.play(this.death, 0.1);
    return true;
  }

  /** Raise the shield to `amount` (shields do not stack). */
  addShield(amount: number): void {
    if (this.alive) this.shield = Math.max(this.shield, amount);
  }

  heal(amount: number): void {
    if (this.alive) this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  /** Raise max HP by `bonus` over the base and heal by the increase. */
  setMaxHpBonus(bonus: number): void {
    const next = this.baseMaxHp + bonus;
    const gained = next - this.maxHp;
    this.maxHp = next;
    if (gained > 0) this.heal(gained);
  }

  update(dt: number, move: MoveVector, now: number): void {
    if (this.alive) {
      if (this.regen > 0) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);
      const moving = move.x !== 0 || move.z !== 0;
      if (moving) {
        const step = this.speed * this.speedMul * this.slowMul * dt;
        this.position.x += move.x * step;
        this.position.z += move.z * step;
        this.yaw = turnToward(this.yaw, yawToward(move.x, move.z), 1 - Math.exp(-dt * TURN_RATE));
        this.object.rotation.y = this.yaw;
        this.run.timeScale = Math.max(0.5, Math.hypot(move.x, move.z)) * this.speedMul;
      }
      this.play(moving ? this.run : this.idle);
    }
    const hurt = now < this.hurtUntil;
    for (const m of this.materials) m.emissive.copy(hurt ? HURT_COLOR : NO_GLOW);
    this.mixer.update(dt);
  }

  private play(next: THREE.AnimationAction, fade = FADE): void {
    if (next === this.active) return;
    next.reset().setEffectiveWeight(1).play();
    if (this.active) this.active.crossFadeTo(next, fade, false);
    this.active = next;
  }
}
