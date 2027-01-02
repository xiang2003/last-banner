import * as THREE from "three";
import {
  ARMY,
  FORMATIONS,
  SOLDIERS,
  HERO_EMBLEM,
  STARTING_FORMATION,
  SYNERGY,
  SYNERGY_IDS,
  isFaction,
  mergeFx,
  synergyDef,
  type ClassId,
  type FactionId,
  type FormationId,
  type GroundKind,
  type GroundZone,
  type SoldierDef,
  type SoldierId,
  type SynergyId,
  type TraitFx,
} from "../../content/army";
import type { Banners } from "../Banners";
import type { Effects } from "../../render/Effects";
import type { CueName, Cues } from "../cues";
import { GEAR_RULES } from "../../content/gear";
import { VANGUARD } from "../../content/schools";
import { LEAVES, STAG } from "../../content/soldierWays";
import { AWAKEN } from "../../content/upgrades";
import { defaultRng, type Rng } from "../../util/rng";
import type { Blockers, EnemySwarm } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import type { Hero } from "../Hero";
import { carryTo, newBody } from "../squeeze";
import { BannerAura } from "./BannerAura";
import { Projectiles, type ShotHooks } from "./Projectiles";
import type { Roster } from "./Roster";
import { Soldier, type SoldierKit } from "./Soldier";
import type { Field } from "./ways/Way";

export interface ArmyOptions {
  /** Enemy body radius, for melee reach. */
  enemyRadius: number;
  effects?: Effects;
  /** Moments to feel; may be set after construction (the session owns them). */
  cues?: Cues;
  rng?: Rng;
  /** The faction the hero counts as for synergies (default: the Lord Commander's). */
  heroEmblem?: FactionId;
}

/** What the hero's passives do to the army (multipliers; 1 = unchanged), and their awakenings. */
export interface ArmyUpgrades {
  hpMul: number;
  damageMul: number;
  respawnMul: number;
  /** 鋼鐵方陣 (軍需鎧甲): a badly hurt soldier braces, taking half damage for a while. */
  brace?: boolean;
  /** 協同打擊 (操練): every few attacks hit twice as hard. */
  drill?: boolean;
  /** 戰地急救 (戰地醫官): a soldier back on its feet is untouchable for a moment; a fall heals those near. */
  medic?: boolean;
  /** 衝鋒號角: soldiers' attack speed multiplier. */
  attackSpeedMul?: number;
  /** 衝鋒號 (衝鋒號角): every so often the horn sounds and the soldiers attack faster for a while. */
  horn?: boolean;
}

const NO_UPGRADES: ArmyUpgrades = { hpMul: 1, damageMul: 1, respawnMul: 1 };

/** A hero's aura over the army (the paladin's): soldiers near the hero take less, heals do more. */
export interface HeroGuard {
  radius: number;
  damageTakenMul: number;
  healMul: number;
}

/** The banner hero's aura: soldiers within `radius` of the hero attack faster. */
export interface HeroBanner {
  radius: number;
  attackSpeedMul: number;
  /** 旗陣: whom it reaches, when it is not about the hero (then no ring is drawn round them). */
  reaches?(x: number, z: number): boolean;
}

/** A faction's synergy right now: soldiers counted and the highest tier reached (0 = none). */
export interface SynergyState {
  id: SynergyId;
  count: number;
  tier: number;
}

const SHOT_COLORS = {
  kingdom: 0xf2e6c8,
  horde: 0xb7c0c8,
  dwarf: 0xffb060,
  sylvan: 0xb8ff9a,
  demon: 0xe8d8c0,
  lizard: 0xb8e870,
  heaven: 0xfff0b0,
} as const;
const SHIELD_COLOR = 0x7fc8ff;
const BERSERK_COLOR = 0xffa030;
const CHAIN_COLOR = 0x9ad8ff;
const SACRIFICE_COLOR = 0xffd060;
const RUNE_COLOR = 0x8ab8ff;
const EMPOWER_COLOR = 0xffd27a;
const PULSE_SHIELD_COLOR = 0x9ac8ff;
/** The cue each kind of soldier's ground sends. */
const GROUND_CUES = {
  fire: "burningGround",
  thorn: "thornGround",
  venom: "venomGround",
  holy: "holyGround",
} as const satisfies Record<GroundKind, CueName>;
/** Hellfire bursts waiting for the end of the frame (more in one frame are dropped). */
const MAX_BURSTS = 16;
/** Plague spreads (poisoned enemies that fell) resolved per frame; more are dropped. */
const MAX_PLAGUES = 16;
/** Soldier types by number, so the swarm can remember who poisoned an enemy in a byte. */
const SOLDIER_TYPES = Object.keys(SOLDIERS) as SoldierId[];
/** Poisoned enemies whose tick shows a venom puff, per tick (the rest only take the damage). */
const VENOM_PUFFS = 4;
/** How far a shaman's lightning jumps between enemies. */
const CHAIN_JUMP = 3.5;
/** How far a bouncing axe looks for its next enemy. */
const BOUNCE_RANGE = 5;
/** Seconds between ticks of ground zones and thorns. */
const TICK = 0.5;
/** How long a rune pulse slows the enemies it hits. */
const PULSE_SLOW = 1.5;
/** Burning and thorny ground patches alive at once (the oldest goes out first). */
const MAX_ZONES = 32;
/** Slots in the first ring; each further ring holds this many more. */
const RING_SLOTS = 6;
/** A soldier sets off once it is this far from where it should be, and has arrived this close to it (m). */
const SET_OFF = 0.15;
const ARRIVED = 1e-3;

/**
 * Slot offsets (x, z pairs) around the hero for `n` soldiers in a formation: rings of 6, 12, …
 * The first slot sits behind the hero (+Z is toward the camera). Nobody stands within `room` metres.
 */
export function formationSlots(n: number, formation: FormationId, out: Float32Array, room = 0): void {
  const f = FORMATIONS[formation];
  let placed = 0;
  for (let ring = 0; placed < n; ring++) {
    const inRing = Math.min(n - placed, RING_SLOTS * (ring + 1));
    const radius = Math.max(f.ringRadius, room) + f.ringStep * ring;
    // Stagger alternate rings so outer soldiers stand in the gaps of the inner ones.
    const offset = Math.PI / 2 + (ring % 2) * (Math.PI / inRing);
    for (let k = 0; k < inRing; k++, placed++) {
      const a = offset + (k / inRing) * Math.PI * 2;
      out[placed * 2] = Math.cos(a) * radius;
      out[placed * 2 + 1] = Math.sin(a) * radius;
    }
  }
}

/** 先鋒: the army in a wedge before the hero, its tip toward (x, z), and how far it has formed (0–1). */
export interface Wedge {
  readonly x: number;
  readonly z: number;
  readonly share: number;
}

/** Move the first `n` slots toward their places in the wedge: one man at the tip, one more in every row. */
export function wedgeSlots(n: number, { x, z, share }: Wedge, out: Float32Array): void {
  let row = 0;
  let file = 0;
  for (let k = 0; k < n; k++) {
    const ahead = VANGUARD.tip - row * VANGUARD.row;
    const aside = (file - row / 2) * VANGUARD.file;
    // (Those behind the hero's place run at his sides.)
    const clear = Math.abs(aside) < 0.9 && ahead < 1 ? 0.9 * (aside < 0 ? -1 : 1) : aside;
    out[k * 2] += (x * ahead - z * clear - out[k * 2]) * share;
    out[k * 2 + 1] += (z * ahead + x * clear - out[k * 2 + 1]) * share;
    if (++file > row) {
      row++;
      file = 0;
    }
  }
}

/** What there is on the field besides enemies, for those soldiers who know what to do with it. */
export interface Ground {
  hazards?: Pick<Hazards, "takeShots">;
  /** A gem comes out of the ground at (x, z). */
  treasure?: (x: number, z: number) => void;
}

/** What the army lends the ways of single soldiers; it keeps it up to date. */
type Lent = { -readonly [K in keyof Field]: Field[K] };

/** The giant the whole army is in for a while (萬軍化身): where it is, how wide, how high in the air. */
export interface GiantBody {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly lift: number;
}

/** A body in the crowd beside the soldiers' own. */
export interface Comrade {
  readonly stands: boolean;
  x: number;
  z: number;
  readonly radius: number;
  /** In the air it is in nobody's way (m). */
  readonly lift: number;
  /** After the swarm has moved: the contact damage of those who touch it, added up. */
  pressed(damage: number): void;
}

/** So many bodies can stand in the enemy's way: the soldiers, a comrade, and a camp with all who live there. */
const IN_THE_WAY = ARMY.maxSoldiers + 1 + 20;

/**
 * The hero's soldiers. Follows the roster (who is recruited) and simulates the rest: formation
 * slots, chasing and hitting enemies, arrows, contact damage, banners and faction synergies.
 */
export class Army {
  readonly group = new THREE.Group();
  /** Living soldiers as obstacles for the swarm (index-aligned with `blockerOwner`). */
  readonly blockers: Blockers = {
    count: 0,
    bodies: Array.from({ length: IN_THE_WAY }, newBody),
    touching: new Uint16Array(IN_THE_WAY),
    pressure: new Float32Array(IN_THE_WAY),
  };
  /** Somebody who stands in the crowd as the soldiers do without being one of them (降將). */
  comrade: Comrade | null = null;
  private comradeAt = -1;
  private readonly comradeStood = { x: 0, z: 0 };
  formation: FormationId = STARTING_FORMATION;
  /** Metres round the hero that the soldiers keep clear (what it rides needs them); set by the session. */
  room = 0;
  /** Enemies killed by soldiers this run. */
  kills = 0;
  /** The colour of the banner they fight under, for whoever joins from now on (null: none was sewn). */
  colours: number | null = null;
  /** 親衛: whoever joins is one of the picked few, and looks it. */
  picked = false;
  private soldiers: Soldier[] = [];
  private roster?: Roster;
  private readonly blockerOwner: Soldier[] = [];
  private readonly slots = new Float32Array(ARMY.maxSoldiers * 2);
  private readonly target = new Int32Array(1);
  private readonly projectiles: Projectiles;
  private rng: Rng;
  private shieldTimer = 0;
  /** The heavenly smite's clock, and when the next rebirth is ready. */
  private smiteTimer = 0;
  private rebirthReadyAt = 0;
  private now = 0;
  /** The hero's aura over the army, if its hero has one (set by the session). */
  heroGuard: HeroGuard | null = null;
  /** 先鋒: how they run before the hero (the school's rule sets it). */
  wedge: Wedge | null = null;
  /** The banner hero's aura, if its hero has one (set by the session). */
  heroBanner: HeroBanner | null = null;
  /** The stage's war banners: the gold ones quicken the soldiers near them (set by the session). */
  warBanners: Banners | null = null;
  /** The fires of 霜嶺雪原: soldiers near one attack faster (set by the session). */
  warmth: { hasteAt(x: number, z: number): number } | null = null;
  /** 衝鋒號: when the horn sounds next, and until when the soldiers attack faster. */
  private hornAt = 0;
  private hornUntil = -Infinity;
  /** 衝鋒旗 and 殉旗: until when the whole army attacks faster, and how much. */
  private chargeUntil = -Infinity;
  private chargeMul = 1;
  /** 五音: until when the harpist's music has the whole army attack faster, and how much. */
  private songUntil = -Infinity;
  private songMul = 1;
  /** 殉旗: a soldier's fall hurts the enemies around it and has the others attack so much faster. */
  martyr: { damage: number; fury: number } | null = null;
  /** 靜默: every soldier's attack speed is multiplied by this while the omen holds. */
  fury = 1;
  /** Set by the session. */
  ground: Ground = {};
  /** 萬軍化身: the giant the soldiers are in now. They are nowhere on the field, and nothing hurts them. */
  private within: GiantBody | null = null;
  /** The banner aura, drawn (the ring around the hero and the marks under soldiers it reaches). */
  readonly aura = new BannerAura();
  /** Where the hero stood last frame (for the guard and banner auras). */
  private heroX = 0;
  private heroZ = 0;
  private nextSacrifice = 0;
  private readonly chainHits = new Int32Array(8);
  private readonly near = new Int32Array(9);
  // Who a priest's cast has healed already (★2 priests heal several).
  private readonly healed = new Set<Soldier>();
  private healedHero = false;
  // Synergy tiers (factions and classes), refreshed whenever the roster changes.
  private readonly tier = Object.fromEntries(SYNERGY_IDS.map((id) => [id, 0])) as Record<SynergyId, number>;
  private upgrades: ArmyUpgrades = NO_UPGRADES;
  private swarm?: EnemySwarm;
  // Melee splash runs through one bound callback so attacks do not allocate closures.
  private hitDamage = 0;
  private hitX = 0;
  private hitZ = 0;
  private hitBy?: Soldier;
  private hitDealt = 0;
  /** Extra root seconds and knock-back for the hits in progress (empowered blows). */
  private hitRoot = 0;
  private hitShove = 0;
  private readonly hitOne = (i: number): void => {
    this.hitDealt += this.hitEnemy(
      this.hitBy!,
      i,
      this.hitDamage,
      this.hitX,
      this.hitZ,
      this.hitRoot,
      this.hitShove,
    );
  };
  // Ground zones (burning ground, thorns): a structure of arrays.
  private zones = 0;
  private readonly zx = new Float32Array(MAX_ZONES);
  private readonly zz = new Float32Array(MAX_ZONES);
  private readonly zr = new Float32Array(MAX_ZONES);
  private readonly zDamage = new Float32Array(MAX_ZONES);
  private readonly zUntil = new Float32Array(MAX_ZONES);
  private readonly zNext = new Float32Array(MAX_ZONES);
  private readonly zSlow = new Uint8Array(MAX_ZONES);
  private readonly zOwner: (Soldier | null)[] = Array.from({ length: MAX_ZONES }, () => null);
  private zoneB = 0;
  // Demon hellfire bursts queued by kills, resolved after the attacks (a burst's own kills do not
  // burst again).
  private bursts = 0;
  private bursting = false;
  private readonly bx = new Float32Array(MAX_BURSTS);
  private readonly bz = new Float32Array(MAX_BURSTS);
  private readonly bDamage = new Float32Array(MAX_BURSTS);
  private readonly bOwner: (Soldier | null)[] = Array.from({ length: MAX_BURSTS }, () => null);
  /** The demon pact is on: the hero is below half HP with six demons. */
  private pact = false;
  // Lizardfolk venom: when it next ticks, and until when anything may still be poisoned (no ticks
  // are walked while nothing is).
  private venomNext = 0;
  private venomLive = 0;
  // Plague spreads queued by poisoned enemies falling, resolved after the attacks.
  private plagues = 0;
  private readonly px = new Float32Array(MAX_PLAGUES);
  private readonly pz = new Float32Array(MAX_PLAGUES);
  private readonly pDps = new Float32Array(MAX_PLAGUES);
  private readonly pBy = new Uint8Array(MAX_PLAGUES);
  private readonly plagueHook = (x: number, z: number, dps: number, by: number): void => {
    if (this.plagues >= MAX_PLAGUES) return;
    const p = this.plagues++;
    this.px[p] = x;
    this.pz[p] = z;
    this.pDps[p] = dps;
    this.pBy[p] = by;
  };
  private readonly zoneOne = (i: number): void => {
    const b = this.zoneB;
    const swarm = this.swarm!;
    if (this.zSlow[b]) swarm.chill(i, this.now + TICK + 0.2);
    const owner = this.zOwner[b]!;
    swarm.sourceKind = "soldier";
    swarm.source = owner.type;
    swarm.damageType = owner.def.magic ? "magic" : "physical";
    const killed = swarm.damage(i, this.zDamage[b], this.zx[b], this.zz[b]);
    swarm.source = "";
    swarm.damageType = "physical";
    if (killed) this.credit(owner, swarm.x[i], swarm.z[i]);
  };
  private readonly shotHooks: ShotHooks = {
    hit: (owner, i, damage, fromX, fromZ, shot) => {
      const root = shot.big ? (owner.fx.every?.root ?? 0) : 0;
      const swarm = this.swarm;
      if (swarm) this.opts.cues?.emit("shotHit", swarm.x[i], swarm.z[i]);
      this.lifesteal(owner, this.hitEnemy(owner, i, damage, fromX, fromZ, root, 0));
      if (!shot.small) owner.way?.pierces?.(owner, i, shot.nth, shot.way, this.field!);
    },
    landed: (owner, x, z, last, bounce, shot) => {
      if (shot.small) return;
      this.landed(owner, x, z, last, bounce);
      owner.way?.spent?.(owner, x, z, shot.way, this.field!);
    },
  };
  /** What those who fight in a way of their own get to see and do (from the first update on). */
  private field?: Lent;
  private readonly leafAt = new Int32Array(LEAVES.count);

  constructor(
    private readonly kit: SoldierKit,
    private readonly opts: ArmyOptions,
  ) {
    this.rng = opts.rng ?? defaultRng;
    this.projectiles = new Projectiles(opts.effects);
    this.group.add(this.aura.group);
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

  /** Every synergy (factions, then classes): how many count toward it and the tier reached. */
  synergies(): SynergyState[] {
    return SYNERGY_IDS.map((id) => {
      const count = this.synergyCount(id);
      return { id, count, tier: tierFor(id, count) };
    });
  }

  /** What the hero's passives multiply the soldiers' damage by. */
  get damageMul(): number {
    return this.upgrades.damageMul;
  }

  /** The faction the hero counts as (it changes with the hero). */
  setHeroEmblem(faction: FactionId): void {
    this.opts.heroEmblem = faction;
  }

  get heroEmblem(): FactionId {
    return this.opts.heroEmblem ?? HERO_EMBLEM;
  }

  /** 詞墜: heads the hero's equipment adds to synergies. */
  bonds: ReadonlyMap<SynergyId, number> = new Map();

  /** Soldiers counting toward synergy `id`; the hero's emblem counts as one of its faction. */
  synergyCount(id: SynergyId): number {
    const { roster } = this;
    const lent = this.bonds.get(id) ?? 0;
    if (!isFaction(id)) return (roster?.classCount(id) ?? 0) + lent;
    const emblem = this.heroEmblem === id ? 1 : 0;
    return (roster?.factionCount(id) ?? 0) + emblem + lent;
  }

  /** 軍魂: the strongest soldier on their feet (the giant, while they are one), or null. */
  get champion(): { readonly x: number; readonly z: number } | null {
    if (this.within) return this.within;
    let best: Soldier | null = null;
    for (const s of this.soldiers) if (s.alive && s.star > (best?.star ?? 0)) best = s;
    return best && best.position;
  }

  /**
   * Make the soldiers match `roster`: drop the ones no longer in it (merged away) and create new
   * ones. A soldier born from a merge (or raised by 將星: `how`) appears where the old ones stood.
   */
  sync(roster: Roster, heroX: number, heroZ: number, how: "merge" | "promote" = "merge"): void {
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
      s.leave();
    }
    const byUid = new Map(this.soldiers.map((s) => [s.uid, s]));
    // (At the sand table they are set down by hand, and that is told there.)
    const cues = this.stations ? undefined : this.opts.cues;
    this.soldiers = roster.list().map((e) => {
      const existing = byUid.get(e.uid);
      if (existing) return existing;
      const s = new Soldier(e.uid, e.type, e.star, this.kit);
      if (this.colours !== null) s.fightUnder(this.colours);
      if (this.picked) s.knight();
      if (Number.isNaN(mergeX)) {
        const a = this.rng() * Math.PI * 2;
        s.position.set(heroX + Math.cos(a) * 1.5, 0, heroZ + Math.sin(a) * 1.5);
      } else {
        s.position.set(mergeX, 0, mergeZ);
        cues?.emit(how, mergeX, mergeZ, 0, e.star);
      }
      if (Number.isNaN(mergeX)) cues?.emit("recruit", s.position.x, s.position.z);
      this.group.add(s.object);
      return s;
    });
    for (const id of SYNERGY_IDS) this.tier[id] = tierFor(id, this.synergyCount(id));
    this.applyMultipliers();
    for (const s of this.soldiers) s.fx = mergeFx(s.baseFx, this.classFx(s.def.class));
    if (this.within) this.stow(this.within);
    this.writeBlockers();
  }

  /**
   * 萬軍化身: every soldier goes into `giant`, the fallen too (in it they are back on their feet; without
   * `raise` they lie where they are: 異界裂縫 leaves the army behind like this).
   */
  gather(giant: GiantBody, raise = true): void {
    this.within = giant;
    for (const s of this.soldiers) {
      s.settle();
      if (raise && s.fallen) s.revive(ARMY.reviveHp);
    }
    this.stow(giant);
    this.writeBlockers();
  }

  /** They step out of the giant, round the hero at (x, z); whoever fell in it gets up. */
  release(x: number, z: number, raise = true): void {
    this.within = null;
    for (const s of this.soldiers) {
      if (raise && s.fallen) s.revive(ARMY.reviveHp);
      s.object.visible = true;
    }
    this.layoutSlots();
    for (const s of this.soldiers)
      s.position.set(x + this.slots[s.slot * 2], 0, z + this.slots[s.slot * 2 + 1]);
    this.writeBlockers();
  }

  /** Out of sight, and wherever the giant goes. */
  private stow({ x, z }: GiantBody): void {
    for (const s of this.soldiers) {
      s.object.visible = false;
      s.position.set(x, 0, z);
    }
  }

  /** The hero's army passives (the session sets them whenever the loadout changes). */
  setUpgrades(upgrades: ArmyUpgrades): void {
    this.upgrades = upgrades;
    this.applyMultipliers();
  }

  /** Whoever falls stays down until the hero comes by (英雄外傳: 向前). */
  mortal = false;
  /** 亡者聽令 (降將): the fallen are down for this share of the time. */
  recall = 1;

  /** Seconds a soldier that has now fallen `falls` times stays down: longer every time. */
  respawnTime(falls = 1): number {
    const synergy = this.tier.dwarf >= 2 ? SYNERGY.dwarfRespawn : 1;
    const wait = Math.min(ARMY.maxRespawnTime, ARMY.respawnTime + ARMY.respawnStep * (falls - 1));
    return Math.max(ARMY.minRespawnTime, wait * this.upgrades.respawnMul * synergy * this.recall);
  }

  /** What a class's synergy tier adds to its soldiers' traits. */
  private classFx(id: ClassId): TraitFx {
    const tier = this.tier[id];
    if (tier < 2) return id === "brawler" && tier >= 1 ? { killHeal: SYNERGY.brawlerKillHeal } : {};
    switch (id) {
      case "guardian":
        return { thorns: SYNERGY.guardianThorns };
      case "marksman":
        return { pierce: SYNERGY.marksmanPierce };
      case "caster":
        return { slow: SYNERGY.casterSlow };
      case "brawler":
        return { killHeal: SYNERGY.brawlerKillHeal, expose: SYNERGY.brawlerExpose };
      default:
        return {};
    }
  }

  /** True when soldier `s`'s class synergy has reached `tier`. */
  private classAt(s: Soldier, tier: number): boolean {
    return this.tier[s.def.class] >= tier;
  }

  /** How far soldier `s`'s heals and auras reach (mystics reach further). */
  private supportRange(s: Soldier, base: number): number {
    return s.def.class === "mystic" && this.classAt(s, 1) ? base * SYNERGY.mysticRange : base;
  }

  private applyMultipliers(): void {
    const hpMul = this.upgrades.hpMul * (this.tier.dwarf >= 1 ? SYNERGY.dwarfHp : 1);
    for (const s of this.soldiers) s.setMultipliers(hpMul * s.stout, this.upgrades.damageMul * s.post);
  }

  /** Draw from `rng` from now on (a new run's own stream). */
  useRng(rng: Rng): void {
    this.rng = rng;
  }

  clear(): void {
    this.within = null;
    this.mortal = false;
    this.stations = null;
    this.harm = 1;
    this.mostAtOnce = Infinity;
    this.hunts = false;
    this.hornAt = 0;
    this.hornUntil = -Infinity;
    this.chargeUntil = -Infinity;
    this.songUntil = -Infinity;
    for (const s of this.soldiers) s.leave();
    this.soldiers = [];
    this.aura.clear();
    this.projectiles.clear();
    this.blockers.count = 0;
    for (const body of this.blockers.bodies) Object.assign(body, newBody());
    this.blockers.touching.fill(0);
    this.blockers.pressure.fill(0);
    this.heroX = this.heroZ = 0;
    this.chargeMul = this.songMul = 1;
    this.formation = STARTING_FORMATION;
    this.kills = 0;
    this.shieldTimer = 0;
    this.smiteTimer = 0;
    this.rebirthReadyAt = 0;
    this.nextSacrifice = 0;
    this.zones = 0;
    this.zOwner.fill(null);
    this.bursts = 0;
    this.bOwner.fill(null);
    this.pact = false;
    this.venomNext = 0;
    this.venomLive = 0;
    this.plagues = 0;
    for (const id of SYNERGY_IDS) this.tier[id] = 0;
  }

  /**
   * Stand round the hero at (x, z) at once, on another field (通天塔): what is in flight or burning on
   * the ground stays behind. The fallen lie a few steps away.
   */
  regroup(x: number, z: number, now: number): void {
    this.projectiles.clear();
    this.zones = 0;
    this.zOwner.fill(null);
    this.bursts = 0;
    this.bOwner.fill(null);
    this.plagues = 0;
    // Enemies poisoned before may be back on the field now, with some of it still to come.
    this.venomLive = Math.max(this.venomLive, now + SYNERGY.lizardVenomSeconds);
    this.layoutSlots();
    for (const s of this.soldiers) {
      s.settle();
      if (s.fallen) s.position.set(x + Math.cos(s.uid * 2.4) * 4.5, 0, z + Math.sin(s.uid * 2.4) * 4.5);
      else s.position.set(x + this.slots[s.slot * 2], 0, z + this.slots[s.slot * 2 + 1]);
    }
    this.writeBlockers();
  }

  /** The fallen get up, all of them, with `share` of their HP. */
  raiseFallen(share: number): void {
    for (const s of this.soldiers) {
      if (!s.fallen) continue;
      s.revive(share);
      this.opts.cues?.emit("soldierRevive", s.position.x, s.position.z);
    }
  }

  /** 沙盤推演: where each of them stands (by uid). Whoever has such a place keeps it, and the fallen stay down. */
  stations: ReadonlyMap<number, { readonly x: number; readonly z: number }> | null = null;
  /** …and how much harder the blows on them are there. */
  harm = 1;
  /** No single attack takes more of a soldier's life than this share (沙盤推演: nobody steps aside there). */
  mostAtOnce = Infinity;
  /** …until all of the enemy have set out: from then on, whoever has nobody before them goes where there is somebody. */
  hunts = false;

  /** Everybody is at their station at once, with what it makes of them, and looks at whoever is nearest. */
  parade(swarm: EnemySwarm): void {
    this.applyMultipliers();
    for (const s of this.soldiers) {
      const spot = this.stations?.get(s.uid);
      if (!spot) continue;
      s.position.set(spot.x, 0, spot.z);
      s.stood.copy(s.position);
      if (swarm.nearestAlive(spot.x, spot.z, 1, 40, this.target) === 0) continue;
      const [foe] = this.target;
      s.face(swarm.x[foe] - spot.x, swarm.z[foe] - spot.z, 10);
    }
    this.writeBlockers();
  }

  /** Nothing of the last fight is left: nobody is hurt, and nothing flies or burns. */
  renew(): void {
    this.projectiles.clear();
    this.zones = this.bursts = this.plagues = 0;
    this.zOwner.fill(null);
    this.bOwner.fill(null);
    this.hunts = false;
    this.hornAt = this.nextSacrifice = this.rebirthReadyAt = 0;
    this.hornUntil = this.chargeUntil = this.songUntil = -Infinity;
    this.shieldTimer = this.smiteTimer = 0;
    this.aura.clear();
    for (const s of this.soldiers) s.renew();
  }

  /** Keep every soldier within `radius` of (x, z). */
  confine(x: number, z: number, radius: number): void {
    for (const { position: p } of this.soldiers) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d <= radius) continue;
      p.x = x + ((p.x - x) / d) * radius;
      p.z = z + ((p.z - z) / d) * radius;
    }
  }

  /**
   * After the swarm has moved: soldiers go back where somebody they could not move has held them up,
   * and take damage from the enemies touching them (`blockers.touching`).
   */
  applyContacts(dt: number, now: number): void {
    const b = this.blockers;
    const rate = ARMY.contactHitsPerSecond * dt;
    for (let k = 0; k < b.count; k++) {
      if (k === this.comradeAt) {
        const mate = this.comrade!;
        mate.x += b.bodies[k].backX;
        mate.z += b.bodies[k].backZ;
        this.comradeStood.x = mate.x;
        this.comradeStood.z = mate.z;
        mate.pressed(b.pressure[k] * Math.min(1, ARMY.maxAttackers / Math.max(1, b.touching[k])));
        continue;
      }
      const { position, stood } = this.blockerOwner[k];
      if (!this.within) {
        position.x += b.bodies[k].backX;
        position.z += b.bodies[k].backZ;
      }
      stood.copy(position);
      const n = b.touching[k];
      if (n === 0) continue;
      // Past the attacker cap, the average enemy's share of the pressure counts.
      const pressure = b.pressure[k] * Math.min(1, ARMY.maxAttackers / n);
      const s = this.blockerOwner[k];
      this.wound(s, pressure * rate * this.damageTakenMul(s), now);
    }
  }

  /** Hit soldier `s` with an enemy attack (formation and armour apply). */
  hurt(s: Soldier, amount: number, now: number): void {
    this.wound(s, Math.min(s.maxHp * this.mostAtOnce, amount * this.damageTakenMul(s)), now);
  }

  /** The cold takes `share` of max HP off whoever is not `warm`, never below `floor` of it: nobody falls to it. */
  freeze(share: number, floor: number, warm: (x: number, z: number) => boolean): void {
    if (this.within) return;
    for (const s of this.soldiers)
      if (s.alive && !warm(s.position.x, s.position.z))
        s.hp = Math.max(Math.min(s.hp, s.maxHp * floor), s.hp - s.maxHp * share);
  }

  /** Damage that got past formation and armour, through the awakenings (戰地急救, 鋼鐵方陣). */
  private wound(s: Soldier, amount: number, now: number): void {
    if (this.within || now < s.guardUntil || s.aloof || s.under) return;
    const brace = AWAKEN.armory;
    if (now < s.braceUntil) amount *= brace.damageMul;
    if (s.leaves > 0) amount = this.leafTakes(s, amount);
    const { hp } = s;
    if (s.takeDamage(amount, now)) {
      this.fell(s, now);
      return;
    }
    if (s.hp < hp) s.way?.suffers?.(s, hp - s.hp);
    if (this.upgrades.brace && s.hp < s.maxHp * brace.below && now >= s.braceReadyAt) {
      s.braceUntil = now + brace.seconds;
      s.braceReadyAt = now + brace.every;
      this.opts.cues?.emit("brace", s.position.x, s.position.z);
    }
  }

  /** 葉語者's leaves take what would get past its shield; whichever has had its fill is off at an enemy. */
  private leafTakes(s: Soldier, amount: number): number {
    while (s.leaves > 0 && amount > s.shield) {
      const took = Math.min(amount - s.shield, s.leafLeft);
      amount -= took;
      s.leafLeft -= took;
      if (s.leafLeft > 1e-6) break;
      s.leaves--;
      s.leafLeft = s.maxHp * LEAVES.each;
      this.leafDarts(s);
    }
    return amount;
  }

  /** Time is up: what is left of its leaves goes too, one after the other. */
  private leafParts(s: Soldier, now: number): void {
    const { every, share } = LEAVES.late;
    s.leaves--;
    s.leafUntil = now + every;
    this.leafDarts(s, share);
  }

  /** A leaf of soldier `s` is off at an enemy near by, each at another one if there are enough of them. */
  private leafDarts(s: Soldier, share = 1): void {
    const { swarm, leafAt } = this;
    const by = s.leafBy;
    const { x, z } = s.position;
    if (!swarm || !by) return;
    const found = swarm.nearestAlive(x, z, LEAVES.count, LEAVES.reach, leafAt);
    if (found === 0) return;
    const i = leafAt[s.leaves % found];
    const [dx, dz] = [swarm.x[i] - x, swarm.z[i] - z];
    this.opts.cues?.emit("leafDarts", x, z, Math.hypot(dx, dz), Math.atan2(dz, dx));
    const sting = LEAVES.sting * (by.fx.way ? LEAVES.sharper : 1) * ARMY.starMul[by.star - 1];
    const damage = share * sting * this.upgrades.damageMul * this.factionDamage();
    this.lifesteal(by, this.hitEnemy(by, i, damage, x, z, 0, 0));
  }

  /** Where the army reports moments to feel (set by the session). */
  setCues(cues: Cues | undefined): void {
    this.opts.cues = cues;
  }

  private fell(s: Soldier, now: number): void {
    s.settle();
    s.respawnAt = now + this.respawnTime(s.falls);
    if (this.tier.heaven >= 3 && now >= this.rebirthReadyAt) {
      // Rebirth: rises again by the hero on the next frame.
      s.respawnAt = now;
      this.rebirthReadyAt = now + SYNERGY.heavenRebirthEvery;
      this.opts.cues?.emit("rebirth", s.position.x, s.position.z);
    }
    this.opts.cues?.emit("soldierDown", s.position.x, s.position.z);
    if (this.upgrades.medic) this.firstAid(s);
    if (this.tier.dwarf >= 3 && this.swarm)
      this.blast(s, this.swarm, SYNERGY.dwarfBlastDamage, SYNERGY.dwarfBlastRadius);
    if (this.martyr && this.swarm) {
      const { radius, seconds } = GEAR_RULES.martyr;
      this.blast(s, this.swarm, this.martyr.damage, radius);
      this.chargeMul = this.martyr.fury;
      this.chargeUntil = now + seconds;
    }
    const { field } = this;
    if (!field) return;
    field.now = now;
    for (const o of this.soldiers) if (o.alive) o.way?.mourns?.(o, s, field);
  }

  /** 戰地急救: when a soldier falls, those standing near it are patched up. */
  private firstAid(s: Soldier): void {
    const aid = AWAKEN.medic;
    for (const o of this.soldiers) {
      if (o === s || o.fallen) continue;
      if (Math.hypot(o.position.x - s.position.x, o.position.z - s.position.z) > aid.healRadius) continue;
      o.hp = Math.min(o.maxHp, o.hp + o.maxHp * aid.healShare);
    }
    this.opts.cues?.emit("firstAid", s.position.x, s.position.z, aid.healRadius);
  }

  /** Dwarven powder keg: a fallen soldier takes the enemies around it down with it. */
  /** It takes the enemies around it along. */
  private blast(s: Soldier, swarm: EnemySwarm, damage: number, radius: number): void {
    const x = s.position.x;
    const z = s.position.z;
    this.hitBy = s;
    this.hitDamage = damage * ARMY.starMul[s.star - 1] * this.upgrades.damageMul;
    this.hitX = x;
    this.hitZ = z;
    this.hitRoot = 0;
    this.hitShove = 0;
    swarm.forEachAliveInRadius(x, z, radius, this.hitOne);
    this.opts.cues?.emit("fireballBlast", x, z, radius);
  }

  /** Share of damage soldier `s` takes: formation, kingdom armour, its own armour, rune auras. */
  private damageTakenMul(s: Soldier): number {
    let mul = FORMATIONS[this.formation].damageTakenMul * (s.def.damageTaken ?? 1);
    if (this.tier.kingdom >= 1) mul *= SYNERGY.kingdomArmor;
    if (s.def.class === "guardian" && this.classAt(s, 1)) mul *= SYNERGY.guardianArmor;
    const guard = this.heroGuard;
    if (guard && Math.hypot(s.position.x - this.heroX, s.position.z - this.heroZ) <= guard.radius) {
      mul *= guard.damageTakenMul;
    }
    return mul * this.harm * this.auraBonus(s, "damageTaken");
  }

  /** 衝鋒旗: everybody attacks `mul` times as fast until then. */
  charge(mul: number, until: number): void {
    this.chargeMul = mul;
    this.chargeUntil = until;
    this.opts.cues?.emit("warhorn", this.heroX, this.heroZ);
  }

  /** 小和: the harpist's music has everybody attack so much faster for so many seconds. */
  hearten(mul: number, seconds: number): void {
    this.songMul = mul;
    this.songUntil = this.now + seconds;
  }

  /** 行軍曲: whoever hears the chord strikes at once, and `mul` times as hard. */
  rouse(x: number, z: number, reach: number, mul: number): void {
    for (const s of this.soldiers) {
      const { position: p } = s;
      if (!s.alive || Math.hypot(p.x - x, p.z - z) > reach) continue;
      s.cooldown = 0;
      s.roused = mul;
      this.opts.cues?.emit("anthemCalls", p.x, p.z);
    }
  }

  /** 大和, 守誓: whoever stands (and is `where` it matters) gets this share of their full HP back. */
  mend(share: number, where?: (x: number, z: number) => boolean): void {
    for (const s of this.soldiers)
      if (s.alive && (!where || where(s.position.x, s.position.z)))
        s.hp = Math.min(s.maxHp, s.hp + s.maxHp * share);
  }

  /** Is the hero's banner driving everybody on just now? */
  charged(now: number): boolean {
    return now < this.chargeUntil;
  }

  /** Whether 衝鋒號's horn is speeding the soldiers up now. */
  get hornSounding(): boolean {
    return this.now < this.hornUntil;
  }

  /** 衝鋒號: once awakened, the horn sounds at once and then every AWAKEN.warhorn.every seconds. */
  private soundHorn(now: number, hero: Hero): void {
    if (!this.upgrades.horn || this.soldiers.length === 0 || now < this.hornAt) return;
    this.hornUntil = now + AWAKEN.warhorn.duration;
    this.hornAt = now + AWAKEN.warhorn.every;
    this.opts.cues?.emit("warhorn", hero.position.x, hero.position.z);
  }

  /** Move, fight, revive and expire. `playing` false freezes everything but animation. */
  update(dt: number, now: number, swarm: EnemySwarm, hero: Hero, playing: boolean): void {
    this.now = now;
    this.swarm = swarm;
    this.heroX = hero.position.x;
    this.heroZ = hero.position.z;
    if (playing) {
      if (!this.within) this.soundHorn(now, hero);
      this.updateShield(dt, hero);
      if (this.within) this.stow(this.within);
      else {
        this.updateBanners(now, hero);
        this.layoutSlots();
      }
      const sprint = this.wedge ? 1 + (VANGUARD.sprint - 1) * this.wedge.share : 1;
      const speed = hero.speed * hero.speedMul * ARMY.speedOverHero * sprint;
      const grove = this.tier.sylvan >= 3;
      this.pact = this.tier.demon >= 3 && hero.alive && hero.hp < hero.maxHp * SYNERGY.demonPactBelow;
      this.lend(now, swarm, hero, speed);
      swarm.onVenomDeath = this.tier.lizard >= 3 ? this.plagueHook : undefined;
      if (grove && hero.alive) hero.heal(SYNERGY.sylvanHeroRegen * dt);
      for (const s of this.soldiers) {
        if (!s.alive) continue;
        if (s.leaves > 0 && now >= s.leafUntil) this.leafParts(s, now);
        // Out of combat soldiers patch themselves up (in the giant they fight); the grove heals them
        // even while fighting.
        let regen = !this.within && now - s.hurtAt >= ARMY.regenDelay ? ARMY.regenPerSecond : 0;
        if (grove) regen = Math.max(regen, SYNERGY.sylvanRegen);
        if (regen > 0) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * regen * dt);
        if (!this.within) this.updateSoldier(s, dt, now, swarm, hero, speed);
        else if (s.def.heal || s.def.healAll || s.def.curse) {
          // From within the giant the healers go on healing, and the whisperers whispering.
          this.updateSupport(s, dt, now, hero, 0, s.position.x, s.position.z);
        }
      }
      this.projectiles.update(dt, swarm, this.shotHooks);
      this.updateZones(now, swarm);
      this.updateBursts();
      this.updateVenom(now, swarm);
      this.updateSmite(dt, swarm, hero);
    }
    for (const s of this.soldiers) if (s.fallen || !playing) s.animate(dt, now, false);
    this.writeBlockers();
    const banner = hero.alive ? this.heroBanner : null;
    const reach = banner?.reaches ? 0 : (banner?.radius ?? null);
    this.aura.update(reach, this.heroX, this.heroZ, this.soldiers, this.bannered, now);
  }

  /** Whether the banner hero's aura reaches soldier `s` (a living soldier within its radius). */
  private readonly bannered = (s: { alive: boolean; position: { x: number; z: number } }): boolean => {
    const banner = this.heroBanner;
    if (!banner || this.within || !s.alive) return false;
    const { x, z } = s.position;
    return banner.reaches?.(x, z) ?? Math.hypot(x - this.heroX, z - this.heroZ) <= banner.radius;
  };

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
    if (!s.apart && Math.hypot(s.position.x - sx, s.position.z - sz) > ARMY.leash) {
      s.settle();
      s.position.set(sx, 0, sz);
    }
    if (def.role === "support") {
      this.updateSupport(s, dt, now, hero, speed, sx, sz);
      return;
    }
    if (s.way?.step?.(s, dt, this.field!)) {
      s.animate(dt, now, s.walking);
      return;
    }

    // Melee soldiers look for enemies near their slot and step out to meet them; ranged ones
    // shoot from where they stand.
    const found = melee
      ? swarm.nearestAlive(sx, sz, 1, f.engage + reach, this.target)
      : swarm.nearestAlive(s.position.x, s.position.z, 1, reach, this.target);
    let t = found > 0 ? this.target[0] : -1;
    const hunted = t < 0 && this.hunts ? this.quarry(s, swarm) : -1;
    if (melee) t = Math.max(t, hunted);
    if (t >= 0 && s.cooldown <= 0 && s.way?.aims) t = s.way.aims(s, t, reach, this.field!);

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
    } else if (hunted >= 0) {
      goalX = swarm.x[hunted];
      goalZ = swarm.z[hunted];
    }

    const chasing = melee && t >= 0;
    this.walk(s, goalX, goalZ, speed * dt, chasing, t < 0 ? dt : 0);
    this.keepClear(s, hero);
    if (t >= 0) s.face(tx - s.position.x, tz - s.position.z, dt);

    const attackSpeed = this.attackSpeed(s, now);
    s.cooldown -= dt * attackSpeed;
    if (s.fx.thorns && now >= s.thornNext) this.thorns(s, now, swarm);
    if (t >= 0 && inReach && s.cooldown <= 0) {
      s.cooldown = def.cooldown;
      s.swing(now, def.cooldown / attackSpeed);
      const damage = this.blow(s, tx, tz);
      if (s.way?.strikes) s.way.strikes(s, t, damage, this.field!);
      else if (melee) this.strike(s, t, damage, swarm);
      else if (def.chainJumps) this.chain(s, t, def.chainJumps, damage, swarm);
      else this.volley(s, t, damage, reach, swarm);
    }
    s.animate(dt, now, s.walking);
  }

  /** Whoever is nearest to soldier `s`, wherever that is (-1: nobody is left). */
  private quarry(s: Soldier, swarm: EnemySwarm): number {
    return swarm.nearestAlive(s.position.x, s.position.z, 1, 40, this.target) > 0 ? this.target[0] : -1;
  }

  /** What a hit of soldier `s` is worth just now, with all that spurs it on. */
  private worth(s: Soldier): number {
    const caster = s.def.class === "caster" && this.classAt(s, 1) ? SYNERGY.casterDamage : 1;
    const own = s.way?.power?.(s) ?? 1;
    return s.damage * this.auraBonus(s, "damage") * caster * this.factionDamage() * own;
  }

  /** …and what its next blow is, which lands at (x, z): every few of them count double (協同打擊). */
  private blow(s: Soldier, x: number, z: number): number {
    s.attacks++;
    const damage = this.worth(s) * s.roused;
    s.roused = 1;
    if (!this.upgrades.drill || s.attacks % AWAKEN.drill.every !== 0) return damage;
    this.opts.cues?.emit("drillStrike", x, z);
    return damage * AWAKEN.drill.damageMul;
  }

  /** What the ways of single soldiers have to go by in this step. */
  private lend(now: number, swarm: EnemySwarm, hero: Hero, speed: number): void {
    const field = (this.field ??= this.makeField(swarm, hero));
    field.swarm = swarm;
    field.hero = hero;
    field.now = now;
    field.speed = speed;
    field.ring = Math.max(FORMATIONS[this.formation].ringRadius, this.room);
    field.cues = this.opts.cues;
    field.hazards = this.ground.hazards;
    field.army = this.soldiers;
  }

  private makeField(swarm: EnemySwarm, hero: Hero): Lent {
    return {
      swarm,
      hero,
      now: 0,
      speed: 0,
      ring: 0,
      army: this.soldiers,
      blow: (s) => this.blow(s, s.position.x, s.position.z),
      worth: (s) => this.worth(s),
      haste: (s) => this.attackSpeed(s, this.now),
      hit: (s, i, damage, x, z, shove = 0, root = 0) =>
        this.lifesteal(s, this.hitEnemy(s, i, damage, x, z, root, shove)),
      splash: (s, x, z, radius, damage, shove = 0, root = 0) =>
        this.lifesteal(s, this.splashAt(s, x, z, radius, damage, root, shove)),
      ground: (s, x, z, zone) => this.layZone(s, x, z, zone),
      shoot: (s, x, z, toX, toZ, damage) =>
        this.projectiles.fire(
          s,
          x,
          z,
          toX,
          toZ,
          s.def.projectileSpeed ?? 15,
          damage,
          0,
          SHOT_COLORS[s.def.faction],
          { pierce: 1, bounce: 0, big: false, skip: -1, small: true },
        ),
      walk: (s, x, z, speed, dt) => {
        this.walk(s, x, z, speed * dt, false, dt);
        this.keepClear(s, this.field!.hero);
      },
      treasure: (x, z) => this.ground.treasure?.(x, z),
    };
  }

  /**
   * Hit enemy `i` for `amount` on behalf of soldier `s`, with its traits: slows, roots, exposure,
   * knock-back, bonus damage on elites and bosses. Returns the damage dealt (0 if it was not alive).
   */
  private hitEnemy(
    s: Soldier,
    i: number,
    amount: number,
    fromX: number,
    fromZ: number,
    extraRoot: number,
    shove: number,
  ): number {
    const swarm = this.swarm!;
    if (!swarm.isAlive(i)) return 0;
    const fx = s.fx;
    if (!swarm.common(i)) {
      if (fx.bigDamage) amount *= fx.bigDamage;
      if (this.tier.heaven >= 1 && s.def.faction === "heaven") amount *= SYNERGY.heavenBigDamage;
    }
    const slow = Math.max(s.def.slow ?? 0, fx.slow ?? 0);
    if (slow > 0) swarm.chill(i, this.now + slow);
    const root = Math.max(fx.root ?? 0, extraRoot);
    if (root > 0) swarm.root(i, this.now + root);
    if (fx.expose) swarm.expose(i, this.now + fx.expose);
    if (shove > 0) swarm.shove(i, fromX, fromZ, shove);
    swarm.sourceKind = "soldier";
    swarm.source = s.type;
    swarm.damageType = s.def.magic ? "magic" : "physical";
    const killed = swarm.damage(i, amount, fromX, fromZ);
    swarm.source = "";
    swarm.damageType = "physical";
    if (killed) this.credit(s, swarm.x[i], swarm.z[i]);
    else if (this.envenoms(s)) {
      const seconds = SYNERGY.lizardVenomSeconds;
      this.poison(i, (amount * SYNERGY.lizardVenomShare) / seconds, seconds, s);
    }
    return amount;
  }

  /** Whether soldier `s`'s hits poison: lizardfolk from two, everyone from four. */
  private envenoms(s: Soldier): boolean {
    const tier = this.tier.lizard;
    return tier >= 2 || (tier >= 1 && s.def.faction === "lizard");
  }

  /** Poison enemy `i` for `dps` over `seconds` on behalf of soldier `s`. */
  private poison(i: number, dps: number, seconds: number, s: Soldier): void {
    const until = this.now + seconds;
    this.swarm!.envenom(i, dps, until, SOLDIER_TYPES.indexOf(s.type));
    if (this.venomLive < until) this.venomLive = until;
  }

  /**
   * Venom ticks on every poisoned enemy, then the plague: poisoned enemies that fell this frame
   * pass their dose on to the enemies around them.
   */
  private updateVenom(now: number, swarm: EnemySwarm): void {
    for (let p = 0; p < this.plagues; p++) {
      const x = this.px[p];
      const z = this.pz[p];
      const dps = this.pDps[p];
      const by = this.pBy[p];
      const until = now + SYNERGY.lizardVenomSeconds;
      swarm.forEachAliveInRadius(x, z, SYNERGY.lizardPlagueRadius, (i) => swarm.envenom(i, dps, until, by));
      if (this.venomLive < until) this.venomLive = until;
      this.opts.cues?.emit("plague", x, z, SYNERGY.lizardPlagueRadius);
    }
    this.plagues = 0;
    if (now < this.venomNext) return;
    this.venomNext = now + TICK;
    if (now > this.venomLive) return;
    let puffs = 0;
    swarm.sourceKind = "soldier";
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i) || swarm.venomUntil[i] <= now) continue;
      const x = swarm.x[i];
      const z = swarm.z[i];
      if (puffs < VENOM_PUFFS) {
        puffs++;
        this.opts.cues?.emit("venom", x, z);
      }
      const by = SOLDIER_TYPES[swarm.venomBy[i]];
      swarm.source = by ?? "";
      swarm.damageType = by && (SOLDIERS[by] as SoldierDef).magic ? "magic" : "physical";
      if (swarm.damage(i, swarm.venomDps[i] * TICK, x, z)) this.kills++;
    }
    swarm.source = "";
    swarm.damageType = "physical";
  }

  /** Splash `damage` over `radius` around (x, z) for soldier `s`. Returns the damage dealt. */
  private splashAt(
    s: Soldier,
    x: number,
    z: number,
    radius: number,
    damage: number,
    root: number,
    shove: number,
    fromX = x,
    fromZ = z,
  ): number {
    this.hitBy = s;
    this.hitDamage = damage;
    this.hitX = fromX;
    this.hitZ = fromZ;
    this.hitRoot = root;
    this.hitShove = shove;
    this.hitDealt = 0;
    this.swarm!.forEachAliveInRadius(x, z, radius, this.hitOne);
    return this.hitDealt;
  }

  /** A ranged attack: the shot at `t`, then any extra shots at other enemies in reach. */
  private volley(s: Soldier, t: number, damage: number, reach: number, swarm: EnemySwarm): void {
    const every = s.fx.every;
    const big = !!every?.radius && s.attacks % every.n === 0;
    this.shoot(s, swarm.x[t], swarm.z[t], damage, reach, big);
    // Sylvan volley: now and then one more shot.
    const volley = this.tier.sylvan >= 2 && this.rng() < SYNERGY.sylvanExtraShot ? 1 : 0;
    const extra = (s.fx.extraShots ?? 0) + volley;
    if (extra === 0) return;
    const near = swarm.nearestAlive(
      s.position.x,
      s.position.z,
      Math.min(extra + 1, this.near.length),
      reach,
      this.near,
    );
    for (let k = 1; k <= extra; k++) {
      // Fewer enemies than shots: the spare ones go at the first target.
      const u = k < near ? this.near[k] : t;
      this.shoot(s, swarm.x[u], swarm.z[u], damage, reach, false);
    }
  }

  private shoot(s: Soldier, tx: number, tz: number, damage: number, reach: number, big: boolean): void {
    const def = s.def;
    const fx = s.fx;
    const every = fx.every;
    const pierce = Math.max(def.pierce ?? 0, fx.pierce ?? 0);
    this.projectiles.fire(
      s,
      s.position.x,
      s.position.z,
      tx,
      tz,
      def.projectileSpeed ?? 15,
      big ? damage * (every?.damageMul ?? 1) : damage,
      big ? (every?.radius ?? def.splash) : def.splash,
      big ? EMPOWER_COLOR : SHOT_COLORS[def.faction],
      { pierce, bounce: fx.bounce ?? 0, big, skip: -1 },
      // A piercing shot flies its full reach instead of stopping at the target.
      pierce ? reach + 1 : 0,
    );
  }

  /** What a landed shot leaves: burning ground, a cluster of blasts, an axe bouncing on. */
  private landed(s: Soldier, x: number, z: number, last: number, bounce: number): void {
    const swarm = this.swarm;
    if (!swarm) return;
    const fx = s.fx;
    if (s.def.splash > 0) this.opts.cues?.emit("soldierBlast", x, z, s.def.splash);
    if (fx.zone) this.addZone(s, x, z);
    if (fx.cluster && s.def.splash > 0) {
      const c = fx.cluster;
      const turn = this.rng() * Math.PI * 2;
      for (let k = 0; k < c.count; k++) {
        const a = turn + (k / c.count) * Math.PI * 2;
        const px = x + Math.cos(a) * s.def.splash;
        const pz = z + Math.sin(a) * s.def.splash;
        this.lifesteal(s, this.splashAt(s, px, pz, c.radius, s.damage * c.damageMul, 0, 0));
        this.opts.cues?.emit("soldierBlast", px, pz, c.radius);
      }
    }
    if (bounce > 0) {
      const found = swarm.nearestAlive(x, z, 2, BOUNCE_RANGE, this.near);
      let next = -1;
      for (let k = 0; k < found && next < 0; k++) if (this.near[k] !== last) next = this.near[k];
      if (next >= 0) {
        const def = s.def;
        this.projectiles.fire(
          s,
          x,
          z,
          swarm.x[next],
          swarm.z[next],
          def.projectileSpeed ?? 15,
          s.damage,
          def.splash,
          SHOT_COLORS[def.faction],
          { pierce: 0, bounce: bounce - 1, big: false, skip: last },
        );
      }
    }
  }

  private strike(s: Soldier, t: number, damage: number, swarm: EnemySwarm): void {
    const x = swarm.x[t];
    const z = swarm.z[t];
    const fx = s.fx;
    const every = fx.every;
    if (every?.radius && s.attacks % every.n === 0) {
      // The empowered blow: everything around the soldier.
      const dealt = this.splashAt(
        s,
        s.position.x,
        s.position.z,
        every.radius,
        damage * (every.damageMul ?? 1),
        every.root ?? 0,
        every.shove ?? 0,
      );
      this.lifesteal(s, dealt);
      if (every.selfHeal) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * every.selfHeal);
      this.opts.cues?.emit("soldierSlam", s.position.x, s.position.z, every.radius);
      return;
    }
    const shove = fx.shove ?? 0;
    if (fx.zone) this.addZone(s, x, z);
    if (s.def.splash > 0) {
      const dealt = this.splashAt(s, x, z, s.def.splash, damage, 0, shove, s.position.x, s.position.z);
      this.lifesteal(s, dealt);
      this.opts.cues?.emit("soldierHit", x, z, s.def.splash);
    } else {
      this.lifesteal(s, this.hitEnemy(s, t, damage, s.position.x, s.position.z, 0, shove));
      this.opts.cues?.emit("soldierHit", x, z, 0);
    }
  }

  /** Spikes: every tick, the enemies pressing on soldier `s` take a share of its damage. */
  private thorns(s: Soldier, now: number, swarm: EnemySwarm): void {
    s.thornNext = now + TICK;
    // Everything within its melee reach: it stands off a little from what it fights.
    const reach = ARMY.radius + this.opts.enemyRadius + s.def.range;
    if (!swarm.anyAliveInRadius(s.position.x, s.position.z, reach)) return;
    const damage = s.damage * (s.fx.thorns ?? 0) * TICK;
    this.lifesteal(s, this.splashAt(s, s.position.x, s.position.z, reach, damage, 0, 0));
  }

  /** Lay a patch of burning (or thorny) ground for soldier `s` at (x, z). */
  private addZone(s: Soldier, x: number, z: number): void {
    const zone = s.fx.zone!;
    if (this.now < s.zoneReadyAt) return;
    s.zoneReadyAt = this.now + (zone.every ?? 0);
    this.layZone(s, x, z, zone);
  }

  private layZone(s: Soldier, x: number, z: number, zone: GroundZone): void {
    this.opts.cues?.emit(GROUND_CUES[zone.kind], x, z, zone.radius, zone.seconds);
    let b = this.zones;
    if (b >= MAX_ZONES) {
      // Full: the oldest patch goes out first.
      b = 0;
      for (let k = 1; k < MAX_ZONES; k++) if (this.zUntil[k] < this.zUntil[b]) b = k;
    } else this.zones++;
    this.zx[b] = x;
    this.zz[b] = z;
    this.zr[b] = zone.radius;
    this.zDamage[b] = s.damage * zone.dpsMul * TICK;
    this.zUntil[b] = this.now + zone.seconds;
    this.zNext[b] = this.now;
    this.zSlow[b] = zone.slow ? 1 : 0;
    this.zOwner[b] = s;
  }

  private updateZones(now: number, swarm: EnemySwarm): void {
    for (let b = this.zones - 1; b >= 0; b--) {
      if (now >= this.zUntil[b]) {
        const last = --this.zones;
        this.zx[b] = this.zx[last];
        this.zz[b] = this.zz[last];
        this.zr[b] = this.zr[last];
        this.zDamage[b] = this.zDamage[last];
        this.zUntil[b] = this.zUntil[last];
        this.zNext[b] = this.zNext[last];
        this.zSlow[b] = this.zSlow[last];
        this.zOwner[b] = this.zOwner[last];
        this.zOwner[last] = null;
        continue;
      }
      if (now < this.zNext[b]) continue;
      this.zNext[b] += TICK;
      this.zoneB = b;
      swarm.forEachAliveInRadius(this.zx[b], this.zz[b], this.zr[b], this.zoneOne);
    }
  }

  /** Ground patches burning right now (for tests). */
  get zoneCount(): number {
    return this.zones;
  }

  /** Lightning from soldier `s` to enemy `t`, then on to the nearest enemies not yet hit. */
  private chain(s: Soldier, t: number, jumps: number, damage: number, swarm: EnemySwarm): void {
    let px = s.position.x;
    let pz = s.position.z;
    let n = 0;
    // Damage never removes an instance mid-frame, so indices hold for the whole chain.
    while (t >= 0 && n <= jumps && n < this.chainHits.length) {
      const tx = swarm.x[t];
      const tz = swarm.z[t];
      this.opts.effects?.zap(px, pz, tx, tz, CHAIN_COLOR);
      this.opts.cues?.emit("chainHit", tx, tz);
      this.hitEnemy(s, t, damage, px, pz, 0, 0);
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
    let dealt = n * damage;
    const strike = s.fx.chainBlast;
    if (strike && n > 0) {
      // The last jump comes down as a thunderbolt.
      dealt += this.splashAt(s, px, pz, strike.radius, damage * strike.damageMul, 0, 0);
      this.opts.cues?.emit("thunder", px, pz, strike.radius);
    }
    this.lifesteal(s, dealt);
  }

  /**
   * Take soldier `s` up to `step` metres toward (x, z), turning that way for `turn` seconds (0: it
   * looks elsewhere). It sets off once it is SET_OFF away. Keeping to its slot it then walks until
   * it stands right on it: the slot moves with the hero every frame, so a soldier content to be
   * near it would start and stop many times a second. Closing in on a foe (`chasing`), near will do.
   */
  private walk(s: Soldier, x: number, z: number, step: number, chasing: boolean, turn: number): void {
    const dx = x - s.position.x;
    const dz = z - s.position.z;
    const d = Math.hypot(dx, dz);
    s.walking = d > (s.walking && !chasing ? ARRIVED : SET_OFF);
    if (!s.walking) return;
    const share = Math.min(1, step / d);
    s.position.x += dx * share;
    s.position.z += dz * share;
    if (turn > 0) s.face(dx, dz, turn);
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
    this.walk(s, sx, sz, speed * dt, false, dt);
    this.keepClear(s, hero);
    s.cooldown -= dt * (s.def.class === "mystic" && this.classAt(s, 2) ? SYNERGY.mysticHaste : 1);
    if (s.cooldown <= 0) {
      const def = s.def;
      s.cooldown = def.cooldown;
      const star = ARMY.healStarMul[s.star - 1];
      if (def.heal) {
        // ★2 priests heal more than one ally at a time, the most hurt first.
        const targets = s.fx.healTargets ?? 1;
        let healed = 0;
        this.healedHero = false;
        this.healed.clear();
        while (healed < targets && this.healMostHurt(s, def.heal * star, hero)) healed++;
        if (healed > 0) s.swing(now, 0.6);
      } else if (def.healAll) {
        this.healAround(s, def.healAll * star, hero, now);
        s.swing(now, 0.6);
      } else if (def.aura) {
        s.swing(now, 0.6);
        this.pulse(s, now);
      } else if (s.way?.tends?.(s, this.field!)) s.swing(now, 0.6);
    }
    s.animate(dt, now, s.walking);
  }

  /** A drum beat or rune pulse: the aura ring, plus what the soldier's stars add to it. */
  private pulse(s: Soldier, now: number): void {
    const aura = s.def.aura!;
    const x = s.position.x;
    const z = s.position.z;
    const fx = s.fx;
    s.attacks++;
    const radius = this.supportRange(s, aura.radius);
    const venom = s.def.venom;
    const ward = s.def.ward ?? 0;
    const cue = s.def.curse
      ? "curse"
      : venom
        ? "miasma"
        : ward
          ? "blessing"
          : aura.damageTaken
            ? "runePulse"
            : "warDrum";
    this.opts.cues?.emit(cue, x, z, radius);
    const swarm = this.swarm;
    if (venom && swarm) {
      // The miasma: everything in it is poisoned.
      const dps = venom.dps * ARMY.starMul[s.star - 1] * this.upgrades.damageMul;
      swarm.forEachAliveInRadius(x, z, radius, (i) => this.poison(i, dps, venom.seconds, s));
    }
    if (s.def.curse && swarm) {
      // The whisper: everything in it takes more damage for a while.
      const until = now + s.def.curse;
      swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.expose(i, until));
    }
    const near = (o: Soldier) => o.alive && Math.hypot(o.position.x - x, o.position.z - z) <= radius;
    if (ward > 0) {
      // Holy light: the soldiers around (itself included) are shielded.
      for (const o of this.soldiers) if (near(o)) o.addShield(o.maxHp * ward);
    }
    const every = fx.every;
    if (every?.berserk && s.attacks % every.n === 0) {
      // War cry: the drums send everyone around berserk.
      for (const o of this.soldiers) {
        if (!near(o) || o.def.role === "support") continue;
        o.berserkUntil = Math.max(o.berserkUntil, now + every.berserk);
        this.opts.effects?.ring(o.position.x, o.position.z, 1.0, BERSERK_COLOR, 0.35);
      }
      this.opts.cues?.emit("soldierSlam", x, z, radius);
    }
    if (every?.root && swarm && s.attacks % every.n === 0) {
      // Dread: every n-th whisper holds the enemies in it in place.
      const until = now + every.root;
      swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.root(i, until));
      this.opts.cues?.emit("dread", x, z, radius);
    }
    if (fx.pulseShield) {
      for (const o of this.soldiers) {
        if (!near(o)) continue;
        o.addShield(o.maxHp * fx.pulseShield);
        this.opts.effects?.ring(o.position.x, o.position.z, 0.8, PULSE_SHIELD_COLOR, 0.4);
      }
    }
    if (fx.pulseDamage && this.swarm) {
      const damage = fx.pulseDamage * ARMY.starMul[s.star - 1] * this.upgrades.damageMul;
      this.splashAt(s, x, z, radius, damage, 0, 0);
      this.swarm.forEachAliveInRadius(x, z, radius, (i) => this.swarm!.chill(i, now + PULSE_SLOW));
      this.opts.effects?.blast(x, z, radius, RUNE_COLOR, 0.3);
    }
  }

  /**
   * Heal whoever in range (and not yet healed this cast) is missing the largest share of HP, hero
   * included. ★3 priests also shield whoever they heal.
   */
  private healMostHurt(s: Soldier, amount: number, hero: Hero): boolean {
    amount *= this.heroGuard?.healMul ?? 1;
    const range = this.supportRange(s, s.def.range);
    let worst = 0.999;
    let pick: Soldier | Hero | undefined;
    const heroD = Math.hypot(hero.position.x - s.position.x, hero.position.z - s.position.z);
    if (hero.alive && !this.healedHero && heroD <= range && hero.hp / hero.maxHp < worst) {
      worst = hero.hp / hero.maxHp;
      pick = hero;
    }
    for (const o of this.soldiers) {
      if (!o.alive || this.healed.has(o)) continue;
      const d = Math.hypot(o.position.x - s.position.x, o.position.z - s.position.z);
      if (d <= range && o.hp / o.maxHp < worst) {
        worst = o.hp / o.maxHp;
        pick = o;
      }
    }
    if (!pick) return false;
    const shield = amount * (s.fx.healShield ?? 0);
    if (pick === hero) {
      this.healedHero = true;
      hero.heal(amount * ARMY.heroHealShare);
      if (shield > 0) hero.addShield(shield * ARMY.heroHealShare);
    } else {
      const o = pick as Soldier;
      this.healed.add(o);
      o.hp = Math.min(o.maxHp, o.hp + amount);
      if (shield > 0) o.addShield(shield);
    }
    if (shield > 0) this.opts.effects?.ring(pick.position.x, pick.position.z, 0.9, PULSE_SHIELD_COLOR, 0.4);
    this.opts.cues?.emit("heal", pick.position.x, pick.position.z, 0, amount);
    return true;
  }

  /**
   * Druid's bloom: everyone in range (hero included) regains `amount`. ★2 also tangles the enemies
   * in it; ★3 hurries the fallen soldiers in it back to their feet.
   */
  private healAround(s: Soldier, amount: number, hero: Hero, now: number): void {
    amount *= this.heroGuard?.healMul ?? 1;
    const range = this.supportRange(s, s.def.range);
    const x = s.position.x;
    const z = s.position.z;
    const near = (px: number, pz: number) => Math.hypot(px - x, pz - z) <= range;
    if (hero.alive && near(hero.position.x, hero.position.z)) hero.heal(amount * ARMY.heroHealShare);
    const sooner = s.fx.bloomRespawn ?? 0;
    for (const o of this.soldiers) {
      if (!near(o.position.x, o.position.z)) continue;
      if (o.alive) o.hp = Math.min(o.maxHp, o.hp + amount);
      else if (sooner > 0) o.respawnAt = Math.max(now, o.respawnAt - sooner);
    }
    const slow = s.fx.bloomSlow;
    if (slow && this.swarm) {
      this.swarm.forEachAliveInRadius(x, z, range, (i) => this.swarm!.chill(i, now + slow));
    }
    this.opts.cues?.emit("bloom", x, z, range);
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
    this.opts.cues?.emit("lastStand", pick.position.x, pick.position.z);
    return true;
  }

  /** A kill by soldier `s`; (x, z) is where the enemy fell. */
  private credit(s: Soldier, x: number, z: number): void {
    this.kills++;
    if (this.tier.demon >= 2 && s.def.faction === "demon" && !this.bursting && this.bursts < MAX_BURSTS) {
      const b = this.bursts++;
      this.bx[b] = x;
      this.bz[b] = z;
      this.bDamage[b] = s.damage * SYNERGY.demonBurstDamage;
      this.bOwner[b] = s;
    }
    const heal = s.fx.killHeal;
    if (heal && s.alive) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * heal);
    if (this.tier.horde >= 2 && s.def.faction === "horde" && this.rng() < SYNERGY.hordeBerserkChance) {
      s.berserkUntil = this.now + SYNERGY.hordeBerserkTime;
      this.opts.effects?.ring(s.position.x, s.position.z, 1.0, BERSERK_COLOR, 0.35);
    }
  }

  /** Demon hellfire: the kills queued this frame burst, hurting the enemies around them. */
  private updateBursts(): void {
    this.bursting = true;
    for (let b = 0; b < this.bursts; b++) {
      const s = this.bOwner[b]!;
      const x = this.bx[b];
      const z = this.bz[b];
      this.lifesteal(s, this.splashAt(s, x, z, SYNERGY.demonBurstRadius, this.bDamage[b], 0, 0));
      this.opts.cues?.emit("hellfire", x, z, SYNERGY.demonBurstRadius);
      this.bOwner[b] = null;
    }
    this.bursts = 0;
    this.bursting = false;
  }

  /**
   * The heavenly smite (four of the host): every few seconds light falls on an enemy near the hero,
   * an elite or boss first, for a multiple of the strongest heavenly soldier's damage around it.
   */
  private updateSmite(dt: number, swarm: EnemySwarm, hero: Hero): void {
    if (this.tier.heaven < 2 || !hero.alive) {
      this.smiteTimer = 0;
      return;
    }
    this.smiteTimer += dt;
    if (this.smiteTimer < SYNERGY.heavenSmiteEvery) return;
    let by: Soldier | undefined;
    for (const s of this.soldiers)
      if (s.alive && s.def.faction === "heaven" && (!by || s.damage > by.damage)) by = s;
    if (!by || by.damage <= 0) return;
    const hx = hero.position.x;
    const hz = hero.position.z;
    const reach = SYNERGY.heavenSmiteReach;
    let pick = -1;
    let best = Infinity;
    swarm.forEachAliveInRadius(hx, hz, reach, (i) => {
      // Elites and bosses count as nearer, so the light seeks them out.
      const d = Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz) - (swarm.common(i) ? 0 : reach);
      if (d < best) {
        best = d;
        pick = i;
      }
    });
    if (pick < 0) return;
    this.smiteTimer = 0;
    const x = swarm.x[pick];
    const z = swarm.z[pick];
    const radius = SYNERGY.heavenSmiteRadius;
    this.splashAt(by, x, z, radius, by.damage * SYNERGY.heavenSmiteDamage * this.factionDamage(), 0, 0);
    this.opts.cues?.emit("smite", x, z, radius);
  }

  /** Damage multiplier from faction synergies on every soldier's attacks. */
  private factionDamage(): number {
    let mul = this.tier.demon >= 1 ? SYNERGY.demonDamage : 1;
    if (this.pact) mul *= SYNERGY.demonPactDamage;
    return mul;
  }

  private attackSpeed(s: Soldier, now: number): number {
    let mul = FORMATIONS[this.formation].attackSpeedMul;
    if (this.pact) mul *= SYNERGY.demonPactSpeed;
    if (this.tier.horde >= 1) mul *= SYNERGY.hordeAttackSpeed;
    if (now < s.berserkUntil) mul *= SYNERGY.hordeBerserkSpeed;
    if (s.def.class === "marksman" && this.classAt(s, 1)) mul *= SYNERGY.marksmanAttackSpeed;
    if (this.bannered(s)) mul *= this.heroBanner!.attackSpeedMul;
    if (this.warBanners?.guards(s.position.x, s.position.z)) mul *= this.warBanners.def!.guardSpeed;
    if (this.warmth) mul *= this.warmth.hasteAt(s.position.x, s.position.z);
    mul *= this.upgrades.attackSpeedMul ?? 1;
    if (now < this.hornUntil) mul *= AWAKEN.warhorn.attackSpeedMul;
    if (now < this.chargeUntil) mul *= this.chargeMul;
    if (now < this.songUntil) mul *= this.songMul;
    if (now < s.tuneUntil) mul *= s.tune;
    if (s.way?.haste) mul *= s.way.haste(s);
    mul *= this.fury;
    return mul * this.auraBonus(s, "attackSpeed");
  }

  /**
   * The best aura of one kind reaching soldier `s` (auras of a kind do not stack): an attack-speed
   * multiplier (drums, +0.1 per extra star), a damage multiplier (★2 drums) or a damage-taken share
   * (runes, −0.05 per extra star).
   */
  private auraBonus(s: Soldier, kind: "attackSpeed" | "damageTaken" | "damage"): number {
    let best = 1;
    for (const d of this.soldiers) {
      const value = kind === "damage" ? d.fx.auraDamage : d.def.aura?.[kind];
      if (value === undefined || !d.alive || d === s) continue;
      const radius = this.supportRange(d, d.def.aura!.radius);
      if (Math.hypot(d.position.x - s.position.x, d.position.z - s.position.z) > radius) continue;
      if (kind === "attackSpeed") best = Math.max(best, value + 0.1 * (d.star - 1));
      else if (kind === "damage") best = Math.max(best, value);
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
    this.opts.cues?.emit("shieldUp", hero.position.x, hero.position.z);
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      s.addShield(s.maxHp * SYNERGY.kingdomShield);
      if (!this.within) this.opts.effects?.ring(s.position.x, s.position.z, 0.8, SHIELD_COLOR, 0.5);
    }
  }

  /**
   * Fallen soldiers: back at once if the hero walks over the banner, otherwise they rise again by the
   * hero when their respawn time is up, weaker still.
   */
  private updateBanners(now: number, hero: Hero): void {
    if (this.stations) return;
    for (const s of this.soldiers) {
      if (!s.fallen) continue;
      const d = Math.hypot(s.position.x - hero.position.x, s.position.z - hero.position.z);
      if (d <= ARMY.bannerPickupRadius && now - s.fallenAt >= ARMY.bannerArmDelay) {
        s.revive(ARMY.reviveHp);
        if (this.upgrades.medic) s.guardUntil = now + AWAKEN.medic.guardFor;
        this.opts.cues?.emit("soldierRevive", s.position.x, s.position.z);
      } else if (!this.mortal && now >= s.respawnAt) {
        const a = this.rng() * Math.PI * 2;
        s.position.set(hero.position.x + Math.cos(a) * 1.5, 0, hero.position.z + Math.sin(a) * 1.5);
        s.revive(ARMY.respawnHp);
        if (this.upgrades.medic) s.guardUntil = now + AWAKEN.medic.guardFor;
        this.opts.cues?.emit("soldierRevive", s.position.x, s.position.z);
      }
    }
  }

  /** Melee soldiers take the inner slots, ranged ones the outer. Those who roam wait outside the ranks. */
  private layoutSlots(): void {
    const { slots } = this;
    let n = 0;
    if (this.stations) {
      for (const s of this.soldiers) {
        const spot = this.stations.get(s.uid) ?? s.position;
        slots[n * 2] = spot.x - this.heroX;
        slots[n * 2 + 1] = spot.z - this.heroZ;
        s.slot = n++;
      }
      return;
    }
    for (const s of this.soldiers) if (s.alive && s.def.role === "melee" && !s.def.roams) s.slot = n++;
    for (const s of this.soldiers) if (s.alive && s.def.role !== "melee") s.slot = n++;
    formationSlots(n, this.formation, slots, this.room);
    if (this.wedge) wedgeSlots(n, this.wedge, slots);
    const f = FORMATIONS[this.formation];
    const edge = Math.max(f.ringRadius, this.room) + (n > RING_SLOTS ? f.ringStep : 0) + STAG.apart * 2;
    for (const s of this.soldiers) {
      if (!s.alive || !s.def.roams) continue;
      const a = s.uid * 2.4;
      slots[n * 2] = Math.cos(a) * edge;
      slots[n * 2 + 1] = Math.sin(a) * edge;
      s.slot = n++;
    }
  }

  private writeBlockers(): void {
    const b = this.blockers;
    const giant = this.within;
    let k = 0;
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      if (s.apart) {
        s.stood.copy(s.position);
        continue;
      }
      const body = b.bodies[k];
      carryTo(body, s.position.x, s.position.z, s.stood.x, s.stood.z);
      body.radius = giant?.radius ?? ARMY.radius;
      body.weight = giant ? 2 : 1;
      this.blockerOwner[k] = s;
      k++;
      if (giant) break;
    }
    // The giant is one body, and in nobody's way while it is in the air.
    b.count = giant && giant.lift > 0 ? 0 : k;
    const { comrade, comradeStood } = this;
    this.comradeAt = -1;
    if (!comrade?.stands || comrade.lift > 0) return;
    const body = b.bodies[b.count];
    carryTo(body, comrade.x, comrade.z, comradeStood.x, comradeStood.z);
    body.radius = comrade.radius;
    body.weight = 1;
    this.comradeAt = b.count++;
  }
}

/** Highest tier `count` soldiers reach in synergy `id` (1-based, 0 = none). */
export function tierFor(id: SynergyId, count: number): number {
  let tier = 0;
  for (const t of synergyDef(id).tiers) if (count >= t.count) tier++;
  return tier;
}
