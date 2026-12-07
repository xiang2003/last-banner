import * as THREE from "three";
import {
  ARMY,
  FACTIONS,
  FORMATIONS,
  STARTING_FORMATION,
  SYNERGY,
  type FactionId,
  type FormationId,
} from "../../content/army";
import type { Effects } from "../../render/Effects";
import type { Cues } from "../cues";
import { defaultRng, type Rng } from "../../util/rng";
import type { Blockers, EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import { Projectiles } from "./Projectiles";
import type { Roster } from "./Roster";
import { Soldier, type SoldierKit } from "./Soldier";

export interface ArmyOptions {
  /** Enemy body radius, for melee reach. */
  enemyRadius: number;
  effects?: Effects;
  /** Moments to feel; may be set after construction (the session owns them). */
  cues?: Cues;
  rng?: Rng;
}

/** What the hero's passives do to the army (multipliers; 1 = unchanged). */
export interface ArmyUpgrades {
  hpMul: number;
  damageMul: number;
  respawnMul: number;
}

const NO_UPGRADES: ArmyUpgrades = { hpMul: 1, damageMul: 1, respawnMul: 1 };

/** A faction's synergy right now: soldiers counted and the highest tier reached (0 = none). */
export interface SynergyState {
  faction: FactionId;
  count: number;
  tier: number;
}

const SHOT_COLORS = { kingdom: 0xf2e6c8, horde: 0xb7c0c8, dwarf: 0xffb060, sylvan: 0xb8ff9a } as const;
const MELEE_HIT_COLOR = 0xfff0c0;
const SHIELD_COLOR = 0x7fc8ff;
const BERSERK_COLOR = 0xffa030;
const HEAL_COLOR = 0x7dff9a;
const DRUM_COLOR = 0xffb050;
const CHAIN_COLOR = 0x9ad8ff;
const SACRIFICE_COLOR = 0xffd060;
const RUNE_COLOR = 0x8ab8ff;
const GROVE_COLOR = 0x9aff8a;
const BLAST_COLOR = 0xff9040;
const RESPAWN_COLOR = 0xffe08a;
/** How far a shaman's lightning jumps between enemies. */
const CHAIN_JUMP = 3.5;
/** Slots in the first ring; each further ring holds this many more. */
const RING_SLOTS = 6;
const FACTION_IDS = Object.keys(FACTIONS) as FactionId[];

/**
 * Slot offsets (x, z pairs) around the hero for `n` soldiers in a formation: rings of 6, 12, …
 * The first slot sits behind the hero (+Z is toward the camera).
 */
export function formationSlots(n: number, formation: FormationId, out: Float32Array): void {
  const f = FORMATIONS[formation];
  let placed = 0;
  for (let ring = 0; placed < n; ring++) {
    const inRing = Math.min(n - placed, RING_SLOTS * (ring + 1));
    const radius = f.ringRadius + f.ringStep * ring;
    // Stagger alternate rings so outer soldiers stand in the gaps of the inner ones.
    const offset = Math.PI / 2 + (ring % 2) * (Math.PI / inRing);
    for (let k = 0; k < inRing; k++, placed++) {
      const a = offset + (k / inRing) * Math.PI * 2;
      out[placed * 2] = Math.cos(a) * radius;
      out[placed * 2 + 1] = Math.sin(a) * radius;
    }
  }
}

/**
 * The hero's soldiers. Follows the roster (who is recruited) and simulates the rest: formation
 * slots, chasing and hitting enemies, arrows, contact damage, banners and faction synergies.
 */
export class Army {
  readonly group = new THREE.Group();
  /** Living soldiers as obstacles for the swarm (index-aligned with `blockerOwner`). */
  readonly blockers: Blockers = {
    count: 0,
    x: new Float32Array(ARMY.maxSoldiers),
    z: new Float32Array(ARMY.maxSoldiers),
    radius: new Float32Array(ARMY.maxSoldiers).fill(ARMY.radius),
    touching: new Uint16Array(ARMY.maxSoldiers),
    pressure: new Float32Array(ARMY.maxSoldiers),
  };
  formation: FormationId = STARTING_FORMATION;
  /** Enemies killed by soldiers this run. */
  kills = 0;
  private soldiers: Soldier[] = [];
  private roster?: Roster;
  private readonly blockerOwner: Soldier[] = [];
  private readonly slots = new Float32Array(ARMY.maxSoldiers * 2);
  private readonly target = new Int32Array(1);
  private readonly projectiles: Projectiles;
  private readonly rng: Rng;
  private shieldTimer = 0;
  private now = 0;
  private nextSacrifice = 0;
  private readonly chainHits = new Int32Array(8);
  private readonly near = new Int32Array(9);
  // Synergy tiers, refreshed whenever the roster changes.
  private readonly tier: Record<FactionId, number> = { kingdom: 0, horde: 0, dwarf: 0, sylvan: 0 };
  private upgrades: ArmyUpgrades = NO_UPGRADES;
  private swarm?: EnemySwarm;
  // Melee splash runs through one bound callback so attacks do not allocate closures.
  private hitDamage = 0;
  private hitX = 0;
  private hitZ = 0;
  private hitBy?: Soldier;
  private hitSwarm?: EnemySwarm;
  private hitDealt = 0;
  private readonly hitOne = (i: number): void => {
    this.hitDealt += this.hitDamage;
    const slow = this.hitBy!.def.slow;
    if (slow) this.hitSwarm!.chill(i, this.now + slow);
    if (this.hitSwarm!.damage(i, this.hitDamage, this.hitX, this.hitZ)) this.credit(this.hitBy!);
  };
  private readonly onShotImpact = (owner: Soldier, dealt: number, kills: number): void => {
    this.lifesteal(owner, dealt);
    for (let k = 0; k < kills; k++) this.credit(owner);
  };

  constructor(
    private readonly kit: SoldierKit,
    private readonly opts: ArmyOptions,
  ) {
    this.rng = opts.rng ?? defaultRng;
    this.projectiles = new Projectiles(opts.effects);
  }

  /** Soldiers in roster order, fallen ones included (for the UI and shadows). */
  get list(): readonly Soldier[] {
    return this.soldiers;
  }

  get living(): number {
    let n = 0;
    for (const s of this.soldiers) if (s.alive) n++;
    return n;
  }

  toggleFormation(): void {
    this.formation = this.formation === "wall" ? "spread" : "wall";
  }

  synergies(): SynergyState[] {
    return FACTION_IDS.map((faction) => {
      const count = this.roster?.factionCount(faction) ?? 0;
      return { faction, count, tier: tierFor(faction, count) };
    });
  }

  /**
   * Make the soldiers match `roster`: drop the ones no longer in it (merged away) and create new
   * ones. A soldier born from a merge appears where the merged ones stood.
   */
  sync(roster: Roster, heroX: number, heroZ: number): void {
    this.roster = roster;
    const keep = new Set(roster.list().map((e) => e.uid));
    let mergeX = Number.NaN;
    let mergeZ = 0;
    for (const s of this.soldiers) {
      if (keep.has(s.uid)) continue;
      if (Number.isNaN(mergeX)) {
        mergeX = s.position.x;
        mergeZ = s.position.z;
      }
      this.group.remove(s.object);
    }
    const byUid = new Map(this.soldiers.map((s) => [s.uid, s]));
    this.soldiers = roster.list().map((e) => {
      const existing = byUid.get(e.uid);
      if (existing) return existing;
      const s = new Soldier(e.uid, e.type, e.star, this.kit);
      if (Number.isNaN(mergeX)) {
        const a = this.rng() * Math.PI * 2;
        s.position.set(heroX + Math.cos(a) * 1.5, 0, heroZ + Math.sin(a) * 1.5);
      } else {
        s.position.set(mergeX, 0, mergeZ);
        this.opts.effects?.ring(mergeX, mergeZ, 1.6, 0xffd060, 0.5);
        this.opts.cues?.emit("merge", mergeX, mergeZ, 0, e.star);
      }
      if (Number.isNaN(mergeX)) this.opts.cues?.emit("recruit", s.position.x, s.position.z);
      this.group.add(s.object);
      return s;
    });
    for (const f of FACTION_IDS) this.tier[f] = tierFor(f, roster.factionCount(f));
    this.applyMultipliers();
    this.writeBlockers();
  }

  /** The hero's army passives (the session sets them whenever the loadout changes). */
  setUpgrades(upgrades: ArmyUpgrades): void {
    this.upgrades = upgrades;
    this.applyMultipliers();
  }

  /** Seconds a soldier that falls now stays down. */
  get respawnTime(): number {
    const synergy = this.tier.dwarf >= 2 ? SYNERGY.dwarfRespawn : 1;
    return Math.max(ARMY.minRespawnTime, ARMY.respawnTime * this.upgrades.respawnMul * synergy);
  }

  private applyMultipliers(): void {
    const hpMul = this.upgrades.hpMul * (this.tier.dwarf >= 1 ? SYNERGY.dwarfHp : 1);
    for (const s of this.soldiers) s.setMultipliers(hpMul, this.upgrades.damageMul);
  }

  clear(): void {
    for (const s of this.soldiers) this.group.remove(s.object);
    this.soldiers = [];
    this.projectiles.clear();
    this.blockers.count = 0;
    this.formation = STARTING_FORMATION;
    this.kills = 0;
    this.shieldTimer = 0;
    this.nextSacrifice = 0;
    for (const f of FACTION_IDS) this.tier[f] = 0;
  }

  /** Damage from enemies touching soldiers, read from `blockers.touching` after the swarm moved. */
  applyContacts(dt: number, now: number): void {
    const b = this.blockers;
    const rate = ARMY.contactHitsPerSecond * dt;
    for (let k = 0; k < b.count; k++) {
      const n = b.touching[k];
      if (n === 0) continue;
      // Past the attacker cap, the average enemy's share of the pressure counts.
      const pressure = b.pressure[k] * Math.min(1, ARMY.maxAttackers / n);
      const s = this.blockerOwner[k];
      if (s.takeDamage(pressure * rate * this.damageTakenMul(s), now)) this.fell(s, now);
    }
  }

  /** Hit soldier `s` with an enemy attack (formation and armour apply). */
  hurt(s: Soldier, amount: number, now: number): void {
    if (s.takeDamage(amount * this.damageTakenMul(s), now)) this.fell(s, now);
  }

  /** Where the army reports moments to feel (set by the session). */
  setCues(cues: Cues | undefined): void {
    this.opts.cues = cues;
  }

  private fell(s: Soldier, now: number): void {
    s.respawnAt = now + this.respawnTime;
    this.opts.cues?.emit("soldierDown", s.position.x, s.position.z);
    if (this.tier.dwarf >= 3 && this.swarm) this.blast(s, this.swarm);
  }

  /** Dwarven powder keg: a fallen soldier takes the enemies around it down with it. */
  private blast(s: Soldier, swarm: EnemySwarm): void {
    const x = s.position.x;
    const z = s.position.z;
    this.hitSwarm = swarm;
    this.hitBy = s;
    this.hitDamage = SYNERGY.dwarfBlastDamage * ARMY.starMul[s.star - 1] * this.upgrades.damageMul;
    this.hitX = x;
    this.hitZ = z;
    swarm.forEachAliveInRadius(x, z, SYNERGY.dwarfBlastRadius, this.hitOne);
    this.opts.effects?.ring(x, z, SYNERGY.dwarfBlastRadius, BLAST_COLOR, 0.45);
    this.opts.cues?.emit("fireballBlast", x, z, 0, SYNERGY.dwarfBlastRadius);
  }

  /** Share of damage soldier `s` takes: formation, kingdom armour, its own armour, rune auras. */
  private damageTakenMul(s: Soldier): number {
    let mul = FORMATIONS[this.formation].damageTakenMul * (s.def.damageTaken ?? 1);
    if (this.tier.kingdom >= 1) mul *= SYNERGY.kingdomArmor;
    return mul * this.auraBonus(s, "damageTaken");
  }

  /** Move, fight, revive and expire. `playing` false freezes everything but animation. */
  update(dt: number, now: number, swarm: EnemySwarm, hero: Hero, playing: boolean): void {
    this.now = now;
    this.swarm = swarm;
    if (playing) {
      this.updateShield(dt, hero);
      this.updateBanners(now, hero);
      this.layoutSlots();
      const speed = hero.speed * hero.speedMul * ARMY.speedOverHero;
      const grove = this.tier.sylvan >= 3;
      if (grove && hero.alive) hero.heal(SYNERGY.sylvanHeroRegen * dt);
      for (const s of this.soldiers) {
        if (!s.alive) continue;
        // Out of combat soldiers patch themselves up; the grove heals them even while fighting.
        let regen = now - s.hurtAt >= ARMY.regenDelay ? ARMY.regenPerSecond : 0;
        if (grove) regen = Math.max(regen, SYNERGY.sylvanRegen);
        if (regen > 0) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * regen * dt);
        this.updateSoldier(s, dt, now, swarm, hero, speed);
      }
      this.projectiles.update(dt, swarm, this.onShotImpact);
    }
    for (const s of this.soldiers) if (s.fallen || !playing) s.animate(dt, now, false);
    this.writeBlockers();
  }

  private updateSoldier(
    s: Soldier,
    dt: number,
    now: number,
    swarm: EnemySwarm,
    hero: Hero,
    speed: number,
  ): void {
    const f = FORMATIONS[this.formation];
    const sx = hero.position.x + this.slots[s.slot * 2];
    const sz = hero.position.z + this.slots[s.slot * 2 + 1];
    const def = s.def;
    const melee = def.role === "melee";
    const rangeMul = f.rangeMul * (this.tier.sylvan >= 1 ? SYNERGY.sylvanRange : 1);
    const reach = melee ? ARMY.radius + this.opts.enemyRadius + def.range : def.range * rangeMul;

    // Left far behind (stuck behind a wall of enemies): rejoin at the slot.
    if (Math.hypot(s.position.x - sx, s.position.z - sz) > ARMY.leash) s.position.set(sx, 0, sz);
    if (def.role === "support") {
      this.updateSupport(s, dt, now, hero, speed, sx, sz);
      return;
    }

    // Melee soldiers look for enemies near their slot and step out to meet them; ranged ones
    // shoot from where they stand.
    const found = melee
      ? swarm.nearestAlive(sx, sz, 1, f.engage + reach, this.target)
      : swarm.nearestAlive(s.position.x, s.position.z, 1, reach, this.target);
    const t = found > 0 ? this.target[0] : -1;

    let goalX = sx;
    let goalZ = sz;
    let tx = 0;
    let tz = 0;
    let inReach = false;
    if (t >= 0) {
      tx = swarm.x[t];
      tz = swarm.z[t];
      const ex = tx - s.position.x;
      const ez = tz - s.position.z;
      const d = Math.hypot(ex, ez) || 1e-4;
      inReach = d <= reach;
      if (melee) {
        // Stop just inside reach rather than walking into the enemy.
        const stop = reach * 0.8;
        goalX = tx - (ex / d) * stop;
        goalZ = tz - (ez / d) * stop;
      }
    }

    const gx = goalX - s.position.x;
    const gz = goalZ - s.position.z;
    const gd = Math.hypot(gx, gz);
    const moving = gd > 0.15;
    if (moving) {
      const step = Math.min(gd, speed * dt);
      s.position.x += (gx / gd) * step;
      s.position.z += (gz / gd) * step;
    }
    this.keepClear(s, hero);
    if (t >= 0) s.face(tx - s.position.x, tz - s.position.z, dt);
    else if (moving) s.face(gx, gz, dt);

    const attackSpeed = this.attackSpeed(s, now);
    s.cooldown -= dt * attackSpeed;
    if (t >= 0 && inReach && s.cooldown <= 0) {
      s.cooldown = def.cooldown;
      s.swing(now, def.cooldown / attackSpeed);
      if (melee) this.strike(s, t, swarm);
      else if (def.chainJumps) this.chain(s, t, def.chainJumps, swarm);
      else {
        this.shoot(s, tx, tz);
        // Sylvan volley: now and then a second shot, at another enemy when there is one.
        if (this.tier.sylvan >= 2 && this.rng() < SYNERGY.sylvanExtraShot) {
          const near = swarm.nearestAlive(s.position.x, s.position.z, 2, reach, this.near);
          const u = near > 1 ? this.near[1] : t;
          this.shoot(s, swarm.x[u], swarm.z[u]);
        }
      }
    }
    s.animate(dt, now, moving);
  }

  private shoot(s: Soldier, tx: number, tz: number): void {
    const def = s.def;
    this.projectiles.fire(
      s,
      s.position.x,
      s.position.z,
      tx,
      tz,
      def.projectileSpeed ?? 15,
      s.damage,
      def.splash,
      SHOT_COLORS[def.faction],
    );
  }

  private strike(s: Soldier, t: number, swarm: EnemySwarm): void {
    const x = swarm.x[t];
    const z = swarm.z[t];
    if (s.def.splash > 0) {
      this.hitSwarm = swarm;
      this.hitBy = s;
      this.hitDamage = s.damage;
      this.hitX = s.position.x;
      this.hitZ = s.position.z;
      this.hitDealt = 0;
      swarm.forEachAliveInRadius(x, z, s.def.splash, this.hitOne);
      this.lifesteal(s, this.hitDealt);
      this.opts.effects?.ring(x, z, s.def.splash, MELEE_HIT_COLOR, 0.18);
    } else {
      if (s.def.slow) swarm.chill(t, this.now + s.def.slow);
      if (swarm.damage(t, s.damage, s.position.x, s.position.z)) this.credit(s);
      this.lifesteal(s, s.damage);
      this.opts.effects?.ring(x, z, 0.5, MELEE_HIT_COLOR, 0.12);
    }
  }

  /** Lightning from soldier `s` to enemy `t`, then on to the nearest enemies not yet hit. */
  private chain(s: Soldier, t: number, jumps: number, swarm: EnemySwarm): void {
    let px = s.position.x;
    let pz = s.position.z;
    let n = 0;
    // Damage never removes an instance mid-frame, so indices hold for the whole chain.
    while (t >= 0 && n <= jumps && n < this.chainHits.length) {
      const tx = swarm.x[t];
      const tz = swarm.z[t];
      this.opts.effects?.zap(px, pz, tx, tz, CHAIN_COLOR);
      if (swarm.damage(t, s.damage, px, pz)) this.credit(s);
      this.chainHits[n++] = t;
      px = tx;
      pz = tz;
      const found = swarm.nearestAlive(px, pz, Math.min(n + 1, this.near.length), CHAIN_JUMP, this.near);
      t = -1;
      for (let k = 0; k < found && t < 0; k++) {
        let seen = false;
        for (let h = 0; h < n && !seen; h++) seen = this.chainHits[h] === this.near[k];
        if (!seen) t = this.near[k];
      }
    }
    this.lifesteal(s, n * s.damage);
  }

  /**
   * Push soldier `s` out of the hero's clearance circle. A soldier heading past the hero slides
   * round the circle (its step toward the goal keeps only the sideways part), and one the hero
   * walks into is shoved aside: the hero is never held up by its own army.
   */
  private keepClear(s: Soldier, hero: Hero): void {
    const dx = s.position.x - hero.position.x;
    const dz = s.position.z - hero.position.z;
    const d2 = dx * dx + dz * dz;
    const r = ARMY.heroClearance;
    if (d2 >= r * r) return;
    const d = Math.sqrt(d2);
    // Dead centre (a respawn or a merge on the hero): any side will do.
    const nx = d > 1e-4 ? dx / d : 1;
    const nz = d > 1e-4 ? dz / d : 0;
    s.position.x = hero.position.x + nx * r;
    s.position.z = hero.position.z + nz * r;
  }

  /** Priests and druids heal, drummers and rune priests keep an aura; all keep to their slot. */
  private updateSupport(
    s: Soldier,
    dt: number,
    now: number,
    hero: Hero,
    speed: number,
    sx: number,
    sz: number,
  ): void {
    const gx = sx - s.position.x;
    const gz = sz - s.position.z;
    const gd = Math.hypot(gx, gz);
    const moving = gd > 0.15;
    if (moving) {
      const step = Math.min(gd, speed * dt);
      s.position.x += (gx / gd) * step;
      s.position.z += (gz / gd) * step;
      s.face(gx, gz, dt);
    }
    this.keepClear(s, hero);
    s.cooldown -= dt;
    if (s.cooldown <= 0) {
      const def = s.def;
      s.cooldown = def.cooldown;
      const star = ARMY.healStarMul[s.star - 1];
      if (def.heal && this.healMostHurt(s, def.heal * star, hero)) {
        s.swing(now, 0.6);
      } else if (def.healAll) {
        this.healAround(s, def.healAll * star, hero);
        s.swing(now, 0.6);
      } else if (def.aura) {
        s.swing(now, 0.6);
        const color = def.aura.damageTaken ? RUNE_COLOR : DRUM_COLOR;
        this.opts.effects?.ring(s.position.x, s.position.z, def.aura.radius, color, 0.5);
      }
    }
    s.animate(dt, now, moving);
  }

  /** Heal whoever in range is missing the largest share of HP (hero included). */
  private healMostHurt(s: Soldier, amount: number, hero: Hero): boolean {
    const range = s.def.range;
    let worst = 0.999;
    let pick: Soldier | Hero | undefined;
    const heroD = Math.hypot(hero.position.x - s.position.x, hero.position.z - s.position.z);
    if (hero.alive && heroD <= range && hero.hp / hero.maxHp < worst) {
      worst = hero.hp / hero.maxHp;
      pick = hero;
    }
    for (const o of this.soldiers) {
      if (!o.alive) continue;
      const d = Math.hypot(o.position.x - s.position.x, o.position.z - s.position.z);
      if (d <= range && o.hp / o.maxHp < worst) {
        worst = o.hp / o.maxHp;
        pick = o;
      }
    }
    if (!pick) return false;
    if (pick === hero) hero.heal(amount * ARMY.heroHealShare);
    else (pick as Soldier).hp = Math.min(pick.maxHp, pick.hp + amount);
    this.opts.effects?.ring(pick.position.x, pick.position.z, 0.9, HEAL_COLOR, 0.4);
    this.opts.cues?.emit("heal", pick.position.x, pick.position.z, 0, amount);
    return true;
  }

  /** Druid's bloom: everyone in range (hero included) regains `amount`. */
  private healAround(s: Soldier, amount: number, hero: Hero): void {
    const range = s.def.range;
    const near = (x: number, z: number) => Math.hypot(x - s.position.x, z - s.position.z) <= range;
    if (hero.alive && near(hero.position.x, hero.position.z)) hero.heal(amount * ARMY.heroHealShare);
    for (const o of this.soldiers) {
      if (o.alive && near(o.position.x, o.position.z)) o.hp = Math.min(o.maxHp, o.hp + amount);
    }
    this.opts.effects?.ring(s.position.x, s.position.z, range, GROVE_COLOR, 0.6);
    this.opts.cues?.emit("heal", s.position.x, s.position.z, 0, amount);
  }

  private lifesteal(s: Soldier, dealt: number): void {
    if (this.tier.horde < 3 || dealt <= 0 || !s.alive) return;
    s.hp = Math.min(s.maxHp, s.hp + dealt * SYNERGY.hordeLifesteal);
  }

  /**
   * Kingdom last stand: when a hit would kill the hero, the healthiest soldier falls in their
   * place (it leaves a banner as usual) and the hero keeps some HP. Returns true if it happened.
   */
  sacrifice(hero: Hero, now: number): boolean {
    if (this.tier.kingdom < 3 || now < this.nextSacrifice) return false;
    let pick: Soldier | undefined;
    for (const s of this.soldiers) if (s.alive && (!pick || s.hp > pick.hp)) pick = s;
    if (!pick) return false;
    if (pick.takeDamage(pick.hp + pick.shield + 1, now)) this.fell(pick, now);
    hero.hp = hero.maxHp * SYNERGY.kingdomSacrificeHp;
    this.nextSacrifice = now + SYNERGY.kingdomSacrificeEvery;
    this.opts.effects?.ring(hero.position.x, hero.position.z, 1.6, SACRIFICE_COLOR, 0.6);
    this.opts.effects?.ring(pick.position.x, pick.position.z, 1.2, SACRIFICE_COLOR, 0.6);
    this.opts.cues?.emit("lastStand", pick.position.x, pick.position.z);
    return true;
  }

  private credit(s: Soldier): void {
    this.kills++;
    if (this.tier.horde >= 2 && s.def.faction === "horde" && this.rng() < SYNERGY.hordeBerserkChance) {
      s.berserkUntil = this.now + SYNERGY.hordeBerserkTime;
      this.opts.effects?.ring(s.position.x, s.position.z, 1.0, BERSERK_COLOR, 0.35);
    }
  }

  private attackSpeed(s: Soldier, now: number): number {
    let mul = FORMATIONS[this.formation].attackSpeedMul;
    if (this.tier.horde >= 1) mul *= SYNERGY.hordeAttackSpeed;
    if (now < s.berserkUntil) mul *= SYNERGY.hordeBerserkSpeed;
    return mul * this.auraBonus(s, "attackSpeed");
  }

  /**
   * The best aura of one kind reaching soldier `s` (auras of a kind do not stack): an attack-speed
   * multiplier (drums, +0.1 per extra star) or a damage-taken share (runes, −0.05 per extra star).
   */
  private auraBonus(s: Soldier, kind: "attackSpeed" | "damageTaken"): number {
    let best = 1;
    for (const d of this.soldiers) {
      const value = d.def.aura?.[kind];
      if (value === undefined || !d.alive || d === s) continue;
      const radius = d.def.aura!.radius;
      if (Math.hypot(d.position.x - s.position.x, d.position.z - s.position.z) > radius) continue;
      if (kind === "attackSpeed") best = Math.max(best, value + 0.1 * (d.star - 1));
      else best = Math.min(best, value - 0.05 * (d.star - 1));
    }
    return best;
  }

  private updateShield(dt: number, hero: Hero): void {
    if (this.tier.kingdom < 2) {
      this.shieldTimer = 0;
      return;
    }
    this.shieldTimer += dt;
    if (this.shieldTimer < SYNERGY.kingdomShieldEvery) return;
    this.shieldTimer -= SYNERGY.kingdomShieldEvery;
    hero.addShield(hero.maxHp * SYNERGY.kingdomShield);
    this.opts.effects?.ring(hero.position.x, hero.position.z, 1.2, SHIELD_COLOR, 0.5);
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      s.addShield(s.maxHp * SYNERGY.kingdomShield);
      this.opts.effects?.ring(s.position.x, s.position.z, 0.8, SHIELD_COLOR, 0.5);
    }
  }

  /**
   * Fallen soldiers: back at once (at half HP) if the hero walks over the banner, otherwise they
   * rise again by the hero when their respawn time is up.
   */
  private updateBanners(now: number, hero: Hero): void {
    for (const s of this.soldiers) {
      if (!s.fallen) continue;
      const d = Math.hypot(s.position.x - hero.position.x, s.position.z - hero.position.z);
      if (d <= ARMY.bannerPickupRadius && now - s.fallenAt >= ARMY.bannerArmDelay) {
        s.revive(ARMY.reviveHp);
        this.opts.effects?.ring(s.position.x, s.position.z, 1.2, 0xffd060, 0.4);
        this.opts.cues?.emit("soldierRevive", s.position.x, s.position.z);
      } else if (now >= s.respawnAt) {
        const a = this.rng() * Math.PI * 2;
        s.position.set(hero.position.x + Math.cos(a) * 1.5, 0, hero.position.z + Math.sin(a) * 1.5);
        s.revive(ARMY.respawnHp);
        this.opts.effects?.ring(s.position.x, s.position.z, 1.2, RESPAWN_COLOR, 0.5);
        this.opts.cues?.emit("soldierRevive", s.position.x, s.position.z);
      }
    }
  }

  /** Melee soldiers take the inner slots, ranged ones the outer. */
  private layoutSlots(): void {
    let n = 0;
    for (const s of this.soldiers) if (s.alive && s.def.role === "melee") s.slot = n++;
    for (const s of this.soldiers) if (s.alive && s.def.role !== "melee") s.slot = n++;
    formationSlots(n, this.formation, this.slots);
  }

  private writeBlockers(): void {
    const b = this.blockers;
    let k = 0;
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      b.x[k] = s.position.x;
      b.z[k] = s.position.z;
      this.blockerOwner[k] = s;
      k++;
    }
    b.count = k;
  }
}

/** Highest synergy tier `count` soldiers of `faction` reach (1-based, 0 = none). */
export function tierFor(faction: FactionId, count: number): number {
  let tier = 0;
  for (const t of FACTIONS[faction].tiers) if (count >= t.count) tier++;
  return tier;
}
