import type * as THREE from "three";
import { BALANCE } from "../content/balance";
import { STARTING_WEAPON, type WeaponId } from "../content/upgrades";
import type { Effects } from "../render/Effects";
import { defaultRng, type Rng } from "../util/rng";
import { Director } from "./Director";
import type { EnemySwarm } from "./EnemySwarm";
import type { Gems } from "./Gems";
import type { Hero } from "./Hero";
import type { MoveVector } from "./Input";
import { Experience, Loadout, type Offer } from "./progression";
import { createWeapon, type CombatContext, type Weapon } from "./weapons";

export type SessionState = "playing" | "levelup" | "dead";

export interface SessionParts {
  hero: Hero;
  swarm: EnemySwarm;
  gems: Gems;
  /** Shared animation clock (the VAT shaders read it); the session advances it. */
  time: THREE.IUniform<number>;
  effects?: Effects;
  rng?: Rng;
}

const STILL: MoveVector = { x: 0, z: 0 };

/**
 * One run, from spawn to death. Owns the rules and the order things happen in each frame; the
 * parts it drives (hero, swarm, gems, effects) know nothing about each other.
 *
 * States: `playing` → `levelup` (frozen until a card is chosen) → `playing` … → `dead`.
 */
export class Session {
  state: SessionState = "playing";
  /** Seconds survived in this run (stops while levelling up and after death). */
  elapsed = 0;
  /** Seconds since the hero died (for the game-over screen's delay). */
  deadFor = 0;
  kills = 0;
  pickupRadius: number = BALANCE.hero.pickupRadius;
  offers: Offer[] = [];
  readonly xp = new Experience();
  readonly loadout = new Loadout();

  private pendingLevels = 0;
  private readonly weapons = new Map<WeaponId, Weapon>();
  private readonly director = new Director();
  private readonly ctx: CombatContext;
  private readonly rng: Rng;
  private readonly spawnOne = (hp: number): void => {
    this.parts.swarm.spawn(this.parts.hero.position.x, this.parts.hero.position.z, hp);
  };

  constructor(private readonly parts: SessionParts) {
    this.rng = parts.rng ?? defaultRng;
    this.ctx = { swarm: parts.swarm, effects: parts.effects, heroX: 0, heroZ: 0 };
    parts.swarm.onDeath = (x, z) => {
      this.kills++;
      parts.gems.drop(x, z, BALANCE.xp.gemValue);
    };
    this.restart();
  }

  restart(): void {
    const { hero, swarm, gems, effects } = this.parts;
    for (const w of this.weapons.values()) w.clear(this.ctx);
    this.weapons.clear();
    effects?.clear();
    swarm.clear();
    gems.clear();
    hero.reset();
    this.director.reset();
    this.xp.reset();
    this.loadout.reset(STARTING_WEAPON);
    this.syncLoadout();
    this.state = "playing";
    this.elapsed = 0;
    this.deadFor = 0;
    this.kills = 0;
    this.offers = [];
    this.pendingLevels = 0;
  }

  update(dt: number, move: MoveVector): void {
    if (this.state === "levelup") return;
    const { hero, swarm, gems, effects, time } = this.parts;
    time.value += dt;
    const now = time.value;
    const playing = this.state === "playing";

    hero.update(dt, playing ? move : STILL, now);
    const hx = hero.position.x;
    const hz = hero.position.z;

    if (playing) {
      this.elapsed += dt;
      this.director.update(dt, this.elapsed, swarm.alive, this.spawnOne);
    } else {
      this.deadFor += dt;
    }

    const touching = swarm.update(dt, hx, hz, BALANCE.hero.radius, BALANCE.enemy.contactReach);

    if (playing) {
      if (touching > 0) hero.takeDamage(BALANCE.enemy.contactDamage, now);
      if (!hero.alive) {
        this.state = "dead";
      } else {
        this.ctx.heroX = hx;
        this.ctx.heroZ = hz;
        for (const w of this.weapons.values()) w.update(dt, this.ctx);
      }
    }

    const gained = gems.update(dt, now, hx, hz, this.pickupRadius);
    if (this.state === "playing" && gained > 0) {
      this.pendingLevels += this.xp.add(gained);
      if (this.pendingLevels > 0) this.openLevelUp();
    }
    effects?.update(dt);
  }

  /** Take level-up card `index`. Ignored unless a level-up is open. */
  choose(index: number): void {
    if (this.state !== "levelup") return;
    const offer = this.offers[index];
    if (!offer) return;
    this.loadout.apply(offer);
    if (offer.kind === "heal") this.parts.hero.heal(offer.amount);
    this.syncLoadout();
    this.pendingLevels--;
    if (this.pendingLevels > 0) this.openLevelUp();
    else {
      this.state = "playing";
      this.offers = [];
    }
  }

  get hero(): Hero {
    return this.parts.hero;
  }

  /** Weapons the hero has, for the UI. */
  weaponLevels(): ReadonlyMap<WeaponId, number> {
    return this.loadout.weapons;
  }

  private openLevelUp(): void {
    this.offers = this.loadout.rollOffers(this.rng);
    this.state = "levelup";
  }

  /** Make weapons and hero stats match the loadout. */
  private syncLoadout(): void {
    for (const [id, level] of this.loadout.weapons) {
      let weapon = this.weapons.get(id);
      if (!weapon) {
        weapon = createWeapon(id);
        this.weapons.set(id, weapon);
      }
      weapon.level = level;
    }
    const stats = this.loadout.passiveStats();
    const { hero } = this.parts;
    hero.speedMul = stats.moveSpeedMul;
    hero.setMaxHpBonus(stats.maxHpBonus);
    this.pickupRadius = BALANCE.hero.pickupRadius * stats.pickupRadiusMul;
  }
}
