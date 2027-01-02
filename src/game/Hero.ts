import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLIPS, requireClip, type UnitSource } from "../assets/unitLoader";
import { dropBones } from "../render/bones";
import { applyUnitMaterials } from "../render/materials";
import { turnToward, yawToward } from "./angles";
import type { Cues } from "./cues";
import type { MoveVector } from "./Input";
import { BALANCE } from "../content/balance";

const BURN = BALANCE.burn;
const POISON = BALANCE.poison;

const FADE = 0.15;
const TURN_RATE = 14;
/** Behind the menus: toward the camera, a little to the side. */
const MENU_YAW = Math.PI + 0.45;
const HURT_FLASH = 0.12;
const HURT_COLOR = new THREE.Color(0.9, 0.15, 0.1);
const NO_GLOW = new THREE.Color(0, 0, 0);
const BURN_GLOW = new THREE.Color(0.55, 0.18, 0.02);
const POISON_GLOW = new THREE.Color(0.12, 0.45, 0.05);
const COLD_GLOW = new THREE.Color(0.1, 0.32, 0.6);
/** How long one bite of the cold shows (s). */
const COLD_SHOWS = 0.7;
const glow = new THREE.Color();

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
  /** Playtests and benchmarks only: a killing blow leaves the hero at full HP instead. */
  immortal = false;
  /** Multiplies every blow and burn tick (endless mode's late game); set by the session. */
  hurtMul = 1;
  /** Multiplies every heal and the regen (endless mode's corruption); set by the session. */
  healMul = 1;
  /** What is left of any healing but that of the hero's own school (苦行, 血戰); set by the session. */
  mercy = 1;
  /**
   * Asked when a hit would kill the hero; returning true means something took the blow (the
   * kingdom's last-stand synergy) and has set `hp` itself.
   */
  onLethal?: () => boolean;
  /** …and when nobody and nothing else has helped. */
  onLast?: () => void;
  /** Takes every blow meant for the hero: the giant it rides (see game/mounts). Null on foot. */
  guard: ((amount: number) => void) | null = null;
  /** Where hits are reported as moments to feel (set by the session). */
  cues?: Cues;
  /** Burn stacks (0 = not burning); see BALANCE.burn. */
  burnStacks = 0;
  /** Most burn stacks the hero can carry (鐵甲's awakening lowers it). */
  burnCap: number = BURN.maxStacks;
  /** 疾風步: after moving this long, the next hit is dodged; null when not awakened. */
  dodge: { moveFor: number; cooldown: number } | null = null;
  /** 不屈: once a run, get back up from a killing blow; null when not awakened. */
  rally: { hpShare: number; invulnerable: number } | null = null;
  /** 生命湧泉: regen past full HP fills the shield up to this (0 = not awakened). */
  overflowShield = 0;
  /** Multiplies burn damage taken (熔岩之心, a secret's boon). */
  burnMul = 1;
  /** 天使之翼 (a secret's boon): once a run, rise from a killing blow after 不屈; null when not held. */
  wings: { hpShare: number; invulnerable: number } | null = null;
  /** Told when 天使之翼 lifts the hero (the session strikes the holy blast). */
  onWings?: () => void;
  private winged = false;
  /** 涅槃甲: once a run, rise from a killing blow after all the others; null when not worn. */
  phoenix: { hpShare: number; invulnerable: number } | null = null;
  /** 涅槃甲 has raised the hero, who cannot be hurt until then (-1: not yet). */
  private risenUntil = -1;
  /** Told of every blow that got through, and what it was worth (回擊甲); null when nobody asks. */
  onHurt: ((now: number, amount: number) => void) | null = null;
  /** Seconds the hero has kept moving (for 疾風步). */
  private movedFor = 0;
  /** When 疾風步 may dodge again. */
  private dodgeAt = 0;
  private rallied = false;
  /** True while a stack from lethal fire (a boss's) burns: then burning can kill. */
  private burnLethal = false;
  private burnTickAt = 0;
  private burnDecayAt = 0;
  private invulnerableUntil = 0;
  /** Until when the hero shows poisoned (a green glow). */
  private poisonedUntil = 0;
  /** Until when the cold shows on them (a blue glow). */
  private frozenUntil = 0;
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
      dropBones(this.model);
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
    this.poisonedUntil = 0;
    this.frozenUntil = 0;
    this.hurtUntil = 0;
    this.burnCap = BURN.maxStacks;
    this.burnTickAt = this.burnDecayAt = this.foe = 0;
    this.hurtMul = 1;
    this.dodge = null;
    this.rally = null;
    this.overflowShield = 0;
    this.burnMul = 1;
    this.guard = null;
    this.wings = null;
    this.winged = false;
    this.movedFor = 0;
    this.dodgeAt = 0;
    this.rallied = false;
    this.risenUntil = -1;
    this.extinguish();
    this.position.set(0, 0, 0);
    this.seat(0, 0, 0);
    this.face(0);
    this.mixer.stopAllAction();
    this.active = undefined;
    this.play(this.idle);
  }

  /** Whether 疾風步 would dodge a hit at `now`. */
  dodgeReady(now: number): boolean {
    return this.dodge !== null && this.movedFor >= this.dodge.moveFor && now >= this.dodgeAt;
  }

  /** Whose blow it is that falls next, or fell last (the `uid` of an enemy; 0: nobody in particular's). */
  foe = 0;
  /** What the blow that lands now is worth, by who deals it (null: what it is; 換你當魔王 weighs its cards so). */
  weigh: ((foe: number) => number) | null = null;

  /** Apply damage unless still invulnerable from the last hit. Returns true if it landed. */
  takeDamage(amount: number, now: number): boolean {
    if (!this.alive || now < this.invulnerableUntil) return false;
    if (this.guard) {
      this.invulnerableUntil = now + this.stats.invulnerableFor;
      this.guard(Math.max(1, amount * this.hurtMul - this.armor));
      return false;
    }
    if (this.dodge && this.dodgeReady(now)) {
      // 疾風步: the blow whistles past; a moment of invulnerability so the crowd cannot follow up.
      this.dodgeAt = now + this.dodge.cooldown;
      this.movedFor = 0;
      this.invulnerableUntil = now + this.stats.invulnerableFor;
      // value: the way the hero runs (ground heading), for the afterimages streaming behind.
      const heading = Math.atan2(-Math.cos(this.yaw), -Math.sin(this.yaw));
      this.cues?.emit("heroDodge", this.position.x, this.position.z, 0, heading);
      return false;
    }
    if (this.weigh) amount *= this.weigh(this.foe);
    amount = Math.max(1, amount * this.hurtMul - this.armor);
    const absorbed = Math.min(this.shield, amount);
    this.shield -= absorbed;
    this.hp = Math.max(0, this.hp - (amount - absorbed));
    if (amount > absorbed)
      this.cues?.emit("heroHurt", this.position.x, this.position.z, 0, amount - absorbed);
    this.invulnerableUntil = now + this.stats.invulnerableFor;
    this.hurtUntil = now + HURT_FLASH;
    this.onHurt?.(now, amount);
    if (this.hp <= 0) this.fall(now);
    return true;
  }

  /**
   * HP reached 0: a soldier may take the blow (the kingdom's last stand), else 不屈 gets the hero
   * back up once a run, else 天使之翼 does, else 涅槃甲, else the hero dies.
   */
  private fall(now: number): void {
    if (this.immortal) {
      this.hp = this.maxHp;
      return;
    }
    this.onLethal?.();
    if (this.alive) return;
    if (this.rally && !this.rallied) {
      this.rallied = true;
      this.hp = Math.round(this.maxHp * this.rally.hpShare);
      this.invulnerableUntil = now + this.rally.invulnerable;
      this.extinguish();
      this.cues?.emit("heroRally", this.position.x, this.position.z);
      return;
    }
    if (this.wings && !this.winged) {
      this.winged = true;
      this.hp = Math.round(this.maxHp * this.wings.hpShare);
      this.invulnerableUntil = now + this.wings.invulnerable;
      this.extinguish();
      this.cues?.emit("heroWings", this.position.x, this.position.z);
      this.onWings?.();
      return;
    }
    if (this.phoenix && this.risenUntil < 0) {
      this.hp = Math.round(this.maxHp * this.phoenix.hpShare);
      this.risenUntil = this.invulnerableUntil = now + this.phoenix.invulnerable;
      this.extinguish();
      this.cues?.emit("heroRally", this.position.x, this.position.z);
      return;
    }
    this.onLast?.();
    if (this.alive) return;
    this.extinguish();
    this.play(this.death, 0.1);
  }

  /**
   * Set the hero on fire: add `stacks` (up to the max) and refresh the decay timer. `lethal` fire
   * (bosses) may burn the hero to death; ordinary fire stops at BALANCE.burn.floor of max HP.
   */
  ignite(stacks: number, now: number, lethal = false): void {
    if (!this.alive || this.guard || stacks <= 0) return;
    if (this.burnStacks === 0) {
      this.burnTickAt = now + BURN.tick;
      this.cues?.emit("heroIgnite", this.position.x, this.position.z, 0, stacks);
    }
    this.burnStacks = Math.min(this.burnCap, this.burnStacks + stacks);
    this.burnDecayAt = now + BURN.decay;
    if (lethal) this.burnLethal = true;
  }

  /** Nothing hits the hero until `until`. */
  spare(until: number): void {
    this.invulnerableUntil = Math.max(this.invulnerableUntil, until);
  }

  /** The next blow lands, whatever spared the hero until now. */
  bare(): void {
    this.invulnerableUntil = 0;
  }

  /** Put out every stack at once. */
  extinguish(): void {
    this.burnStacks = 0;
    this.burnLethal = false;
  }

  /**
   * Burn ticks and stacks falling off; called by the session only while the run is on (fire does
   * not burn through a level-up draft or after the run ends).
   */
  updateBurn(now: number): void {
    while (this.burnStacks > 0 && this.alive) {
      if (now >= this.burnDecayAt && this.burnDecayAt <= this.burnTickAt) {
        this.burnStacks--;
        this.burnDecayAt += BURN.decay;
        if (this.burnStacks === 0) this.burnLethal = false;
      } else if (now >= this.burnTickAt) {
        this.burn(this.burnStacks * BURN.dpsPerStack * BURN.tick, now);
        this.burnTickAt += BURN.tick;
      } else {
        break;
      }
    }
  }

  /** One burn tick: the shield soaks it, armor and invulnerability do not. */
  private burn(amount: number, now: number): void {
    amount *= this.hurtMul * this.burnMul;
    const absorbed = Math.min(this.shield, amount);
    this.shield -= absorbed;
    // Ordinary fire wears the hero down to its floor, never past it (nor lower than blows left it).
    const floor = this.burnLethal ? 0 : Math.min(this.hp, this.maxHp * BURN.floor);
    const before = this.hp;
    this.hp = Math.max(floor, this.hp - (amount - absorbed));
    if (this.hp < before) this.cues?.emit("heroBurn", this.position.x, this.position.z, 0, before - this.hp);
    if (this.hp <= 0) this.fall(now);
  }

  /**
   * One poison tick: the shield soaks it, armor and invulnerability do not, and it never takes the
   * hero below BALANCE.poison.floor of max HP (nor lower than blows left it).
   */
  poison(amount: number, now: number): void {
    if (!this.alive) return;
    amount *= this.hurtMul;
    if (this.guard) return this.guard(amount);
    const absorbed = Math.min(this.shield, amount);
    this.shield -= absorbed;
    const floor = Math.min(this.hp, this.maxHp * POISON.floor);
    const before = this.hp;
    this.hp = Math.max(floor, this.hp - (amount - absorbed));
    this.poisonedUntil = now + POISON.tick * 1.5;
    if (this.hp < before)
      this.cues?.emit("heroPoison", this.position.x, this.position.z, 0, before - this.hp);
  }

  /**
   * The cold takes `share` of max HP: the shield soaks it, armor and invulnerability do not, and it never
   * takes the hero below `floor` of max HP (nor lower than blows left it).
   */
  freeze(share: number, floor: number, now: number): void {
    if (!this.alive || this.guard) return;
    const amount = this.maxHp * share;
    const absorbed = Math.min(this.shield, amount);
    this.shield -= absorbed;
    const before = this.hp;
    this.hp = Math.max(Math.min(before, this.maxHp * floor), before - (amount - absorbed));
    this.frozenUntil = now + COLD_SHOWS;
    if (this.hp < before) this.cues?.emit("heroCold", this.position.x, this.position.z, 0, before - this.hp);
  }

  /** Raise the shield to `amount` (shields do not stack). */
  addShield(amount: number): void {
    if (this.alive) this.shield = Math.max(this.shield, amount);
  }

  /** `own`: it comes from the hero's own school. */
  heal(amount: number, own = false): void {
    if (this.alive) this.hp = Math.min(this.maxHp, this.hp + amount * this.healMul * (own ? 1 : this.mercy));
  }

  /** Raise max HP by `bonus` over the base and heal by the increase. */
  setMaxHpBonus(bonus: number): void {
    const next = this.baseMaxHp + bonus;
    const gained = next - this.maxHp;
    this.maxHp = next;
    // Not a heal: the new HP comes whole, whatever cuts healing.
    if (gained > 0 && this.alive) this.hp = Math.min(this.maxHp, this.hp + gained);
  }

  update(dt: number, move: MoveVector, now: number): void {
    if (this.alive) {
      const regen =
        (this.burnStacks > 0 ? this.regen * BURN.regenMul : this.regen) * this.healMul * this.mercy;
      if (regen > 0) {
        const gain = regen * dt;
        const spill = gain - (this.maxHp - this.hp);
        this.hp = Math.min(this.maxHp, this.hp + gain);
        // 生命湧泉: what full HP cannot hold fills the shield (never lowering a bigger one).
        if (spill > 0 && this.shield < this.overflowShield) {
          this.shield = Math.min(this.overflowShield, this.shield + spill);
          if (this.shield >= this.overflowShield)
            this.cues?.emit("wellspring", this.position.x, this.position.z, 0, this.shield);
        }
      }
      const moving = move.x !== 0 || move.z !== 0;
      this.movedFor = moving ? this.movedFor + dt : 0;
      if (moving) {
        const step = this.speed * this.speedMul * this.slowMul * dt;
        this.position.x += move.x * step;
        this.position.z += move.z * step;
        this.yaw = turnToward(this.yaw, yawToward(move.x, move.z), 1 - Math.exp(-dt * TURN_RATE));
        this.object.rotation.y = this.yaw;
        this.run.timeScale = Math.max(0.5, Math.hypot(move.x, move.z)) * this.speedMul;
      }
      // In the saddle the legs that run are not its own.
      this.play(moving && !this.guard ? this.run : this.idle);
    }
    // A hit flashes red; burning flickers orange, brighter with more stacks.
    if (now < this.hurtUntil) glow.copy(HURT_COLOR);
    else if (this.burnStacks > 0) {
      const flicker = 0.55 + 0.45 * Math.abs(Math.sin(now * 17)) * (0.6 + 0.4 * Math.sin(now * 5.3));
      glow.copy(BURN_GLOW).multiplyScalar(flicker * (0.6 + (0.4 * this.burnStacks) / BURN.maxStacks));
    } else if (now < this.poisonedUntil) {
      glow.copy(POISON_GLOW).multiplyScalar(0.6 + 0.4 * Math.sin(now * 6));
    } else if (now < this.frozenUntil) {
      glow.copy(COLD_GLOW).multiplyScalar((this.frozenUntil - now) / COLD_SHOWS);
    } else glow.copy(NO_GLOW);
    this.shine(glow);
    this.mixer.update(dt);
  }

  /** Where the model is drawn: off the hero's place on the ground (m; `y` up, `z` the way it faces). */
  seat(x: number, y: number, z: number): void {
    this.model.position.set(x, y, z);
  }

  /** The model head over heels by `a` (radians), about its feet. */
  tumble(a: number): void {
    this.model.rotation.x = -a;
  }

  /** Back on their feet by 涅槃甲, and not yet to be hurt. */
  rising(now: number): boolean {
    return now < this.risenUntil;
  }

  /** Where `seat` put the model last. */
  get seated(): Readonly<THREE.Vector3> {
    return this.model.position;
  }

  /** Behind the menus the world stands still; only the hero breathes, turned toward the viewer. */
  pose(dt: number): void {
    this.face(MENU_YAW);
    this.play(this.idle);
    this.shine(NO_GLOW);
    this.mixer.update(dt);
  }

  /**
   * About in the camp, where somebody else says how one gets on: at (x, z), walking `way`, or standing and
   * looking toward `at`. `warm` is how much of the fire's light falls on them, `pace` how fast the legs go.
   */
  stroll(
    dt: number,
    { x, z }: { x: number; z: number },
    way: MoveVector,
    at: { x: number; z: number } | null,
    light: THREE.Color,
    pace: number,
  ): void {
    this.position.set(x, 0, z);
    const moving = way.x !== 0 || way.z !== 0;
    const to = moving ? way : at && { x: at.x - x, z: at.z - z };
    if (to) this.face(turnToward(this.yaw, yawToward(to.x, to.z), 1 - Math.exp(-dt * TURN_RATE)));
    this.run.timeScale = Math.max(0.5, Math.hypot(way.x, way.z)) * pace;
    this.play(moving ? this.run : this.idle);
    this.shine(light);
    this.mixer.update(dt);
  }

  /** Turn toward (x, z) at once. */
  look(x: number, z: number): void {
    this.face(yawToward(x - this.position.x, z - this.position.z));
  }

  private shine(light: THREE.Color): void {
    for (const m of this.materials) m.emissive.copy(light);
  }

  private face(yaw: number): void {
    this.yaw = yaw;
    this.object.rotation.y = yaw;
  }

  private play(next: THREE.AnimationAction, fade = FADE): void {
    if (next === this.active) return;
    next.reset().setEffectiveWeight(1).play();
    if (this.active) this.active.crossFadeTo(next, fade, false);
    this.active = next;
  }
}
