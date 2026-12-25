import { BALANCE } from "../../content/balance";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import type { Effects } from "../../render/Effects";
import type { Rng } from "../../util/rng";
import { ANIM, MODE, type EnemySwarm } from "../EnemySwarm";
import type { Eldertrees } from "../forest/Eldertrees";
import type { Banners } from "../Banners";
import type { Eruptions } from "../Eruptions";
import type { Pillars } from "../Pillars";
import type { Pools } from "../Pools";
import type { HazardSpec, Hazards } from "../Hazards";
import { createForestBrain } from "./bosses/forest";
import { createFrostBrain } from "./bosses/frost";
import { RITUAL } from "./EnemyAI";

/** What a boss controller may read and act on each frame. */
export interface BossContext {
  swarm: EnemySwarm;
  hazards: Hazards;
  effects?: Effects;
  rng: Rng;
  dt: number;
  now: number;
  hx: number;
  hz: number;
  /** The stage's current HP for a 1× enemy (summons scale from it). */
  baseHp: number;
  /** The stage's lava vents (a boss of the abyss can set them off). */
  eruptions?: Eruptions;
  /** The stage's poison pools (the Sun Priestess makes them rise). */
  pools?: Pools;
  /** The stage's pillars of light (the Archangel calls judgement down through them). */
  pillars?: Pillars;
  /** The stage's war banners (the usurper takes them back, and they shelter from his ultimate). */
  banners?: Banners;
  /** The great old trees of 千年古森 (its master wakes them against the hero: `rouse`). */
  eldertrees?: Eldertrees;
  /** Show a line across the middle of the screen (a boss names its ultimate). */
  announce?: (text: string) => void;
  /** A duel is on (叫陣) and this one has no part in it: it lifts no hand. */
  watching?: boolean;
}

/**
 * A final boss's ultimate: named on screen, warned three times as long as its other attacks and
 * drawn with a heavy edge, it takes half the max HP of the hero and of every soldier it catches.
 * Late in a run the hero's weapons tear through a boss; this is what still has to be respected.
 */
export const ULTIMATE = {
  warn: 3,
  share: 0.5,
  /** The Lich King, the Ash Duke and the Sun Priestess: first this long after arriving, then every `every`. */
  first: 12,
  every: 20,
  color: 0xffb020,
} as const;

/** Announce `name` and lay down an ultimate of shape `spec` (it lands after ULTIMATE.warn). */
export function ultimate(ctx: BossContext, i: number, name: string, spec: HazardSpec): void {
  const { swarm: s, hazards, now } = ctx;
  ctx.announce?.(`${name}！`);
  hazards.cues?.emit("ultimate", s.x[i], s.z[i]);
  hazards.strike(now, ULTIMATE.warn, 0, {
    color: ULTIMATE.color,
    ...spec,
    share: ULTIMATE.share,
    ultimate: true,
  });
}

/** Drives one boss in the swarm, found each frame by its uid. */
export interface BossBrain {
  readonly enemy: EnemyId;
  readonly uid: number;
  /** Short status for the health bar ("" when nothing special). */
  readonly status: string;
  update(ctx: BossContext, i: number): void;
  /** It has fallen, or is gone: what it holds up on the field goes with it. */
  fell?(ctx: BossContext): void;
}

export const DEATH_KNIGHT = {
  /** Seconds between attack patterns. */
  every: 3.2,
  /** Arc slashes per pattern, each aimed at the hero when it is announced. */
  slashes: 3,
  slashGap: 0.75,
  slashWarn: 0.7,
  slashRadius: 4.6,
  slashHalfAngle: Math.PI / 3,
  slashDamage: 18,
  /** Starts a slash pattern when the hero is this close… */
  reach: 6,
  /** …and summons instead every n-th pattern. */
  summonEvery: 3,
  summonCount: 6,
  castTime: 1.2,
} as const;

export const LICH_KING = {
  /** Hovers this far from the hero (slower than the hero, so it can be caught). */
  keepDistance: 4,
  /** Phase 1 ends (adds phase) at this HP share; phase 3 is the rest. */
  addsAt: 0.66,
  necromancers: 4,
  necromancerHpMul: 0.6,
  necromancerDistance: 9,
  ringEvery: 5.5,
  ringWarn: 1.6,
  ringInner: 2.2,
  ringOuter: 11,
  ringGap: (32 * Math.PI) / 180,
  ringDamage: 24,
  boltEvery: 2.4,
  bolts: 5,
  boltSpread: 0.5,
  boltSpeed: 9,
  boltDamage: 10,
  stormEvery: 6.5,
  stormWarn: 2.2,
  stormRadius: 13,
  stormSafe: 3,
  stormSafeRadius: 1.8,
  stormDamage: 32,
  /**
   * Soul harvest (his ultimate): frost over everything around the hero but a circle of this radius
   * at his feet. He stands and channels it the whole warning, so the circle stays where he is.
   */
  harvestRadius: 15,
  harvestSafeRadius: 3,
  castTime: 1.0,
} as const;

export const EXECUTIONER = {
  /** Seconds between attack patterns. */
  every: 3.4,
  /** Starts a pattern when the hero is this close. */
  reach: 7,
  /** Two chops along a line, each aimed at the hero when it is announced… */
  chops: 2,
  chopGap: 0.8,
  chopWarn: 0.75,
  chopLength: 9,
  chopWidth: 1.2,
  chopDamage: 22,
  /** …then the execution: a slam all around itself. */
  slamWarn: 0.9,
  slamRadius: 3.8,
  slamDamage: 26,
  /** Burn stacks the slam adds (a mini-boss: ordinary fire, it never burns the hero to death). */
  slamBurn: 1,
  /** Every n-th pattern calls imps instead. */
  summonEvery: 3,
  summonCount: 8,
  castTime: 1.2,
} as const;

export const ASH_DUKE = {
  keepDistance: 5.5,
  /** Phase 2 (the lava surge) at this HP share, phase 3 (judgement) at the second. */
  surgeAt: 0.6,
  /** …or the surge after this many seconds of phase 1 anyway: he cannot hang back forever. */
  surgeAfter: 75,
  judgementAt: 0.3,
  boltEvery: 2.6,
  bolts: 3,
  boltSpread: 0.35,
  boltSpeed: 10,
  boltDamage: 11,
  boltBurn: 1,
  /** Meteors: one on the hero, the rest scattered around it. */
  meteorEvery: 4.5,
  meteors: 4,
  meteorWarn: 1.3,
  meteorRadius: 2.3,
  meteorScatter: 6,
  meteorDamage: 20,
  /** Meteors burn (boss fire: it can kill); in phase 3 they leave burning ground. */
  meteorBurn: 2,
  meteorFireSeconds: 3,
  /** Phase 2: he walks at the hero, sets off every vent near it and bursts into flame around himself. */
  surgeImps: 6,
  lavaEvery: 4,
  lavaDamage: 22,
  novaEvery: 5,
  novaWarn: 1.1,
  novaRadius: 4.5,
  novaDamage: 24,
  /** Phase 3: lines of fire from him in a cross, turned 45° each time. */
  crossEvery: 3.8,
  crossWarn: 1.2,
  crossLength: 16,
  crossWidth: 1.1,
  crossDamage: 26,
  crossBurn: 1,
  /**
   * Doom meteor (his ultimate): one huge meteor on where the hero stands, and burning ground where
   * it lands for `doomFireSeconds` (a little smaller than the blast). The blow itself sets no fire:
   * half the hero's HP is enough.
   */
  doomRadius: 6,
  doomFireRadius: 4.5,
  doomFireSeconds: 6,
  castTime: 1.0,
} as const;

export const FEATHERED_CHIEF = {
  /** Seconds between attack patterns; patterns cycle war cry, leap, spears. */
  every: 3.2,
  /** Starts a leap or spears when the hero is this close (the war cry needs no reach). */
  reach: 11,
  /** War cry: the lizardfolk around him run this much faster (each once), every other one calls warriors. */
  cryRadius: 10,
  cryHaste: 1.3,
  cryWarriors: 4,
  castTime: 1.0,
  /** Leap: he lands where the hero stood, hitting all around and leaving a poison pool. */
  leapWarn: 1.1,
  leapRadius: 3,
  leapDamage: 22,
  leapPoolSeconds: 5,
  /** Spears: three lines thrown in a fan at the hero. */
  spears: 3,
  spearSpread: 0.38,
  spearWarn: 0.85,
  spearLength: 12,
  spearWidth: 0.7,
  spearDamage: 18,
} as const;

export const SUN_PRIESTESS = {
  keepDistance: 6,
  /** Sun beams: lines from her all around, turned a little each time (more of them when risen). */
  beamEvery: 5,
  beams: 3,
  risenBeams: 4,
  beamTurn: (40 * Math.PI) / 180,
  beamWarn: 1.2,
  beamLength: 15,
  beamWidth: 0.9,
  beamDamage: 22,
  /** Corona: burning light over everything around the hero but a few safe circles. */
  coronaEvery: 9,
  coronaWarn: 2.2,
  coronaRadius: 13,
  coronaSafe: 3,
  coronaSafeRadius: 1.9,
  coronaDamage: 30,
  /** Calls blowgun hunters around herself. */
  summonEvery: 12,
  summonCount: 4,
  /** At this HP share the swamp rises: every pool grows by `grow`. */
  riseAt: 0.5,
  grow: 1.5,
  /**
   * Eclipse (her ultimate): burning light over everything around the hero but the poison pools,
   * up to `eclipsePools` of those nearest it within `eclipseReach` but at least `eclipseMinDistance`
   * away (shelter that poisons and slows).
   */
  eclipseRadius: 15,
  eclipsePools: 3,
  eclipseReach: 12,
  /** Pools closer than this to the hero give no shelter: it has to run for one. */
  eclipseMinDistance: 4,
  /** Where no pool is near: one safe circle this far away, this big. */
  eclipseFallback: 6,
  eclipseFallbackRadius: 2.2,
  /** Seconds kept clear between an eclipse landing and the next corona. */
  eclipseGap: 0.5,
  castTime: 1.0,
} as const;

export const AVENGER = {
  /** Seconds between attack patterns; patterns cycle whirl, leap, storm of blades. */
  every: 3,
  /** Below this HP share, vengeance: every pattern comes this much sooner and he runs faster. */
  vengeanceAt: 0.5,
  vengeanceEvery: 0.65,
  vengeanceHaste: 1.25,
  /** Starts a whirl or leap when the hero is this close. */
  reach: 11,
  /** Whirl: he spins down a wide line at the hero. */
  whirlWarn: 0.9,
  whirlLength: 10,
  whirlWidth: 2.2,
  whirlDamage: 20,
  /** Leap: he lands where the hero stood, hitting all around. */
  leapWarn: 1.1,
  leapRadius: 3,
  leapDamage: 22,
  /** Storm of blades: a ring of blades around himself, then a wider ring a beat later. */
  stormWarn: 1,
  stormRadius: 3.5,
  stormOuter: 6.5,
  stormDelay: 0.7,
  stormDamage: 22,
} as const;

export const ARCHANGEL = {
  keepDistance: 5,
  /** Holy swords: a fan of lines from her at the hero. */
  swordEvery: 4.5,
  swords: 5,
  swordSpread: 0.32,
  swordWarn: 1,
  swordLength: 15,
  swordWidth: 0.8,
  swordDamage: 22,
  /** Judgement: every pillar near the hero lights up and its light strikes down. */
  judgementEvery: 9,
  judgementWarn: 1.6,
  judgementSeconds: 5,
  judgementDamage: 28,
  /** Calls pegasus knights and apprentices around herself, by turns. */
  summonEvery: 15,
  summonKnights: 2,
  summonApprentices: 3,
  /**
   * Final judgement (her ultimate): light falls on everything around the hero but one pillar about
   * `finalSafeAt` metres away, on her side. First this long after she arrives, then every `finalEvery`.
   */
  finalFirst: 12,
  finalEvery: 20,
  finalRadius: 15,
  finalSafeAt: 6,
  finalReach: 12,
  /**
   * How much a pillar's distance from her counts against it, next to its distance from `finalSafeAt`:
   * the shelter tends to lie on her side, so dodging brings the hero back into the fight.
   */
  finalTowardHer: 0.5,
  /** The first time she falls she lies for `reviveSeconds` (untouchable), then rises with this share of her max HP. */
  reviveSeconds: 3,
  reviveHp: 0.5,
  /**
   * Risen, she takes turns warding herself against blades (physical) and spells (magic): each
   * aura lasts `auraSeconds` and the next comes `auraEvery` after it began, the first `auraFirst`
   * after she rises.
   */
  auraFirst: 2,
  auraEvery: 12,
  auraSeconds: 6,
  /** Risen, she radiates blades. */
  radianceEvery: 3.2,
  radianceShots: 10,
  radianceSpeed: 8,
  radianceDamage: 14,
  /** Judgement comes this much sooner once she has risen. */
  risenJudgement: 0.7,
  castTime: 1.0,
} as const;

export const OGRE = {
  /** Seconds between moves; they cycle taunt, leap, throw. */
  every: 3.2,
  /** Starts a leap or a throw when the hero is this close (the taunt needs no reach). */
  reach: 11,
  /** Below this HP share he rages: every move comes this much sooner and he runs faster. */
  rageAt: 0.5,
  rageEvery: 0.65,
  rageHaste: 1.2,
  /** Taunt: the men around him run this much faster (each once); every other one calls halberdiers. */
  tauntRadius: 10,
  tauntHaste: 1.3,
  tauntGuards: 4,
  castTime: 1.0,
  /** Leap: he lands where the hero stood, hitting all around. */
  leapWarn: 1.1,
  leapRadius: 3,
  leapDamage: 22,
  /** Throw: he grabs the nearest peasant within `grab` (or drags one out) and hurls it at the hero. */
  grab: 9,
  /** Holding it up, then its flight; the circle under the hero shows for both. */
  liftTime: 0.5,
  flight: 0.9,
  throwRadius: 2.2,
  throwDamage: 20,
  /** The peasant lies this long where it lands before it gets up. */
  daze: 0.8,
} as const;

export const ARCHMAGE = {
  keepDistance: 5.5,
  /** Arcane missiles: a fan at the hero, wider once the banners are his again. */
  missileEvery: 2.6,
  missiles: 5,
  risenMissiles: 7,
  /** Angle between two missiles of a fan. */
  missileGap: 0.2,
  missileSpeed: 9.5,
  missileDamage: 12,
  /** Blink: with the hero within `blinkNear`, he is gone after `blinkWarn` and the spot blows up. */
  blinkNear: 3,
  blinkEvery: 9,
  blinkWarn: 0.6,
  blinkDistance: 8,
  blinkRadius: 2.8,
  blinkDamage: 18,
  /** Royal guard: knights and halberdiers around him, by turns. */
  summonEvery: 14,
  summonKnights: 2,
  summonHalberdiers: 4,
  /** At this HP share he takes back every gold banner within `retakeReach` of the hero. */
  retakeAt: 0.5,
  retakeReach: 24,
  /**
   * Royal verdict (his ultimate): violet light on everything around the hero but the ground our
   * gold banners guard, those within `verdictReach`; with none, one safe circle nearby.
   */
  verdictRadius: 15,
  verdictReach: 12,
  verdictFallback: 6,
  verdictFallbackRadius: 2.4,
  castTime: 1.0,
} as const;

const ICE = 0x7fd8ff;
/** Ultimates' names, shown on screen and on the health bar while they are coming. */
const HARVEST = "靈魂收割";
const DOOM = "末日隕石";
const ECLIPSE = "日蝕";
/** The eclipse's darkened light: sunlight yellow would vanish on the swamp's ground. */
const ECLIPSE_SHADOW = 0x8a3cff;
/** The Ash Duke's status in each phase (what the bar says when no ultimate is coming). */
const DUKE_PHASE: Record<DukePhase, string> = { 1: "", 2: "熔岩湧動", 3: "灰燼審判" };
const SHADOW = 0x9a5aff;
const SLASH = 0xff2a55;
const SKELETON = ENEMY_INDEX.skeleton;
const NECROMANCER = ENEMY_INDEX.necromancer;
const IMP = ENEMY_INDEX.imp;
const FIRE = 0xff6a1a;
const EMBER = 0xffb040;
const SCALE_WARRIOR = ENEMY_INDEX.scaleWarrior;
const BLOWGUN = ENEMY_INDEX.blowgunHunter;
const SUN = 0xffd04a;
const WAR = 0xff8a3a;
const HOLY = 0xffd870;
/** The Archangel's aura against spells (her aura against blades is HOLY). */
const SPELL_WARD = 0x7fb8ff;
/** The safe circle of her final judgement where no pillars stand (they always do in heaven). */
const FINAL_SAFE_RADIUS = 2.6;
const PEGASUS = ENEMY_INDEX.pegasusKnight;
const APPRENTICE = ENEMY_INDEX.angelApprentice;
const PEASANT = ENEMY_INDEX.peasant;
const HALBERDIER = ENEMY_INDEX.halberdier;
const ROYAL_KNIGHT = ENEMY_INDEX.royalKnight;
const ARCANE = 0xc070ff;
/** The usurper's ultimate, and its light: deeper than his missiles, clear of the grey-blue ground. */
const VERDICT = "王權裁決";
const VERDICT_LIGHT = 0xa03cff;
const CROWNED = "奪回王旗";
const RAGE = "狂暴";
/** Kinds the Chief's war cry rouses: the lizardfolk. */
const LIZARDFOLK = new Set(
  (
    [
      "reedGatherer",
      "scaleWarrior",
      "dartThrower",
      "blowgunHunter",
      "chameleonShaman",
      "runnerRider",
    ] as const
  ).map((id) => ENEMY_INDEX[id]),
);

/** 死亡騎士: closes in, then three telegraphed cleaves in a row; every third pattern raises an escort. */
export class DeathKnightBrain implements BossBrain {
  readonly enemy = "deathKnight" as const;
  status = "";
  private timer: number = DEATH_KNIGHT.every;
  private slashesLeft = 0;
  private patterns = 0;

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, dt, now, hx, hz } = ctx;
    const dx = hx - s.x[i];
    const dz = hz - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    this.timer -= dt;

    if (this.slashesLeft > 0) {
      s.mode[i] = MODE.hold;
      if (this.timer > 0) return;
      hazards.strike(now, DEATH_KNIGHT.slashWarn, DEATH_KNIGHT.slashDamage, {
        shape: "arc",
        x: s.x[i],
        z: s.z[i],
        dirX: dx,
        dirZ: dz,
        radius: DEATH_KNIGHT.slashRadius,
        halfAngle: DEATH_KNIGHT.slashHalfAngle,
        color: SLASH,
      });
      s.act(i, ANIM.attack, DEATH_KNIGHT.slashGap);
      this.slashesLeft--;
      this.timer = this.slashesLeft > 0 ? DEATH_KNIGHT.slashGap : DEATH_KNIGHT.every;
      if (this.slashesLeft === 0) this.status = "";
      return;
    }

    // Between patterns: walk at the hero.
    if (s.mode[i] !== MODE.chase) {
      s.mode[i] = MODE.chase;
      s.walk(i);
    }
    if (this.timer > 0) return;
    this.patterns++;
    if (this.patterns % DEATH_KNIGHT.summonEvery === 0) {
      s.act(i, ANIM.cast, DEATH_KNIGHT.castTime);
      const count = Math.min(DEATH_KNIGHT.summonCount, s.summonRoom);
      for (let k = 0; k < count; k++) {
        const a = (k / DEATH_KNIGHT.summonCount) * Math.PI * 2;
        s.spawnAt(s.x[i] + Math.cos(a) * 1.8, s.z[i] + Math.sin(a) * 1.8, ctx.baseHp, SKELETON, hx, hz);
      }
      ctx.effects?.ring(s.x[i], s.z[i], 2.5, SHADOW, 0.5);
      ctx.hazards.cues?.emit("summon", s.x[i], s.z[i]);
      this.timer = DEATH_KNIGHT.every;
    } else if (d <= DEATH_KNIGHT.reach) {
      this.slashesLeft = DEATH_KNIGHT.slashes;
      this.status = "斬擊！";
      this.timer = 0;
    } else {
      // Not close enough yet: try again shortly.
      this.patterns--;
      this.timer = 0.3;
    }
  }
}

type LichPhase = 1 | 2 | 3;

/**
 * 巫妖王, three phases:
 * 1. Keeps its distance, fires frost bolts and an ice ring with one safe gap.
 * 2. At two thirds HP: invulnerable while four necromancers stand around the hero, rooted, channelling.
 * 3. When they fall: frost storms that cover everything but a few safe circles, plus rings.
 */
export class LichKingBrain implements BossBrain {
  readonly enemy = "lichKing" as const;
  status = "";
  phase: LichPhase = 1;
  private ringTimer: number = LICH_KING.ringEvery * 0.6;
  private boltTimer: number = LICH_KING.boltEvery;
  private stormTimer: number = LICH_KING.stormEvery * 0.5;
  private harvestTimer: number = ULTIMATE.first;
  private harvestUntil = 0;
  private castUntil = 0;
  private readonly adds: number[] = [];

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now, hx, hz } = ctx;
    const dx = s.x[i] - hx;
    const dz = s.z[i] - hz;
    const d = Math.hypot(dx, dz) || 1;
    if (now >= this.castUntil) {
      s.mode[i] = MODE.goal;
      s.goalSpeed[i] = 0;
      s.goalX[i] = hx + (dx / d) * LICH_KING.keepDistance;
      s.goalZ[i] = hz + (dz / d) * LICH_KING.keepDistance;
      if (s.anim[i] !== ANIM.walk) s.walk(i);
    } else {
      s.mode[i] = MODE.hold;
    }

    if (this.phase === 1 && s.hp[i] <= s.maxHp[i] * LICH_KING.addsAt) this.summonAdds(ctx, i);
    if (this.phase === 2) {
      // Stay untouchable until every necromancer is gone.
      for (let k = this.adds.length - 1; k >= 0; k--) {
        const j = s.indexOf(this.adds[k]);
        if (j < 0 || !s.isAlive(j)) this.adds.splice(k, 1);
      }
      this.status = `無敵：剩 ${this.adds.length} 名死靈法師`;
      if (this.adds.length === 0) {
        this.phase = 3;
        this.status = "";
        s.invulnerable[i] = 0;
        ctx.effects?.blast(s.x[i], s.z[i], 3, ICE);
        ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 3);
      }
    }

    this.boltTimer -= dt;
    if (this.boltTimer <= 0) {
      this.boltTimer = LICH_KING.boltEvery;
      this.frostBolts(ctx, i);
    }
    if (this.phase !== 2) {
      this.ringTimer -= dt;
      if (this.ringTimer <= 0) {
        this.ringTimer = this.phase === 3 ? LICH_KING.ringEvery * 1.6 : LICH_KING.ringEvery;
        this.iceRing(ctx, i);
      }
    }
    if (this.phase === 3) {
      this.stormTimer -= dt;
      if (this.stormTimer <= 0) {
        this.stormTimer = LICH_KING.stormEvery;
        this.storm(ctx, i);
      }
    }
    this.harvestTimer -= dt;
    if (this.harvestTimer <= 0) {
      this.harvestTimer = ULTIMATE.every;
      this.harvest(ctx, i);
    }
    if (now < this.harvestUntil) this.status = HARVEST;
    else if (this.status === HARVEST) this.status = "";
  }

  private cast(ctx: BossContext, i: number, seconds: number = LICH_KING.castTime): void {
    ctx.swarm.act(i, ANIM.cast, seconds);
    this.castUntil = ctx.now + seconds;
  }

  /** His ultimate: frost over everything but the ground at his feet, where he stands channelling it. */
  private harvest(ctx: BossContext, i: number): void {
    const { swarm: s, now, hx, hz } = ctx;
    this.cast(ctx, i, ULTIMATE.warn);
    this.harvestUntil = now + ULTIMATE.warn;
    // His other frost waits until this has landed.
    this.ringTimer = Math.max(this.ringTimer, ULTIMATE.warn + 0.5);
    this.stormTimer = Math.max(this.stormTimer, ULTIMATE.warn + 0.5);
    ultimate(ctx, i, HARVEST, {
      shape: "storm",
      x: hx,
      z: hz,
      radius: LICH_KING.harvestRadius,
      safe: [s.x[i], s.z[i]],
      safeRadius: LICH_KING.harvestSafeRadius,
      color: ICE,
    });
  }

  private frostBolts(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, hx, hz } = ctx;
    const base = Math.atan2(hz - s.z[i], hx - s.x[i]);
    const n = LICH_KING.bolts;
    for (let k = 0; k < n; k++) {
      const a = base + (k - (n - 1) / 2) * (LICH_KING.boltSpread / (n - 1)) * 2;
      hazards.shoot(
        s.x[i],
        s.z[i],
        Math.cos(a),
        Math.sin(a),
        LICH_KING.boltSpeed,
        LICH_KING.boltDamage,
        18,
        ICE,
      );
    }
  }

  /** A ring around the lich with one gap, turned roughly toward the hero so it can be reached. */
  private iceRing(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz, rng } = ctx;
    const toHero = Math.atan2(hz - s.z[i], hx - s.x[i]);
    const gap = toHero + (rng() - 0.5) * Math.PI * 0.9;
    this.cast(ctx, i);
    hazards.strike(now, LICH_KING.ringWarn, LICH_KING.ringDamage, {
      shape: "ring",
      x: s.x[i],
      z: s.z[i],
      inner: LICH_KING.ringInner,
      radius: LICH_KING.ringOuter,
      dirX: Math.cos(gap),
      dirZ: Math.sin(gap),
      halfAngle: LICH_KING.ringGap,
      color: ICE,
    });
  }

  private summonAdds(ctx: BossContext, i: number): void {
    const { swarm: s, hx, hz, rng } = ctx;
    this.phase = 2;
    s.invulnerable[i] = 1;
    this.cast(ctx, i);
    const hp = ctx.baseHp * ENEMIES.necromancer.hpMul * LICH_KING.necromancerHpMul;
    const start = rng() * Math.PI * 2;
    for (let k = 0; k < LICH_KING.necromancers; k++) {
      const a = start + (k / LICH_KING.necromancers) * Math.PI * 2;
      const r = LICH_KING.necromancerDistance;
      const j = s.spawnAt(hx + Math.cos(a) * r, hz + Math.sin(a) * r, hp, NECROMANCER, hx, hz);
      if (j < 0) continue;
      // They stand and channel the ward: the hero has to go to them, not chase them.
      s.phase[j] = RITUAL;
      s.mode[j] = MODE.hold;
      s.act(j, ANIM.cast);
      this.adds.push(s.uid[j]);
    }
    ctx.effects?.ring(s.x[i], s.z[i], 4, SHADOW, 0.6);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  /** Frost everywhere around the hero except a few safe circles nearby. */
  private storm(ctx: BossContext, i: number): void {
    const { hazards, now, hx, hz, rng } = ctx;
    this.cast(ctx, i);
    const safe: number[] = [];
    const start = rng() * Math.PI * 2;
    for (let k = 0; k < LICH_KING.stormSafe; k++) {
      const a = start + (k / LICH_KING.stormSafe) * Math.PI * 2 + (rng() - 0.5) * 0.6;
      const r = 2.5 + rng() * 3;
      safe.push(hx + Math.cos(a) * r, hz + Math.sin(a) * r);
    }
    hazards.strike(now, LICH_KING.stormWarn, LICH_KING.stormDamage, {
      shape: "storm",
      x: hx,
      z: hz,
      radius: LICH_KING.stormRadius,
      safe,
      safeRadius: LICH_KING.stormSafeRadius,
      color: ICE,
    });
  }
}

/** Call `count` enemies of `kind` in a circle around boss `i`. */
export function summonRing(ctx: BossContext, i: number, kind: number, count: number, color: number): void {
  const { swarm: s, hx, hz } = ctx;
  const hp = ctx.baseHp * ENEMIES[ENEMY_IDS[kind]].hpMul;
  const room = Math.min(count, s.summonRoom);
  for (let k = 0; k < room; k++) {
    const a = (k / count) * Math.PI * 2;
    s.spawnAt(s.x[i] + Math.cos(a) * 1.8, s.z[i] + Math.sin(a) * 1.8, hp, kind, hx, hz);
  }
  ctx.effects?.ring(s.x[i], s.z[i], 2.5, color, 0.5);
  ctx.hazards.cues?.emit("summon", s.x[i], s.z[i]);
}

/**
 * 深淵處刑者: closes in, chops twice along a line and then slams the ground all around itself, so
 * the hero must first sidestep and then back off; every third pattern calls a pack of imps.
 */
export class AbyssExecutionerBrain implements BossBrain {
  readonly enemy = "abyssExecutioner" as const;
  status = "";
  private timer: number = EXECUTIONER.every;
  /** Steps left in the current pattern: the chops, then the slam. */
  private stepsLeft = 0;
  private patterns = 0;

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, dt, now, hx, hz } = ctx;
    const dx = hx - s.x[i];
    const dz = hz - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    this.timer -= dt;

    if (this.stepsLeft > 0) {
      s.mode[i] = MODE.hold;
      if (this.timer > 0) return;
      if (this.stepsLeft > 1) {
        hazards.strike(now, EXECUTIONER.chopWarn, EXECUTIONER.chopDamage, {
          shape: "line",
          x: s.x[i],
          z: s.z[i],
          dirX: dx / d,
          dirZ: dz / d,
          length: EXECUTIONER.chopLength,
          width: EXECUTIONER.chopWidth,
          color: SLASH,
        });
        s.act(i, ANIM.attack, EXECUTIONER.chopGap);
        this.timer = EXECUTIONER.chopGap;
      } else {
        hazards.strike(now, EXECUTIONER.slamWarn, EXECUTIONER.slamDamage, {
          shape: "circle",
          x: s.x[i],
          z: s.z[i],
          radius: EXECUTIONER.slamRadius,
          burn: EXECUTIONER.slamBurn,
          color: FIRE,
        });
        s.act(i, ANIM.cast, EXECUTIONER.slamWarn + 0.3);
        this.timer = EXECUTIONER.every;
        this.status = "";
      }
      this.stepsLeft--;
      return;
    }

    if (s.mode[i] !== MODE.chase) {
      s.mode[i] = MODE.chase;
      s.walk(i);
    }
    if (this.timer > 0) return;
    this.patterns++;
    if (this.patterns % EXECUTIONER.summonEvery === 0) {
      s.act(i, ANIM.cast, EXECUTIONER.castTime);
      summonRing(ctx, i, IMP, EXECUTIONER.summonCount, FIRE);
      this.timer = EXECUTIONER.every;
    } else if (d <= EXECUTIONER.reach) {
      this.stepsLeft = EXECUTIONER.chops + 1;
      this.status = "處刑！";
      this.timer = 0;
    } else {
      this.patterns--;
      this.timer = 0.3;
    }
  }
}

type DukePhase = 1 | 2 | 3;

/**
 * 灰燼公爵, three phases:
 * 1. Keeps his distance, throws fireballs and calls meteors on and around the hero.
 * 2. At 60% HP (or 75 s into the fight, so he cannot hang back forever), the lava surge: he walks
 *    at the hero, every vent near it erupts in turn and fire bursts around him; imps pour out.
 * 3. At 30% HP, judgement: he keeps his distance again and sends lines of fire out in a turning
 *    cross, with meteors between that leave pools of fire.
 */
export class AshDukeBrain implements BossBrain {
  readonly enemy = "ashDuke" as const;
  status = "";
  phase: DukePhase = 1;
  private boltTimer: number = ASH_DUKE.boltEvery;
  private meteorTimer: number = ASH_DUKE.meteorEvery * 0.6;
  private lavaTimer = 0;
  private novaTimer = 0;
  private crossTimer = 0;
  private crossTurn = 0;
  private castUntil = 0;
  /** When phase 1 ends even if he is barely hurt (set on his first update). */
  private surgeBy = -1;
  private doomTimer: number = ULTIMATE.first;
  private doomUntil = 0;
  /**
   * Meteors still falling that leave fire: (time it lands, x, z, fire radius, seconds) quintuples;
   * each lights burning ground on landing (phase-3 meteors and the doom meteor).
   */
  private readonly pools: number[] = [];

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now, hx, hz } = ctx;
    if (this.surgeBy < 0) this.surgeBy = now + ASH_DUKE.surgeAfter;
    if (this.phase === 1 && (s.hp[i] <= s.maxHp[i] * ASH_DUKE.surgeAt || now >= this.surgeBy))
      this.surge(ctx, i);
    if (this.phase === 2 && s.hp[i] <= s.maxHp[i] * ASH_DUKE.judgementAt) this.judgement(ctx, i);
    this.move(ctx, i);
    this.lightPools(ctx);

    this.boltTimer -= dt;
    if (this.boltTimer <= 0) {
      this.boltTimer = ASH_DUKE.boltEvery;
      this.fireballs(ctx, i);
    }
    if (this.phase !== 2) {
      this.meteorTimer -= dt;
      if (this.meteorTimer <= 0) {
        this.meteorTimer = this.phase === 3 ? ASH_DUKE.meteorEvery * 0.8 : ASH_DUKE.meteorEvery;
        this.meteors(ctx, i);
      }
    }
    if (this.phase === 2) {
      this.lavaTimer -= dt;
      if (this.lavaTimer <= 0) {
        this.lavaTimer = ASH_DUKE.lavaEvery;
        ctx.eruptions?.erupt(now, hx, hz, Infinity, ASH_DUKE.lavaDamage, ctx.hazards, ctx.rng);
      }
      this.novaTimer -= dt;
      if (this.novaTimer <= 0) {
        this.novaTimer = ASH_DUKE.novaEvery;
        this.cast(ctx, i);
        ctx.hazards.strike(now, ASH_DUKE.novaWarn, ASH_DUKE.novaDamage, {
          shape: "circle",
          x: s.x[i],
          z: s.z[i],
          radius: ASH_DUKE.novaRadius,
          color: FIRE,
        });
      }
    }
    if (this.phase === 3) {
      this.crossTimer -= dt;
      if (this.crossTimer <= 0) {
        this.crossTimer = ASH_DUKE.crossEvery;
        this.cross(ctx, i);
      }
    }
    this.doomTimer -= dt;
    if (this.doomTimer <= 0) {
      this.doomTimer = ULTIMATE.every;
      this.doom(ctx, i);
    }
    if (now < this.doomUntil) this.status = DOOM;
    else if (this.status === DOOM) this.status = DUKE_PHASE[this.phase];
  }

  /** His ultimate: one huge meteor on the hero, and a field of fire where it lands. */
  private doom(ctx: BossContext, i: number): void {
    const { now, hx, hz } = ctx;
    this.cast(ctx, i);
    this.doomUntil = now + ULTIMATE.warn;
    this.meteorTimer = Math.max(this.meteorTimer, ULTIMATE.warn + 0.5);
    ultimate(ctx, i, DOOM, {
      shape: "circle",
      x: hx,
      z: hz,
      radius: ASH_DUKE.doomRadius,
      color: FIRE,
    });
    this.pools.push(now + ULTIMATE.warn, hx, hz, ASH_DUKE.doomFireRadius, ASH_DUKE.doomFireSeconds);
  }

  /** Phase 2 walks at the hero; the others hover at a distance. Casting roots him. */
  private move(ctx: BossContext, i: number): void {
    const { swarm: s, now, hx, hz } = ctx;
    if (now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    if (this.phase === 2) {
      if (s.mode[i] !== MODE.chase) {
        s.mode[i] = MODE.chase;
        s.walk(i);
      }
      return;
    }
    const dx = s.x[i] - hx;
    const dz = s.z[i] - hz;
    const d = Math.hypot(dx, dz) || 1;
    s.mode[i] = MODE.goal;
    s.goalSpeed[i] = 0;
    s.goalX[i] = hx + (dx / d) * ASH_DUKE.keepDistance;
    s.goalZ[i] = hz + (dz / d) * ASH_DUKE.keepDistance;
    if (s.anim[i] !== ANIM.walk) s.walk(i);
  }

  /** Light the pools of the meteors that have landed. */
  private lightPools(ctx: BossContext): void {
    const pools = this.pools;
    let kept = 0;
    for (let k = 0; k < pools.length; k += 5) {
      if (ctx.now < pools[k]) {
        for (let m = 0; m < 5; m++) pools[kept++] = pools[k + m];
        continue;
      }
      ctx.hazards.fire(ctx.now, pools[k + 4], {
        shape: "circle",
        x: pools[k + 1],
        z: pools[k + 2],
        radius: pools[k + 3],
        burn: 1,
        burnLethal: true,
        color: EMBER,
      });
    }
    pools.length = kept;
  }

  private cast(ctx: BossContext, i: number): void {
    ctx.swarm.act(i, ANIM.cast, ASH_DUKE.castTime);
    this.castUntil = ctx.now + ASH_DUKE.castTime;
  }

  private surge(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.phase = 2;
    this.status = DUKE_PHASE[2];
    this.cast(ctx, i);
    this.lavaTimer = ASH_DUKE.castTime;
    this.novaTimer = ASH_DUKE.novaEvery * 0.5;
    summonRing(ctx, i, IMP, ASH_DUKE.surgeImps, FIRE);
    ctx.effects?.blast(s.x[i], s.z[i], 3, FIRE);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  private judgement(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.phase = 3;
    this.status = DUKE_PHASE[3];
    this.crossTimer = ASH_DUKE.castTime;
    ctx.effects?.blast(s.x[i], s.z[i], 3, EMBER);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 3);
  }

  private fireballs(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, hx, hz } = ctx;
    const base = Math.atan2(hz - s.z[i], hx - s.x[i]);
    const n = ASH_DUKE.bolts;
    for (let k = 0; k < n; k++) {
      const a = base + (k - (n - 1) / 2) * (ASH_DUKE.boltSpread / (n - 1)) * 2;
      hazards.shoot(
        s.x[i],
        s.z[i],
        Math.cos(a),
        Math.sin(a),
        ASH_DUKE.boltSpeed,
        ASH_DUKE.boltDamage,
        18,
        FIRE,
        ASH_DUKE.boltBurn,
      );
    }
  }

  private meteors(ctx: BossContext, i: number): void {
    const { hazards, now, hx, hz, rng } = ctx;
    this.cast(ctx, i);
    for (let k = 0; k < ASH_DUKE.meteors; k++) {
      const a = rng() * Math.PI * 2;
      const r = k === 0 ? 0 : 2 + rng() * (ASH_DUKE.meteorScatter - 2);
      const x = hx + Math.cos(a) * r;
      const z = hz + Math.sin(a) * r;
      hazards.strike(now, ASH_DUKE.meteorWarn, ASH_DUKE.meteorDamage, {
        shape: "circle",
        x,
        z,
        radius: ASH_DUKE.meteorRadius,
        burn: ASH_DUKE.meteorBurn,
        burnLethal: true,
        color: EMBER,
      });
      // Judgement: where a meteor lands, the ground burns on (lit only once it has landed).
      if (this.phase === 3)
        this.pools.push(
          now + ASH_DUKE.meteorWarn,
          x,
          z,
          ASH_DUKE.meteorRadius * 0.8,
          ASH_DUKE.meteorFireSeconds,
        );
    }
  }

  private cross(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now } = ctx;
    this.cast(ctx, i);
    const turn = this.crossTurn++ % 2 === 0 ? 0 : Math.PI / 4;
    for (let k = 0; k < 4; k++) {
      const a = turn + (k * Math.PI) / 2;
      hazards.strike(now, ASH_DUKE.crossWarn, ASH_DUKE.crossDamage, {
        shape: "line",
        x: s.x[i],
        z: s.z[i],
        dirX: Math.cos(a),
        dirZ: Math.sin(a),
        length: ASH_DUKE.crossLength,
        width: ASH_DUKE.crossWidth,
        burn: ASH_DUKE.crossBurn,
        burnLethal: true,
        color: FIRE,
      });
    }
  }
}

type ChiefMove = "cry" | "leap" | "spears";
const CHIEF_CYCLE: readonly ChiefMove[] = ["cry", "leap", "spears"];

/**
 * 羽冠酋長: runs the hero down and cycles three moves: a war cry that hastens the lizardfolk
 * around him (every other one calls scale warriors), a leap onto where the hero stood that leaves a
 * poison pool, and a fan of three spears.
 */
export class FeatheredChiefBrain implements BossBrain {
  readonly enemy = "featheredChief" as const;
  status = "";
  private timer: number = FEATHERED_CHIEF.every;
  private moves = 0;
  private cries = 0;
  private castUntil = 0;
  /** A leap in the air: when it lands and where. */
  private landAt = -1;
  private landX = 0;
  private landZ = 0;
  /** Lizardfolk already hastened (by uid), so cries do not stack. */
  private readonly roused = new Set<number>();

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now, hx, hz } = ctx;
    this.timer -= dt;
    if (this.landAt >= 0) {
      if (now < this.landAt) return;
      this.land(ctx, i);
    }
    if (now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    if (s.mode[i] !== MODE.chase) {
      s.mode[i] = MODE.chase;
      s.walk(i);
      this.status = "";
    }
    if (this.timer > 0) return;
    const move = CHIEF_CYCLE[this.moves % CHIEF_CYCLE.length];
    const d = Math.hypot(hx - s.x[i], hz - s.z[i]);
    if (move !== "cry" && d > FEATHERED_CHIEF.reach) {
      this.timer = 0.3;
      return;
    }
    this.moves++;
    this.timer = FEATHERED_CHIEF.every;
    if (move === "cry") this.warCry(ctx, i);
    else if (move === "leap") this.leap(ctx, i);
    else this.spears(ctx, i);
  }

  private warCry(ctx: BossContext, i: number): void {
    const { swarm: s, now } = ctx;
    this.status = "戰吼";
    s.act(i, ANIM.cast, FEATHERED_CHIEF.castTime);
    this.castUntil = now + FEATHERED_CHIEF.castTime;
    s.forEachAliveInRadius(s.x[i], s.z[i], FEATHERED_CHIEF.cryRadius, (j) => {
      if (!LIZARDFOLK.has(s.kind[j]) || this.roused.has(s.uid[j])) return;
      this.roused.add(s.uid[j]);
      s.hasten(j, FEATHERED_CHIEF.cryHaste);
    });
    if (this.cries++ % 2 === 1) summonRing(ctx, i, SCALE_WARRIOR, FEATHERED_CHIEF.cryWarriors, WAR);
    ctx.effects?.ring(s.x[i], s.z[i], FEATHERED_CHIEF.cryRadius, WAR, 0.5);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 1);
  }

  /** Jump at where the hero stands now: a warning circle there, and he arrives as it lands. */
  private leap(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    this.status = "躍擊";
    const dx = hx - s.x[i];
    const dz = hz - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    hazards.strike(now, FEATHERED_CHIEF.leapWarn, FEATHERED_CHIEF.leapDamage, {
      shape: "circle",
      x: hx,
      z: hz,
      radius: FEATHERED_CHIEF.leapRadius,
      pool: FEATHERED_CHIEF.leapPoolSeconds,
      color: BALANCE.poison.color,
    });
    s.act(i, ANIM.attack, FEATHERED_CHIEF.leapWarn);
    s.mode[i] = MODE.dash;
    s.goalX[i] = dx / d;
    s.goalZ[i] = dz / d;
    s.goalSpeed[i] = d / FEATHERED_CHIEF.leapWarn;
    this.landAt = now + FEATHERED_CHIEF.leapWarn;
    this.landX = hx;
    this.landZ = hz;
  }

  private land(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.landAt = -1;
    s.moveTo(i, this.landX, this.landZ);
    s.mode[i] = MODE.hold;
    this.castUntil = ctx.now + 0.4;
  }

  private spears(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    this.status = "擲矛";
    const base = Math.atan2(hz - s.z[i], hx - s.x[i]);
    const n = FEATHERED_CHIEF.spears;
    for (let k = 0; k < n; k++) {
      const a = base + (k - (n - 1) / 2) * FEATHERED_CHIEF.spearSpread;
      hazards.strike(now, FEATHERED_CHIEF.spearWarn, FEATHERED_CHIEF.spearDamage, {
        shape: "line",
        x: s.x[i],
        z: s.z[i],
        dirX: Math.cos(a),
        dirZ: Math.sin(a),
        length: FEATHERED_CHIEF.spearLength,
        width: FEATHERED_CHIEF.spearWidth,
        color: SLASH,
      });
    }
    s.act(i, ANIM.attack, FEATHERED_CHIEF.spearWarn);
    this.castUntil = now + FEATHERED_CHIEF.spearWarn;
  }
}

/**
 * 太陽女祭司: keeps her distance and turns sun beams around herself, calls a corona over the hero
 * with a few safe circles, and blowgun hunters to her side. At half HP the swamp rises: every
 * poison pool grows and she casts more beams.
 */
export class SunPriestessBrain implements BossBrain {
  readonly enemy = "sunPriestess" as const;
  status = "";
  risen = false;
  private beamTimer: number = SUN_PRIESTESS.beamEvery * 0.5;
  private coronaTimer: number = SUN_PRIESTESS.coronaEvery;
  private summonTimer: number = SUN_PRIESTESS.summonEvery * 0.5;
  private beamTurn = 0;
  private castUntil = 0;
  private eclipseTimer: number = ULTIMATE.first;
  private eclipseUntil = 0;
  /** When the last corona lands. */
  private coronaLands = 0;
  /** Scratch: the pools an eclipse spares (x, z pairs) and the smallest one's radius. */
  private readonly shelter: number[] = [];

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now } = ctx;
    if (!this.risen && s.hp[i] <= s.maxHp[i] * SUN_PRIESTESS.riseAt) this.rise(ctx, i);
    this.move(ctx, i);
    this.beamTimer -= dt;
    if (this.beamTimer <= 0) {
      this.beamTimer = SUN_PRIESTESS.beamEvery;
      this.beams(ctx, i);
    }
    this.coronaTimer -= dt;
    if (this.coronaTimer <= 0) {
      this.coronaTimer = SUN_PRIESTESS.coronaEvery;
      this.corona(ctx, i);
    }
    this.summonTimer -= dt;
    if (this.summonTimer <= 0) {
      this.summonTimer = SUN_PRIESTESS.summonEvery;
      this.cast(ctx, i);
      summonRing(ctx, i, BLOWGUN, SUN_PRIESTESS.summonCount, SUN);
    }
    this.eclipseTimer -= dt;
    // The eclipse waits for a gap between coronas (whose safe circles are elsewhere), so the two
    // never overlap and the coronas keep their pace: at most about three seconds.
    const clear = now >= this.coronaLands && this.coronaTimer > ULTIMATE.warn + SUN_PRIESTESS.eclipseGap;
    if (this.eclipseTimer <= 0 && clear) {
      this.eclipseTimer = ULTIMATE.every;
      this.eclipse(ctx, i);
    }
    if (now < this.eclipseUntil) this.status = ECLIPSE;
    else if (this.status === ECLIPSE) this.status = this.risen ? "沼澤沸騰" : "";
  }

  /** Her ultimate: burning light over everything but the poison pools near the hero. */
  private eclipse(ctx: BossContext, i: number): void {
    const { now, hx, hz, pools, rng } = ctx;
    const shelter = this.shelter;
    shelter.length = 0;
    // The nearest few pools: keep (distance, x, z, radius) and sort.
    const found: number[][] = [];
    pools?.forEachPool(hx, hz, SUN_PRIESTESS.eclipseReach, (px, pz, r) => {
      const d = Math.hypot(px - hx, pz - hz);
      if (d >= SUN_PRIESTESS.eclipseMinDistance) found.push([d, px, pz, r]);
    });
    const nearest = found.toSorted((a, b) => a[0] - b[0]).slice(0, SUN_PRIESTESS.eclipsePools);
    let radius = Infinity;
    for (const [, px, pz, r] of nearest) {
      shelter.push(px, pz);
      radius = Math.min(radius, r);
    }
    if (shelter.length === 0) {
      const a = rng() * Math.PI * 2;
      shelter.push(
        hx + Math.cos(a) * SUN_PRIESTESS.eclipseFallback,
        hz + Math.sin(a) * SUN_PRIESTESS.eclipseFallback,
      );
      radius = SUN_PRIESTESS.eclipseFallbackRadius;
    }
    this.cast(ctx, i);
    this.eclipseUntil = now + ULTIMATE.warn;
    ultimate(ctx, i, ECLIPSE, {
      shape: "storm",
      x: hx,
      z: hz,
      radius: SUN_PRIESTESS.eclipseRadius,
      safe: shelter,
      safeRadius: radius,
      color: ECLIPSE_SHADOW,
    });
  }

  private move(ctx: BossContext, i: number): void {
    const { swarm: s, now, hx, hz } = ctx;
    if (now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    const dx = s.x[i] - hx;
    const dz = s.z[i] - hz;
    const d = Math.hypot(dx, dz) || 1;
    s.mode[i] = MODE.goal;
    s.goalSpeed[i] = 0;
    s.goalX[i] = hx + (dx / d) * SUN_PRIESTESS.keepDistance;
    s.goalZ[i] = hz + (dz / d) * SUN_PRIESTESS.keepDistance;
    if (s.anim[i] !== ANIM.walk) s.walk(i);
  }

  private cast(ctx: BossContext, i: number): void {
    ctx.swarm.act(i, ANIM.cast, SUN_PRIESTESS.castTime);
    this.castUntil = ctx.now + SUN_PRIESTESS.castTime;
  }

  private rise(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.risen = true;
    this.status = "沼澤沸騰";
    if (ctx.pools) ctx.pools.grow = SUN_PRIESTESS.grow;
    this.cast(ctx, i);
    ctx.effects?.blast(s.x[i], s.z[i], 3, SUN);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  private beams(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now } = ctx;
    this.cast(ctx, i);
    const n = this.risen ? SUN_PRIESTESS.risenBeams : SUN_PRIESTESS.beams;
    const turn = this.beamTurn;
    this.beamTurn += SUN_PRIESTESS.beamTurn;
    for (let k = 0; k < n; k++) {
      const a = turn + (k / n) * Math.PI * 2;
      hazards.strike(now, SUN_PRIESTESS.beamWarn, SUN_PRIESTESS.beamDamage, {
        shape: "line",
        x: s.x[i],
        z: s.z[i],
        dirX: Math.cos(a),
        dirZ: Math.sin(a),
        length: SUN_PRIESTESS.beamLength,
        width: SUN_PRIESTESS.beamWidth,
        color: SUN,
      });
    }
  }

  private corona(ctx: BossContext, i: number): void {
    const { hazards, now, hx, hz, rng } = ctx;
    this.cast(ctx, i);
    const safe: number[] = [];
    const start = rng() * Math.PI * 2;
    for (let k = 0; k < SUN_PRIESTESS.coronaSafe; k++) {
      const a = start + (k / SUN_PRIESTESS.coronaSafe) * Math.PI * 2 + (rng() - 0.5) * 0.6;
      const r = 2.5 + rng() * 3;
      safe.push(hx + Math.cos(a) * r, hz + Math.sin(a) * r);
    }
    this.coronaLands = now + SUN_PRIESTESS.coronaWarn;
    hazards.strike(now, SUN_PRIESTESS.coronaWarn, SUN_PRIESTESS.coronaDamage, {
      shape: "storm",
      x: hx,
      z: hz,
      radius: SUN_PRIESTESS.coronaRadius,
      safe,
      safeRadius: SUN_PRIESTESS.coronaSafeRadius,
      color: SUN,
    });
    this.status = "日冕";
  }
}

type AvengerMove = "whirl" | "leap" | "storm";
const AVENGER_CYCLE: readonly AvengerMove[] = ["whirl", "leap", "storm"];

/**
 * 復仇者: runs the hero down and cycles three moves: a whirl down a wide line at the hero, a leap
 * onto where the hero stood, and a storm of blades in two rings around himself (step out, then
 * back in). Below half HP, vengeance: the moves come sooner and he runs faster.
 */
export class AvengerBrain implements BossBrain {
  readonly enemy = "avenger" as const;
  status = "";
  vengeful = false;
  private timer: number = AVENGER.every;
  private moves = 0;
  private castUntil = 0;
  /** A leap or whirl under way: when it lands and where. */
  private landAt = -1;
  private landX = 0;
  private landZ = 0;
  /** The storm's second, wider ring: when it is called (−1: none). */
  private outerAt = -1;

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now, hx, hz } = ctx;
    if (!this.vengeful && s.hp[i] <= s.maxHp[i] * AVENGER.vengeanceAt) this.vengeance(ctx, i);
    this.timer -= dt;
    if (this.outerAt >= 0 && now >= this.outerAt) this.outerRing(ctx, i);
    if (this.landAt >= 0) {
      if (now < this.landAt) return;
      this.land(ctx, i);
    }
    if (now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    if (s.mode[i] !== MODE.chase) {
      s.mode[i] = MODE.chase;
      s.walk(i);
      this.status = this.vengeful ? "復仇" : "";
    }
    if (this.timer > 0) return;
    const move = AVENGER_CYCLE[this.moves % AVENGER_CYCLE.length];
    if (move !== "storm" && Math.hypot(hx - s.x[i], hz - s.z[i]) > AVENGER.reach) {
      this.timer = 0.3;
      return;
    }
    this.moves++;
    this.timer = AVENGER.every * (this.vengeful ? AVENGER.vengeanceEvery : 1);
    if (move === "whirl") this.whirl(ctx, i);
    else if (move === "leap") this.leap(ctx, i);
    else this.storm(ctx, i);
  }

  private vengeance(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.vengeful = true;
    this.status = "復仇";
    s.hasten(i, AVENGER.vengeanceHaste);
    ctx.effects?.blast(s.x[i], s.z[i], 3, SLASH);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  /** Dash down a line toward the hero, spinning: the line is the warning. */
  private whirl(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    this.status = "旋風斬";
    const dx = hx - s.x[i];
    const dz = hz - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    hazards.strike(now, AVENGER.whirlWarn, AVENGER.whirlDamage, {
      shape: "line",
      x: s.x[i],
      z: s.z[i],
      dirX: dx / d,
      dirZ: dz / d,
      length: AVENGER.whirlLength,
      width: AVENGER.whirlWidth,
      color: SLASH,
    });
    s.act(i, ANIM.cast, AVENGER.whirlWarn);
    s.mode[i] = MODE.hold;
    this.landAt = now + AVENGER.whirlWarn;
    this.landX = s.x[i] + (dx / d) * AVENGER.whirlLength;
    this.landZ = s.z[i] + (dz / d) * AVENGER.whirlLength;
  }

  /** Jump at where the hero stands now: a warning circle there, and he arrives as it lands. */
  private leap(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    this.status = "躍擊";
    const dx = hx - s.x[i];
    const dz = hz - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    hazards.strike(now, AVENGER.leapWarn, AVENGER.leapDamage, {
      shape: "circle",
      x: hx,
      z: hz,
      radius: AVENGER.leapRadius,
      color: SLASH,
    });
    s.act(i, ANIM.attack, AVENGER.leapWarn);
    s.mode[i] = MODE.dash;
    s.goalX[i] = dx / d;
    s.goalZ[i] = dz / d;
    s.goalSpeed[i] = d / AVENGER.leapWarn;
    this.landAt = now + AVENGER.leapWarn;
    this.landX = hx;
    this.landZ = hz;
  }

  private land(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.landAt = -1;
    s.moveTo(i, this.landX, this.landZ);
    s.mode[i] = MODE.hold;
    this.castUntil = ctx.now + 0.4;
  }

  /** A ring of blades around himself; a wider ring follows (rooted until it is called). */
  private storm(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now } = ctx;
    this.status = "劍刃風暴";
    hazards.strike(now, AVENGER.stormWarn, AVENGER.stormDamage, {
      shape: "circle",
      x: s.x[i],
      z: s.z[i],
      radius: AVENGER.stormRadius,
      color: SLASH,
    });
    s.act(i, ANIM.cast, AVENGER.stormWarn + AVENGER.stormDelay);
    this.castUntil = now + AVENGER.stormWarn + AVENGER.stormDelay;
    this.outerAt = now + AVENGER.stormDelay;
  }

  private outerRing(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now } = ctx;
    this.outerAt = -1;
    hazards.strike(now, AVENGER.stormWarn, AVENGER.stormDamage, {
      shape: "ring",
      x: s.x[i],
      z: s.z[i],
      radius: AVENGER.stormOuter,
      inner: AVENGER.stormRadius,
      // A full ring: no safe gap.
      dirX: 1,
      dirZ: 0,
      halfAngle: 0,
      color: SLASH,
    });
  }
}

/**
 * 大天使: keeps her distance, throws fans of holy swords, calls judgement down through every
 * pillar near the hero (they light up and strike), and calls pegasus knights or apprentices. At half HP she
 * spreads her wings: she wards herself once, radiates rings of blades, and judges sooner.
 */
export class ArchangelBrain implements BossBrain {
  readonly enemy = "archangel" as const;
  status = "";
  /** She has fallen once and risen again (phase 2). */
  risen = false;
  /** Until when she lies fallen (0 = standing). */
  private fallenUntil = 0;
  private swordTimer: number = ARCHANGEL.swordEvery * 0.5;
  private judgementTimer: number = ARCHANGEL.judgementEvery * 0.6;
  private summonTimer: number = ARCHANGEL.summonEvery * 0.5;
  private finalTimer: number = ARCHANGEL.finalFirst;
  private radianceTimer = 0;
  private auraTimer = 0;
  private auras = 0;
  private summons = 0;
  private castUntil = 0;
  private judgingUntil = 0;
  private finalUntil = 0;
  private glowAt = 0;
  /** Scratch: the pillar sites a judgement strikes (x, z pairs). */
  private readonly sites: number[] = [];

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now } = ctx;
    if (this.fallenUntil > 0) {
      if (now >= this.fallenUntil) this.rise(ctx, i);
      return;
    }
    // Until she has risen, a killing blow only brings her down.
    s.undying[i] = this.risen ? 0 : 1;
    if (!this.risen && s.hp[i] <= 1) {
      this.fall(ctx, i);
      return;
    }
    this.move(ctx, i);
    this.swordTimer -= dt;
    if (this.swordTimer <= 0) {
      this.swordTimer = ARCHANGEL.swordEvery;
      this.swords(ctx, i);
    }
    this.finalTimer -= dt;
    if (this.finalTimer <= 0) {
      this.finalTimer = ARCHANGEL.finalEvery;
      this.finalJudgement(ctx, i);
    }
    this.judgementTimer -= dt;
    if (this.judgementTimer <= 0) {
      this.judgementTimer = ARCHANGEL.judgementEvery * (this.risen ? ARCHANGEL.risenJudgement : 1);
      this.judgement(ctx, i);
    }
    this.summonTimer -= dt;
    if (this.summonTimer <= 0) {
      this.summonTimer = ARCHANGEL.summonEvery;
      this.cast(ctx, i);
      if (this.summons++ % 2 === 0) summonRing(ctx, i, PEGASUS, ARCHANGEL.summonKnights, HOLY);
      else summonRing(ctx, i, APPRENTICE, ARCHANGEL.summonApprentices, HOLY);
    }
    if (this.risen) {
      this.radianceTimer -= dt;
      if (this.radianceTimer <= 0) {
        this.radianceTimer = ARCHANGEL.radianceEvery;
        this.radiance(ctx, i);
      }
      this.auraTimer -= dt;
      if (this.auraTimer <= 0) {
        this.auraTimer = ARCHANGEL.auraEvery;
        this.aura(ctx, i);
      }
    }
    const resist = s.resisting(i);
    // A faint ring in the aura's colour keeps it visible on her while it holds.
    if (resist && now >= this.glowAt) {
      this.glowAt = now + 0.5;
      ctx.effects?.ring(s.x[i], s.z[i], 1.6, resist === "magic" ? SPELL_WARD : HOLY, 0.5);
    }
    this.status =
      now < this.finalUntil
        ? "最終審判"
        : resist === "physical"
          ? "聖盾：物理減傷"
          : resist === "magic"
            ? "靈光：法術減傷"
            : now < this.judgingUntil
              ? "審判"
              : this.risen
                ? "展翼"
                : "";
  }

  private move(ctx: BossContext, i: number): void {
    const { swarm: s, now, hx, hz } = ctx;
    if (now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    const dx = s.x[i] - hx;
    const dz = s.z[i] - hz;
    const d = Math.hypot(dx, dz) || 1;
    s.mode[i] = MODE.goal;
    s.goalSpeed[i] = 0;
    s.goalX[i] = hx + (dx / d) * ARCHANGEL.keepDistance;
    s.goalZ[i] = hz + (dz / d) * ARCHANGEL.keepDistance;
    if (s.anim[i] !== ANIM.walk) s.walk(i);
  }

  private cast(ctx: BossContext, i: number): void {
    ctx.swarm.act(i, ANIM.cast, ARCHANGEL.castTime);
    this.castUntil = ctx.now + ARCHANGEL.castTime;
  }

  /** The blow that would have killed her: she falls, untouchable, and gathers light to rise. */
  private fall(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.fallenUntil = ctx.now + ARCHANGEL.reviveSeconds;
    this.status = "復活中";
    s.invulnerable[i] = 1;
    s.mode[i] = MODE.hold;
    s.act(i, ANIM.death, ARCHANGEL.reviveSeconds * 0.5);
    ctx.effects?.blast(s.x[i], s.z[i], 2.5, HOLY);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 1);
  }

  private rise(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.fallenUntil = 0;
    this.risen = true;
    this.status = "展翼";
    s.invulnerable[i] = 0;
    s.undying[i] = 0;
    s.hp[i] = s.maxHp[i] * ARCHANGEL.reviveHp;
    this.cast(ctx, i);
    this.radianceTimer = ARCHANGEL.castTime;
    this.auraTimer = ARCHANGEL.auraFirst;
    ctx.announce?.("大天使展翼再臨！");
    ctx.hazards.cues?.emit("ward", s.x[i], s.z[i], 2.2);
    ctx.effects?.blast(s.x[i], s.z[i], 3.5, HOLY);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  /** Blades and spells by turns: most of one kind glances off her for a while. */
  private aura(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    const type = this.auras++ % 2 === 0 ? "physical" : "magic";
    s.resist(i, type, ctx.now + ARCHANGEL.auraSeconds);
    this.glowAt = ctx.now;
    ctx.hazards.cues?.emit("ward", s.x[i], s.z[i], 2.2);
  }

  private swords(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    this.cast(ctx, i);
    const base = Math.atan2(hz - s.z[i], hx - s.x[i]);
    const n = ARCHANGEL.swords;
    for (let k = 0; k < n; k++) {
      const a = base + (k - (n - 1) / 2) * ARCHANGEL.swordSpread;
      hazards.strike(now, ARCHANGEL.swordWarn, ARCHANGEL.swordDamage, {
        shape: "line",
        x: s.x[i],
        z: s.z[i],
        dirX: Math.cos(a),
        dirZ: Math.sin(a),
        length: ARCHANGEL.swordLength,
        width: ARCHANGEL.swordWidth,
        color: HOLY,
      });
    }
  }

  /** Every pillar near the hero lights up (warding the crowd in it) and its light strikes down. */
  private judgement(ctx: BossContext, i: number): void {
    const { hazards, now, hx, hz, pillars } = ctx;
    const def = pillars?.def;
    if (!pillars || !def) return;
    this.cast(ctx, i);
    this.judgingUntil = now + ARCHANGEL.castTime;
    const sites = this.sites;
    sites.length = 0;
    pillars.forEachPillar(hx, hz, def.reach, (x, z) => sites.push(x, z));
    pillars.light(now, hx, hz, Infinity, ctx.rng, hazards.cues, ARCHANGEL.judgementSeconds);
    for (let k = 0; k < sites.length; k += 2) {
      hazards.strike(now, ARCHANGEL.judgementWarn, ARCHANGEL.judgementDamage, {
        shape: "circle",
        x: sites[k],
        z: sites[k + 1],
        radius: def.radius,
        color: HOLY,
      });
    }
  }

  /** Her ultimate: light over everything around the hero but one pillar a short run away. */
  private finalJudgement(ctx: BossContext, i: number): void {
    const { swarm: s, now, hx, hz, pillars, rng } = ctx;
    const bx = s.x[i];
    const bz = s.z[i];
    let sx = 0;
    let sz = 0;
    let best = Infinity;
    pillars?.forEachPillar(hx, hz, ARCHANGEL.finalReach, (px, pz) => {
      const off =
        Math.abs(Math.hypot(px - hx, pz - hz) - ARCHANGEL.finalSafeAt) +
        ARCHANGEL.finalTowardHer * Math.hypot(px - bx, pz - bz);
      if (off < best) {
        best = off;
        sx = px;
        sz = pz;
      }
    });
    if (best === Infinity) {
      const a = rng() * Math.PI * 2;
      sx = hx + Math.cos(a) * ARCHANGEL.finalSafeAt;
      sz = hz + Math.sin(a) * ARCHANGEL.finalSafeAt;
    }
    this.cast(ctx, i);
    this.finalUntil = now + ULTIMATE.warn;
    // Her other judgement waits until this one has landed, so the safe pillar is the only question.
    this.judgementTimer = Math.max(this.judgementTimer, ULTIMATE.warn + 0.5);
    ultimate(ctx, i, "最終審判", {
      shape: "storm",
      x: hx,
      z: hz,
      radius: ARCHANGEL.finalRadius,
      safe: [sx, sz],
      safeRadius: pillars?.def?.radius ?? FINAL_SAFE_RADIUS,
    });
  }

  /** A ring of blades flying out from her. */
  private radiance(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now } = ctx;
    const n = ARCHANGEL.radianceShots;
    const turn = (now * 0.7) % (Math.PI * 2);
    for (let k = 0; k < n; k++) {
      const a = turn + (k / n) * Math.PI * 2;
      hazards.shoot(
        s.x[i],
        s.z[i],
        Math.cos(a),
        Math.sin(a),
        ARCHANGEL.radianceSpeed,
        ARCHANGEL.radianceDamage,
        18,
        HOLY,
      );
    }
  }
}

type OgreMove = "taunt" | "leap" | "throw";
const OGRE_CYCLE: readonly OgreMove[] = ["taunt", "leap", "throw"];

/**
 * 食人魔傭兵: runs the hero down and cycles three moves: a taunt that hastens the men around him
 * (every other one calls halberdiers), a leap onto where the hero stood, and a peasant picked up and
 * hurled at the hero (it gets up again and fights on). Below half HP he rages: the moves come sooner.
 */
export class OgreMercenaryBrain implements BossBrain {
  readonly enemy = "ogreMercenary" as const;
  status = "";
  raging = false;
  private timer: number = OGRE.every;
  private moves = 0;
  private taunts = 0;
  private castUntil = 0;
  /** A leap in the air: when it lands and where. */
  private landAt = -1;
  private landX = 0;
  private landZ = 0;
  /** A peasant held up: its uid, when it flies, and where to. */
  private held = -1;
  private throwAt = 0;
  private throwX = 0;
  private throwZ = 0;
  /** Men already hastened (by uid), so taunts do not stack. */
  private readonly roused = new Set<number>();

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now, hx, hz } = ctx;
    if (!this.raging && s.hp[i] <= s.maxHp[i] * OGRE.rageAt) this.rage(ctx, i);
    this.timer -= dt;
    if (this.landAt >= 0) {
      if (now < this.landAt) return;
      this.land(ctx, i);
    }
    if (this.held >= 0 && now >= this.throwAt) this.hurl(ctx, i);
    if (now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    if (s.mode[i] !== MODE.chase) {
      s.mode[i] = MODE.chase;
      s.walk(i);
      this.status = this.raging ? RAGE : "";
    }
    if (this.timer > 0) return;
    const move = OGRE_CYCLE[this.moves % OGRE_CYCLE.length];
    if (move !== "taunt" && Math.hypot(hx - s.x[i], hz - s.z[i]) > OGRE.reach) {
      this.timer = 0.3;
      return;
    }
    this.moves++;
    this.timer = OGRE.every * (this.raging ? OGRE.rageEvery : 1);
    if (move === "taunt") this.taunt(ctx, i);
    else if (move === "leap") this.leap(ctx, i);
    else this.grab(ctx, i);
  }

  private rage(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.raging = true;
    this.status = RAGE;
    s.hasten(i, OGRE.rageHaste);
    ctx.effects?.blast(s.x[i], s.z[i], 3, WAR);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  private taunt(ctx: BossContext, i: number): void {
    const { swarm: s, now } = ctx;
    this.status = "嘲諷";
    s.act(i, ANIM.cast, OGRE.castTime);
    this.castUntil = now + OGRE.castTime;
    s.forEachAliveInRadius(s.x[i], s.z[i], OGRE.tauntRadius, (j) => {
      if (!s.common(j) || this.roused.has(s.uid[j])) return;
      this.roused.add(s.uid[j]);
      s.hasten(j, OGRE.tauntHaste);
    });
    if (this.taunts++ % 2 === 1) summonRing(ctx, i, HALBERDIER, OGRE.tauntGuards, WAR);
    ctx.effects?.ring(s.x[i], s.z[i], OGRE.tauntRadius, WAR, 0.5);
    ctx.hazards.cues?.emit("taunt", s.x[i], s.z[i], OGRE.tauntRadius);
  }

  /** Jump at where the hero stands now: a warning circle there, and he arrives as it lands. */
  private leap(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    this.status = "跳砸";
    const dx = hx - s.x[i];
    const dz = hz - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    hazards.strike(now, OGRE.leapWarn, OGRE.leapDamage, {
      shape: "circle",
      x: hx,
      z: hz,
      radius: OGRE.leapRadius,
      color: SLASH,
    });
    s.act(i, ANIM.attack, OGRE.leapWarn);
    s.mode[i] = MODE.dash;
    s.goalX[i] = dx / d;
    s.goalZ[i] = dz / d;
    s.goalSpeed[i] = d / OGRE.leapWarn;
    this.landAt = now + OGRE.leapWarn;
    this.landX = hx;
    this.landZ = hz;
  }

  private land(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    this.landAt = -1;
    s.moveTo(i, this.landX, this.landZ);
    s.mode[i] = MODE.hold;
    this.castUntil = ctx.now + 0.4;
  }

  /** Pick up the nearest peasant (or drag a fresh one out) and mark where it will land. */
  private grab(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now, hx, hz } = ctx;
    let best = -1;
    let bestD = Infinity;
    // In a duel there are no peasants to be had: one of those who watch will do.
    const alone = s.summonRoom === 0;
    s.forEachAliveInRadius(s.x[i], s.z[i], alone ? OGRE.grab * 2 : OGRE.grab, (j) => {
      if (alone ? !s.common(j) : s.kind[j] !== PEASANT) return;
      const d = Math.hypot(s.x[j] - s.x[i], s.z[j] - s.z[i]);
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    });
    if (best < 0 && !alone)
      best = s.spawnAt(s.x[i], s.z[i], ctx.baseHp * ENEMIES.peasant.hpMul, PEASANT, hx, hz);
    this.status = "擲人";
    s.act(i, ANIM.attack, OGRE.liftTime + 0.3);
    this.castUntil = now + OGRE.liftTime + 0.2;
    hazards.strike(now, OGRE.liftTime + OGRE.flight, OGRE.throwDamage, {
      shape: "circle",
      x: hx,
      z: hz,
      radius: OGRE.throwRadius,
      color: SLASH,
    });
    this.throwAt = now + OGRE.liftTime;
    this.throwX = hx;
    this.throwZ = hz;
    if (best < 0) return;
    this.held = s.uid[best];
    // Up beside him by the time he throws.
    s.toss(best, s.x[i], s.z[i], OGRE.liftTime, 0);
  }

  /** The peasant flies (if nobody cut it down first: then only the blow lands). */
  private hurl(ctx: BossContext, i: number): void {
    const s = ctx.swarm;
    const j = s.indexOf(this.held);
    this.held = -1;
    ctx.hazards.cues?.emit("ogreThrow", s.x[i], s.z[i]);
    if (j >= 0 && s.isAlive(j)) s.toss(j, this.throwX, this.throwZ, OGRE.flight, OGRE.daze);
  }
}

/**
 * 篡位大法師: keeps his distance with fans of arcane missiles, blinks away (the spot he leaves blows
 * up) when the hero gets close, and calls the royal guard. At half HP he takes the war banners back;
 * his ultimate spares only the ground our gold banners guard.
 */
export class ArchmageBrain implements BossBrain {
  readonly enemy = "archmage" as const;
  status = "";
  /** Past half HP: the banners are his again. */
  crowned = false;
  private missileTimer: number = ARCHMAGE.missileEvery;
  private blinkTimer = 0;
  private summonTimer: number = ARCHMAGE.summonEvery * 0.4;
  private summons = 0;
  private castUntil = 0;
  /** A blink under way: when he goes (−1: none). */
  private blinkAt = -1;
  private verdictTimer: number = ULTIMATE.first;
  private verdictUntil = 0;
  /** Scratch: what a verdict spares (x, z pairs). */
  private readonly shelter: number[] = [];

  constructor(readonly uid: number) {}

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now, hx, hz } = ctx;
    if (!this.crowned && s.hp[i] <= s.maxHp[i] * ARCHMAGE.retakeAt) this.retake(ctx, i);
    this.missileTimer -= dt;
    this.blinkTimer -= dt;
    this.summonTimer -= dt;
    this.verdictTimer -= dt;
    if (now < this.verdictUntil) this.status = VERDICT;
    else if (this.status === VERDICT) this.status = this.crowned ? CROWNED : "";
    if (this.blinkAt >= 0) {
      s.mode[i] = MODE.hold;
      if (now < this.blinkAt) return;
      this.blink(ctx, i);
    }
    this.move(ctx, i);
    if (this.verdictTimer <= 0) {
      this.verdictTimer = ULTIMATE.every;
      this.verdict(ctx, i);
      return;
    }
    const near = Math.hypot(hx - s.x[i], hz - s.z[i]) <= ARCHMAGE.blinkNear;
    if (near && this.blinkTimer <= 0 && now >= this.verdictUntil) {
      this.startBlink(ctx, i);
      return;
    }
    if (this.missileTimer <= 0) {
      this.missileTimer = ARCHMAGE.missileEvery;
      this.missiles(ctx, i);
    }
    if (this.summonTimer <= 0) {
      this.summonTimer = ARCHMAGE.summonEvery;
      this.cast(ctx, i);
      if (this.summons++ % 2 === 0) summonRing(ctx, i, ROYAL_KNIGHT, ARCHMAGE.summonKnights, ARCANE);
      else summonRing(ctx, i, HALBERDIER, ARCHMAGE.summonHalberdiers, ARCANE);
    }
  }

  private move(ctx: BossContext, i: number): void {
    const { swarm: s, now, hx, hz } = ctx;
    if (now < this.castUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    const dx = s.x[i] - hx;
    const dz = s.z[i] - hz;
    const d = Math.hypot(dx, dz) || 1;
    s.mode[i] = MODE.goal;
    s.goalSpeed[i] = 0;
    s.goalX[i] = hx + (dx / d) * ARCHMAGE.keepDistance;
    s.goalZ[i] = hz + (dz / d) * ARCHMAGE.keepDistance;
    if (s.anim[i] !== ANIM.walk) s.walk(i);
  }

  private cast(ctx: BossContext, i: number): void {
    ctx.swarm.act(i, ANIM.cast, ARCHMAGE.castTime);
    this.castUntil = ctx.now + ARCHMAGE.castTime;
  }

  private missiles(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, hx, hz } = ctx;
    const base = Math.atan2(hz - s.z[i], hx - s.x[i]);
    const n = this.crowned ? ARCHMAGE.risenMissiles : ARCHMAGE.missiles;
    for (let k = 0; k < n; k++) {
      const a = base + (k - (n - 1) / 2) * ARCHMAGE.missileGap;
      hazards.shoot(
        s.x[i],
        s.z[i],
        Math.cos(a),
        Math.sin(a),
        ARCHMAGE.missileSpeed,
        ARCHMAGE.missileDamage,
        18,
        ARCANE,
      );
    }
  }

  /** The hero is on him: the ground under his feet will blow up as he goes. */
  private startBlink(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now } = ctx;
    this.blinkTimer = ARCHMAGE.blinkEvery;
    this.blinkAt = now + ARCHMAGE.blinkWarn;
    s.mode[i] = MODE.hold;
    s.act(i, ANIM.cast, ARCHMAGE.blinkWarn);
    hazards.strike(now, ARCHMAGE.blinkWarn, ARCHMAGE.blinkDamage, {
      shape: "circle",
      x: s.x[i],
      z: s.z[i],
      radius: ARCHMAGE.blinkRadius,
      color: ARCANE,
    });
  }

  /** Gone, and back `blinkDistance` from the hero, on the side he stood (within a quarter turn). */
  private blink(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, hx, hz, rng, effects } = ctx;
    this.blinkAt = -1;
    hazards.cues?.emit("blinkOut", s.x[i], s.z[i]);
    const a = Math.atan2(s.z[i] - hz, s.x[i] - hx) + (rng() - 0.5) * Math.PI * 0.5;
    const x = hx + Math.cos(a) * ARCHMAGE.blinkDistance;
    const z = hz + Math.sin(a) * ARCHMAGE.blinkDistance;
    effects?.zap(s.x[i], s.z[i], x, z, ARCANE);
    s.moveTo(i, x, z);
    s.walk(i);
    hazards.cues?.emit("blinkIn", x, z);
  }

  /** Half HP: every gold banner near the hero turns red again, and his fans grow. */
  private retake(ctx: BossContext, i: number): void {
    const { swarm: s, hx, hz } = ctx;
    this.crowned = true;
    this.status = CROWNED;
    this.cast(ctx, i);
    const lost = ctx.banners?.retake(hx, hz, ARCHMAGE.retakeReach) ?? 0;
    if (lost > 0) ctx.announce?.("大法師奪回了王旗！");
    ctx.effects?.blast(s.x[i], s.z[i], 3, ARCANE);
    ctx.hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, 2);
  }

  /** His ultimate: only the ground our gold banners guard is spared. */
  private verdict(ctx: BossContext, i: number): void {
    const { now, hx, hz, banners, rng } = ctx;
    const shelter = this.shelter;
    shelter.length = 0;
    for (const b of banners?.gold ?? []) {
      if (Math.hypot(b.x - hx, b.z - hz) <= ARCHMAGE.verdictReach) shelter.push(b.x, b.z);
    }
    let radius: number = banners?.def?.guard ?? 0;
    if (shelter.length === 0) {
      const a = rng() * Math.PI * 2;
      shelter.push(hx + Math.cos(a) * ARCHMAGE.verdictFallback, hz + Math.sin(a) * ARCHMAGE.verdictFallback);
      radius = ARCHMAGE.verdictFallbackRadius;
    }
    this.cast(ctx, i);
    this.verdictUntil = now + ULTIMATE.warn;
    ultimate(ctx, i, VERDICT, {
      shape: "storm",
      x: hx,
      z: hz,
      radius: ARCHMAGE.verdictRadius,
      safe: shelter,
      safeRadius: radius,
      color: VERDICT_LIGHT,
    });
  }
}

/** The controller for a scripted boss, or undefined for enemies that need none. */
export function createBossBrain(enemy: EnemyId, uid: number): BossBrain | undefined {
  if (enemy === "deathKnight") return new DeathKnightBrain(uid);
  if (enemy === "lichKing") return new LichKingBrain(uid);
  if (enemy === "abyssExecutioner") return new AbyssExecutionerBrain(uid);
  if (enemy === "ashDuke") return new AshDukeBrain(uid);
  if (enemy === "featheredChief") return new FeatheredChiefBrain(uid);
  if (enemy === "sunPriestess") return new SunPriestessBrain(uid);
  if (enemy === "avenger") return new AvengerBrain(uid);
  if (enemy === "archangel") return new ArchangelBrain(uid);
  if (enemy === "ogreMercenary") return new OgreMercenaryBrain(uid);
  if (enemy === "archmage") return new ArchmageBrain(uid);
  return createForestBrain(enemy, uid) ?? createFrostBrain(enemy, uid);
}
