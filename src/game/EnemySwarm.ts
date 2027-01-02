import * as THREE from "three";
import {
  VAT_ANIM_ATTRIBUTE,
  VAT_FX_ATTRIBUTE,
  createVatMaterial,
  type VatClip,
  type VatData,
} from "../render/vat";
import { BALANCE } from "../content/balance";
import { REQUIEM } from "../content/schools";
import { defaultRng, type Rng } from "../util/rng";
import { uploadUsed } from "../util/upload";
import { turnToward, yawToward } from "./angles";
import { SpatialHash } from "./SpatialHash";
import { carryTo, makeWay, newBody, type Body, type Stand } from "./squeeze";
import type { MeterKind } from "./DamageMeter";

/** One enemy type as the swarm sees it (built from content/enemies.ts by game/enemies/kinds.ts). */
export interface EnemyKind {
  name: string;
  /**
   * Baked clips to draw it with the crowd; null for types drawn elsewhere (elites, bosses), or not
   * loaded yet (see `dress`).
   */
  vat: VatData | null;
  radius: number;
  speedMin: number;
  speedMax: number;
  scale: number;
  /** Clip speed at which the walk animation's stride matches 1 m/s of movement. */
  clipSpeed: number;
  contactDamage: number;
  /** Burn stacks its body adds to the hero (0 or absent: none). */
  contactBurn?: number;
  /** Multiplies knock-back (0 = immovable). */
  knockback: number;
  /** A boss: a shove that cannot move it slows it instead (see `STAGGER_SLOW`). */
  staggers?: boolean;
  /** Its corpse can be raised by a necromancer. */
  raisable: boolean;
  /** Unseen while alive and farther than this from the hero (0 or absent: always seen). */
  stealth?: number;
  /** Somebody else moves it, and nothing bumps into it. */
  bodiless?: boolean;
}

export interface SwarmOptions {
  capacity: number;
  spawnRadiusMin: number;
  spawnRadiusMax: number;
  despawnRadius: number;
  /** Team colour of the crowd's trim (degrees); see render/teamColor.ts. */
  teamHue: number;
  /** Baked clip names; attack and cast fall back to walk when a unit lacks them. */
  walkClip: string;
  attackClip: string;
  castClip: string;
  deathClip: string;
  deathClipSpeed: number;
  /** Seconds a corpse stays (the death clip plays, then it sinks away). */
  corpseTime: number;
  /** Speed (m/s) added away from the attacker on every hit. */
  knockback: number;
  flashTime: number;
  rng?: Rng;
}

/**
 * Other bodies the swarm cannot walk through (the hero's soldiers). The swarm keeps enemies out of
 * each circle (see game/squeeze) and counts, per blocker, the living enemies touching it.
 */
export interface Blockers {
  count: number;
  bodies: Body[];
  /** Written by `update`: enemies within contact reach of each blocker. */
  touching: Uint16Array;
  /** Written by `update`: summed contact damage of those enemies. */
  pressure: Float32Array;
}

/** Which way a chasing enemy goes: a direction as long as the share of its speed it walks at. */
export interface Heading {
  x: number;
  z: number;
}

/** Animation slots every kind has (missing clips fall back to walk). */
export const ANIM = { walk: 0, attack: 1, cast: 2, death: 3 } as const;
export type AnimSlot = (typeof ANIM)[keyof typeof ANIM];

/**
 * How an enemy moves; behaviour code (game/enemies) switches it.
 * - chase: walk at the hero.
 * - hold: stand still facing the hero (aiming, casting, winding up).
 * - dash: run along the unit vector (goalX, goalZ) at `goalSpeed`.
 * - goal: walk to the point (goalX, goalZ) at `goalSpeed` (or its own speed when 0).
 */
export const MODE = { chase: 0, hold: 1, dash: 2, goal: 3 } as const;

const STEER_RATE = 6;
const DASH_STEER_RATE = 30;
const TURN_RATE = 10;
/** Velocity gained per metre of overlap with neighbours. */
const SEPARATION = 5;
/**
 * Share of the remaining overlap removed by moving the enemy directly each frame. Velocity alone
 * loses to a crowd all pushing toward the hero; this relaxation keeps bodies from sinking in.
 */
const RELAX = 0.5;
/** How quickly a corpse's knock-back slide stops (per second). */
const CORPSE_FRICTION = 6;
const SINK_TIME = 0.4;
const SINK_DEPTH = 1.0;
/** How high a thrown enemy flies at the top of its arc. */
const TOSS_HEIGHT = 3;
/** …when it flies this long (s); on a shorter flight it does not get so high. */
const TOSS_FULL = 0.8;
const MAX_NEAREST = 64;
/** Speed multiplier while chilled (frost weapons). */
const CHILL_SLOW = 0.5;
/**
 * Bosses do not budge, so a shove (a shield, an axe's push, 餘波, 荊棘, a soldier's blow) slows
 * them instead: to this share of their speed, for `STAGGER_TIME` after the last shove. Only shoves
 * on top of the ordinary hit reaction count, or every hit would hold a boss at a crawl.
 */
const STAGGER_SLOW = 0.7;
const STAGGER_TIME = 0.5;
/** An enemy drawn this many times its kind's size is a giant (巨人之夢), and yields this little to pushes. */
const GIANT_FROM = 1.7;
const GIANT_GIVE = 0.12;
/** Damage multiplier on an exposed enemy (soldiers' armour-breaking hits). */
export const EXPOSE_MUL = 1.25;
/**
 * What a hit is made of: blades, arrows and fists, or spells. A boss's resistance aura (the
 * Archangel's) turns away most of one kind.
 */
export type DamageType = "physical" | "magic";
/** Share of a hit that gets through a resistance against its type. */
export const RESIST_MUL = 0.25;
const RESIST_CODE: Record<DamageType, number> = { physical: 0, magic: 1 };
const ARRIVE = 0.3;

const ALIVE = 0;
const DYING = 1;

/**
 * Every enemy of a stage in one simulation. State lives in flat typed arrays (structure of arrays)
 * and nothing is allocated per frame. Types drawn with the crowd share one VAT InstancedMesh per
 * type, refilled every frame; elites and bosses are drawn by render/EnemyModels, which follows
 * them by `uid`.
 *
 * Indices `0..count-1` are instances in use, alive or dying. Removing one moves the last instance
 * into its slot, so an index is only valid until the next `update`; `uid` is stable.
 */
export class EnemySwarm {
  /** The crowd's meshes, one per VAT-drawn kind. */
  readonly group = new THREE.Group();
  readonly kinds: readonly EnemyKind[];
  /** Nobody harms anybody by touch for now (木頭人). */
  meek = false;
  /** The most burn stacks of any enemy touching the hero in the last update (0 = none). */
  contactBurn = 0;
  /** A poisoned enemy fell at (x, z): its dose per second and who applied it (the plague spreads it). */
  onVenomDeath?: (x: number, z: number, dps: number, by: number) => void;
  /** Where the hero was at the last update (stealthy enemies show only near it). */
  private heroX = 0;
  private heroZ = 0;
  /** The hero as a body in the crowd: what holds it up, as of the last step. */
  readonly hero: Body = newBody();
  /** Added to every hit's knock-back while set (餘波: the hero's weapons push harder). */
  extraKnockback = 0;
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly hp: Float32Array;
  readonly maxHp: Float32Array;
  readonly yaw: Float32Array;
  readonly scale: Float32Array;
  readonly kind: Uint8Array;
  readonly uid: Uint32Array;
  readonly mode: Uint8Array;
  /** Free timer for behaviour code (seconds). */
  readonly timer: Float32Array;
  readonly goalX: Float32Array;
  readonly goalZ: Float32Array;
  readonly goalSpeed: Float32Array;
  /** Behaviour step (each behaviour numbers its own phases). */
  readonly phase: Uint8Array;
  /** 1 while it cannot be hurt (a boss phase). */
  readonly invulnerable: Uint8Array;
  readonly anim: Uint8Array;
  readonly animT0: Float32Array;
  readonly flashUntil: Float32Array;
  private readonly vx: Float32Array;
  private readonly vz: Float32Array;
  private readonly speed: Float32Array;
  private readonly state: Uint8Array;
  private readonly corpseUntil: Float32Array;
  private readonly chillUntil: Float32Array;
  private readonly staggerUntil: Float32Array;
  /** How firmly it stands for having been pushed (0–1), as of when (see BALANCE.enemy.brace). */
  private readonly braced: Float32Array;
  private readonly bracedAt: Float32Array;
  /** How many attacks it has begun (EnemyAI takes turns by it). */
  readonly turns: Uint8Array;
  private readonly rootUntil: Float32Array;
  private readonly exposeUntil: Float32Array;
  private readonly sleepUntil: Float32Array;
  /** Poison (the lizardfolk's venom): until when, damage per second, and who applied it. */
  readonly venomUntil: Float32Array;
  readonly venomDps: Float32Array;
  readonly venomBy: Uint8Array;
  /** Ward (a holy shield): what is left of it and until when it holds. */
  readonly wardHp: Float32Array;
  readonly wardUntil: Float32Array;
  /** Heard a herald's rally already (it hastens each enemy once). */
  readonly rallied: Uint8Array;
  /** Resistance (a boss's aura): until when, and against which type (RESIST_CODE). */
  readonly resistUntil: Float32Array;
  readonly resistType: Uint8Array;
  /** A killing blow leaves it at 1 HP instead (a boss that rises again decides what happens next). */
  readonly undying: Uint8Array;
  /** Roused by a red war banner until then: it moves `rouseHaste` × and hits `rouseDamage` ×. */
  readonly rousedUntil: Float32Array;
  /** 1 for a shade of a fallen army (殘旗遺志): it fights like any other, and looks it. */
  readonly shade: Uint8Array;
  /** One of the crowd who has made a name for himself (宿敵): every rule takes him for an elite. */
  readonly named: Uint8Array;
  /** Thrown through the air (by the ogre): until when, for how long in all, and where it lands. */
  readonly tossUntil: Float32Array;
  private readonly tossSeconds: Float32Array;
  private readonly tossX: Float32Array;
  private readonly tossZ: Float32Array;
  readonly animSpeed: Float32Array;
  private readonly animLoop: Uint8Array;
  /** A free note of the omen at work (0: none); see game/omens. */
  readonly mark: Float32Array;
  /**
   * How far to the side of the hero a chasing enemy heads in the next step (radians; 0: straight at it).
   * Behaviour code says so again before every step.
   */
  readonly veer: Float32Array;
  /** 1 while it is hard to make out: drawn half transparent (千年古森's scouts). */
  readonly faint: Uint8Array;
  /** Leaves that circle round it: each takes one whole blow (葉語者). */
  readonly leaves: Uint8Array;
  /** 1 while it is out of the fight (under the snow, inside a snowball): unseen, untouched, moved by others. */
  readonly away: Uint8Array;
  /** How high somebody who is out of the fight is held up for all to see (泡影; m, 0: nobody holds it). */
  readonly afloat: Float32Array;
  private readonly grid: SpatialHash;
  /** Per kind: VAT clip per animation slot (null for kinds not drawn here). */
  private readonly clips: (VatClip[] | null)[];
  private readonly meshes: (THREE.InstancedMesh | null)[];
  private readonly drawn: Int32Array;
  private rng: Rng;
  // Query scratch: hits collected before callbacks run, and a stamp per instance to skip
  // duplicates when two cells of a query share a hash bucket.
  private readonly hits: Int32Array;
  private readonly stamp: Uint32Array;
  private query = 0;
  /** How many of `hits` are still being gone through: a search a callback sets off writes behind them. */
  private held = 0;
  private nextUid = 1;
  private readonly nearestDist = new Float32Array(MAX_NEAREST);
  /** Every per-instance array, so swap-remove copies them without allocating. */
  private readonly columns: (Float32Array | Uint8Array | Uint32Array)[];

  /** Instances in use (alive + dying). */
  count = 0;
  /** Living enemies (can be hit, deal contact damage). */
  alive = 0;
  /**
   * Summons and raised corpses only fill the field up to this many living enemies (the director's
   * cap), so a long endless run's necromancers cannot pile the crowd up past what the screen holds.
   */
  summonCap = Infinity;
  /** Walking speed of every enemy (endless mode's corruption raises it; dashes are not touched). */
  speedMul = 1;
  /** How wide everybody is next to what they are (異界裂縫's 小人國). */
  girth = 1;
  /** Everybody is a figure of ink (水墨江山). */
  inked = false;
  /** The common crowd is of stone (骨牌). */
  stony = false;
  /** Whose touch it was that `update` tells of (its `uid`; 0: nobody's). */
  touchedBy = 0;
  /** What a red war banner does to the enemies it rouses (set from the stage's BannerDef). */
  rouseHaste = 1;
  rouseDamage = 1;
  /** Multiplies every hit while set (endless mode's might, around the hero's weapons). */
  damageMul = 1;
  /** 獵首符: every blow on an elite or a boss is multiplied by this (set by the session). */
  bigMul = 1;
  /**
   * 利刃: the chance that a hit is critical, and what a critical hit multiplies by. Set while the
   * hero's weapons strike (as `damageMul` is), zero otherwise.
   */
  critChance = 0;
  critMul = 1;
  /** Critical hits so far: a weapon that asks after each blow learns whether it was one. */
  crits = 0;
  /** Where critical hits are rolled: a stream of their own, so crits do not move spawns. */
  critRng: Rng;
  /** Where a falling crowd's stagger is drawn, apart from spawns for the same reason as crits. */
  deathRng: Rng;
  /** Called on a critical hit, before it lands. */
  onCrit?: (i: number) => void;
  /** What the hits right now are made of; set around each source's hits like `source`. */
  damageType: DamageType = "physical";
  /** Called when a blow wakes enemy `i` (安魂曲), before it lands. */
  onWake?: (i: number) => void;
  /** Called once when an enemy dies, at its position (index `i` is valid during the call). */
  onDeath?: (x: number, z: number, kind: number, i: number) => void;
  /** Called when an elite or boss (a kind that cannot be raised) takes damage. */
  onBigHit?: (i: number, amount: number) => void;
  /** Who is hitting right now, for the damage meter ("" = nobody tracked); set around each source's hits. */
  source = "";
  sourceKind: MeterKind = "weapon";
  /** Called with the HP a tracked hit took off (overkill not counted). */
  onDamage?: (kind: MeterKind, id: string, amount: number) => void;
  /**
   * Told of every blow while the skill that asked for it is being wielded (質變): the enemy, what was
   * taken from it, and whether it fell. It must not strike anyone itself: a search may be under way.
   */
  onBlow?: (i: number, dealt: number, died: boolean) => void;
  /** Told of every push on somebody alive: its way, and how fast it sends them (m/s). On ice they slip. */
  onPush: ((i: number, ux: number, uz: number, speed: number) => void) | null = null;
  /** What share of a blow on enemy `i` gets through while others stand in for it (黑旗's guards). */
  cover?: (i: number) => number;
  /** Says how much of a blow on enemy `i` gets through (通天塔's laws). */
  guard?: (i: number, amount: number) => number;
  /** Nothing farther than this from the hero is seen (通天塔's 迷霧; 0: no fog). */
  veil = 0;
  /** Enemies farther than this from the hero do not see it (日蝕; 0: all do). */
  blind = 0;
  /** Turns a chasing enemy elsewhere than to the hero: `way` comes in pointing at it (omens). */
  heading?: (i: number, way: Heading) => void;
  /** The same, for whoever stands in its way beside the hero (the risen); it comes first. */
  lure?: (i: number, way: Heading) => void;
  private readonly way: Heading = { x: 0, z: 0 };

  constructor(
    kinds: readonly EnemyKind[],
    private readonly time: THREE.IUniform<number>,
    private readonly opts: SwarmOptions,
  ) {
    if (kinds.length === 0 || kinds.length > 255) throw new Error("EnemySwarm: 1–255 kinds");
    this.kinds = kinds;
    const cap = opts.capacity;
    this.rng = opts.rng ?? defaultRng;
    this.critRng = this.rng;
    this.deathRng = this.rng;
    const f32 = () => new Float32Array(cap);
    const u8 = () => new Uint8Array(cap);
    this.x = f32();
    this.z = f32();
    this.hp = f32();
    this.maxHp = f32();
    this.yaw = f32();
    this.scale = f32();
    this.kind = u8();
    this.uid = new Uint32Array(cap);
    this.mode = u8();
    this.timer = f32();
    this.goalX = f32();
    this.goalZ = f32();
    this.goalSpeed = f32();
    this.phase = u8();
    this.invulnerable = u8();
    this.anim = u8();
    this.animT0 = f32();
    this.flashUntil = f32();
    this.vx = f32();
    this.vz = f32();
    this.speed = f32();
    this.state = u8();
    this.corpseUntil = f32();
    this.chillUntil = f32();
    this.staggerUntil = f32();
    this.braced = f32();
    this.bracedAt = f32();
    this.turns = new Uint8Array(cap);
    this.rootUntil = f32();
    this.exposeUntil = f32();
    this.sleepUntil = f32();
    this.venomUntil = f32();
    this.venomDps = f32();
    this.venomBy = u8();
    this.wardHp = f32();
    this.wardUntil = f32();
    this.rallied = u8();
    this.resistUntil = f32();
    this.resistType = u8();
    this.undying = u8();
    this.rousedUntil = f32();
    this.shade = u8();
    this.named = u8();
    this.tossUntil = f32();
    this.tossSeconds = f32();
    this.tossX = f32();
    this.tossZ = f32();
    this.animSpeed = f32();
    this.animLoop = u8();
    this.mark = f32();
    this.veer = f32();
    this.faint = u8();
    this.leaves = u8();
    this.away = u8();
    this.afloat = f32();
    this.hits = new Int32Array(cap * 2);
    this.stamp = new Uint32Array(cap);
    // Cells as large as the widest pair of bodies, so separation only needs the 3×3 neighbourhood.
    const widest = Math.max(...kinds.map((k) => k.radius));
    this.grid = new SpatialHash(widest * 2, cap);
    this.columns = [
      this.x,
      this.z,
      this.hp,
      this.maxHp,
      this.yaw,
      this.scale,
      this.kind,
      this.uid,
      this.mode,
      this.timer,
      this.goalX,
      this.goalZ,
      this.goalSpeed,
      this.phase,
      this.invulnerable,
      this.anim,
      this.animT0,
      this.flashUntil,
      this.vx,
      this.vz,
      this.speed,
      this.state,
      this.corpseUntil,
      this.chillUntil,
      this.staggerUntil,
      this.braced,
      this.bracedAt,
      this.turns,
      this.rootUntil,
      this.exposeUntil,
      this.sleepUntil,
      this.venomUntil,
      this.venomDps,
      this.venomBy,
      this.wardHp,
      this.wardUntil,
      this.rallied,
      this.resistUntil,
      this.resistType,
      this.undying,
      this.rousedUntil,
      this.shade,
      this.named,
      this.tossUntil,
      this.tossSeconds,
      this.tossX,
      this.tossZ,
      this.animSpeed,
      this.animLoop,
      this.mark,
      this.veer,
      this.faint,
      this.leaves,
      this.away,
      this.afloat,
    ];

    this.clips = kinds.map((k) => (k.vat ? this.clipTable(k.name, k.vat) : null));
    this.meshes = kinds.map((k) => (k.vat ? this.createMesh(k.vat, cap) : null));
    for (const mesh of this.meshes) if (mesh) this.group.add(mesh);
    this.drawn = new Int32Array(kinds.length);
  }

  /** Draw them as they stand, though nobody moves (沙盤推演: they are set down while time stands still). */
  show(): void {
    this.writeInstances(this.time.value);
  }

  /** Give a crowd-drawn kind the look it was built without (its model loaded later). */
  dress(kind: number, vat: VatData): void {
    if (this.meshes[kind]) return;
    this.clips[kind] = this.clipTable(this.kinds[kind].name, vat);
    const mesh = this.createMesh(vat, this.opts.capacity);
    this.meshes[kind] = mesh;
    this.group.add(mesh);
  }

  get capacity(): number {
    return this.opts.capacity;
  }

  /** How many more enemies a summon may bring right now. */
  get summonRoom(): number {
    return Math.max(0, this.summonCap - this.alive);
  }

  isAlive(i: number): boolean {
    return i < this.count && this.state[i] === ALIVE;
  }

  /** Index of the instance with this uid, or -1 once it is gone. */
  indexOf(uid: number): number {
    for (let i = 0; i < this.count; i++) if (this.uid[i] === uid) return i;
    return -1;
  }

  /**
   * Add one enemy of `kind` on the spawn ring around (cx, cz): anywhere on it, or within `half` of
   * `heading` (radians). Returns its index, or -1 when full.
   */
  spawn(cx: number, cz: number, hp: number, kind = 0, heading = 0, half = Math.PI): number {
    const { spawnRadiusMin: r0, spawnRadiusMax: r1 } = this.opts;
    const roll = this.rng();
    const a = half < Math.PI ? heading + (roll * 2 - 1) * half : roll * Math.PI * 2;
    const r = r0 + this.rng() * (r1 - r0);
    return this.spawnAt(cx + Math.cos(a) * r, cz + Math.sin(a) * r, hp, kind, cx, cz);
  }

  /** Add one enemy of `kind` at (x, z), facing (faceX, faceZ). Returns its index, or -1 when full. */
  spawnAt(x: number, z: number, hp: number, kind = 0, faceX = 0, faceZ = 0): number {
    if (this.count >= this.opts.capacity) return -1;
    const k = this.kinds[kind];
    const i = this.count++;
    this.x[i] = x;
    this.z[i] = z;
    this.yaw[i] = yawToward(faceX - x, faceZ - z);
    this.vx[i] = 0;
    this.vz[i] = 0;
    this.kind[i] = kind;
    this.uid[i] = this.nextUid++;
    this.speed[i] = k.speedMin + this.rng() * (k.speedMax - k.speedMin);
    this.scale[i] = k.scale * (0.94 + this.rng() * 0.12);
    this.hp[i] = hp;
    this.maxHp[i] = hp;
    this.state[i] = ALIVE;
    this.mode[i] = MODE.chase;
    this.timer[i] = 0;
    this.phase[i] = 0;
    this.goalSpeed[i] = 0;
    this.invulnerable[i] = 0;
    this.chillUntil[i] = 0;
    this.staggerUntil[i] = 0;
    this.braced[i] = this.bracedAt[i] = 0;
    this.goalX[i] = this.goalZ[i] = 0;
    this.turns[i] = 0;
    this.rootUntil[i] = 0;
    this.exposeUntil[i] = 0;
    this.sleepUntil[i] = 0;
    this.venomUntil[i] = 0;
    this.venomDps[i] = 0;
    this.wardHp[i] = 0;
    this.wardUntil[i] = 0;
    this.rallied[i] = 0;
    this.resistUntil[i] = 0;
    this.undying[i] = 0;
    this.rousedUntil[i] = 0;
    this.shade[i] = 0;
    this.named[i] = 0;
    this.tossUntil[i] = 0;
    this.flashUntil[i] = -1;
    this.mark[i] = 0;
    this.veer[i] = 0;
    this.faint[i] = 0;
    this.leaves[i] = 0;
    this.away[i] = 0;
    this.afloat[i] = 0;
    // Start the walk cycle at a random point so the crowd does not march in lockstep.
    this.walk(i, this.rng());
    this.alive++;
    return i;
  }

  /** The number the next enemy gets. */
  get numbered(): number {
    return this.nextUid;
  }

  /** A new run: nobody is here, nothing is left of who was, and they are numbered on from `uid`. */
  renew(uid = this.nextUid): void {
    this.clear();
    this.nextUid = uid;
    this.heroX = this.heroZ = this.touchedBy = this.crits = 0;
    this.critMul = 1;
    Object.assign(this.hero, newBody());
  }

  /** Remove every enemy at once. */
  clear(): void {
    this.count = 0;
    this.alive = 0;
    for (const mesh of this.meshes) if (mesh) mesh.count = 0;
  }

  /**
   * Take everyone off the field. The function returned puts them back as they were, `seconds` later:
   * what was to last or to end by the clock still has as long to go (通天塔).
   */
  putAside(): (seconds: number) => void {
    const { count, alive } = this;
    const kept = this.columns.map((column) => column.slice(0, count));
    this.clear();
    return (seconds) => {
      this.clear();
      this.columns.forEach((column, k) => column.set(kept[k]));
      this.count = count;
      this.alive = alive;
      for (const column of [
        this.animT0,
        this.flashUntil,
        this.corpseUntil,
        this.chillUntil,
        this.staggerUntil,
        this.bracedAt,
        this.rootUntil,
        this.exposeUntil,
        this.sleepUntil,
        this.venomUntil,
        this.wardUntil,
        this.resistUntil,
        this.rousedUntil,
        this.tossUntil,
      ])
        for (let i = 0; i < count; i++) column[i] += seconds;
    };
  }

  /**
   * Hit enemy `i` for `amount`, knocking it away from (fromX, fromZ).
   * Returns true when this hit killed it.
   */
  damage(i: number, amount: number, fromX: number, fromZ: number): boolean {
    if (!this.isAlive(i) || this.away[i]) return false;
    const now = this.time.value;
    this.flashUntil[i] = now + this.opts.flashTime;
    if (this.invulnerable[i]) return false;
    amount *= this.damageMul;
    if (this.bigMul !== 1 && !this.common(i)) amount *= this.bigMul;
    // Rolled only with a chance to win: a run without 利刃 draws nothing extra from the RNG.
    if (this.critChance > 0 && this.critRng() < this.critChance) {
      amount *= this.critMul;
      this.crits++;
      this.onCrit?.(i);
    }
    if (this.exposeUntil[i] > now) amount *= EXPOSE_MUL;
    if (this.sleepUntil[i] > now && amount >= this.maxHp[i] * REQUIEM.stirs) {
      amount *= REQUIEM.wakes;
      this.sleepUntil[i] = 0;
      this.onWake?.(i);
    }
    if (this.resistUntil[i] > now && this.resistType[i] === RESIST_CODE[this.damageType])
      amount *= RESIST_MUL;
    if (this.cover) amount *= this.cover(i);
    if (this.guard) {
      amount = this.guard(i, amount);
      if (amount <= 0) return false;
    }
    if (this.leaves[i] > 0) {
      // A leaf takes all of it, and is gone.
      this.leaves[i]--;
      return false;
    }
    if (this.wardUntil[i] > now && this.wardHp[i] > 0) {
      // The ward takes the blow first.
      const held = Math.min(amount, this.wardHp[i]);
      this.wardHp[i] -= held;
      amount -= held;
      if (amount <= 0) return false;
    }
    const dealt = Math.min(amount, this.hp[i]);
    if (this.source && this.onDamage) this.onDamage(this.sourceKind, this.source, dealt);
    this.hp[i] -= amount;
    if (this.hp[i] <= 0 && this.undying[i]) {
      this.hp[i] = Math.min(1, this.maxHp[i]);
      return false;
    }
    // Elites and bosses report their hits, for damage numbers; the crowd does not.
    if (this.onBigHit && !this.common(i)) this.onBigHit(i, amount);

    const kind = this.kinds[this.kind[i]];
    if (kind.staggers && this.extraKnockback > 0) this.staggerUntil[i] = now + STAGGER_TIME;
    this.push(i, fromX, fromZ, this.opts.knockback + this.extraKnockback);
    if (this.hp[i] > 0) {
      this.onBlow?.(i, dealt, false);
      return false;
    }
    this.state[i] = DYING;
    this.corpseUntil[i] = now + this.opts.corpseTime;
    this.alive--;
    this.play(i, ANIM.death, this.opts.deathClipSpeed);
    this.onDeath?.(this.x[i], this.z[i], this.kind[i], i);
    if (this.venomUntil[i] > now)
      this.onVenomDeath?.(this.x[i], this.z[i], this.venomDps[i], this.venomBy[i]);
    this.onBlow?.(i, dealt, true);
    return true;
  }

  /** Enemy `i` has died but leaves no body here (a giant on its knees is drawn by its own view). */
  vanish(i: number): void {
    if (this.state[i] === DYING) this.corpseUntil[i] = this.time.value;
  }

  /** Enemy `i` goes its way, alive: no kill, no drops, and it is gone at once. */
  dismiss(i: number): void {
    if (this.state[i] !== ALIVE) return;
    this.state[i] = DYING;
    this.corpseUntil[i] = this.time.value;
    this.alive--;
  }

  /**
   * Every living enemy of the common crowd (or, with `all`, every one) collapses at once, without a
   * death callback: no kills, no drops. Used when a final boss clears the field for the duel, and
   * when it falls.
   */
  crumble(all = false): number {
    const now = this.time.value;
    let n = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.state[i] !== ALIVE || (!all && !this.common(i))) continue;
      this.state[i] = DYING;
      // Staggered a little so the field crumbles in a wave rather than in one frame.
      this.corpseUntil[i] = now + this.opts.corpseTime + this.deathRng() * 0.5;
      this.play(i, ANIM.death, this.opts.deathClipSpeed * (0.8 + this.deathRng() * 0.4));
      this.alive--;
      n++;
    }
    return n;
  }

  /** Slow enemy `i` until `until` (seconds on the shared clock). */
  chill(i: number, until: number): void {
    if (this.chillUntil[i] < until) this.chillUntil[i] = until;
  }

  /**
   * Hold enemy `i` in place until `until`. Only the common crowd: elites and bosses
   * shrug roots off, so their scripted attacks keep working.
   */
  root(i: number, until: number): void {
    if (!this.common(i)) return;
    if (this.rootUntil[i] < until) this.rootUntil[i] = until;
  }

  /**
   * 安魂曲: enemy `i` sleeps until `until`. It stands, harms nobody, and the next blow worth the name hits it
   * all the harder and wakes it. Only the common crowd.
   */
  lull(i: number, until: number): void {
    if (this.isAlive(i) && this.common(i) && this.sleepUntil[i] < until) this.sleepUntil[i] = until;
  }

  /** 沙盤推演: enemy `i`, whoever it is, waits until `until`: for its turn, or for the first blow. */
  rest(i: number, until: number): void {
    if (this.isAlive(i)) this.sleepUntil[i] = until;
  }

  asleep(i: number): boolean {
    return this.sleepUntil[i] > this.time.value;
  }

  /** True while enemy `i` is held in place. */
  isRooted(i: number): boolean {
    return this.rootUntil[i] > this.time.value;
  }

  /** Enemy `i` takes `EXPOSE_MUL` damage from every source until `until`. */
  /**
   * Poison enemy `i` for `dps` until `until`, on behalf of source `by` (a number the caller maps).
   * A weaker dose only refreshes the time; a stronger one replaces the dose.
   */
  envenom(i: number, dps: number, until: number, by: number): void {
    if (!this.isAlive(i)) return;
    const now = this.time.value;
    if (this.venomUntil[i] <= now || dps >= this.venomDps[i]) {
      this.venomDps[i] = dps;
      this.venomBy[i] = by;
    }
    if (this.venomUntil[i] < until) this.venomUntil[i] = until;
  }

  isEnvenomed(i: number): boolean {
    return this.venomUntil[i] > this.time.value;
  }

  /** Ward enemy `i` with a shield of `amount` until `until` (a fresher, bigger ward tops it up). */
  ward(i: number, amount: number, until: number): void {
    if (!this.isAlive(i)) return;
    const held = this.wardUntil[i] > this.time.value ? this.wardHp[i] : 0;
    this.wardHp[i] = Math.max(held, amount);
    if (this.wardUntil[i] < until) this.wardUntil[i] = until;
  }

  /**
   * Draw spawn spots, speeds and the like from `rng` from now on (a new run's own stream). Returns
   * the one used until now.
   */
  useRng(rng: Rng): Rng {
    const before = this.rng;
    this.rng = rng;
    return before;
  }

  /** Enemy `i` turns away most of every hit of `type` until `until` (replacing any resistance it had). */
  resist(i: number, type: DamageType, until: number): void {
    if (!this.isAlive(i)) return;
    this.resistType[i] = RESIST_CODE[type];
    this.resistUntil[i] = until;
  }

  /** The type enemy `i` resists right now, or null. */
  resisting(i: number): DamageType | null {
    if (this.resistUntil[i] <= this.time.value) return null;
    return this.resistType[i] === RESIST_CODE.magic ? "magic" : "physical";
  }

  /** Rouse enemy `i` until `until` (a red war banner near it). */
  rouse(i: number, until: number): void {
    if (this.rousedUntil[i] < until) this.rousedUntil[i] = until;
  }

  isRoused(i: number): boolean {
    return this.rousedUntil[i] > this.time.value;
  }

  /** What enemy `i`'s attacks are multiplied by (a red war banner's courage). */
  mightOf(i: number): number {
    return this.isRoused(i) ? this.rouseDamage : 1;
  }

  /**
   * Throw enemy `i` through the air to land at (x, z) after `seconds`: it touches nobody on the way,
   * lies for `daze` seconds where it lands, then gets up and goes on.
   */
  toss(i: number, x: number, z: number, seconds: number, daze: number): void {
    const now = this.time.value;
    this.tossUntil[i] = now + seconds;
    this.tossSeconds[i] = seconds;
    this.tossX[i] = x;
    this.tossZ[i] = z;
    this.vx[i] = 0;
    this.vz[i] = 0;
    this.root(i, now + seconds + daze);
  }

  /** The body of enemy `i`, which has just died, flies on for `seconds` as fast as it was pushed. */
  fling(i: number, seconds: number): void {
    if (this.state[i] !== DYING) return;
    this.tossUntil[i] = this.time.value + seconds;
    this.tossSeconds[i] = seconds;
  }

  isWarded(i: number): boolean {
    return this.wardUntil[i] > this.time.value && this.wardHp[i] > 0;
  }

  expose(i: number, until: number): void {
    if (this.exposeUntil[i] < until) this.exposeUntil[i] = until;
  }

  /** True while enemy `i` is exposed. */
  isExposed(i: number): boolean {
    return this.exposeUntil[i] > this.time.value;
  }

  /** Enemy `i` stands as firmly now as after many pushes (shoulder to shoulder with others). */
  brace(i: number): void {
    this.braced[i] = 1;
    this.bracedAt[i] = this.time.value;
  }

  /** Push enemy `i` away from (fromX, fromZ) at `speed` m/s (heavy kinds yield less). */
  shove(i: number, fromX: number, fromZ: number, speed: number): void {
    if (!this.isAlive(i)) return;
    const kind = this.kinds[this.kind[i]];
    if (kind.staggers && speed > 0) this.staggerUntil[i] = this.time.value + STAGGER_TIME;
    this.push(i, fromX, fromZ, speed);
  }

  /** Every push makes the next one count for less, for a while; the dead fly as far as they are sent. */
  private push(i: number, fromX: number, fromZ: number, speed: number): void {
    if (speed <= 0) return;
    const { full, most, seconds } = BALANCE.enemy.brace;
    const now = this.time.value;
    const braced = Math.max(0, this.braced[i] - (now - this.bracedAt[i]) / seconds);
    this.braced[i] = Math.min(1, braced + speed / full);
    this.bracedAt[i] = now;
    const push = speed * this.give(i) * (this.hp[i] > 0 ? 1 - most * braced : 1);
    const dx = this.x[i] - fromX;
    const dz = this.z[i] - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    this.vx[i] += (dx / d) * push;
    this.vz[i] += (dz / d) * push;
    if (this.onPush && this.hp[i] > 0) this.onPush(i, dx / d, dz / d, push);
  }

  /** Who can move enemy `i` out of the way by walking (see game/squeeze). */
  private stand(i: number): Stand {
    const kind = this.kinds[this.kind[i]];
    if (kind.staggers) return 2;
    return this.common(i) && this.scale[i] <= kind.scale * GIANT_FROM ? 0 : 1;
  }

  /** How much enemy `i` gives way to a push: one an omen has swollen to a giant hardly does. */
  private give(i: number): number {
    const kind = this.kinds[this.kind[i]];
    const giant = this.named[i] || this.scale[i] > kind.scale * GIANT_FROM;
    return giant ? kind.knockback * GIANT_GIVE : kind.knockback;
  }

  /** Is `i` one of the common crowd, rather than an elite, a boss or somebody with a name? */
  common(i: number): boolean {
    return this.kinds[this.kind[i]].raisable && this.named[i] === 0;
  }

  /** True while enemy `i` is slowed. */
  isChilled(i: number): boolean {
    return this.chillUntil[i] > this.time.value;
  }

  /** True while boss `i` is slowed by a shove it could not be moved by. */
  isStaggered(i: number): boolean {
    return this.staggerUntil[i] > this.time.value;
  }

  /**
   * Raise up to `max` raisable corpses within `r` of (x, z) with `hp`; only those `who` agrees to.
   * Returns how many rose.
   */
  raise(x: number, z: number, r: number, max: number, hp: number, who?: (i: number) => boolean): number {
    const r2 = r * r;
    let raised = 0;
    for (let i = 0; i < this.count && raised < max; i++) {
      if (this.state[i] !== DYING || !this.common(i)) continue;
      const dx = this.x[i] - x;
      const dz = this.z[i] - z;
      if (dx * dx + dz * dz > r2 || (who && !who(i))) continue;
      this.state[i] = ALIVE;
      this.away[i] = 0;
      this.afloat[i] = 0;
      this.tossUntil[i] = 0;
      this.hp[i] = hp;
      this.maxHp[i] = hp;
      this.mode[i] = MODE.chase;
      this.vx[i] = 0;
      this.vz[i] = 0;
      this.walk(i, 0);
      this.alive++;
      raised++;
    }
    return raised;
  }

  /** Loop the walk cycle on enemy `i`, starting `phase` (0..1) of the way through it. */
  walk(i: number, phase = 0): void {
    const k = this.kinds[this.kind[i]];
    const clip = this.clips[this.kind[i]]?.[ANIM.walk];
    const speed = this.speed[i] / k.clipSpeed;
    const offset = clip && speed > 0 ? (phase * clip.duration) / speed : 0;
    this.anim[i] = ANIM.walk;
    this.animT0[i] = this.time.value - offset;
    this.animSpeed[i] = speed;
    this.animLoop[i] = 1;
  }

  /** Play `slot` once on enemy `i` so that it lasts `seconds` (0 = its natural length). */
  act(i: number, slot: AnimSlot, seconds = 0): void {
    const clip = this.clips[this.kind[i]]?.[slot];
    this.play(i, slot, clip && seconds > 0 ? clip.duration / seconds : 1);
  }

  /** Call `fn(i)` for every living enemy within `r` of (x, z). Damaging and searching inside `fn` are safe. */
  forEachAliveInRadius(x: number, z: number, r: number, fn: (i: number) => void): void {
    const { grid, stamp, hits } = this;
    const id = ++this.query;
    // Large bodies count when their edge is in range, so widen the search by the widest radius.
    const reach = r + grid.cellSize / 2;
    const from = this.held;
    let n = from;
    for (let cx = grid.cell(x - reach), cx1 = grid.cell(x + reach); cx <= cx1; cx++) {
      for (let cz = grid.cell(z - reach), cz1 = grid.cell(z + reach); cz <= cz1; cz++) {
        for (let j = grid.head[grid.bucket(cx, cz)]; j !== -1; j = grid.next[j]) {
          if (stamp[j] === id || j >= this.count || this.state[j] !== ALIVE) continue;
          stamp[j] = id;
          if (n < hits.length && this.within(j, x, z, r)) hits[n++] = j;
        }
      }
    }
    // Callbacks run after the walk, so a kill inside `fn` cannot disturb it; nor can a search that the kill
    // sets off, whose hits come behind these.
    this.held = n;
    for (let k = from; k < n; k++) fn(hits[k]);
    this.held = from;
  }

  /** True if any living enemy is within `r` of (x, z). Allocation-free, for per-frame hit tests. */
  anyAliveInRadius(x: number, z: number, r: number): boolean {
    const grid = this.grid;
    const reach = r + grid.cellSize / 2;
    for (let cx = grid.cell(x - reach), cx1 = grid.cell(x + reach); cx <= cx1; cx++) {
      for (let cz = grid.cell(z - reach), cz1 = grid.cell(z + reach); cz <= cz1; cz++) {
        for (let j = grid.head[grid.bucket(cx, cz)]; j !== -1; j = grid.next[j]) {
          if (j < this.count && this.state[j] === ALIVE && this.within(j, x, z, r)) return true;
        }
      }
    }
    return false;
  }

  /**
   * Fill `out` with up to `k` (≤ 64) living, hittable enemies nearest to (x, z) within `maxRange`,
   * nearest first. Returns how many were found.
   */
  nearestAlive(x: number, z: number, k: number, maxRange: number, out: Int32Array): number {
    k = Math.min(k, MAX_NEAREST, out.length);
    const dist = this.nearestDist;
    const max2 = maxRange * maxRange;
    let found = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.state[i] !== ALIVE || this.invulnerable[i] || this.away[i]) continue;
      const dx = this.x[i] - x;
      const dz = this.z[i] - z;
      const d2 = dx * dx + dz * dz;
      if (d2 > max2) continue;
      let p: number;
      if (found < k) p = found++;
      else if (d2 < dist[k - 1]) p = k - 1;
      else continue;
      // Insertion into the short sorted list.
      while (p > 0 && dist[p - 1] > d2) {
        dist[p] = dist[p - 1];
        out[p] = out[p - 1];
        p--;
      }
      dist[p] = d2;
      out[p] = i;
    }
    return found;
  }

  /**
   * Step the simulation. Returns the contact damage of the hardest-hitting living enemy touching
   * the hero (within `contactReach` beyond the keep-out ring), 0 if none; per-blocker contacts go
   * to `blockers.touching` and `blockers.pressure`. Whom the hero and the blockers walk into makes
   * way; who does not holds them up (`hero`, `blockers.bodies`).
   */
  update(
    dt: number,
    hx: number,
    hz: number,
    heroRadius: number,
    contactReach: number,
    blockers?: Blockers,
    heroWeight: Body["weight"] = 1,
  ): number {
    const now = this.time.value;
    const { hero } = this;
    this.held = 0;
    // From where it was after having been held up.
    carryTo(hero, hx, hz, hero.x + hero.backX, hero.z + hero.backZ);
    hero.radius = heroRadius;
    hero.weight = heroWeight;
    this.heroX = hx;
    this.heroZ = hz;
    this.removeExpiredCorpses(now);

    const { x, z, vx, vz, yaw, speed, grid, state, kind, mode, goalX, goalZ, goalSpeed, kinds } = this;
    const n = this.count;
    const despawn2 = this.opts.despawnRadius ** 2;
    const friction = Math.exp(-dt * CORPSE_FRICTION);
    const turn = 1 - Math.exp(-dt * TURN_RATE);
    let touchDamage = 0;
    let touchBurn = 0;
    this.touchedBy = 0;
    const nb = blockers?.count ?? 0;
    if (blockers) {
      blockers.touching.fill(0, 0, nb);
      blockers.pressure.fill(0, 0, nb);
    }

    grid.clear();
    for (let i = 0; i < n; i++) if (state[i] === ALIVE && !this.away[i]) grid.insert(i, x[i], z[i]);

    for (let i = 0; i < n; i++) {
      if (state[i] !== ALIVE) {
        // Corpses slide out their knock-back and stop (once they have come down).
        const slide = this.tossUntil[i] > now ? 1 : friction;
        vx[i] *= slide;
        vz[i] *= slide;
        x[i] += vx[i] * dt;
        z[i] += vz[i] * dt;
        continue;
      }
      if (this.tossUntil[i] > now) {
        // In the air: straight for where it lands (writeInstances lifts it along an arc).
        const share = Math.min(1, dt / (this.tossUntil[i] - now + dt));
        x[i] += (this.tossX[i] - x[i]) * share;
        z[i] += (this.tossZ[i] - z[i]) * share;
        continue;
      }
      const k = kinds[kind[i]];
      if (k.bodiless || this.away[i]) continue;
      const r = k.radius * this.girth;
      let dx = hx - x[i];
      let dz = hz - z[i];
      const d2 = dx * dx + dz * dz;
      if (d2 > despawn2 && mode[i] !== MODE.dash) {
        // Left far behind: bring it back on the ring instead of letting it walk forever (bosses
        // too: a slow boss must not lose the hero for good).
        const { spawnRadiusMin: r0, spawnRadiusMax: r1 } = this.opts;
        const a = this.rng() * Math.PI * 2;
        const rr = r0 + this.rng() * (r1 - r0);
        x[i] = hx + Math.cos(a) * rr;
        z[i] = hz + Math.sin(a) * rr;
        continue;
      }
      const dist = Math.sqrt(d2) || 1e-4;
      dx /= dist;
      dz /= dist;

      const roused = this.rousedUntil[i] > now;
      const asleep = this.sleepUntil[i] > now;
      const contactDamage =
        this.meek || asleep ? 0 : roused ? k.contactDamage * this.rouseDamage : k.contactDamage;
      const slow =
        (this.rootUntil[i] > now || asleep
          ? 0
          : this.chillUntil[i] > now
            ? CHILL_SLOW
            : this.staggerUntil[i] > now
              ? STAGGER_SLOW
              : 1) *
        this.speedMul *
        (roused ? this.rouseHaste : 1);
      let wantX = 0;
      let wantZ = 0;
      let faceX = dx;
      let faceZ = dz;
      let steerRate = STEER_RATE;
      const m = mode[i];
      if (m === MODE.chase) {
        if (this.heading || this.lure) {
          const { way } = this;
          way.x = dx;
          way.z = dz;
          this.lure?.(i, way);
          this.heading?.(i, way);
          dx = faceX = way.x;
          dz = faceZ = way.z;
        }
        const veer = this.veer[i];
        if (veer !== 0) {
          const c = Math.cos(veer);
          const sn = Math.sin(veer);
          faceX = dx * c - dz * sn;
          faceZ = dx * sn + dz * c;
          dx = faceX;
          dz = faceZ;
          this.veer[i] = 0;
        }
        wantX = dx * speed[i] * slow;
        wantZ = dz * speed[i] * slow;
      } else if (m === MODE.dash) {
        wantX = asleep ? 0 : goalX[i] * goalSpeed[i];
        wantZ = asleep ? 0 : goalZ[i] * goalSpeed[i];
        faceX = goalX[i];
        faceZ = goalZ[i];
        steerRate = DASH_STEER_RATE;
      } else if (m === MODE.goal) {
        const gx = goalX[i] - x[i];
        const gz = goalZ[i] - z[i];
        const gd = Math.hypot(gx, gz);
        if (gd > ARRIVE) {
          const s = (goalSpeed[i] || speed[i]) * slow;
          wantX = (gx / gd) * s;
          wantZ = (gz / gd) * s;
          faceX = gx;
          faceZ = gz;
        }
      }

      // Separation from neighbours in the 3×3 cells around this enemy.
      let px = 0;
      let pz = 0;
      const cx = grid.cell(x[i]);
      const cz = grid.cell(z[i]);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          for (let j = grid.head[grid.bucket(cx + ox, cz + oz)]; j !== -1; j = grid.next[j]) {
            if (j === i) continue;
            const minD = r + kinds[kind[j]].radius * this.girth;
            const ax = x[i] - x[j];
            const az = z[i] - z[j];
            const e2 = ax * ax + az * az;
            if (e2 >= minD * minD || e2 < 1e-8) continue;
            const e = Math.sqrt(e2);
            // Heavier bodies (lower knock-back) yield less.
            const yieldShare = k.knockback < 1 ? 0.25 : 1;
            const push = ((minD - e) / e) * yieldShare;
            px += ax * push;
            pz += az * push;
          }
        }
      }
      wantX += px * SEPARATION;
      wantZ += pz * SEPARATION;

      const steer = 1 - Math.exp(-dt * steerRate);
      vx[i] += (wantX - vx[i]) * steer;
      vz[i] += (wantZ - vz[i]) * steer;
      x[i] += vx[i] * dt + px * RELAX;
      z[i] += vz[i] * dt + pz * RELAX;

      // A keep-out circle around the hero, so that the swarm surrounds it instead of overlapping.
      const keepOut = heroRadius + r;
      const hdx = x[i] - hx;
      const hdz = z[i] - hz;
      const hd2 = hdx * hdx + hdz * hdz;
      if (hd2 < keepOut * keepOut) {
        const to = makeWay(x[i], z[i], this.stand(i), (this.uid[i] & 1) === 1, keepOut, hero, dt);
        x[i] = to.x;
        z[i] = to.z;
      }
      const touch = keepOut + contactReach;
      if (hd2 <= touch * touch) {
        if (contactDamage > touchDamage) {
          touchDamage = contactDamage;
          this.touchedBy = this.uid[i];
        }
        if (!this.meek && !asleep && (k.contactBurn ?? 0) > touchBurn) touchBurn = k.contactBurn!;
      }
      if (nb > 0) this.collideBlockers(i, blockers!, r, contactReach, contactDamage, dt);

      // Face the hero rather than the jittery velocity, so a jammed crowd still reads as "coming at you".
      if (faceX !== 0 || faceZ !== 0) yaw[i] = turnToward(yaw[i], yawToward(faceX, faceZ), turn);
    }

    this.writeInstances(now);
    this.contactBurn = touchBurn;
    return touchDamage;
  }

  /** True while enemy `i` cannot see the hero (日蝕). */
  isBlind(i: number): boolean {
    if (this.blind <= 0) return false;
    return (this.x[i] - this.heroX) ** 2 + (this.z[i] - this.heroZ) ** 2 > this.blind * this.blind;
  }

  /** How the crowd kind `kind` is drawn and walks, for a view that draws more like it; null until its model is in. */
  lookOf(kind: number): { mesh: THREE.InstancedMesh; walk: VatClip } | null {
    const mesh = this.meshes[kind];
    const walk = this.clips[kind]?.[ANIM.walk];
    return mesh && walk ? { mesh, walk } : null;
  }

  /** Enemy `i`'s walking speed (m/s). */
  speedOf(i: number): number {
    return this.speed[i];
  }

  /** Make enemy `i` walk `mul` times as fast from now on (a war cry). */
  hasten(i: number, mul: number): void {
    this.speed[i] *= mul;
  }

  /** Put enemy `i` down at (x, z) at rest (a leap landing). */
  moveTo(i: number, x: number, z: number): void {
    this.x[i] = x;
    this.z[i] = z;
    this.vx[i] = 0;
    this.vz[i] = 0;
  }

  /** 沙盤推演: nobody can hide there, and whoever has not set out yet looks no different. */
  unveiled = false;

  /** True while enemy `i` is stealthed: alive and farther from the hero than its kind shows. */
  hidden(i: number): boolean {
    if (this.away[i]) return true;
    if (this.unveiled) return false;
    const stealth = this.veil || (this.kinds[this.kind[i]].stealth ?? 0);
    if (stealth <= 0 || this.named[i] || !this.isAlive(i)) return false;
    return (this.x[i] - this.heroX) ** 2 + (this.z[i] - this.heroZ) ** 2 > stealth * stealth;
  }

  /** How far below the ground enemy `i` is drawn (corpses sink before they vanish), or above it (thrown). */
  sinkOffset(i: number, now: number): number {
    if (this.afloat[i] > 0) return this.afloat[i];
    const left = this.tossUntil[i] - now;
    if (left > 0) {
      const seconds = this.tossSeconds[i];
      return Math.sin((left / seconds) * Math.PI) * TOSS_HEIGHT * Math.min(1, (seconds / TOSS_FULL) ** 2);
    }
    if (this.state[i] !== DYING) return 0;
    const sink = (now - (this.corpseUntil[i] - SINK_TIME)) / SINK_TIME;
    return sink > 0 ? -Math.min(1, sink) * SINK_DEPTH : 0;
  }

  /** True when (x, z) is within `r` of enemy `j`'s body edge. */
  private within(j: number, x: number, z: number, r: number): boolean {
    const dx = this.x[j] - x;
    const dz = this.z[j] - z;
    // Small enemies are tested by their centre (as before); big ones by their edge.
    const reach = r + Math.max(0, this.kinds[this.kind[j]].radius - 0.5);
    return dx * dx + dz * dz <= reach * reach;
  }

  /** Keep enemy `i` out of every blocker and count contacts. */
  private collideBlockers(
    i: number,
    b: Blockers,
    r: number,
    reach: number,
    damage: number,
    dt: number,
  ): void {
    const { x, z } = this;
    for (let k = 0; k < b.count; k++) {
      const body = b.bodies[k];
      const keep = body.radius + r;
      const dx = x[i] - body.x;
      const dz = z[i] - body.z;
      const d2 = dx * dx + dz * dz;
      const reach2 = (keep + reach) * (keep + reach);
      if (d2 > reach2) continue;
      b.touching[k]++;
      b.pressure[k] += damage;
      if (d2 < keep * keep) {
        const to = makeWay(x[i], z[i], this.stand(i), (this.uid[i] & 1) === 1, keep, body, dt);
        x[i] = to.x;
        z[i] = to.z;
      }
    }
  }

  private play(i: number, slot: AnimSlot, speed: number): void {
    this.anim[i] = slot;
    this.animT0[i] = this.time.value;
    this.animSpeed[i] = speed;
    this.animLoop[i] = 0;
  }

  private clipTable(name: string, vat: VatData): VatClip[] {
    const clips = vat.clips;
    const { walkClip, attackClip, castClip, deathClip } = this.opts;
    const walk = clips.get(walkClip);
    const death = clips.get(deathClip);
    if (!walk || !death) throw new Error(`EnemySwarm: ${name} lacks ${walkClip} / ${deathClip}`);
    const attack = clips.get(attackClip) ?? walk;
    const cast = clips.get(castClip) ?? attack;
    const table: VatClip[] = [];
    table[ANIM.walk] = walk;
    table[ANIM.attack] = attack;
    table[ANIM.cast] = cast;
    table[ANIM.death] = death;
    return table;
  }

  private createMesh(vat: VatData, cap: number): THREE.InstancedMesh {
    // Each kind has its own geometry (its own baked unit), so the attributes are per kind.
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    anim.setUsage(THREE.DynamicDrawUsage);
    const fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
    fx.setUsage(THREE.DynamicDrawUsage);
    const geometry = vat.geometry.clone();
    geometry.setAttribute(VAT_ANIM_ATTRIBUTE, anim);
    geometry.setAttribute(VAT_FX_ATTRIBUTE, fx);
    const mesh = new THREE.InstancedMesh(
      geometry,
      createVatMaterial(vat, this.time, { teamHue: this.opts.teamHue }),
      cap,
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instances spread over the whole arena; bounds would be stale every frame.
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  }

  private removeExpiredCorpses(now: number): void {
    // Walk backwards: the instance swapped into slot i has already been checked.
    for (let i = this.count - 1; i >= 0; i--) {
      if (this.state[i] === DYING && now >= this.corpseUntil[i]) this.removeInstance(i);
    }
  }

  /** Swap-remove instance `i`: the last instance moves into its slot. */
  private removeInstance(i: number): void {
    const last = --this.count;
    if (i === last) return;
    for (const column of this.columns) column[i] = column[last];
  }

  /** Refill each kind's instance buffers from the simulation (matrices, clip, flash). */
  private writeInstances(now: number): void {
    const drawn = this.drawn;
    drawn.fill(0);
    for (let i = 0; i < this.count; i++) {
      const k = this.kind[i];
      const mesh = this.meshes[k];
      if (!mesh || (this.hidden(i) && this.afloat[i] === 0)) continue;
      const slot = drawn[k]++;
      const s = this.scale[i];
      const c = Math.cos(this.yaw[i]) * s;
      const sn = Math.sin(this.yaw[i]) * s;
      const m = mesh.instanceMatrix.array as Float32Array;
      const o = slot * 16;
      // Column-major Y rotation × uniform scale, translated to (x, y, z).
      m[o] = c;
      m[o + 1] = 0;
      m[o + 2] = -sn;
      m[o + 3] = 0;
      m[o + 4] = 0;
      m[o + 5] = s;
      m[o + 6] = 0;
      m[o + 7] = 0;
      m[o + 8] = sn;
      m[o + 9] = 0;
      m[o + 10] = c;
      m[o + 11] = 0;
      m[o + 12] = this.x[i];
      m[o + 13] = this.sinkOffset(i, now);
      m[o + 14] = this.z[i];
      m[o + 15] = 1;

      const clip = this.clips[k]![this.anim[i]];
      const a = mesh.geometry.attributes[VAT_ANIM_ATTRIBUTE].array as Float32Array;
      a[slot * 4] = clip.start;
      a[slot * 4 + 1] = clip.frames;
      a[slot * 4 + 2] = this.animT0[i];
      a[slot * 4 + 3] = this.animSpeed[i];
      const f = mesh.geometry.attributes[VAT_FX_ATTRIBUTE].array as Float32Array;
      // Loop flag plus a tint: 2 = warded (gold), 4 = poisoned (green), 6 = roused (red), 8 = a shade,
      // 10 = hard to make out, 12 = asleep, 14 = nothing but ink, 16 = of stone.
      const tint = this.inked
        ? 14
        : this.stony && this.common(i)
          ? 16
          : this.sleepUntil[i] > now && this.state[i] === ALIVE && !this.unveiled
            ? 12
            : this.wardUntil[i] > now && this.wardHp[i] > 0
              ? 2
              : this.venomUntil[i] > now
                ? 4
                : this.rousedUntil[i] > now
                  ? 6
                  : this.shade[i] === 1
                    ? 8
                    : this.faint[i] * 10;
      f[slot * 2] = this.animLoop[i] + tint;
      f[slot * 2 + 1] = this.flashUntil[i];
    }
    for (let k = 0; k < this.meshes.length; k++) {
      const mesh = this.meshes[k];
      if (!mesh) continue;
      const n = drawn[k];
      mesh.count = n;
      uploadUsed(mesh.instanceMatrix, n * 16);
      uploadUsed(mesh.geometry.attributes[VAT_ANIM_ATTRIBUTE] as THREE.InstancedBufferAttribute, n * 4);
      uploadUsed(mesh.geometry.attributes[VAT_FX_ATTRIBUTE] as THREE.InstancedBufferAttribute, n * 2);
    }
  }
}
