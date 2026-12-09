import type { UnitId } from "./units";

/**
 * Enemy types of every stage (the Undead of the graveyard, the Demons of the abyss, the Lizardfolk
 * of the swamp, the Heavenly host of the gate). Numbers a designer tunes live here; behaviour code reads
 * them. HP is a multiplier on the stage's base HP curve (balance.ts `enemyHpAt`), so every type
 * grows tougher over the run at the same rate. Units: metres, seconds, hit points.
 */

/**
 * - chase: walk at the hero.
 * - shooter: stop at range, aim (a warning line), then fire a projectile at where the hero was.
 * - charger: walk, then wind up (a warning line) and dash in a straight line.
 * - lancer: walk; up close, plant its feet and thrust along a short telegraphed line.
 * - summoner: keep its distance and periodically raise nearby corpses.
 * - scripted: moved by a boss controller (game/bosses), not by the swarm.
 */
export type EnemyBehavior = "chase" | "shooter" | "charger" | "lancer" | "summoner" | "scripted";

/** Fire on the ground (burning ground, see Hazards.fire). */
export interface GroundFire {
  radius: number;
  seconds: number;
  /** Stacks per second it adds to a hero standing in it. */
  burn: number;
  color: number;
}

export interface EnemyDef {
  name: string;
  unit: UnitId;
  /** "vat": drawn instanced with the crowd. "skinned": a single animated model (elites, bosses). */
  render: "vat" | "skinned";
  behavior: EnemyBehavior;
  hpMul: number;
  speedMin: number;
  speedMax: number;
  radius: number;
  /** Model scale on top of a small random variation. */
  scale: number;
  contactDamage: number;
  /** Experience its gem is worth. */
  xp: number;
  /** Clip speed at which the walk animation's stride matches 1 m/s of movement. */
  clipSpeed: number;
  /** Elites glow, are drawn with a warning ring and drop a chest. */
  elite?: boolean;
  /** Bosses get the big health bar (and the stage's script drives them). */
  boss?: boolean;
  /** Multiplies knock-back from hits (default 1; heavy units shrug it off). */
  knockback?: number;
  /** The clip a skinned elite or boss plays when casting, if not the pack's "Cast1". */
  castClip?: string;

  // shooter
  range?: number;
  /** Seconds between shots (the warning is the last `windup` of it). */
  cooldown?: number;
  windup?: number;
  shotSpeed?: number;
  shotDamage?: number;
  /** Shoot a fan of `count` shots spread over `spread` radians instead of one. */
  fan?: { count: number; spread: number };

  // charger
  dashSpeed?: number;
  dashRange?: number;
  /** Charges only start when the hero is closer than this. */
  dashTrigger?: number;
  /** Area hit where the dash ends (0 = none). */
  slamRadius?: number;
  slamDamage?: number;
  /** Where the dash's slam lands, the ground burns on. */
  slamFire?: GroundFire;
  /** The dash leaves burning ground along its path for `seconds`. */
  trail?: { seconds: number; width: number; burn: number };

  // lancer (also uses windup and cooldown)
  /** Thrusts once the hero is closer than this. */
  thrustTrigger?: number;
  thrustLength?: number;
  /** Half-width of the thrust's line. */
  thrustWidth?: number;
  thrustDamage?: number;

  // summoner
  castEvery?: number;
  raiseRadius?: number;
  raiseCount?: number;
  /** The enemy id it raises from bare ground when there are too few corpses (default skeleton). */
  summons?: string;
  /** With each cast it also marks a circle under the hero that bursts into fire `warn` seconds later. */
  hex?: { radius: number; warn: number; damage: number; burn: number };

  /** Leaves a slowing fog where it dies. */
  deathFog?: { radius: number; seconds: number; slow: number; color: number };
  /** Leaves burning ground where it dies. */
  deathFire?: GroundFire;
  /** Burn stacks it adds to the hero when its body hits (contact damage that lands). */
  burnOnContact?: number;
  /**
   * Every `every` seconds, once the hero is within `trigger`, it stops and pulses fire around itself
   * after a `windup`-second warning: a circle of `radius` hitting for `damage` and `burn` stacks.
   */
  pulse?: { every: number; trigger: number; windup: number; radius: number; damage: number; burn: number };
  /**
   * Its attack leaves a poison pool where it lands, for `seconds`: a shooter's shot, a charger's
   * slam (where the dash ends), a summoner's hex.
   */
  pool?: { radius: number; seconds: number };
  /** Unseen (model and shadow) while farther than this from the hero; still hittable. */
  stealth?: number;
  /**
   * Summoner: each cast also wards the enemies within its `raiseRadius` with a shield of this share
   * of their max HP (see BALANCE.ward).
   */
  ward?: number;
  /**
   * Every `every` seconds, once the hero is within `trigger`, it stops to sound a rally: the enemies
   * within `radius` that have not heard one yet walk `haste` times as fast from then on.
   */
  rally?: { every: number; trigger: number; radius: number; haste: number };
}

/** Colour of enemy fire on the ground (the hostile edge is drawn around it anyway). */
export const FIRE_COLOR = 0xff5a1a;

export const ENEMIES = {
  skeleton: {
    name: "骷髏戰士",
    unit: "skeleton-warrior",
    render: "vat",
    behavior: "chase",
    hpMul: 1,
    speedMin: 1.4,
    speedMax: 2.4,
    radius: 0.42,
    scale: 1,
    contactDamage: 4,
    xp: 1,
    clipSpeed: 1.8,
  },
  gravedigger: {
    name: "掘墓人",
    unit: "gravedigger",
    render: "vat",
    behavior: "chase",
    hpMul: 0.7,
    speedMin: 1.0,
    speedMax: 1.4,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 1,
    clipSpeed: 1.2,
  },
  boneArcher: {
    name: "骨弓手",
    unit: "bone-archer",
    render: "vat",
    behavior: "shooter",
    hpMul: 0.8,
    speedMin: 1.5,
    speedMax: 1.9,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.8,
    range: 7.5,
    cooldown: 4.5,
    windup: 0.8,
    shotSpeed: 10,
    shotDamage: 6,
  },
  mourner: {
    name: "哀悼者",
    unit: "mourner",
    render: "vat",
    behavior: "chase",
    hpMul: 1.4,
    speedMin: 1.2,
    speedMax: 1.6,
    radius: 0.42,
    scale: 1,
    contactDamage: 4,
    xp: 2,
    clipSpeed: 1.2,
    deathFog: { radius: 2.2, seconds: 4, slow: 0.55, color: 0x8a7ab8 },
  },
  boneRider: {
    name: "骨騎兵",
    unit: "bone-rider",
    render: "vat",
    behavior: "charger",
    knockback: 0.4,
    hpMul: 1.8,
    speedMin: 2.0,
    speedMax: 2.4,
    radius: 0.6,
    scale: 1,
    contactDamage: 6,
    xp: 3,
    clipSpeed: 2.2,
    windup: 0.9,
    cooldown: 5,
    dashSpeed: 11,
    dashRange: 10,
    dashTrigger: 9,
  },
  boneGolem: {
    name: "骨魔像",
    unit: "bone-golem",
    render: "skinned",
    behavior: "charger",
    knockback: 0.1,
    elite: true,
    hpMul: 45,
    speedMin: 1.3,
    speedMax: 1.3,
    radius: 0.95,
    scale: 1,
    contactDamage: 12,
    xp: 25,
    clipSpeed: 1.2,
    windup: 1.3,
    cooldown: 6,
    dashSpeed: 8,
    dashRange: 8,
    dashTrigger: 8,
    slamRadius: 2.6,
    slamDamage: 20,
  },
  necromancer: {
    name: "死靈法師",
    unit: "necromancer",
    render: "skinned",
    behavior: "summoner",
    knockback: 0.3,
    elite: true,
    hpMul: 30,
    speedMin: 1.7,
    speedMax: 1.7,
    radius: 0.5,
    scale: 1,
    contactDamage: 4,
    xp: 25,
    clipSpeed: 1.6,
    castEvery: 6,
    raiseRadius: 7,
    raiseCount: 6,
  },
  deathKnight: {
    name: "死亡騎士",
    unit: "death-knight",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 160,
    speedMin: 2.2,
    speedMax: 2.2,
    radius: 0.8,
    scale: 1.25,
    contactDamage: 10,
    xp: 60,
    clipSpeed: 1.6,
  },
  lichKing: {
    name: "巫妖王",
    unit: "lich-king",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 220,
    speedMin: 1.6,
    speedMax: 1.6,
    radius: 0.9,
    scale: 1.45,
    contactDamage: 12,
    xp: 0,
    clipSpeed: 1.4,
  },
  // The abyss (demons).
  imp: {
    name: "添火小鬼",
    unit: "imp-stoker",
    render: "vat",
    behavior: "chase",
    hpMul: 0.55,
    speedMin: 2.2,
    speedMax: 3.0,
    radius: 0.38,
    scale: 1,
    contactDamage: 3,
    xp: 1,
    clipSpeed: 1.8,
    burnOnContact: 1,
  },
  legionary: {
    name: "惡魔軍團兵",
    unit: "demon-legionary",
    render: "vat",
    behavior: "lancer",
    hpMul: 1.2,
    speedMin: 1.5,
    speedMax: 2.3,
    radius: 0.45,
    scale: 1,
    contactDamage: 4,
    xp: 1,
    clipSpeed: 1.8,
    thrustTrigger: 2.4,
    windup: 0.8,
    cooldown: 6,
    thrustLength: 3,
    thrustWidth: 0.45,
    thrustDamage: 3,
  },
  spineHurler: {
    name: "棘刺投手",
    unit: "spine-hurler",
    render: "vat",
    behavior: "shooter",
    hpMul: 0.9,
    speedMin: 1.5,
    speedMax: 1.9,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.8,
    range: 8,
    cooldown: 5,
    windup: 0.75,
    shotSpeed: 11,
    shotDamage: 3,
    fan: { count: 3, spread: 0.52 },
  },
  censerBearer: {
    name: "提爐者",
    unit: "censer-bearer",
    render: "vat",
    behavior: "chase",
    hpMul: 1.5,
    speedMin: 1.2,
    speedMax: 1.6,
    radius: 0.42,
    scale: 1,
    contactDamage: 4,
    xp: 2,
    clipSpeed: 1.2,
    pulse: { every: 7, trigger: 3.2, windup: 0.9, radius: 2.2, damage: 2, burn: 1 },
    deathFire: { radius: 1.6, seconds: 2.5, burn: 1, color: 0xff5a1a },
  },
  nightmareRider: {
    name: "夢魘騎士",
    unit: "nightmare-rider",
    render: "vat",
    behavior: "charger",
    knockback: 0.4,
    hpMul: 2,
    speedMin: 2.1,
    speedMax: 2.5,
    radius: 0.6,
    scale: 1,
    contactDamage: 7,
    xp: 3,
    clipSpeed: 2.2,
    windup: 0.85,
    cooldown: 4.6,
    dashSpeed: 12,
    dashRange: 11,
    dashTrigger: 9.5,
    trail: { seconds: 3, width: 0.55, burn: 1 },
  },
  magmaColossus: {
    name: "熔岩巨像",
    unit: "magma-colossus",
    render: "skinned",
    behavior: "charger",
    knockback: 0.1,
    elite: true,
    hpMul: 50,
    speedMin: 1.3,
    speedMax: 1.3,
    radius: 0.95,
    scale: 1,
    contactDamage: 13,
    xp: 25,
    clipSpeed: 1.2,
    windup: 1.3,
    cooldown: 5.5,
    dashSpeed: 8,
    dashRange: 8,
    dashTrigger: 8,
    slamRadius: 3,
    slamDamage: 22,
    slamFire: { radius: 2.4, seconds: 3, burn: 1, color: 0xff5a1a },
  },
  cultistSummoner: {
    name: "邪教召喚師",
    unit: "cultist-summoner",
    render: "skinned",
    behavior: "summoner",
    knockback: 0.3,
    elite: true,
    hpMul: 32,
    speedMin: 1.7,
    speedMax: 1.7,
    radius: 0.5,
    scale: 1,
    contactDamage: 4,
    xp: 25,
    clipSpeed: 1.6,
    castEvery: 6,
    raiseRadius: 7,
    raiseCount: 6,
    summons: "imp",
    hex: { radius: 1.8, warn: 1.5, damage: 6, burn: 1 },
  },
  abyssExecutioner: {
    name: "深淵處刑者",
    unit: "abyss-executioner",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 170,
    speedMin: 2.3,
    speedMax: 2.3,
    radius: 0.85,
    scale: 1.25,
    contactDamage: 11,
    xp: 60,
    clipSpeed: 1.6,
    castClip: "Execute",
  },
  ashDuke: {
    name: "灰燼公爵",
    unit: "ash-duke",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 240,
    speedMin: 1.7,
    speedMax: 1.7,
    radius: 0.9,
    scale: 1.45,
    contactDamage: 12,
    xp: 0,
    clipSpeed: 1.4,
    castClip: "Command",
  },
  reedGatherer: {
    name: "蘆葦採集者",
    unit: "reed-gatherer",
    render: "vat",
    behavior: "chase",
    hpMul: 0.6,
    speedMin: 2.2,
    speedMax: 3.0,
    radius: 0.38,
    scale: 1,
    contactDamage: 3,
    xp: 1,
    clipSpeed: 1.8,
  },
  scaleWarrior: {
    name: "鱗甲戰士",
    unit: "scale-warrior",
    render: "vat",
    behavior: "chase",
    hpMul: 1.3,
    speedMin: 1.4,
    speedMax: 2.2,
    radius: 0.45,
    scale: 1,
    contactDamage: 4,
    xp: 1,
    clipSpeed: 1.6,
  },
  dartThrower: {
    name: "飛鏢手",
    unit: "dart-thrower",
    render: "vat",
    behavior: "shooter",
    hpMul: 0.9,
    speedMin: 1.5,
    speedMax: 1.9,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.8,
    range: 8,
    cooldown: 5,
    windup: 0.75,
    shotSpeed: 11,
    shotDamage: 3,
    fan: { count: 3, spread: 0.52 },
  },
  blowgunHunter: {
    name: "吹箭獵手",
    unit: "blowgun-hunter",
    render: "vat",
    behavior: "shooter",
    hpMul: 0.8,
    speedMin: 1.4,
    speedMax: 1.8,
    radius: 0.42,
    scale: 1,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.8,
    range: 11,
    cooldown: 6,
    windup: 1,
    shotSpeed: 16,
    shotDamage: 3,
    pool: { radius: 1.3, seconds: 5 },
  },
  chameleonShaman: {
    name: "變色龍薩滿",
    unit: "chameleon-shaman",
    render: "vat",
    behavior: "chase",
    hpMul: 1.5,
    speedMin: 1.6,
    speedMax: 2.0,
    radius: 0.42,
    scale: 1,
    contactDamage: 4,
    xp: 2,
    clipSpeed: 1.6,
    stealth: 5,
  },
  runnerRider: {
    name: "迅蜥騎手",
    unit: "runner-rider",
    render: "vat",
    behavior: "charger",
    knockback: 0.4,
    hpMul: 2,
    speedMin: 2.2,
    speedMax: 2.6,
    radius: 0.6,
    scale: 1,
    contactDamage: 6,
    xp: 3,
    clipSpeed: 2.2,
    windup: 0.9,
    cooldown: 4.5,
    dashSpeed: 12,
    dashRange: 11,
    dashTrigger: 9.5,
  },
  swampBulwark: {
    name: "沼澤壁壘",
    unit: "swamp-bulwark",
    render: "skinned",
    behavior: "charger",
    knockback: 0,
    elite: true,
    hpMul: 55,
    speedMin: 1.2,
    speedMax: 1.2,
    // Not wider than the widest earlier enemy: the swarm sizes its grid cells by it, and a
    // wider one would reorder every stage's crowd (and change their simulations).
    radius: 0.95,
    scale: 1,
    contactDamage: 14,
    xp: 25,
    clipSpeed: 1.1,
    castClip: "Slam",
    windup: 1.3,
    cooldown: 5.5,
    dashSpeed: 7,
    dashRange: 7,
    dashTrigger: 7,
    slamRadius: 3.2,
    slamDamage: 20,
    pool: { radius: 2.8, seconds: 6 },
  },
  totemKeeper: {
    name: "圖騰守護者",
    unit: "totem-keeper",
    render: "skinned",
    behavior: "summoner",
    knockback: 0.3,
    elite: true,
    hpMul: 34,
    speedMin: 1.6,
    speedMax: 1.6,
    radius: 0.5,
    scale: 1,
    contactDamage: 4,
    xp: 25,
    clipSpeed: 1.6,
    castEvery: 6,
    raiseRadius: 7,
    raiseCount: 6,
    summons: "reedGatherer",
    hex: { radius: 1.8, warn: 1.5, damage: 7, burn: 0 },
    pool: { radius: 1.8, seconds: 5 },
  },
  featheredChief: {
    name: "羽冠酋長",
    unit: "feathered-chief",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 180,
    speedMin: 2.3,
    speedMax: 2.3,
    radius: 0.85,
    scale: 1.25,
    contactDamage: 11,
    xp: 60,
    clipSpeed: 1.6,
    castClip: "Command",
  },
  sunPriestess: {
    name: "太陽女祭司",
    unit: "sun-priestess",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 250,
    speedMin: 1.6,
    speedMax: 1.6,
    radius: 0.9,
    scale: 1.4,
    contactDamage: 12,
    xp: 0,
    clipSpeed: 1.4,
  },
  angelApprentice: {
    name: "天使學徒",
    unit: "angel-apprentice",
    render: "vat",
    behavior: "chase",
    hpMul: 0.6,
    speedMin: 2.3,
    speedMax: 3.1,
    radius: 0.38,
    scale: 1,
    contactDamage: 3,
    xp: 1,
    clipSpeed: 1.8,
  },
  gateWarden: {
    name: "守門衛士",
    unit: "gate-warden",
    render: "vat",
    behavior: "lancer",
    knockback: 0.6,
    hpMul: 1.3,
    speedMin: 1.4,
    speedMax: 2.1,
    radius: 0.48,
    scale: 0.9,
    contactDamage: 4,
    xp: 1,
    clipSpeed: 1.6,
    thrustTrigger: 2.4,
    windup: 0.8,
    cooldown: 6,
    thrustLength: 3,
    thrustWidth: 0.5,
    thrustDamage: 4,
  },
  ringThrower: {
    name: "光環投手",
    unit: "ring-thrower",
    render: "vat",
    behavior: "shooter",
    hpMul: 0.9,
    speedMin: 1.5,
    speedMax: 1.9,
    radius: 0.42,
    scale: 0.9,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.8,
    range: 7,
    cooldown: 6,
    windup: 0.9,
    shotSpeed: 8,
    shotDamage: 4,
    // A ring of blades, one aimed at the hero: step through a gap.
    fan: { count: 7, spread: (Math.PI * 2 * 6) / 7 },
  },
  heraldTrumpeter: {
    name: "號角使者",
    unit: "herald-trumpeter",
    render: "vat",
    behavior: "chase",
    hpMul: 1.3,
    speedMin: 1.5,
    speedMax: 1.9,
    radius: 0.45,
    scale: 0.9,
    contactDamage: 4,
    xp: 2,
    clipSpeed: 1.6,
    rally: { every: 8, trigger: 11, radius: 6, haste: 1.3 },
  },
  scaleOracle: {
    name: "天秤神諭",
    unit: "scale-oracle",
    render: "vat",
    behavior: "summoner",
    hpMul: 1.2,
    speedMin: 1.5,
    speedMax: 1.8,
    radius: 0.45,
    scale: 0.9,
    contactDamage: 3,
    xp: 2,
    clipSpeed: 1.6,
    castEvery: 7,
    raiseRadius: 3,
    raiseCount: 0,
    hex: { radius: 1.7, warn: 1.4, damage: 8, burn: 0 },
  },
  pegasusKnight: {
    name: "天馬騎士",
    unit: "pegasus-knight",
    render: "vat",
    behavior: "charger",
    knockback: 0.4,
    hpMul: 2,
    speedMin: 2.3,
    speedMax: 2.7,
    radius: 0.6,
    scale: 0.8,
    contactDamage: 6,
    xp: 3,
    clipSpeed: 2.2,
    windup: 0.9,
    cooldown: 4.5,
    dashSpeed: 13,
    dashRange: 11,
    dashTrigger: 9.5,
  },
  marbleColossus: {
    name: "大理石巨像",
    unit: "marble-colossus",
    render: "skinned",
    behavior: "charger",
    knockback: 0,
    elite: true,
    hpMul: 60,
    speedMin: 1.2,
    speedMax: 1.2,
    // Not wider than the widest earlier enemy (the swarm's grid cells are sized by it).
    radius: 0.95,
    scale: 1,
    contactDamage: 14,
    xp: 25,
    clipSpeed: 1.1,
    castClip: "Slam",
    windup: 1.3,
    cooldown: 5.5,
    dashSpeed: 7,
    dashRange: 7,
    dashTrigger: 7,
    slamRadius: 3.4,
    slamDamage: 22,
  },
  lightbearer: {
    name: "聖光使者",
    unit: "lightbearer",
    render: "skinned",
    behavior: "summoner",
    knockback: 0.3,
    elite: true,
    hpMul: 34,
    speedMin: 1.6,
    speedMax: 1.6,
    radius: 0.5,
    scale: 1,
    contactDamage: 4,
    xp: 25,
    clipSpeed: 1.6,
    castEvery: 8,
    raiseRadius: 7,
    raiseCount: 3,
    summons: "angelApprentice",
    ward: 0.25,
  },
  avenger: {
    name: "復仇者",
    unit: "avenger",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    hpMul: 190,
    speedMin: 2.4,
    speedMax: 2.4,
    radius: 0.85,
    scale: 1.2,
    contactDamage: 12,
    xp: 60,
    clipSpeed: 1.6,
    castClip: "Whirl",
  },
  archangel: {
    name: "大天使",
    unit: "archangel",
    render: "skinned",
    behavior: "scripted",
    knockback: 0,
    elite: true,
    boss: true,
    // With her revival (half her HP again) she holds about 255: a little less than the 270 she had
    // before she rose again, since her ultimate and auras make the fight longer (decision 43).
    hpMul: 170,
    // Quicker than the earlier stages' casters: she comes to the hero through her own host.
    speedMin: 2.2,
    speedMax: 2.2,
    radius: 0.9,
    scale: 1.35,
    contactDamage: 13,
    xp: 0,
    clipSpeed: 1.4,
    castClip: "Command",
  },
} as const satisfies Record<string, EnemyDef>;

export type EnemyId = keyof typeof ENEMIES;
/** Order matters: an enemy's swarm kind is its index here, and kind 0 (skeleton) is the default. */
export const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];
export const ENEMY_INDEX = Object.fromEntries(ENEMY_IDS.map((id, i) => [id, i])) as Record<EnemyId, number>;

/** Clips every enemy model needs (the pack provides them for all undead and demon units). */
export const ENEMY_CLIPS = {
  walk: "Walk",
  run: "Run",
  attack: "Attack1",
  cast: "Cast1",
  death: "Death1",
} as const;
