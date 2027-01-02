import type * as THREE from "three";
import { bonusOf, fusedBonus, type GearBonus } from "../content/affixes";
import { GEAR_RULES, gearValues, type GearSlot, type GearValues, type WornGear } from "../content/gear";
import { ARMY, BASE_FACTIONS, type FactionId, type SoldierId } from "../content/army";
import { NO_BOOSTS, type RunBoosts } from "../content/armory";
import { BALANCE, enemyHpAt, xpToNext } from "../content/balance";
import { BOSS_LOOKS } from "../content/enemyArts";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyDef, type EnemyId } from "../content/enemies";
import { SOUL, formInfo, formsOf, type FormId } from "../content/evolutions";
import {
  CORRUPTION,
  CURSES,
  CURSE_IDS,
  NO_CURSES,
  curseEffects,
  endlessHurtMul,
  endlessPlan,
  type CurseEffects,
  type CurseId,
} from "../content/endless";
import { DEFAULT_HERO, HEROES, type HeroDef, type HeroId } from "../content/heroes";
import { FUSION_IDS, fusionDef, REMNANT, type FusionId } from "../content/fusions";
import type { FallenBanner } from "../content/legacy";
import { RIVAL, type Rival } from "../content/rivals";
import { DUEL, isGeneral, type GeneralId } from "../content/generals";
import { FATE, FATE_WAYS, SCENE_IDS } from "../content/fates";
import { MARCH, REST, RESTS, type RestId, type StopKind } from "../content/march";
import { MOUNT, type MountId } from "../content/mounts";
import { RAID, type RaidCard } from "../content/raid";
import { RELICS, STAR_FALL, type RelicId } from "../content/relics";
import { SEAT_DEFS, SEATS, TACTIC_IDS, TACTICS, type SandCard } from "../content/sand";
import { BOON, BOONS, secretFor, type BoonId, type SecretId } from "../content/secrets";
import { SHAFT } from "../content/soldierWays";
import { GUARDS, SCHOOL_DEFS, SCHOOLS, type SchoolId } from "../content/schools";
import { DEFAULT_STAGE, STAGES, type Stage, type StageEvent, type StageId } from "../content/stages";
import { TALE, TALES } from "../content/tales";
import {
  AWAKEN,
  CRIT,
  LIFESTEAL,
  MAGIC_WEAPONS,
  MULTI_SHOT_WEAPONS,
  PASSIVES,
  type PassiveId,
  type WeaponId,
} from "../content/upgrades";
import { ARENA } from "../content/arena";
import { BLESSINGS, TOWER } from "../content/tower";
import type { OmenId } from "../content/omens";
import { PLOY, type BagId } from "../content/ploys";
import type { RiftId } from "../content/rifts";
import type { Effects } from "../render/Effects";
import { BLACK, rankEffects, rankName } from "../content/ranks";
import { defaultRng, deriveSeed, seededRng, type Rng } from "../util/rng";
import { Arena, type ArenaCard, type ArenaRecord } from "./arena/Arena";
import type { Army } from "./army/Army";
import { BlackBanner } from "./BlackBanner";
import type { BossRing, Floor } from "./BossRing";
import { Brambles } from "./forest/Brambles";
import { Eldertrees } from "./forest/Eldertrees";
import { ForestFriend } from "./forest/ForestFriend";
import { BEASTS } from "../content/lands/forest/beasts";
import type { ForestCue } from "./forest/forestCues";
import { Banners, type BannerEvent } from "./Banners";
import { Chests } from "./Chests";
import { DamageMeter } from "./DamageMeter";
import type { Cues } from "./cues";
import { Director, type DirectorSink } from "./Director";
import { createBossBrain, type BossBrain, type BossContext } from "./enemies/bosses";
import { EnemyAI } from "./enemies/EnemyAI";
import { Eruptions } from "./Eruptions";
import { Frost } from "./frost/Frost";
import { Pillars } from "./Pillars";
import { Pools } from "./Pools";
import type { EnemySwarm } from "./EnemySwarm";
import type { Gems } from "./Gems";
import { Hazards } from "./Hazards";
import type { Hero } from "./Hero";
import type { MoveVector } from "./Input";
import { wading } from "./squeeze";
import { Secrets, type SecretEvent } from "./Secrets";
import { FusionWatch, type Remnant } from "./fusion";
import { HonedSkill } from "./HonedSkill";
import type { TurnContext } from "./turns";
import { Colossus } from "./colossus/Colossus";
import { Challenge } from "./generals/Challenge";
import { Generals } from "./generals/Generals";
import { March, type MarchRecord } from "./march/March";
import type { Stop } from "./march/Route";
import { Mounts } from "./mounts/Mounts";
import type { OmenHost } from "./omens/Omen";
import { Omens } from "./omens/Omens";
import { Ploys } from "./ploys/Ploys";
import { Risen } from "./Risen";
import { Dance } from "./heroes/dancer";
import { Harp } from "./heroes/harpist";
import { ruleOf, type SchoolHost, type SchoolRule } from "./schools";
import { Stakes } from "./schools/Stakes";
import { Mirror } from "./omens/mirror";
import { Kegs } from "./heroes/sapper";
import { Raid, type RaidRecord } from "./raid/Raid";
import { SandTable, type SandRecord } from "./sand/SandTable";
import { Rift, type RiftRecord } from "./rift/Rift";
import { Tale, type TaleRecord } from "./tale/Tale";
import { put, type Piece } from "./yard/racks";
import { Yard } from "./yard/Yard";
import type { InheritOffer } from "./inheritance";
import { Legacy, type LegacyRecord } from "./Legacy";
import { Vendetta, type RivalRecord } from "./rival/Vendetta";
import { openSpot, Relics } from "./Relics";
import { SoulCrystals } from "./SoulCrystals";
import {
  Experience,
  Loadout,
  curseOffers,
  draftKindAt,
  gambleResult,
  isOpeningDraft,
  isRaise,
  offerKey,
  type DraftKind,
  type Offer,
} from "./progression";
import { Throne, type ThroneCard, type ThroneRecord } from "./throne/Throne";
import { Tower, type TowerRecord } from "./tower/Tower";
import type { Weapon } from "./weapons";
import { createEvolved } from "./weapons/evolved";
import { formed } from "./weapons/formed";
import { Orders } from "./replay/orders";

/** The kinds of randomness a run keeps apart (see Session.seed). */
const RUN_STREAMS = ["spawn", "hazard", "combat", "loot", "curse", "fusion", "duel"] as const;
type RunStream = (typeof RUN_STREAMS)[number];
export type SessionState = "playing" | "levelup" | "dead" | "won";

/** The draft picking up a relic opens. */
const RELIC_DRAFTS: Record<RelicId, DraftKind> = { generalStar: "promote", fusionCore: "fuse" };

export interface SessionParts {
  hero: Hero;
  swarm: EnemySwarm;
  army: Army;
  gems: Gems;
  /** Shared animation clock (the VAT shaders read it); the session advances it. */
  time: THREE.IUniform<number>;
  hazards?: Hazards;
  chests?: Chests;
  crystals?: SoulCrystals;
  effects?: Effects;
  /** Where moments to feel are reported (pixel effects, sound, shake); optional for tests. */
  cues?: Cues;
  rng?: Rng;
}

/** The health bar shown for the toughest enemy on the field. */
/** What there is to know of one who has fallen, besides who it was. */
interface Fallen {
  /** Risen from the dead to guard a banner: nothing is won by it. */
  shade: boolean;
  /** It had fallen before (黑旗), and gives nothing for it now. */
  empty: boolean;
  /** On its knees rather than dead. */
  kneels: boolean;
  /** It came to a duel. */
  called: boolean;
  /** 宿敵: treated as an elite, whatever he was before. */
  rival: boolean;
}

export interface BossBar {
  name: string;
  hp: number;
  maxHp: number;
  boss: boolean;
  invulnerable: boolean;
  status: string;
  /** Where it stands (for the off-screen pointer). */
  x: number;
  z: number;
}

/** An elite or boss alive on the field, for the off-screen pointers. */
export interface Threat {
  uid: number;
  name: string;
  boss: boolean;
  x: number;
  z: number;
}

/** How a run went, for the camp: merit, records and the codex. */
export interface RunReport {
  hero: HeroId;
  /** 流派, if the hero went another way than their own. */
  school?: SchoolId | null;
  stage: StageId;
  /** Endless mode: no victory, the run lasts as long as the hero does. */
  endless: boolean;
  won: boolean;
  /** The stage's master has fallen: a normal run is won by it, an endless one goes on. */
  fieldTaken?: boolean;
  /** The player walked away from the pause menu. */
  retreated: boolean;
  seconds: number;
  kills: number;
  level: number;
  /** Elites slain (bosses not included). */
  elites: number;
  /** Bosses slain (each stage's mini-boss and final boss). */
  bosses: number;
  /** Endless mode: curses taken (each adds to the run's merit). */
  curses: number;
  enemies: EnemyId[];
  soldiers: SoldierId[];
  forms: FormId[];
  /** Battlefield secrets solved this run. */
  secrets: SecretId[];
  /** The banner rank it was fought at (0: none). */
  rank: number;
  /** The date of the daily challenge it was, or null. */
  daily: string | null;
  /** 通天塔, if the hero went in. */
  tower?: TowerRecord;
  /** 天降異象 seen this run. */
  omens?: OmenId[];
  /** 三十六計 played against the hero, and what came of them; the bags that opened. */
  ploys?: Ploys["record"];
  bags?: BagId[];
  /** 萬軍化身: whose giants the army became. */
  colossi?: FactionId[];
  /** 坐騎: the giants the hero rode. */
  mounts?: MountId[];
  /** 馴獸師: how often the hero's own giant came for them. */
  rescues?: number;
  /** 降將 taken into service. */
  generals?: GeneralId[];
  /** 異界裂縫 the hero went through. */
  rifts?: RiftRecord[];
  /** 殘旗遺志: the banner that stood there, whether it was raised, and the one left behind. */
  legacy?: LegacyRecord;
  /** 宿敵: how the run went about the one who waited here, and who may be the next. */
  rival?: RivalRecord;
  /** 詞墜: the share of its merit the equipment adds. */
  spoils?: number;
  /** 遠征: how far it went, and through what. */
  march?: MarchRecord;
  /** 鏡中擂台: how many rounds were won, and under which vows. */
  arena?: ArenaRecord;
  /** 換你當魔王: how the night went (won: the hero has fallen). */
  throne?: ThroneRecord;
  /** 英雄外傳: how the hero's own story ended. */
  tale?: TaleRecord;
  /** 沙盤推演: how many of the ten formations were broken, and with whom. */
  sand?: SandRecord;
  /** 夜襲營地: whether the fire burned till daybreak, and what still stood round it. */
  raid?: RaidRecord;
}

/** What sets a run apart from a plain one on its stage: a banner rank, or the day's challenge. */
export interface RunMode {
  rank: number;
  daily: { date: string; curse: CurseId; seed: number } | null;
  /** Without 天降異象 and 三十六計, and nobody calls the hero out: a new save's first run, while the lessons show. */
  calm?: boolean;
  /** 遠征, over these battlefields: the map decides where it is fought, and what comes when. */
  march?: readonly StageId[];
  /** 鏡中擂台: it is fought in the ring from beginning to end. */
  arena?: ArenaCard;
  /** 換你當魔王: the bot plays the hero, and the player the master of this land. */
  throne?: ThroneCard;
  /** 英雄外傳: the hero's own short story, in place of all that happens on a battlefield. */
  tale?: boolean;
  /** 練武場: nobody comes but whom one calls, and nothing counts. */
  yard?: boolean;
  /** 沙盤推演: soldiers are bought and set up, and stand up to ten formations by themselves. */
  sand?: SandCard;
  /** 夜襲營地: they come to the camp, and everybody who lives there fights. */
  raid?: RaidCard;
  /** 流派: the hero goes another way (not in the daily challenge, nor as the throne's prey, nor at the table). */
  school?: SchoolId;
  /** 重演: it is this run again, with the luck it had, and its enemies numbered from there. */
  seed?: number;
  from?: number;
}

export const PLAIN_RUN: Readonly<RunMode> = { rank: 0, daily: null };

/** The light a captured war banner gives off. */
const BANNER_LIGHT = 0xffd060;
const STILL: MoveVector = { x: 0, z: 0 };
const percent = (value = 0) => value / 100;
const DEFS: readonly EnemyDef[] = ENEMY_IDS.map((id) => ENEMIES[id]);
const ANNOUNCE_TIME = 3.5;
/** No blizzard rises so shortly before a master comes (s): the storm is his. */
const FROST_CLEAR = 18;

/** `stage` with nothing on it: the ring has a floor of its own. */
const bareGround = (stage: Stage): Stage => ({
  ...stage,
  eruptions: undefined,
  pools: undefined,
  pillars: undefined,
  banners: undefined,
  eldertrees: undefined,
  brambles: undefined,
  frost: undefined,
});

/** The worlds with the battlefield's own master in them, and nobody else who matters. */
const KINGS: ReadonlySet<RiftId> = new Set<RiftId>(["dream", "overlord"]);

/** The cue of each crying stone of 千年古森, in the order of its sites. */
const CRIES = BEASTS.map((b) => `cry${b[0].toUpperCase()}${b.slice(1)}` as ForestCue);

/**
 * One run, from spawn to death or victory. Owns the rules and the order things happen in each
 * frame; the parts it drives (hero, army, swarm, gems, hazards, effects) know nothing about each
 * other.
 *
 * States: `playing` → `levelup` (frozen until a card is chosen) → `playing` … → `dead` | `won`.
 */
export class Session {
  state: SessionState = "playing";
  /** Seconds survived in this run (stops while choosing cards and after the end). */
  elapsed = 0;
  /** Seconds since the run ended (for the end screen's delay). */
  deadFor = 0;
  kills = 0;
  pickupRadius: number = BALANCE.hero.pickupRadius;
  offers: Offer[] = [];
  /** What the open draft offers: upgrades, soldiers (every few levels), a chest's upgrades or an evolution. */
  draft: DraftKind = "upgrade";
  /** The weapon an open evolution draft is for. */
  evolving: WeaponId | null = null;
  /** Latest stage announcement and until when (shared clock) to show it. */
  announcement = "";
  announceUntil = 0;
  /** Where the run is fought; a restart applies it. */
  stageId: StageId = DEFAULT_STAGE;
  /** Endless mode: the final boss's fall does not end the run, and the timeline goes on. */
  endless = false;
  /** The stage's lava vents (idle on a stage without them). */
  readonly eruptions = new Eruptions();
  /** The stage's poison pools (none on a stage without them). */
  readonly pools = new Pools();
  /** The stage's pillars of light (none on a stage without them). */
  readonly pillars = new Pillars();
  /** The stage's war banners (none on a stage without them). */
  readonly banners = new Banners();
  readonly eldertrees = new Eldertrees();
  readonly brambles = new Brambles(this.eldertrees);
  /** 森林之友, once its secret is solved. */
  readonly friend = new ForestFriend();
  /** 霜嶺雪原's fires, blizzards and ice (idle elsewhere). */
  readonly frost: Frost;
  /** The stage's hidden puzzle (none on a stage without one). */
  readonly secrets = new Secrets();
  /** Boons from secrets solved this run, in order. */
  readonly boons: BoonId[] = [];
  /** 提燈的孩子: what lifts the hero once is no angel but a light that was shared with them. */
  private candle = false;
  /** 遠征: the hero stands before somebody they have met, or has come to blows with them there. */
  met = false;
  /** When 冥燈 next pulses. */
  private lanternAt = 0;
  private readonly solved: SecretId[] = [];
  readonly xp = new Experience();
  readonly loadout = new Loadout();
  readonly hazards: Hazards;
  readonly chests: Chests;
  readonly crystals: SoulCrystals;
  /** Rare things on the ground (將星). */
  readonly relics = new Relics();
  /** Whether this run's 將星 has fallen from the sky yet. */
  private starFell = false;
  /** 通天塔 (the citadel's endless mode). */
  readonly tower: Tower;
  /** 鏡中擂台 (a run of its own). */
  readonly arena: Arena;
  /** 換你當魔王 (a run of its own, the other way round). */
  readonly throne: Throne;
  /** 天降異象: the heavens change the rules for a while. */
  readonly omens: Omens;
  /** 三十六計: the enemy's strategist, and the bags won from him. */
  readonly ploys: Ploys;
  /** 萬軍化身: the giant the army melts into when it is called. */
  readonly colossus: Colossus;
  readonly mounts: Mounts;
  readonly generals: Generals;
  /** 亡者大軍: those who get up again for the lich king. */
  readonly risen: Risen;
  readonly dance: Dance;
  /** 連環引信: the sapper's powder kegs. */
  readonly kegs: Kegs;
  /** 五音: the harpist's strings and chords. */
  readonly harp: Harp;
  /** 流派: the way the hero goes in this run instead of their own, and its rule. */
  schoolId: SchoolId | null = null;
  school: SchoolRule | null = null;
  private readonly schoolHost: SchoolHost;
  private schoolRng: Rng = defaultRng;
  /** 叫陣: the duel a mini-boss of another battlefield asks for. */
  readonly challenge: Challenge;
  /** 異界裂縫: the way into another world, once a run. */
  readonly rift: Rift;
  readonly tale: Tale;
  readonly yard: Yard;
  /** 沙盤推演 (a run of its own). */
  readonly sand: SandTable;
  /** 夜襲營地 (as well). */
  readonly raid: Raid;
  /** 遠征: the map, and the stop the run is at (idle in an ordinary run). */
  readonly march: March;
  /** Called when the march has moved the run to another battlefield. */
  onMarch?: () => void;
  /** 殘旗遺志: the banner of the army that fell on this field before. */
  readonly legacy: Legacy;
  /** 宿敵: whoever struck an earlier hero down on this field. */
  /** 黑旗: the rules of the ranks above the fifth. */
  readonly blackBanner: BlackBanner;
  readonly vendetta: Vendetta;
  /** Bonuses from the camp; a restart applies them. */
  boosts: RunBoosts = NO_BOOSTS;
  /** Who leads the run; a restart applies it. */
  heroId: HeroId = DEFAULT_HERO;
  /** Until when (shared clock) the blademaster's frenzy lasts. */
  frenzyUntil = 0;
  /** 戰鼓: until when (shared clock) the hero strikes and walks faster, and by how much. */
  private haste = { until: 0, cooldownMul: 1, speedMul: 1 };
  /** 鏡中擂台: what 學識 has added to the levels won, and is not a whole one yet. */
  private promised = 0;
  /** Kills toward the next frenzy. */
  private frenzyKills = 0;
  /** Draft rerolls and banishes left this run. */
  rerolls = 0;
  banishes = 0;
  /** Called once when a run ends: death, victory or retreat. */
  onEnd?: (report: RunReport) => void;

  /** Drafts earned but not yet shown, oldest first. */
  private readonly drafts: DraftKind[] = [];
  /** Weapons whose crystals were picked up, for the queued evolution drafts, oldest first. */
  private readonly evolveQueue: WeaponId[] = [];
  /** Kills since the last soul crystal while a weapon could evolve (bad-luck protection). */
  private soulKills = 0;
  /** 融合技: which recipes are complete, and when a 融合之核 falls. */
  private readonly fusions = new FusionWatch();
  /** Said once the announcement on screen has gone (an awakening may complete a recipe too). */
  private announceNext = "";
  private readonly weapons = new Map<WeaponId, Weapon>();
  /** 殘響: the evolved forms that go on beside the fused skill in `slot`. */
  private readonly remnants = new Map<string, { slot: WeaponId; weapon: Weapon }>();
  /** What a weapon's healing is worth now (a 殘響 heals less). */
  private healShare = 1;
  /** 詞墜: what the lines of the equipment worn come to, and the skills they have changed (by slot). */
  bonus: GearBonus = bonusOf([]);
  private readonly honed = new Map<WeaponId, HonedSkill>();
  /** 奇效: when all the experience next comes flying. */
  private lodestoneAt = 0;
  /** The hero's weapon damage multiplier (endless mode's might). */
  private weaponDamageMul = 1;
  /** Damage, and time in play, per weapon, awakening and soldier type this run. */
  readonly meter = new DamageMeter();
  /** The rank or daily challenge being fought. */
  mode: Readonly<RunMode> = PLAIN_RUN;
  /** Endless mode: the curses taken this run, in order. */
  readonly curses: CurseId[] = [];
  /** The rank's share of `hero.hurtMul`. */
  private rankHurt = 1;
  /** What the curses (and the rank or daily challenge) do together. */
  private curse: Readonly<CurseEffects> = NO_CURSES;
  /** When the next corruption draft comes (endless mode). */
  private nextCorrupt: number = CORRUPTION.every;
  private readonly soldierTypes = new Set<SoldierId>();
  private readonly director: Director;
  /** The kind whose death wins the run. */
  private finalKind = 0;
  /** The crowd's (the views read what it leaves standing on the field). */
  readonly ai: EnemyAI;
  /** The brains of the scripted ones on the field (the views read what they hold up). */
  readonly bosses: BossBrain[] = [];
  /** Uids of elites and bosses, for the health bar. */
  private readonly tracked: number[] = [];
  private won = false;
  /** When a burning body (an imp) may next set the hero on fire. */
  private contactFireAt = 0;
  /** When 引力場 next pulls every gem in. */
  private gravityAt = 0;
  /** 嗜血: share of weapon damage that heals, the weapon damage dealt this frame, and what is left
   *  of this second's healing (it refills at LIFESTEAL.perSecond). */
  private lifesteal = 0;
  /** 利刃: the hero's weapons' chance of a critical hit, and its multiplier. */
  private critChance = 0;
  private critMul: number = CRIT.mul;
  /** 多重施放: shots added to every MULTI_SHOT_WEAPONS weapon, and their damage multiplier. */
  private extraShots = 0;
  private shotDamageMul = 1;
  private stolen = 0;
  private stealBudget = 0;
  /** 血祭: kills toward the next heal. */
  private bloodKills = 0;
  /** 學識: experience multiplier. */
  private xpMul = 1;
  /** 裝備: what the pieces worn into this run do, and when the ones that act at a moment can again. */
  private gear: GearValues = {};
  private chargeAt = 0;
  private recoilAt = 0;
  /** The hero stands still (堅守甲). */
  private stands = false;
  private retreated = false;
  private elites = 0;
  private bossKills = 0;
  private readonly seen = new Set<EnemyId>();
  private readonly recruited = new Set<SoldierId>();
  /** Weapon cooldown and move speed multipliers from passives, before the frenzy. */
  private baseCooldownMul = 1;
  private baseSpeedMul = 1;
  /** The kind the open draft was rolled as (a reroll rolls it again). */
  private rolled: DraftKind = "upgrade";
  /** Called after every restart (the feel layer drops what was playing). */
  onRestart?: () => void;
  private readonly ctx: TurnContext;
  private readonly bossCtx: BossContext;
  /**
   * The session's seed: every run draws from streams derived from it (and the run's number), one per
   * kind of randomness. A change that draws more numbers from one stream (say, more spawns) leaves
   * the others alone, and every draft has a stream of its own: the k-th draft of a seed offers the
   * same cards whatever happened before it. That keeps balance comparisons on the same seeds close.
   */
  private readonly seed: number;
  private runs = 0;
  /** All of the run's luck comes from this one. */
  runSeed = 0;
  /** Whose banner lay on the field at the start, and who waited there, as far as the caller knew. */
  heirs: readonly [FallenBanner | null, Rival | null] = [null, null];
  /** The number of its first enemy. */
  numbered = 1;
  /** What the player does besides steering. */
  readonly orders = new Orders();
  private draftsRolled = 0;
  /** The same for the camp's opening drafts, on streams of their own (the level-ups' stay as they were). */
  private openingsRolled = 0;
  private readonly streams: Record<RunStream, Rng> = {
    spawn: defaultRng,
    hazard: defaultRng,
    combat: defaultRng,
    loot: defaultRng,
    curse: defaultRng,
    fusion: defaultRng,
    duel: defaultRng,
  };
  /** A stable handle on stream `name`, which follows the stream when a run reseeds it. */
  private readonly stream =
    (name: RunStream): Rng =>
    () =>
      this.streams[name]();
  private readonly sink: DirectorSink = {
    spawn: (enemy, hp) => {
      const { swarm, hero } = this.parts;
      const { mounts } = this;
      this.seen.add(enemy);
      const half = mounts.moving ? MOUNT.rush.half : undefined;
      const { x, z } = hero.position;
      this.ai.arrived(swarm.spawn(x, z, hp, ENEMY_INDEX[enemy], mounts.heading, half), x, z);
    },
    event: (ev, hp) => this.arrive(ev, hp),
  };

  constructor(private readonly parts: SessionParts) {
    this.seed = Math.floor((parts.rng ?? defaultRng)() * 4294967296);
    // (First: which battlefield it is depends on it.)
    this.march = new March({
      hero: parts.hero,
      cues: parts.cues,
      omen: (id) => this.omens.call(id),
      ploy: (id) => this.ploys.summon(id),
      duel: (id) => this.challenge.summon(id),
      rift: (id) => this.rift.summon(id),
      busy: () =>
        this.omens.phase !== "idle" ||
        this.ploys.phase !== "idle" ||
        this.challenge.phase !== "none" ||
        this.rift.phase !== "none" ||
        this.generals.offer !== null ||
        this.mounts.kneeling !== null ||
        this.mounts.coming !== null ||
        this.colossus.stands,
      clear: () => this.omens.phase === "idle",
      chest: (k = 0) => {
        const { x, z } = parts.hero.position;
        void this.chests.drop(x + 1.6 * Math.cos(k * 2.1), z + 1.6 * Math.sin(k * 2.1));
      },
      ride: (id) => this.mounts.repay(id),
      light: () => {
        parts.hero.wings ??= BOON.angelWings;
        this.candle = true;
      },
      strike: () => this.strike(),
      announce: (text) => this.announce(text),
    });
    this.hazards = parts.hazards ?? new Hazards();
    this.chests = parts.chests ?? new Chests();
    this.crystals = parts.crystals ?? new SoulCrystals();
    this.director = new Director(this.stage, this.stream("spawn"));
    this.ai = new EnemyAI(parts.swarm, this.hazards, parts.effects);
    this.hazards.cues = parts.cues;
    this.hazards.pools = this.pools;
    this.chests.cues = parts.cues;
    this.brambles.cues = parts.cues;
    this.crystals.cues = parts.cues;
    this.relics.cues = parts.cues;
    parts.hero.cues = parts.cues;
    parts.army.setCues(parts.cues);
    this.ctx = {
      swarm: parts.swarm,
      effects: parts.effects,
      // (There without anybody to see them too: the brambles and the kegs hear the blows.)
      cues: {
        emit: (...moment) => {
          this.brambles.heard(...moment);
          this.kegs.heard(...moment);
          if (!parts.cues) return;
          parts.cues.emit(...moment);
          this.omens.heard(...moment);
        },
      },
      heal: (amount) => parts.hero.heal(amount * this.healShare * (this.ctx.power ?? 1)),
      gems: parts.gems,
      hazards: this.hazards,
      heroX: 0,
      heroZ: 0,
      now: 0,
      areaMul: 1,
      cooldownMul: 1,
      rng: this.stream("combat"),
      commonHp: 1,
      gem: (x, z, worth) => parts.gems.drop(x, z, worth * BALANCE.xp.gemValue),
    };
    this.bossCtx = {
      swarm: parts.swarm,
      hazards: this.hazards,
      effects: parts.effects,
      rng: this.stream("hazard"),
      dt: 0,
      now: 0,
      hx: 0,
      hz: 0,
      baseHp: 0,
      eruptions: this.eruptions,
      pillars: this.pillars,
      pools: this.pools,
      banners: this.banners,
      eldertrees: this.eldertrees,
      announce: (text) => this.announce(text),
    };
    this.frost = new Frost({
      ...parts,
      quiet: () =>
        this.omens.phase === "idle" &&
        this.ploys.phase === "idle" &&
        this.challenge.phase !== "fight" &&
        this.bossIn > FROST_CLEAR &&
        this.foe() !== "final",
      announce: (text) => this.announce(text),
    });
    this.tower = new Tower({
      ...parts,
      orders: this.orders,
      hazards: this.hazards,
      chests: this.chests,
      crystals: this.crystals,
      relics: this.relics,
      banners: this.banners,
      eldertrees: this.eldertrees,
      brambles: this.brambles,
      loadout: this.loadout,
      bosses: this.bosses,
      met: (enemy, uid) => {
        this.seen.add(enemy);
        this.tracked.push(uid);
      },
      announce: (text) => this.announce(text),
      draft: (kind) => this.drafts.push(kind),
      stillWeapons: (only) => {
        this.stillWeapons(only);
      },
      weapons: () => this.weaponsByDamage(),
    });
    this.arena = new Arena({
      ...parts,
      hazards: this.hazards,
      met: (enemy, uid) => {
        // (The hero's own reflection is nobody to put down in the codex.)
        if (enemy !== "reflection") this.seen.add(enemy);
        this.tracked.push(uid);
      },
      announce: (text) => this.announce(text),
      draft: (kind) => this.drafts.push(kind),
      rise: (levels) => this.rise(levels),
      promotes: () => this.loadout.roster.promotions().length > 0,
      feast: (share) => {
        parts.hero.maxHpMul *= 1 + share;
        this.syncLoadout();
      },
      hasten: (seconds, cooldownMul, speedMul) => {
        this.haste = { until: parts.time.value + seconds, cooldownMul, speedMul };
      },
      gather: () => this.magnetAll(),
      cheered: () => {
        // (Nobody has a hundred to cut down in here.)
        const { frenzy } = this.heroDef;
        if (frenzy) this.rage(frenzy.seconds * ARENA.rage);
      },
      weapons: () => this.weaponsByDamage(),
    });
    this.throne = new Throne({
      ...parts,
      orders: this.orders,
      hazards: this.hazards,
      chests: this.chests,
      enter: (id, i) => this.enter(id, i),
      draft: (kind) => this.drafts.push(kind),
      scheme: (id) => this.ploys.summon(id),
      scheming: () => this.ploys.phase !== "idle",
      announce: (text) => this.proclaim(text),
    });
    const ring = () => this.ring;
    const floor: Floor = {
      get inside() {
        return ring().inside;
      },
      get x() {
        return ring().x;
      },
      get z() {
        return ring().z;
      },
      get radius() {
        return ring().radius;
      },
    };
    const world: OmenHost = {
      ...parts,
      hazards: this.hazards,
      stillWeapons: () => this.stillWeapons(),
      arms: () => [...this.loadout.weapons.keys()],
      send: (id, x, z, hp) =>
        this.enter(id, parts.swarm.spawnAt(x, z, hp, ENEMY_INDEX[id], x, parts.hero.position.z)),
    };
    this.omens = new Omens(world);
    this.ploys = new Ploys({
      ...world,
      busy: (seconds) =>
        this.omens.before(this.elapsed + seconds) ||
        this.bossIn < seconds + PLOY.clear ||
        this.bosses.length > 0 ||
        this.challenge.phase !== "none" ||
        this.colossus.stands ||
        this.mounts.riding !== null ||
        this.mounts.coming !== null ||
        this.mounts.kneeling !== null ||
        this.generals.offer !== null ||
        this.rift.phase !== "none" ||
        this.vendetta.due(this.elapsed + seconds) ||
        this.legacy.raising,
      free: () => !this.challenge.closed,
      chest: (x, z) => void this.chests.drop(x, z),
    });
    this.legacy = new Legacy({
      swarm: parts.swarm,
      cues: parts.cues,
      loadout: this.loadout,
      meter: this.meter,
      eruptions: this.eruptions,
      pools: this.pools,
      pillars: this.pillars,
      banners: this.banners,
      eldertrees: this.eldertrees,
      brambles: this.brambles,
      frost: this.frost,
      met: (enemy, uid) => {
        this.seen.add(enemy);
        this.tracked.push(uid);
      },
      announce: (text) => this.announce(text),
      draft: () => this.drafts.push("inherit"),
    });
    this.blackBanner = new BlackBanner({
      swarm: parts.swarm,
      cues: parts.cues,
      baseHp: () => enemyHpAt(this.elapsed) * this.stage.hpMul * this.curse.hpMul,
      toughest: () => this.director.toughest(this.elapsed),
      now: () => parts.time.value,
      enter: (id, hp) => {
        const { x, z } = parts.hero.position;
        return this.enter(id, parts.swarm.spawn(x, z, hp, ENEMY_INDEX[id]));
      },
    });
    this.vendetta = new Vendetta({
      hero: parts.hero,
      swarm: parts.swarm,
      cues: parts.cues,
      eruptions: this.eruptions,
      pools: this.pools,
      pillars: this.pillars,
      banners: this.banners,
      eldertrees: this.eldertrees,
      brambles: this.brambles,
      frost: this.frost,
      legacy: this.legacy,
      busy: () =>
        this.omens.phase !== "idle" ||
        this.ploys.phase !== "idle" ||
        this.challenge.phase !== "none" ||
        this.generals.offer !== null ||
        this.rift.phase !== "none" ||
        this.legacy.raising,
      met: (enemy, brain) => {
        this.seen.add(enemy);
        this.tracked.push(brain.uid);
        this.bosses.push(brain);
      },
      announce: (text) => this.announce(text),
    });
    const giants = {
      orders: this.orders,
      ...parts,
      meter: this.meter,
      floor,
      baseHp: () => this.commonHp,
      commanding: () => this.commanding,
      announce: (text: string) => this.announce(text),
      tell: (text: string) => {
        if (parts.time.value < this.announceUntil) return false;
        this.announce(text);
        return true;
      },
      open: () => this.commanding && !this.colossus.stands && this.challenge.phase !== "fight",
    };
    this.colossus = new Colossus(giants);
    this.mounts = new Mounts(giants);
    this.generals = new Generals({
      ...giants,
      hazards: this.hazards,
      chests: this.chests,
      loot: (x, z, kind, share) => parts.gems.drop(x, z, DEFS[kind].xp * BALANCE.xp.gemValue * share),
    });
    this.risen = new Risen({
      hero: parts.hero,
      swarm: parts.swarm,
      cues: parts.cues,
      baseHp: () => this.commonHp,
      level: () => this.xp.level,
      open: () => this.challenge.phase !== "fight",
      meter: this.meter,
    });
    // The reflection the hero has just now, if the mirror is whole.
    const mirror = () => {
      const { rule, ruling } = this.omens;
      return ruling && rule instanceof Mirror && rule.brokenAt === 0 ? rule : null;
    };
    this.dance = new Dance({
      hero: parts.hero,
      swarm: parts.swarm,
      cues: parts.cues,
      meter: this.meter,
      baseHp: () => this.commonHp,
      level: () => this.xp.level,
      arms: () => this.armsLevel(),
      mirror,
      announce: (text) => this.announce(text),
    });
    this.schoolHost = {
      hero: parts.hero,
      swarm: parts.swarm,
      army: parts.army,
      cues: parts.cues,
      meter: this.meter,
      now: () => parts.time.value,
      baseHp: () => this.commonHp,
      level: () => this.xp.level,
      arms: () => this.armsLevel(),
      rng: () => this.schoolRng(),
      bones: () => (this.mode.arena ? ENEMY_INDEX[ARENA.bones] : -1),
      floor: () => (this.ring.inside ? this.ring : null),
    };
    this.kegs = new Kegs({
      ...giants,
      level: () => this.xp.level,
      area: () => this.ctx.areaMul,
      body: () => (this.mounts.riding ? MOUNT.radius : BALANCE.hero.radius),
      mirror,
    });
    this.harp = new Harp({
      ...giants,
      hazards: this.hazards,
      now: () => parts.time.value,
      weapons: () => this.loadout.weapons,
      area: () => this.ctx.areaMul,
      heal: (amount) => parts.hero.heal(amount),
      mirror,
    });
    this.hazards.guest = parts.army.comrade = this.generals;
    this.challenge = new Challenge({
      orders: this.orders,
      hero: parts.hero,
      swarm: parts.swarm,
      cues: parts.cues,
      busy: () =>
        this.omens.phase !== "idle" ||
        this.ploys.phase !== "idle" ||
        this.colossus.stands ||
        this.mounts.riding !== null ||
        this.mounts.coming !== null ||
        this.mounts.kneeling !== null ||
        this.generals.offer !== null ||
        this.rift.phase !== "none" ||
        this.vendetta.phase === "fights" ||
        this.legacy.raising,
      send: (id, x, z, hp) => this.enter(id, parts.swarm.spawnAt(x, z, hp, ENEMY_INDEX[id], x, z + 1)),
      kneels: () => this.generals.offer !== null,
      withdraw: (uid) => this.hazards.withdraw(uid),
      announce: (text) => this.announce(text),
    });
    const onFoot = () =>
      !this.mounts.riding && !this.mounts.coming && !this.colossus.stands && this.challenge.phase !== "fight";
    this.rift = new Rift({
      ...parts,
      orders: this.orders,
      hazards: this.hazards,
      chests: this.chests,
      crystals: this.crystals,
      relics: this.relics,
      banners: this.banners,
      eldertrees: this.eldertrees,
      brambles: this.brambles,
      bosses: this.bosses,
      stillWeapons: () => {
        this.stillWeapons();
        this.dance.clear();
        this.harp.clear();
        this.school?.clear();
      },
      announce: (text) => this.announce(text),
      onFoot,
      quiet: () =>
        onFoot() &&
        this.omens.phase === "idle" &&
        this.ploys.phase === "idle" &&
        this.challenge.phase === "none" &&
        this.mounts.kneeling === null &&
        this.generals.offer === null &&
        !this.legacy.raising,
      bossIn: () => this.bossIn || Infinity,
      crowd: () => [...this.seen].map((id) => ENEMY_INDEX[id]).filter((k) => parts.swarm.kinds[k].raisable),
      master: () => this.finalKind,
    });
    /** Somebody has been sent onto the field by what goes on there, and not by the director. */
    const enter = (id: EnemyId, i: number) => {
      const { x, z } = parts.hero.position;
      if (ENEMIES[id].render === "skinned") this.enter(id, i);
      else this.ai.arrived(i, x, z);
      this.seen.add(id);
    };
    this.yard = new Yard({ swarm: parts.swarm, hazards: this.hazards, hero: parts.hero, enter });
    this.raid = new Raid({
      ...parts,
      hazards: this.hazards,
      enter,
      announce: (text) => this.announce(text),
    });
    this.sand = new SandTable({
      ...parts,
      orders: this.orders,
      loadout: this.loadout,
      enter,
      planning: () => this.state === "levelup" && this.draft === "plan",
      draft: (kind) => this.drafts.push(kind),
      openNext: () => this.openDraft(),
      sync: () => this.syncLoadout(),
      evolve: () => {
        const ready = this.loadout.evolvable();
        this.evolveQueue.push(...ready);
        this.drafts.unshift(...ready.map((): DraftKind => "evolve"));
      },
      rise: (level) => (this.xp.level = level),
      play: () => (this.state = "playing"),
      sweep: () => this.sweep(),
      announce: (text) => this.announce(text),
    });
    this.tale = new Tale({
      swarm: parts.swarm,
      hazards: this.hazards,
      hero: parts.hero,
      army: parts.army,
      cues: parts.cues,
      time: parts.time,
      enter,
      enlist: (id, x, z) => this.fallIn(id, x, z),
      announce: (text) => this.announce(text),
    });
    parts.swarm.onDeath = (x, z, kind, i) => {
      // Nobody in another world is anybody's kill.
      if (this.rift.inside) return;
      this.tale.fell(x, z, kind);
      if (this.arena.fell(parts.swarm.uid[i], x, z)) parts.swarm.vanish(i);
      this.omens.died(x, z, kind, i);
      this.ploys.died(i);
      this.risen.fell(x, z, i);
      this.dance.fell(x, z);
      this.school?.fell?.(x, z, i);
      this.sand.fell(kind);
      this.raid.fell(parts.swarm.uid[i], x, z);
      const shade = parts.swarm.shade[i] === 1;
      const id = ENEMY_IDS[kind];
      const { yaw } = parts.swarm;
      const called = this.challenge.fell(parts.swarm.uid[i]);
      const rival = this.vendetta.fell(parts.swarm.uid[i], x, z);
      const back = this.blackBanner.cameBack(parts.swarm.uid[i]);
      const hollow = this.throne.fell(i, x, z);
      // (Nobody goes over to the hero on whom the player sits in judgement.)
      const loyal = this.throne.on || this.raid.on || this.untreasured || kind === this.finalKind;
      const fallen = shade || rival || back || loyal ? null : id;
      const kneels =
        fallen !== null && (this.mounts.fell(id, x, z, yaw[i]) || this.generals.fell(id, x, z, yaw[i]));
      if (kneels) {
        // Whoever yields strikes no more: not even with what has been announced.
        parts.swarm.vanish(i);
        this.hazards.withdraw(parts.swarm.uid[i]);
      }
      if (this.kegs.fell(x, z, i)) parts.swarm.vanish(i);
      const empty = this.blackBanner.rose(parts.swarm.uid[i]) || this.ploys.straw(i) || hollow;
      this.onEnemyDeath(x, z, kind, { shade, kneels, called, rival, empty });
    };
    parts.swarm.onBigHit = (i, amount) => {
      parts.cues?.emit("bigHit", parts.swarm.x[i], parts.swarm.z[i], parts.swarm.uid[i], amount);
      this.kegs.struck(i, amount);
    };
    // 致命一擊 (利刃 awakened) shows its triple-damage crits apart from the ordinary ones.
    parts.swarm.onCrit = (i) =>
      parts.cues?.emit(this.critMul > CRIT.mul ? "deadlyCrit" : "crit", parts.swarm.x[i], parts.swarm.z[i]);
    parts.swarm.onDamage = (kind, id, amount) => {
      this.meter.hit(kind, id, amount);
      if (kind === "weapon") this.stolen += amount;
      else if (kind === "soldier" || kind === "risen")
        this.colossus.feed(amount * (1 + percent(this.gear.gather)));
    };
    parts.hero.onLethal = () =>
      parts.army.sacrifice(parts.hero, parts.time.value) || this.tower.rekindle() || this.sand.saved();
    parts.hero.onWings = () => this.wingsBlast();
    parts.army.warBanners = this.banners;
    parts.army.warmth = this.frost;
    parts.army.ground = {
      hazards: this.hazards,
      treasure: (x, z) => {
        const worth = SHAFT.worth + (SHAFT.worthPerMinute * this.elapsed) / 60;
        parts.gems.drop(x, z, worth * BALANCE.xp.gemValue);
      },
    };
    this.banners.onEvent = (event, x, z) => this.onBanner(event, x, z);
    this.eldertrees.onMeet = () => this.announce("繞古樹走一圈，它就會醒來");
    this.eldertrees.onWake = (x, z, golden) => {
      if (golden) this.chests.drop(x, z + 2.2);
      if (golden) this.announce("黃金古木醒了，樹洞裡藏著寶箱");
      else if (this.eldertrees.woken === 1) this.announce("古樹醒了，樹根為你掃開四周");
    };
    this.secrets.onEvent = (event, x, z, value) => this.onSecret(event, x, z, value);
    this.restart();
  }

  /**
   * Start a new run, with the camp's `boosts`, a hero, a stage and a mode (by default the ones the
   * last run had). The hero's model and the stage's scenery are the caller's business; this sets the
   * hero's stats, weapon, emblem and trait, and the stage's timeline and vents. `banner` is the one an
   * army left on this battlefield and `rival` whoever struck its hero down (the caller remembers them);
   * the day's challenge has neither.
   */
  restart(
    boosts: RunBoosts = this.boosts,
    heroId: HeroId = this.heroId,
    stageId: StageId = this.stageId,
    endless: boolean = this.endless,
    mode: Readonly<RunMode> = PLAIN_RUN,
    banner: FallenBanner | null = null,
    rival: Rival | null = null,
  ): void {
    const { hero, army, swarm, gems, effects } = this.parts;
    this.mode = mode;
    this.heirs = [banner, rival];
    this.numbered = mode.from ?? swarm.numbered;
    // (Before anybody counts their steps from where they are.)
    hero.position.set(0, 0, 0);
    this.reseed();
    this.boosts = boosts;
    this.heroId = heroId;
    const { school } = mode;
    const schooled = !mode.daily && !mode.throne && !mode.tale && !mode.sand;
    this.schoolId = school && SCHOOLS[school].hero === heroId && schooled ? school : null;
    this.march.reset(deriveSeed(this.runSeed, "march"), mode.march ?? null);
    this.tower.absent = this.march.on;
    const marches = this.march.route?.stops[0].stage;
    stageId = marches ?? stageId;
    this.stageId = stageId;
    this.endless = endless;
    /** What comes over a run by itself does not in this one: on a march it waits at a stop. */
    const calm =
      marches !== undefined ||
      mode.arena !== undefined ||
      mode.throne !== undefined ||
      (mode.tale ?? false) ||
      (mode.yard ?? false) ||
      mode.sand !== undefined ||
      mode.raid !== undefined ||
      (mode.calm ?? false);
    /** It is not fought on the battlefield as it lies there. */
    const indoors = Boolean(mode.arena || mode.throne || mode.tale || mode.yard || mode.sand || mode.raid);
    // First of all: an omen of the last run may still hold.
    this.blackBanner.reset(mode.rank);
    const skies = this.blackBanner.has("skies") ? BLACK.skies : undefined;
    this.omens.reset(deriveSeed(this.runSeed, "omens"), this.stage, endless, calm, skies);
    this.ploys.reset(deriveSeed(this.runSeed, "ploys"), STAGES[stageId], endless, calm);
    this.layField();
    this.secrets.use(marches || indoors ? undefined : secretFor(stageId), deriveSeed(this.runSeed, "cries"));
    this.friend.use(null);
    const afield = !indoors;
    const own = mode.daily === null && afield;
    this.legacy.reset(own ? banner : null, stageId, deriveSeed(this.runSeed, "legacy"));
    // (After the banner: he keeps away from it.)
    this.vendetta.reset(own ? rival : null, stageId, deriveSeed(this.runSeed, "rival"));
    this.colossus.reset(mode.tale || mode.sand !== undefined);
    this.mounts.reset();
    this.generals.reset();
    // (In his own story he raises them by hand.)
    const raises = (this.heroDef.raises ?? false) && !mode.tale;
    const few = mode.sand ? SEATS[heroId].risen : undefined;
    this.risen.reset(raises, heroId, mode.arena ? ENEMY_INDEX[ARENA.bones] : undefined, few);
    /** In a story where the hero's weapon rests, what they are known for rests as well. */
    const armed = !mode.tale || TALES[heroId].armed > 0;
    this.dance.reset((this.heroDef.dances ?? false) && armed, heroId, mode.sand !== undefined);
    this.kegs.reset(this.heroDef.kegs ?? false, heroId, this.runSeed);
    const { plays, lulls, rouses, guards, stakes } = this.heroDef;
    this.harp.reset((plays ?? false) && armed, heroId, deriveSeed(this.runSeed, "harp"), lulls, rouses);
    this.schoolRng = seededRng(deriveSeed(this.runSeed, "school"));
    swarm.onWake = undefined;
    army.wedge = null;
    this.school = this.schoolId && ruleOf(this.schoolId, this.schoolHost);
    const { school: rule } = this;
    this.loadout.stakes = stakes ?? false;
    this.loadout.roster.picked = army.picked = guards ?? false;
    const local = this.stage.events.find((ev) => isGeneral(ev.enemy))?.enemy;
    this.challenge.reset(this.stream("duel"), local, calm);
    this.boons.length = 0;
    this.candle = this.met = false;
    this.solved.length = 0;
    this.lanternAt = 0;
    const def = this.heroDef;
    hero.setStats({
      maxHp: def.maxHp,
      speed: def.speed,
      invulnerableFor: BALANCE.hero.invulnerableFor,
      regen: BALANCE.hero.regen,
    });
    army.setHeroEmblem(def.emblem);
    army.heroGuard = def.guard ?? null;
    army.heroBanner = def.banner ? { ...def.banner, reaches: rule?.rallies?.bind(rule) } : null;
    this.dress(boosts.gear);
    this.throne.reset(deriveSeed(this.runSeed, "throne"), mode.throne ?? null, stageId, heroId);
    this.ai.signs = this.throne.on;
    hero.maxHpMul = boosts.heroHpMul * this.bonus.stats.life * this.throne.life;
    this.mounts.bring(boosts.steed);
    this.frenzyUntil = this.haste.until = 0;
    this.promised = 0;
    this.frenzyKills = 0;
    this.loadout.recruitDraftSize = ARMY.recruitDraftSize + boosts.recruitChoices + (def.recruitChoices ?? 0);
    this.loadout.startSoldierDraftSize = boosts.startSoldierChoices;
    this.loadout.startSkillDraftSize = boosts.startSkillChoices;
    this.loadout.gambles = def.gambles ?? false;
    // (The hero's own people always come.)
    this.loadout.factions = new Set([...BASE_FACTIONS, ...boosts.factions, def.emblem]);
    this.loadout.soldiers = new Set(boosts.soldiers);
    this.loadout.opened = new Set(boosts.weapons);
    this.rerolls = boosts.rerolls + this.bonus.rerolls;
    this.banishes = boosts.banishes + this.bonus.banishes;
    this.stillWeapons();
    this.weapons.clear();
    this.remnants.clear();
    effects?.clear();
    this.tower.reset(deriveSeed(this.runSeed, "tower"), endless && stageId === TOWER.stage);
    this.rift.reset(deriveSeed(this.runSeed, "rifts"), endless, calm);
    this.hazards.clear();
    this.chests.clear();
    this.crystals.clear();
    this.relics.clear();
    this.starFell = false;
    this.evolveQueue.length = 0;
    this.soulKills = 0;
    this.fusions.reset();
    this.announceNext = "";
    this.evolving = null;
    army.clear();
    swarm.renew(mode.from);
    this.ai.renew();
    gems.clear();
    hero.reset();
    this.arena.reset(deriveSeed(this.runSeed, "arena"), mode.arena ?? null);
    this.tale.reset(deriveSeed(this.runSeed, "tale"), mode.tale ? heroId : null);
    this.yard.reset(deriveSeed(this.runSeed, "yard"), mode.yard ?? false);
    this.sand.reset(deriveSeed(this.runSeed, "sand"), mode.sand ?? null, def, SEATS[heroId]);
    this.raid.reset(mode.raid ?? null, deriveSeed(this.runSeed, "raid"));
    this.ai.sees = mode.raid ? this.raid.sees : null;
    this.director.reset(this.stage, endless ? endlessPlan(stageId, boosts.cleared) : null);
    this.curses.length = 0;
    this.nextCorrupt = CORRUPTION.every;
    this.applyCurses();
    // Endless runs go on long enough for necromancers to pile the crowd up past the screen: there,
    // summons stop at the director's cap. (A normal run's ten minutes never get far past it, and its
    // balance counts on them. The Lich King's ritual necromancers always come.)
    swarm.summonCap = endless ? BALANCE.spawn.maxAlive : Infinity;
    if (mode.arena) swarm.summonCap = ARENA.summonCap;
    if (mode.raid) swarm.summonCap = RAID.most;
    this.xp.reset();
    this.loadout.reset(def.weapon);
    // There is nothing to pick up in the ring.
    if (mode.arena) this.loadout.banished.add("passive:magnet");
    const { alone } = this.arena;
    if (def.startSoldier && !alone && !mode.tale && !mode.sand) this.loadout.roster.recruit(def.startSoldier);
    if (mode.tale) {
      const { armed: level, troops } = TALES[heroId];
      if (level > 1) this.loadout.teach(def.weapon, level - 1);
      for (const [id, n] of troops) for (let k = 0; k < n; k++) this.loadout.roster.recruit(id);
      this.loadout.banished.add("passive:magnet");
    }
    for (const [id, levels] of this.bonus.taught) this.loadout.teach(id, levels);
    if (!alone)
      for (const [id, n] of this.bonus.squires) for (let k = 0; k < n; k++) this.loadout.roster.recruit(id);
    this.loadout.endless = endless;
    this.syncLoadout();
    this.state = "playing";
    this.elapsed = 0;
    this.deadFor = 0;
    this.kills = 0;
    this.meter.clear();
    this.offers = [];
    this.drafts.length = 0;
    this.bosses.length = 0;
    this.tracked.length = 0;
    this.won = false;
    this.contactFireAt = 0;
    this.gravityAt = 0;
    this.stolen = 0;
    this.stealBudget = 0;
    this.bloodKills = 0;
    this.retreated = false;
    this.elites = 0;
    this.bossKills = 0;
    this.seen.clear();
    this.recruited.clear();
    this.announcement = "";
    this.announceUntil = 0;
    if (this.schoolId) this.announceNext = SCHOOLS[this.schoolId].hint;
    this.onRestart?.();
    if (marches) this.drafts.push("road");
    if (mode.sand) this.drafts.push("plan");
    // The camp's opening drafts, before the first enemy: soldiers first, so the army's passives can
    // be among the skills.
    for (let k = 0; k < boosts.startSoldierPicks; k++)
      this.drafts.push(alone ? "startSkill" : "startSoldier");
    for (let k = 0; k < boosts.startSkillPicks; k++) this.drafts.push("startSkill");
    if (this.throne.on) this.rise(this.throne.grade.level - 1);
    if (this.drafts.length > 0) this.openDraft();
    if (this.throne.on) {
      hero.heal(hero.maxHp);
      this.throne.begin();
    }
    if (this.tale.on) {
      this.tale.begin();
      army.regroup(hero.position.x, hero.position.z, this.parts.time.value);
    }
  }

  /** Somebody the hero meets on the way comes along, from (x, z). */
  private fallIn(id: SoldierId, x: number, z: number): void {
    const { army } = this.parts;
    if (!this.loadout.roster.recruit(id)) return;
    const before = new Set(army.list.map((s) => s.uid));
    this.syncLoadout();
    for (const s of army.list)
      if (!before.has(s.uid)) s.position.set(x + (s.uid % 3) - 1, 0, z + (s.uid % 2));
  }

  /** What the battlefield itself does, and whose fall ends it all. */
  private layField(): void {
    const { arena, throne, tale, yard, sand, raid } = this.mode;
    const stage: Stage = arena || tale || yard || sand || raid ? bareGround(this.stage) : this.stage;
    const { swarm } = this.parts;
    // (On the throne the master's own fall is a loss, but not the end.)
    this.finalKind = throne || tale || yard || sand || raid ? -1 : ENEMY_INDEX[stage.finalBoss];
    this.eruptions.use(stage.eruptions);
    this.pools.use(stage.pools);
    this.pillars.use(stage.pillars);
    this.banners.use(stage.banners);
    this.eldertrees.use(stage.eldertrees, deriveSeed(this.runSeed, "golden"));
    this.brambles.use(stage.brambles);
    this.frost.use(stage.frost, seededRng(deriveSeed(this.runSeed, "frost")));
    swarm.rouseHaste = stage.banners?.haste ?? 1;
    swarm.rouseDamage = stage.banners?.damage ?? 1;
    this.ploys.castFrom(STAGES[this.stageId]);
  }

  /** 遠征: this stop is over. Whoever still stands goes, and everything that lies about comes flying. */
  private strike(): void {
    const { hero, swarm } = this.parts;
    this.omens.stop();
    this.ploys.stop();
    this.challenge.stop();
    this.rift.shut();
    this.colossus.end();
    swarm.crumble(true);
    this.hazards.clear();
    hero.extinguish();
    this.magnetAll();
  }

  /** What still flies, burns or haunts the field is gone, and nobody of it is remembered. */
  private sweep(): void {
    this.stillWeapons();
    this.hazards.clear();
    this.parts.effects?.clear();
    this.risen.clear();
    this.dance.clear();
    this.kegs.clear();
    this.harp.clear();
    this.bosses.length = this.tracked.length = 0;
  }

  /** 遠征: on to `stop`. Everything that is the hero's comes along; the rest stays on the old field. */
  private setOut(stop: Stop): void {
    const { hero, army, swarm, time } = this.parts;
    const { march } = this;
    march.take(stop, this.elapsed);
    this.met = false;
    if (stop.kind === "camp") {
      // The night goes by, and whoever holds the road ahead uses it as well.
      this.elapsed += MARCH.seconds;
      this.drafts.unshift("rest");
      this.drafts.push("road");
      this.parts.cues?.emit("marchCamp", hero.position.x, hero.position.z);
      return;
    }
    this.stageId = stop.stage;
    this.layField();
    this.director.reset(this.stage);
    this.sweep();
    swarm.clear();
    const { x, z } = march.spot();
    hero.position.x = x;
    hero.position.z = z;
    this.met = stop.scene !== undefined;
    if (this.met) {
      hero.look(0, 0);
      this.drafts.unshift("chance");
    }
    const back = this.met ? FATE.army : hero.position;
    army.regroup(back.x, back.z, time.value);
    this.mounts.follow();
    this.generals.follow();
    this.chests.gather(x, z, MARCH.beside);
    this.crystals.gather(x, z);
    this.relics.gather(x, z);
    this.onMarch?.();
    if (stop.scene) this.parts.cues?.emit("fateMeet", x, z, 0, SCENE_IDS.indexOf(stop.scene));
    else this.parts.cues?.emit("marchArrive", x, z, 0, stop.layer);
  }

  /**
   * 奇遇: the hero does the `k`th thing one can do here. What comes of it at once is told first and then
   * given; after that the way goes on, unless it has come to blows.
   */
  private decide(k: number): void {
    const { hero, army } = this.parts;
    const { march, drafts } = this;
    const next: DraftKind[] = [];
    let clash: StopKind | null = null;
    const { boons } = march.decide(k);
    const way = march.fates.taken.get(march.path.length - 1)!;
    this.parts.cues?.emit("fateDone", 0, 0, 0, FATE_WAYS.indexOf(way));
    for (const boon of boons) {
      const many = (kind: DraftKind, n: number) => next.push(...Array.from({ length: n }, () => kind));
      if (boon.kind === "skill") many("upgrade", boon.n);
      else if (boon.kind === "recruit") many("recruit", boon.n);
      else if (boon.kind === "chest") many("chest", boon.n);
      else if (boon.kind === "star") many("promote", 1);
      else if (boon.kind === "blessing") many("blessing", 1);
      else if (boon.kind === "iron") march.iron += boon.n;
      else if (boon.kind === "heal") hero.heal(hero.maxHp);
      else if (boon.kind === "raise") army.raiseFallen(1);
      else if (boon.kind === "life") {
        const { hp, maxHp } = hero;
        hero.maxHpMul *= 1 + boon.share;
        this.syncLoadout();
        hero.hp = Math.min(hero.maxHp, Math.max(hp, (hp / maxHp) * hero.maxHp));
      } else if (boon.kind === "hurt") {
        const { hp, maxHp } = hero;
        hero.hp = Math.max(Math.min(hp, maxHp * FATE.spares), hp - maxHp * boon.share);
      } else if (boon.kind === "swap") {
        hero.hp = hero.maxHp * Math.max(FATE.spares, 1 - hero.hp / hero.maxHp);
      } else if (boon.kind === "fight") clash = boon.as;
    }
    drafts.unshift("chance", ...next);
    if (clash) {
      march.clash(clash, this.elapsed);
      this.director.reset(this.stage);
      return;
    }
    // (As with a night in the camp: whoever holds the road ahead uses the time as well.)
    this.elapsed += MARCH.seconds;
    drafts.push("road");
  }

  /** 遠征: what the night in the camp is spent on. */
  private rest(id: RestId): void {
    const { hero, army } = this.parts;
    this.announce(RESTS[id].name);
    if (id === "fire") {
      hero.maxHpMul *= 1 + REST.life;
      this.syncLoadout();
      hero.heal(hero.maxHp);
      army.raiseFallen(1);
    } else if (id === "drill") for (let k = 0; k < REST.drafts; k++) this.drafts.unshift("upgrade");
    else {
      for (let k = 0; k < REST.recruits; k++) this.drafts.unshift("recruit");
      this.drafts.unshift("promote");
    }
  }

  /** 鏡中擂台: `levels` won, and what 學識 makes of them. */
  private rise(levels: number): void {
    this.promised += levels * this.xpMul;
    const { hero, cues } = this.parts;
    const { x, z } = hero.position;
    const { recruitEvery } = this.heroDef;
    let risen = 0;
    for (; this.promised > 1 - 1e-6; this.promised--, risen++) {
      this.xp.level++;
      this.drafts.push(this.arena.alone ? "upgrade" : draftKindAt(this.xp.level, recruitEvery));
    }
    this.xp.xp = Math.max(0, this.promised) * xpToNext(this.xp.level);
    if (risen === 0) return;
    cues?.emit("levelUp", x, z, 0, this.xp.level);
    if (this.bonus.renew > 0) hero.heal(hero.maxHp * this.bonus.renew * risen);
  }

  /** The floor the hero is on, where bosses are fought one after another: the arena's, or the tower's. */
  get ring(): BossRing {
    return this.arena.inside ? this.arena : this.tower;
  }

  /** The HP of a common enemy of this minute, or of this floor of the tower or round of the arena. */
  private get commonHp(): number {
    if (this.ring.inside) return this.ring.commonHp;
    if (this.throne.on) return this.throne.commonHp;
    if (this.tale.on) return this.tale.commonHp;
    if (this.yard.on) return this.yard.commonHp;
    if (this.sand.on) return this.sand.commonHp;
    if (this.raid.on) return this.raid.commonHp;
    return enemyHpAt(this.elapsed) * this.stage.hpMul * this.curse.hpMul;
  }

  /** 衝鋒旗: how much of the wait for the next charge is over (1: ready), or null without it. */
  get chargeShare(): number | null {
    if (!this.gear.charge) return null;
    const left = this.chargeAt - this.parts.time.value;
    return left > 0 ? 1 - left / GEAR_RULES.charge.every : 1;
  }

  /** 裝備: is the piece in `slot` at work just now? For the eye: what always holds never says so. */
  gearAtWork(slot: GearSlot): boolean {
    const { gear } = this;
    const { hero, army, time } = this.parts;
    const now = time.value;
    const since = (at: number) => now >= at && now < at + GEAR_RULES.shines;
    if (slot === "charm") return !!gear.echo && since(this.ctx.echoedAt ?? Infinity);
    if (slot === "banner") {
      const { every, seconds } = GEAR_RULES.charge;
      if (gear.charge) return now < this.chargeAt - every + seconds;
      return !!gear.martyr && army.charged(now);
    }
    if (gear.gale) return hero.hp < hero.maxHp * GEAR_RULES.gale.below;
    if (gear.bulwark) return this.stands;
    if (gear.recoil) return since(this.recoilAt - gear.recoil);
    return !!gear.phoenix && hero.rising(now);
  }

  /** 裝備: put on what the hero sets out with. */
  private dress(worn: readonly WornGear[]): void {
    const { hero, army, swarm } = this.parts;
    const { fortune, hunter, martyr, phoenix, recoil } = (this.gear = gearValues(worn));
    const { bonds, skills, lodestone } = (this.bonus = bonusOf(worn));
    for (const honed of this.honed.values()) honed.clear(this.ctx);
    this.honed.clear();
    army.bonds = bonds;
    this.loadout.favoured = new Set(skills.keys());
    this.lodestoneAt = this.parts.time.value + lodestone;
    this.chargeAt = this.recoilAt = 0;
    this.ctx.echoedAt = undefined;
    this.loadout.chestLuck = percent(fortune);
    swarm.bigMul = 1 + percent(hunter);
    army.martyr = martyr ? { damage: 0, fury: 1 + percent(martyr) } : null;
    hero.phoenix = phoenix ? { hpShare: percent(phoenix), ...GEAR_RULES.phoenix } : null;
    const { dance, school } = this;
    hero.onHurt =
      recoil || dance.active || school?.hurt
        ? (now, amount) => {
            dance.hurt();
            if (!this.rift.inside) school?.hurt?.(amount);
            if (recoil) this.recoil(now, recoil);
          }
        : null;
  }

  /** 回擊甲: whoever is near a hero who is hurt is thrown back. */
  private recoil(now: number, every: number): void {
    if (now < this.recoilAt) return;
    this.recoilAt = now + every;
    const { hero, swarm, cues } = this.parts;
    const { x, z } = hero.position;
    const { radius, shove, hold } = GEAR_RULES.recoil;
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      swarm.shove(i, x, z, shove);
      swarm.root(i, now + hold);
    });
    cues?.emit("thorns", x, z, radius);
  }

  /** Give the new run its own streams, derived from the session's seed and the run's number. */
  private reseed(): void {
    const own = deriveSeed(this.seed, `run ${++this.runs}`);
    this.runSeed = this.mode.daily?.seed ?? this.mode.seed ?? own;
    this.draftsRolled = 0;
    this.openingsRolled = 0;
    for (const name of RUN_STREAMS) this.streams[name] = seededRng(deriveSeed(this.runSeed, name));
    this.parts.swarm.useRng(seededRng(deriveSeed(this.runSeed, "swarm")));
    this.parts.swarm.critRng = seededRng(deriveSeed(this.runSeed, "crit"));
    this.parts.swarm.deathRng = seededRng(deriveSeed(this.runSeed, "death"));
    this.parts.army.useRng(seededRng(deriveSeed(this.runSeed, "army")));
  }

  update(dt: number, move: MoveVector): void {
    if (this.state === "levelup") return;
    const { hero, army, swarm, gems, effects, time } = this.parts;
    // 換你當魔王: the hero goes his own way; the player's stick is the master's.
    if (this.throne.on) move = this.throne.drive(this, move, dt);
    // (At the sand table nobody walks but the figures.)
    if (this.sand.on) move = STILL;
    dt = this.tower.flow(dt, move);
    /** The hero's own time: 時砂 slows the world, not the hero. */
    const own = dt / this.tower.pace;
    time.value += dt;
    if (this.announceNext && time.value >= this.announceUntil) {
      this.announce(this.announceNext);
      this.announceNext = "";
    }
    const now = time.value;
    const playing = this.state === "playing";
    const { ring } = this;

    const steadfast = this.heroDef.steadfast;
    const { x: atX, z: atZ } = hero.position;
    const slow = 1 - Math.min(this.hazards.heroSlow, this.brambles.slowAt(atX, atZ), this.frost.slow);
    // A giant wades through whatever slows a man: mud, frost, or the crowd he squeezes through.
    hero.slowMul =
      this.mounts.riding || this.rift.inside
        ? 1
        : (1 - slow * (steadfast ? 1 - steadfast.slowResist : 1)) * wading(swarm.hero.pressed);
    const frenzy = this.heroDef.frenzy && now < this.frenzyUntil ? this.heroDef.frenzy : null;
    if (army.martyr) army.martyr.damage = GEAR_RULES.martyr.hurt * this.commonHp;
    const haste = now < this.haste.until ? this.haste : null;
    /** (In another world the school rests.) */
    const school = this.rift.inside ? null : this.school;
    const hunted = hero.hp < hero.maxHp * GEAR_RULES.gale.below;
    hero.speedMul =
      this.baseSpeedMul *
      (frenzy?.speedMul ?? 1) *
      (haste?.speedMul ?? 1) *
      (school?.speedMul ?? 1) *
      this.mounts.pace *
      this.tale.pace *
      (hunted ? 1 + percent(this.gear.gale) : 1);
    this.stands = move.x === 0 && move.z === 0;
    hero.hurtMul =
      BALANCE.hero.hurt *
      (ring.inside
        ? ring.hurt
        : this.throne.on
          ? this.throne.hurt
          : this.tale.on
            ? TALE.hurt
            : this.sand.on
              ? this.sand.hurt
              : this.raid.on
                ? this.raid.hurt
                : this.stage.hurtMul * (this.endless ? endlessHurtMul(this.elapsed) : 1)) *
      this.rankHurt *
      this.bonus.stats.guard *
      (school?.hurtMul ?? 1) *
      (this.stands ? 1 - percent(this.gear.bulwark) : 1);
    this.ctx.cooldownMul =
      this.baseCooldownMul *
      (frenzy?.cooldownMul ?? 1) *
      (haste?.cooldownMul ?? 1) *
      (school?.cooldownMul ?? 1);
    hero.mercy = school?.mercy ?? 1;
    const elsewhere = ring.inside || this.rift.inside;
    this.frost.hold(hero.position);
    hero.update(own, playing ? this.omens.steer(move, own, elsewhere) : STILL, now);
    this.frost.slide(own, hero.position, this.mounts.riding !== null, elsewhere);
    ring.holdHero();
    if (!elsewhere) this.eldertrees.keepOut(hero.position, BALANCE.hero.radius);
    // Into another world or back: from here on the hero is wherever that is.
    if (playing && !ring.inside) this.rift.step(dt, now, this.elapsed);
    const { inside: away } = this.rift;
    const hx = hero.position.x;
    const hz = hero.position.z;

    if (elsewhere && this.ploys.phase !== "idle") this.ploys.stop();
    // Inside the tower the field and its clock stand still; in the arena there is none, and its clock runs in a fight.
    if (playing && ring.inside) {
      ring.update(dt, now, hx, hz);
      if (this.arena.inside) this.elapsed = this.arena.seconds;
      if (this.arena.phase === "done") this.won = true;
    } else if (playing && !away) {
      this.elapsed += dt;
      this.march.update(dt, this.elapsed);
      if (this.throne.on) this.throne.update(dt, now);
      else if (this.tale.on) this.tale.update(dt, now);
      else if (this.yard.on) this.yard.update(dt, now);
      else if (this.sand.on) this.sand.update(dt, now);
      else if (this.raid.on) {
        this.raid.update(dt, now);
        for (const id of this.raid.awake()) this.meter.tick("raid", id, dt);
      } else if (!this.march.closing)
        this.director.update(
          dt,
          this.elapsed,
          swarm.alive,
          this.sink,
          this.mounts.riding ? MOUNT.rush.rate : this.challenge.closed ? DUEL.crowd : 1,
        );
      const baseHp = this.commonHp;
      this.omens.update(dt, now, this.elapsed, baseHp, this.endless ? this.director.nextBossAt : undefined);
      if (this.omens.ruling) this.meter.tick("omen", this.omens.ruling, dt);
      this.ploys.update(dt, now, this.elapsed, baseHp);
      this.blackBanner.update(now, hx, hz, this.tracked);
      const theirs = dt * this.omens.pace;
      this.challenge.update(dt, now, this.elapsed, baseHp);
      if (!this.tale.tame && !this.yard.tame)
        this.ai.update(theirs, now, hx, hz, baseHp, this.challenge.closed, this.ploys.acts);
      this.updateBosses(theirs, now, hx, hz, baseHp);
      this.throne.guideMaster();
      this.eruptions.update(
        dt,
        now,
        this.elapsed / this.stage.bossAt,
        hx,
        hz,
        this.hazards,
        this.streams.hazard,
      );
      this.pillars.update(
        dt,
        now,
        this.elapsed / this.stage.bossAt,
        hx,
        hz,
        swarm,
        this.streams.hazard,
        this.hazards.cues,
      );
      this.banners.update(dt, now, hx, hz, swarm, this.hazards.cues);
      this.eldertrees.update(dt, now, hx, hz, this.commonHp, swarm, this.hazards, this.hazards.cues);
      this.eldertrees.mend(dt, this.army.list);
      this.brambles.update(dt, now, hx, hz, swarm);
      this.frost.update(dt, now, this.secrets.torch);
      this.secrets.update(dt, hx, hz, this.frost.cold);
      this.legacy.update(dt, now, this.elapsed, hx, hz, baseHp);
      this.vendetta.update(this.elapsed, baseHp);
      this.tower.watch(now, hx, hz);
    } else if (!playing) {
      this.deadFor += dt;
      this.omens.stop();
      this.ploys.stop();
      this.colossus.end();
      this.challenge.stop();
      // (A chain under way goes up over the end of the run.)
      if (!away) {
        this.kegs.update(dt, true);
        this.harp.update(dt, true);
      }
    }

    // Soldiers block the swarm (and in the camp all who live there); the swarm reports who it touches.
    this.raid.stand(army.blockers);
    const contact = swarm.update(
      dt * (away ? 1 : this.omens.pace),
      hx,
      hz,
      away ? this.rift.body : this.mounts.riding ? MOUNT.radius : BALANCE.hero.radius,
      BALANCE.enemy.contactReach,
      army.blockers,
      away || this.mounts.riding ? 2 : 1,
    );
    this.raid.suffer(army.blockers);
    // Whoever would not make way has held the hero up.
    hero.position.x += swarm.hero.backX;
    hero.position.z += swarm.hero.backZ;

    if (playing && !away && !this.tale.tame && !this.yard.tame) {
      army.applyContacts(dt, now);
      if (contact > 0) hero.foe = swarm.touchedBy;
      if (
        contact > 0 &&
        hero.takeDamage(contact * this.curse.contactMul, now) &&
        this.loadout.isAwakened("armor")
      )
        this.thorns(hx, hz);
      // A burning body sets the hero on fire even through invulnerability, at most once a while.
      if (swarm.contactBurn > 0 && now >= this.contactFireAt) {
        hero.ignite(swarm.contactBurn, now);
        this.contactFireAt = now + BALANCE.burn.contactEvery;
      }
    }
    // (Whoever stands still is struck by everything that others step away from.)
    if (this.sand.on) hero.hurtMul *= this.sand.blows;
    this.hazards.update(dt, now, hero, army, playing && !away, effects);
    if (playing) {
      hero.updateBurn(now);
      if (!hero.alive) {
        hero.extinguish();
        // (Whoever sits on the throne has won by it.)
        this.throne.fall();
        this.state = this.throne.on ? "won" : "dead";
        this.parts.cues?.emit("heroDeath", hx, hz);
        this.onEnd?.(this.report());
      } else if (this.sand.phase === "over") {
        this.won = true;
      } else if (this.raid.phase === "won" || this.raid.phase === "lost") {
        this.state = this.raid.phase === "won" ? "won" : "dead";
        this.onEnd?.(this.report());
      } else if (this.tale.phase === "done") {
        this.state = this.tale.won ? "won" : "dead";
        this.onEnd?.(this.report());
      } else if (this.throne.phase === "dawn") {
        this.state = "dead";
        hero.extinguish();
        // Nothing of the night bears the light.
        swarm.crumble(true);
        this.onEnd?.(this.report());
      } else if (!away) {
        this.ctx.heroX = hx;
        this.ctx.heroZ = hz;
        this.ctx.now = now;
        this.ctx.commonHp = this.commonHp;
        // 餘波: the hero's weapons knock enemies back harder (soldiers' blows are not touched).
        swarm.extraKnockback = this.loadout.isAwakened("area") ? AWAKEN.area.knockback : 0;
        swarm.sourceKind = "weapon";
        swarm.damageMul = this.weaponDamageMul;
        swarm.critChance = this.critChance;
        swarm.critMul = this.critMul;
        // 熔岩之心: every burn stack on the hero sharpens its weapons.
        const heat = this.boons.includes("magmaHeart") ? 1 + BOON.magmaHeart.perStack * hero.burnStacks : 1;
        // 殘旗歸位: beside one of our banners the weapons hit harder.
        const pride =
          this.boons.includes("bannerHome") && this.banners.guards(hx, hz)
            ? 1 + BOON.bannerHome.weaponDamage
            : 1;
        const might = heat * pride * (school?.damageMul ?? 1) * this.raid.might;
        // A fused skill has a line of its own on the damage meter; its 殘響 goes on with its weapon's.
        if (!this.tale.unarmed)
          for (const [slot, w] of this.weapons) this.wield(w, slot, w.fusion ?? slot, might, own, dt);
        this.healShare = REMNANT.power;
        for (const { slot, weapon } of this.remnants.values())
          this.wield(weapon, slot, weapon.id, might * REMNANT.power, own, dt);
        this.healShare = 1;
        swarm.source = "";
        swarm.damageType = "physical";
        swarm.damageMul = 1;
        this.ctx.extraShots = 0;
        swarm.critChance = 0;
        swarm.extraKnockback = 0;
        this.drainLife(dt);
        if (this.loadout.isAwakened("armor")) this.meter.tick("awaken", "armor", dt);
        if (this.boons.includes("soulLantern")) {
          this.meter.tick("secret", "soulLantern", dt);
          if (now >= this.lanternAt) {
            this.lanternAt = now + BOON.soulLantern.every;
            this.soulLantern(hx, hz);
          }
        }
        if (this.friend.def) {
          this.meter.tick("secret", "forestFriend", dt);
          swarm.sourceKind = "secret";
          swarm.source = "forestFriend";
          this.friend.update(dt, hx, hz, this.commonHp, swarm, this.parts.cues);
          swarm.sourceKind = "weapon";
          swarm.source = "";
        }
        if (this.frost.ember) {
          this.meter.tick("secret", "undyingEmber", dt);
          this.frost.scorch(now, this.elapsed / 60, hx, hz);
        }
        // 引力場: every gem on the field comes in, at once on awakening and then on a timer.
        if (this.loadout.isAwakened("magnet") && now >= this.gravityAt) {
          this.magnetAll();
          this.parts.cues?.emit("gravity", hx, hz);
          this.gravityAt = now + AWAKEN.magnet.every;
        }
        if (this.bonus.lodestone > 0 && now >= this.lodestoneAt) {
          this.magnetAll();
          this.parts.cues?.emit("gravity", hx, hz);
          this.lodestoneAt = now + this.bonus.lodestone;
        }
      }
    }
    if (this.state === "playing" && !away) {
      this.colossus.update(dt, now);
      this.mounts.update(dt, now);
      this.generals.update(dt, now);
      this.risen.update(dt, ring.inside);
      this.dance.update(dt, move);
      this.school?.update(dt, move);
      this.kegs.update(dt);
      this.harp.update(dt);
    }
    army.room = this.mounts.riding ? MOUNT.room : 0;
    army.update(dt, now, swarm, hero, this.state === "playing");
    this.ring.confine();
    this.tale.confine();
    this.sand.confine();
    this.raid.confine();
    if (this.state === "playing" && !away && !this.colossus.stands) this.tickSoldiers(dt);

    const starry = !away && !this.staged && !this.starFell;
    if (this.state === "playing" && starry && this.elapsed >= STAR_FALL.at) this.dropStar(hx, hz);

    const unrolls = this.state === "playing" && !away && this.march.unrolls();
    // (Whatever is still on its way when the map opens has arrived.)
    const gained = gems.update(dt, now, hx, hz, this.pickupRadius) + (unrolls ? gems.collect() : 0);
    const opened = this.chests.update(now, hx, hz);
    const souls = this.crystals.update(dt, now, hx, hz, this.pickupRadius);
    const relics = this.relics.update(dt, hx, hz, this.pickupRadius);
    if (this.state === "playing") {
      const levels = gained > 0 ? this.xp.add(gained * this.xpMul) : 0;
      if (gained > 0) this.parts.cues?.emit("gemPickup", hx, hz, 0, gained);
      if (levels > 0) this.parts.cues?.emit("levelUp", hx, hz, 0, this.xp.level);
      if (levels > 0 && this.bonus.renew > 0) hero.heal(hero.maxHp * this.bonus.renew * levels);
      for (let l = this.xp.level - levels + 1; l <= this.xp.level; l++)
        this.drafts.push(draftKindAt(l, this.heroDef.recruitEvery));
      for (let k = 0; k < opened; k++) this.drafts.push("chest");
      for (const weapon of souls) {
        this.evolveQueue.push(weapon);
        this.drafts.push("evolve");
      }
      for (const id of relics) {
        // Fusing goes first: a soul crystal picked up with the core would be wasted on its weapon.
        if (id === "fusionCore") this.drafts.unshift("fuse");
        else this.drafts.push(RELIC_DRAFTS[id]);
      }
      // Endless mode's corruption: every ten minutes, before anything else waiting.
      if (this.endless && this.elapsed >= this.nextCorrupt) {
        this.nextCorrupt += CORRUPTION.every;
        if (this.curses.length < CURSE_IDS.length) this.drafts.unshift("corrupt");
      }
      if (unrolls) this.drafts.push("road");
      if (opened > 0) {
        this.magnetAll();
        hero.heal(hero.maxHp * BALANCE.chest.heal);
        if (this.bonus.trumpet) army.raiseFallen(ARMY.reviveHp);
      }
      if (this.won) {
        this.state = "won";
        hero.extinguish();
        this.parts.cues?.emit("victory", hx, hz);
        // The graveyard is cleansed: whatever still stands falls with its master.
        swarm.crumble(true);
        this.onEnd?.(this.report());
      } else if (this.drafts.length > 0) this.openDraft();
    }
    effects?.update(dt, hero.position.x, hero.position.z);
  }

  /** 練武場: take `piece` from the racks, a step further, or put it back (0). */
  outfit(piece: Piece, step: number): void {
    if (!this.yard.on) return;
    put(this.loadout, piece, step);
    this.syncLoadout("promote");
  }

  /** Take card `index` of the open draft; whichever it is, a chest's are all taken. Ignored unless one is open. */
  choose(index: number): void {
    if (this.state !== "levelup") return;
    const offer = this.offers[index];
    if (!offer) return;
    this.orders.note("choose", index);
    if (offer.kind === "stake") {
      this.turnStake(offer);
      return;
    }
    const { staked } = this;
    const taken = this.draft === "chest" ? this.offers : staked.length > 0 ? staked : [offer];
    if (staked.length > 0) {
      this.loadout.settle(false);
      if (this.school instanceof Stakes) this.school.won(staked.length);
    }
    for (const card of taken) this.loadout.apply(card);
    if (offer.kind === "gamble") {
      const { x, z } = this.parts.hero.position;
      this.announce(gambleResult(offer));
      this.parts.cues?.emit("gamble", x, z, 0, offer.pips);
    }
    const gains = offer.kind === "gamble" ? [offer.prize ?? offer] : taken;
    if (offer.kind === "recruit") this.recruited.add(offer.id);
    const awakened = gains.flatMap((o) =>
      o.kind === "passive" && this.loadout.isAwakened(o.id) ? [PASSIVES[o.id].awakening.name] : [],
    );
    if (awakened.length > 0) {
      const { x, z } = this.parts.hero.position;
      this.announce(`覺醒：${awakened.join("、")}`);
      this.parts.cues?.emit("awaken", x, z);
    }
    if (offer.kind === "road") this.setOut(offer.stop);
    if (offer.kind === "rest") this.rest(offer.id);
    if (offer.kind === "fate") this.decide(index);
    if (offer.kind === "edict") this.throne.decree(offer.id);
    if (offer.kind === "tactic") {
      const { x, z } = this.parts.hero.position;
      this.sand.take(offer.id);
      this.announce(TACTICS[offer.id].name);
      this.parts.cues?.emit("sandTactic", x, z, 0, TACTIC_IDS.indexOf(offer.id));
    }
    if (offer.kind === "weapon" && this.sand.on) this.sand.armed();
    if (offer.kind === "tower") this.tower.answer(offer.go);
    if (offer.kind === "blessing") {
      this.announce(`塔之恩賜：${BLESSINGS[offer.id].name}`);
      // Chosen on the way in: the floor's own words are still to be read.
      if (this.tower.heading) this.announceNext = this.tower.heading;
    }
    if (offer.kind === "heal") this.parts.hero.heal(offer.amount);
    if (offer.kind === "curse") {
      this.curses.push(offer.id);
      this.applyCurses();
      this.announce(`腐化：${CURSES[offer.id].name}`);
    }
    if (offer.kind === "evolve") {
      const { x, z } = this.parts.hero.position;
      this.parts.cues?.emit("evolve", x, z, 0, formsOf(offer.id).indexOf(offer.form));
    }
    if (offer.kind === "fuse") {
      const { x, z } = this.parts.hero.position;
      this.announce(`融合完成：${fusionDef(offer.id).name}！`);
      if (offer.kept?.length) {
        const names = offer.kept.map((r) => `「${formInfo(r.weapon, r.form).name}」`).join("與");
        this.announceNext = `${names}化為殘響，繼續作戰`;
      }
      this.parts.cues?.emit("fuse", x, z, 0, FUSION_IDS.indexOf(offer.id));
    }
    if (offer.kind === "inherit") this.inherited(offer);
    this.syncLoadout(offer.kind === "promote" || offer.kind === "inherit" ? "promote" : "merge");
    this.tellRecipes();
    if (this.drafts.length > 0) this.openDraft();
    else {
      this.state = "playing";
      this.offers = [];
    }
  }

  /** 加注: the cards that lie open on the table, all to be had together (empty: this draft is no such game). */
  get staked(): Offer[] {
    if (!this.loadout.stakes || this.draft !== "upgrade") return [];
    if (this.offers.some((o) => o.kind !== "weapon" && o.kind !== "passive" && o.kind !== "stake")) return [];
    return this.offers.filter((o) => o.kind !== "stake");
  }

  /** 加注: a card has been turned over in the open draft, so what lies there can no longer be dealt again. */
  private raised = false;

  /** 加注: one more card is turned over. The joker takes everything on the table; any other joins it. */
  private turnStake({ card }: Extract<Offer, { kind: "stake" }>): void {
    const { x, z } = this.parts.hero.position;
    const open = this.staked;
    this.parts.cues?.emit("stakeTurned", x, z, 0, card ? open.length + 1 : 0);
    if (card) {
      this.raised = true;
      const stream = `stake ${this.draftsRolled}:${open.length}`;
      this.offers = this.loadout.raiseStake([...open, card], seededRng(deriveSeed(this.runSeed, stream)));
      return;
    }
    this.loadout.settle(true);
    this.announce("鬼牌！桌上的牌全部沒收。下一局先開兩張");
    if (this.drafts.length > 0) this.openDraft();
    else {
      this.state = "playing";
      this.offers = [];
    }
  }

  /** Whether the open draft can be rerolled (the others always show the same cards). */
  get canReroll(): boolean {
    return (
      this.state === "levelup" &&
      this.draft !== "chest" &&
      this.draft !== "evolve" &&
      this.draft !== "corrupt" &&
      this.draft !== "rune" &&
      this.draft !== "promote" &&
      this.draft !== "tower" &&
      this.draft !== "blessing" &&
      this.draft !== "fuse" &&
      this.draft !== "inherit" &&
      this.draft !== "road" &&
      this.draft !== "rest" &&
      this.draft !== "chance" &&
      this.draft !== "edict" &&
      this.draft !== "plan" &&
      this.draft !== "tactic" &&
      this.rerolls > 0 &&
      !this.raised &&
      this.offers[0]?.kind !== "heal"
    );
  }

  /** Deal the open draft again. Returns false when there is no reroll to spend. */
  reroll(): boolean {
    if (!this.canReroll) return false;
    this.orders.note("reroll");
    this.rerolls--;
    this.roll(this.rolled);
    return true;
  }

  /** Whether card `index` of the open draft can be banished. */
  canBanish(index: number): boolean {
    const offer = this.offers[index];
    return (
      this.state === "levelup" &&
      this.draft !== "chest" &&
      this.draft !== "rune" &&
      this.banishes > 0 &&
      !this.raised &&
      offer !== undefined &&
      offerKey(offer) !== null
    );
  }

  /** Take card `index` out of this run for good, and deal the draft again (free). */
  banish(index: number): boolean {
    if (!this.canBanish(index)) return false;
    this.orders.note("banish", index);
    this.banishes--;
    this.loadout.banished.add(offerKey(this.offers[index])!);
    this.roll(this.rolled);
    return true;
  }

  /** Pull every gem, soul crystal and relic on the field in (引力場, a chest opening). */
  private magnetAll(): void {
    this.parts.gems.magnetAll();
    this.crystals.magnetAll();
    this.relics.magnetAll();
  }

  /** The run was ended from the pause menu rather than by death or victory. */
  get hasRetreated(): boolean {
    return this.retreated;
  }

  /** End the run where it stands (from the pause menu); it counts as a loss. */
  retreat(): void {
    if (this.state !== "playing" && this.state !== "levelup") return;
    this.orders.note("retreat");
    this.rift.quit();
    this.retreated = true;
    this.state = "dead";
    this.offers = [];
    this.drafts.length = 0;
    this.onEnd?.(this.report());
  }

  /** The run has been shown to its end and is put away: nobody carries the hero or goes with them any more. */
  disband(): void {
    this.mounts.reset();
    this.generals.reset();
    this.dance.clear();
    this.kegs.clear();
    this.harp.clear();
    this.school?.clear();
  }

  /** What the hero fights with, most damage first. */
  private weaponsByDamage(): WeaponId[] {
    const dealt = new Map<string, number>(this.meter.list("weapon").map((r) => [r.id, r.damage]));
    // A fused skill's damage is metered under its own name.
    const by = (id: WeaponId) => (dealt.get(id) ?? 0) + (dealt.get(this.fusedSkill(id) ?? "") ?? 0);
    return [...this.weapons.keys()].toSorted((a, b) => by(b) - by(a));
  }

  /** How the run has gone so far. */
  report(): RunReport {
    // Struck down on the field, in a run of one's own: that makes a name for somebody. (The ring is no field.)
    const own = !this.mode.daily && !this.staged;
    const fell = this.state === "dead" && !this.retreated && own;
    const famous = fell && !this.ring.inside && this.elapsed >= RIVAL.minSeconds;
    return {
      hero: this.heroId,
      school: this.schoolId,
      stage: this.stageId,
      endless: this.endless,
      won: this.state === "won",
      fieldTaken: this.legacy.fieldTaken,
      retreated: this.retreated,
      seconds: this.elapsed,
      kills: this.kills,
      level: this.xp.level,
      elites: this.elites,
      bosses: this.bossKills,
      curses: this.curses.length,
      enemies: [...this.seen],
      soldiers: [...this.recruited],
      forms: [...this.loadout.formsTaken],
      secrets: [...this.solved],
      rank: this.mode.rank,
      daily: this.mode.daily?.date ?? null,
      tower: this.tower.record,
      omens: [...this.omens.seen],
      ploys: [...this.ploys.record],
      bags: [...new Set(this.ploys.bags.record)],
      colossi: [...new Set(this.colossus.called)],
      mounts: [...new Set(this.mounts.ridden)],
      rescues: this.mounts.came,
      generals: [...new Set(this.generals.served)],
      rifts: [...this.rift.past],
      legacy: this.legacy.record(fell ? { hero: this.heroId, seconds: this.elapsed } : null),
      rival: this.vendetta.record(famous ? this.weaponsByDamage() : null),
      spoils: this.mode.daily ? 0 : this.bonus.stats.spoils - 1,
      march: this.march.record(this.state === "won"),
      arena: this.arena.record(this.state === "dead" && !this.retreated),
      sand: this.sand.record(this.elapsed),
      raid: this.raid.record(this.elapsed),
      throne: this.throne.record(this.xp.level),
      tale: this.tale.record(),
    };
  }

  get heroDef(): HeroDef {
    if (this.schoolId) return SCHOOL_DEFS[this.schoolId];
    return this.mode.sand ? SEAT_DEFS[this.heroId] : HEROES[this.heroId];
  }

  /** The battlefield; on a march, as it is at this stop. */
  get stage(): Stage {
    return this.march.stage ?? STAGES[this.stageId];
  }

  /** Seconds of frenzy left (0 when none). */
  get frenzyLeft(): number {
    return Math.max(0, this.frenzyUntil - this.parts.time.value);
  }

  get hero(): Hero {
    return this.parts.hero;
  }

  /** The shared clock (seconds), for UI countdowns. */
  get time(): number {
    return this.parts.time.value;
  }

  get army(): Army {
    return this.parts.army;
  }

  /**
   * Seconds until the stage's final boss (0 once it is here); in endless mode, then the next boss; on a
   * march, until this stop is over.
   */
  get bossIn(): number {
    if (this.march.on && this.march.at?.kind !== "boss") return this.march.leftAt(this.elapsed);
    const at =
      this.endless && this.elapsed >= this.stage.bossAt ? this.director.nextBossAt : this.stage.bossAt;
    return Math.max(0, at - this.elapsed);
  }

  /** What the boss countdown is counting toward. */
  get countdownLabel(): string {
    if (this.march.on && this.march.at?.kind !== "boss") return "拔營";
    return this.endless && this.elapsed >= this.stage.bossAt ? "下一個首領" : this.stage.countdown;
  }

  /** While 叫陣 is fought out nobody else on the field is worth a word: they only watch. */
  private watches(uid: number): boolean {
    return this.challenge.closed && !this.challenge.is(uid);
  }

  /** The most important elite or boss alive, for the health bar (bosses first, then toughest). */
  bossBar(): BossBar | null {
    return this.bossBars()[0] ?? null;
  }

  /** Who has a name of their own on this field. */
  private nameOf(uid: number): string | null {
    return this.vendetta.nameOf(uid) ?? this.arena.nameOf(uid);
  }

  /** The same, and after it the others that hold this floor of 通天塔 or this round of 鏡中擂台. */
  bossBars(): BossBar[] {
    const swarm = this.parts.swarm;
    let best: BossBar | null = null;
    const others: BossBar[] = [];
    for (const uid of this.tracked) {
      const i = swarm.indexOf(uid);
      if (i < 0 || !swarm.isAlive(i) || this.watches(uid)) continue;
      const def = DEFS[swarm.kind[i]];
      const boss = "boss" in def && def.boss === true;
      // Bosses before elites, then the toughest.
      const lesser = best && (best.boss !== boss ? best.boss : best.maxHp >= swarm.maxHp[i]);
      if (lesser && !this.ring.inside) continue;
      const brain = this.ring.brainOf(uid) ?? this.bosses.find((b) => b.uid === uid);
      const guards = this.blackBanner.guardsOf(uid);
      const mood = brain?.status || (this.blackBanner.paceOf(uid) > 1 ? "狂暴" : "");
      const bar: BossBar = {
        name: this.nameOf(uid) ?? def.name,
        hp: swarm.hp[i],
        maxHp: swarm.maxHp[i],
        boss,
        invulnerable: swarm.invulnerable[i] === 1 || guards > 0,
        status: guards > 0 ? `護衛 ×${guards}` : mood,
        x: swarm.x[i],
        z: swarm.z[i],
      };
      if (this.ring.inside) others.push(bar);
      else best = bar;
    }
    return best ? [best] : others;
  }

  /** Every elite and boss alive, bosses first (the UI points at the ones off screen). */
  threats(): Threat[] {
    const swarm = this.parts.swarm;
    const out: Threat[] = [];
    for (const uid of this.tracked) {
      const i = swarm.indexOf(uid);
      if (i < 0 || !swarm.isAlive(i) || this.watches(uid)) continue;
      if (swarm.veil > 0 && swarm.hidden(i)) continue;
      const def = DEFS[swarm.kind[i]];
      const boss = "boss" in def && def.boss === true;
      const name = this.nameOf(uid) ?? def.name;
      out.push({ uid, name, boss, x: swarm.x[i], z: swarm.z[i] });
    }
    return out.toSorted((a, b) => Number(b.boss) - Number(a.boss));
  }

  /** The worst thing on the field: the stage's final boss, any other elite or boss, or neither. */
  foe(): "none" | "elite" | "final" {
    // The arena keeps the last verse of its song for whoever steps out of the mirror.
    if (this.ring.fighting) return this.arena.inside && !this.arena.last ? "elite" : "final";
    // On the throne it is the player's own steps the music follows.
    if (this.throne.on) return this.throne.master ? "final" : this.throne.called ? "elite" : "none";
    // He walks in his own dream; and his music is for whoever has his place.
    if (this.rift.inside) return KINGS.has(this.rift.id) ? "final" : "none";
    const swarm = this.parts.swarm;
    let foe: "none" | "elite" = "none";
    for (const uid of this.tracked) {
      const i = swarm.indexOf(uid);
      if (i < 0 || !swarm.isAlive(i)) continue;
      if (swarm.kind[i] === this.finalKind) return "final";
      foe = "elite";
    }
    return foe;
  }

  /** The army is at hand: nothing is being chosen, and the hero is in no world that it waits outside of. */
  get commanding(): boolean {
    return this.state === "playing" && !this.rift.inside;
  }

  /** Switch between shield wall and spread (only while the army is at hand). */
  toggleFormation(): void {
    if (!this.commanding || (this.tale.on && !this.tale.led)) return;
    this.orders.note("formation");
    const { army, time } = this.parts;
    army.toggleFormation();
    if (!this.gear.charge || time.value < this.chargeAt) return;
    this.chargeAt = time.value + GEAR_RULES.charge.every;
    army.charge(1 + percent(this.gear.charge), time.value + GEAR_RULES.charge.seconds);
  }

  /** Weapons the hero has, for the UI. */
  weaponLevels(): ReadonlyMap<WeaponId, number> {
    return this.loadout.weapons;
  }

  /** The levels of all the hero's weapons together. */
  private armsLevel(): number {
    let sum = 0;
    for (const level of this.loadout.weapons.values()) sum += level;
    return sum;
  }

  /** The form a weapon has evolved into, if it has. */
  evolvedForm(id: WeaponId): FormId | undefined {
    return this.loadout.evolved.get(id);
  }

  /** The fused skill weapon `id`'s slot holds, if it has been fused. */
  fusedSkill(id: WeaponId): FusionId | undefined {
    return this.loadout.fused.get(id);
  }

  /** 殘響: the evolved forms that go on beside the fused skill in weapon `id`'s slot. */
  remnantsOf(id: WeaponId): readonly Remnant[] {
    return this.loadout.remnants.get(id) ?? [];
  }

  /** A scheduled elite or boss arrives on the spawn ring. */
  private arrive(ev: StageEvent, hp: number): void {
    const { swarm, hero } = this.parts;
    if (ev.clearsField) swarm.crumble();
    this.generals.meets(ev.enemy, ENEMY_INDEX[ev.enemy]);
    this.seen.add(ev.enemy);
    if (ev.enemy === this.stage.finalBoss) hp *= this.rift.weakened;
    const master = ev.enemy === this.stage.finalBoss;
    for (let k = 0; k < ev.count; k++) {
      const i = swarm.spawn(hero.position.x, hero.position.z, hp, ENEMY_INDEX[ev.enemy]);
      const uid = this.enter(ev.enemy, i);
      if (!master) this.blackBanner.arrived(uid);
    }
    if (master) this.blackBanner.court(this.stage);
    // The lich king at the end of the graveyard, before the one who has his face.
    const double = ENEMIES[ev.enemy].unit === this.heroDef.unit;
    if (double) this.announce(this.heroDef.double ?? "另一個你從王座上站了起來");
    else if (ev.announce) this.announce(ev.announce);
  }

  /** An elite or boss has been put on the field as enemy `i`: its ways, its bar. Its uid (-1: there was no room). */
  private enter(id: EnemyId, i: number): number {
    if (i < 0) return -1;
    const { swarm, cues } = this.parts;
    const uid = swarm.uid[i];
    // (The hero's own reflection is nobody to put down in the codex.)
    if (id !== "reflection") this.seen.add(id);
    this.tracked.push(uid);
    const brain = createBossBrain(id, uid);
    if (brain) this.bosses.push(brain);
    const def = ENEMIES[id];
    if ("boss" in def && def.boss) cues?.emit("bossArrive", swarm.x[i], swarm.z[i], 0, swarm.kind[i]);
    return uid;
  }

  /** 荊棘: a blow that lands strikes back at every enemy around the hero and shoves them off. */
  private thorns(hx: number, hz: number): void {
    const swarm = this.parts.swarm;
    const t = AWAKEN.armor;
    swarm.sourceKind = "awaken";
    swarm.source = "armor";
    swarm.forEachAliveInRadius(hx, hz, t.radius, (i) => {
      swarm.damage(i, t.damage, hx, hz);
      swarm.shove(i, hx, hz, t.knockback);
    });
    swarm.source = "";
    this.parts.cues?.emit("thorns", hx, hz, t.radius);
  }

  /** 冥燈: a pulse of soul fire around the hero that grows with the minutes. */
  private soulLantern(hx: number, hz: number): void {
    const swarm = this.parts.swarm;
    const l = BOON.soulLantern;
    const damage = l.damage + (l.perMinute * this.elapsed) / 60;
    swarm.sourceKind = "secret";
    swarm.source = "soulLantern";
    swarm.forEachAliveInRadius(hx, hz, l.radius, (i) => {
      swarm.damage(i, damage, hx, hz);
      swarm.shove(i, hx, hz, l.knockback);
    });
    swarm.sourceKind = "weapon";
    swarm.source = "";
    this.parts.cues?.emit("soulLantern", hx, hz, l.radius);
  }

  /** 天使之翼 lifts the hero: holy light blasts the enemies around it away. */
  private wingsBlast(): void {
    const { swarm, hero } = this.parts;
    const w = BOON.angelWings;
    const { x, z } = hero.position;
    swarm.sourceKind = "secret";
    swarm.source = "angelWings";
    swarm.forEachAliveInRadius(x, z, w.radius, (i) => {
      swarm.damage(i, w.damage, x, z);
      swarm.shove(i, x, z, w.knockback);
    });
    swarm.sourceKind = "weapon";
    swarm.source = "";
    this.announce(this.candle ? "孩子的燈照你回來了！" : `${BOONS.angelWings.name}！`);
  }

  /** A war banner taken (golden light throws the enemies back and mends the hero) or lost again. */
  private onBanner(event: BannerEvent, x: number, z: number): void {
    const { swarm, hero, cues, effects } = this.parts;
    const def = this.banners.def!;
    if (event === "lost") {
      cues?.emit("bannerLost", x, z, def.guard);
      return;
    }
    swarm.forEachAliveInRadius(x, z, def.shoveRadius, (i) => swarm.shove(i, x, z, def.shove));
    hero.heal(hero.maxHp * def.heal);
    effects?.ring(x, z, def.shoveRadius, BANNER_LIGHT, 0.5);
    cues?.emit("bannerCapture", x, z, def.shoveRadius);
    this.announce("奪回戰旗！兵種攻速提升");
  }

  /** A step of the stage's secret: tell the player, and grant the boon once it is solved. */
  private onSecret(event: SecretEvent, x: number, z: number, value: number): void {
    const def = this.secrets.def!;
    const cues = this.parts.cues;
    const p = def.puzzle;
    switch (event) {
      case "step":
        cues?.emit("secretStep", x, z, 0, value);
        if (p.kind === "altars") this.announce(`祭壇點亮 ${value}/${p.sites.length}`);
        else if (p.kind === "sequence") this.announce(`火盆點燃 ${value}/${p.sites.length}`);
        else if (p.kind === "channel") this.announce("符文甦醒了……站穩");
        else if (p.kind === "cries") this.announce(`石頭應聲 ${value}/${p.sites.length}`);
        break;
      case "cry":
        cues?.emit(CRIES[value], x, z);
        if (this.secrets.cries === 1) this.announce("石頭在學鳥獸叫……記住先後");
        break;
      case "fail":
        cues?.emit("secretFail", x, z);
        if (p.kind === "cries") this.announce(value > 0 ? "石頭靜了下來……順序不對" : "還沒輪到這一塊");
        else if (p.kind === "carry") this.announce("手裡的火滅了……它還在原處燒著");
        else this.announce(value > 0 ? "火盆熄滅了……順序不對" : "火盆沒有反應");
        break;
      case "keyDrop":
        cues?.emit("secretStep", x, z);
        break;
      case "key":
        cues?.emit("secretKey", x, z);
        if (this.secrets.torch) {
          // (Fire is not carried off without the winter noticing.)
          this.frost.blizzard.call();
          this.announce("捧起不滅的火——沿路點燃火盆，別讓風雪吹熄它");
        } else
          this.announce(p.kind === "carry" ? "拾起舊旗——它想回到出發的地方" : "拾得一把金鑰匙——它在指引某處");
        break;
      case "sealed":
        cues?.emit("secretFail", x, z);
        this.announce(
          p.kind !== "carry" ? "聖匣被封印著" : p.flame ? "冰冷的祭壇，等著一把火" : "空的旗座，等著一面旗",
        );
        break;
      case "solved":
        cues?.emit("secretSolve", x, z);
        this.solved.push(def.id);
        this.announce(`發現秘密：${def.name}！獲得「${BOONS[def.boon].name}」`);
        this.grantBoon(def.boon);
        break;
    }
  }

  private grantBoon(boon: BoonId): void {
    const hero = this.parts.hero;
    this.boons.push(boon);
    switch (boon) {
      case "soulLantern":
        this.lanternAt = this.parts.time.value;
        break;
      case "magmaHeart":
        hero.burnMul = BOON.magmaHeart.burnMul;
        break;
      case "runeResonance":
        if (this.loadout.runeOffers().length > 0) this.drafts.push("rune");
        else for (let k = 0; k < BOON.runeResonance.fallbackChests; k++) this.drafts.push("chest");
        break;
      case "angelWings":
        hero.wings = BOON.angelWings;
        break;
      case "bannerHome":
        this.banners.captureMul = BOON.bannerHome.captureMul;
        break;
      case "forestFriend":
        this.friend.use(BOON.forestFriend);
        break;
      case "undyingEmber":
        this.frost.ember = true;
        break;
    }
  }

  /** A card of the fallen banner was taken: tell what it changes, and open it again if more may be. */
  private inherited(offer: InheritOffer): void {
    if (offer.what === "soldier") this.recruited.add(offer.id);
    if (offer.what === "passive" && this.loadout.isAwakened(offer.id)) {
      const { x, z } = this.parts.hero.position;
      this.announce(`覺醒：${PASSIVES[offer.id].awakening.name}`);
      this.parts.cues?.emit("awaken", x, z);
    }
    if (this.legacy.took(offer)) this.drafts.unshift("inherit");
  }

  /** Count `dt` seconds for every soldier type in the army (once per type, fallen ones too). */
  private tickSoldiers(dt: number): void {
    const seen = this.soldierTypes;
    seen.clear();
    for (const s of this.parts.army.list) {
      if (seen.has(s.type)) continue;
      seen.add(s.type);
      this.meter.tick("soldier", s.type, dt);
    }
  }

  /** It is fought on no battlefield of its own accord: nobody yields there or makes a name, and no star falls. */
  private get staged(): boolean {
    return this.arena.inside || this.throne.on || this.raid.on || this.untreasured;
  }

  /** In a story there is nothing to be picked up, nor in the yard, nor on the sand table. */
  private get untreasured(): boolean {
    return this.tale.on || this.yard.on || this.sand.on;
  }

  /** The passives that have awakened (max level), in the order they were taken. */
  awakened(): PassiveId[] {
    return this.loadout.awakened();
  }

  /** Put the curses taken so far into effect wherever they act. */
  private applyCurses(): void {
    const { rank, daily } = this.mode;
    const { hurtMul, ...ranked } = rankEffects(rank);
    this.rankHurt = hurtMul;
    this.curse = curseEffects(daily ? [daily.curse, ...this.curses] : this.curses, ranked);
    this.director.curse = this.curse;
    this.parts.swarm.speedMul = this.curse.speedMul;
    this.parts.hero.healMul = this.curse.healMul * this.arena.healMul;
  }

  /** A line across the top of the field for a moment, for the hero (whoever sits on the throne need not hear it). */
  announce(text: string): void {
    if (!this.throne.on) this.proclaim(text);
  }

  private proclaim(text: string): void {
    this.announcement = text;
    this.announceUntil = this.parts.time.value + ANNOUNCE_TIME;
  }

  private updateBosses(dt: number, now: number, hx: number, hz: number, baseHp: number): void {
    const swarm = this.parts.swarm;
    const c = this.bossCtx;
    c.dt = dt;
    c.now = now;
    c.hx = hx;
    c.hz = hz;
    c.baseHp = baseHp;
    for (let k = this.bosses.length - 1; k >= 0; k--) {
      const i = swarm.indexOf(this.bosses[k].uid);
      if (i < 0 || !swarm.isAlive(i)) {
        this.bosses[k].fell?.(c);
        this.bosses.splice(k, 1);
        continue;
      }
      c.dt = dt * this.blackBanner.paceOf(swarm.uid[i]);
      c.hazards.mood = BOSS_LOOKS[ENEMY_IDS[swarm.kind[i]]] ?? "plain";
      c.hazards.might = this.challenge.is(swarm.uid[i]) ? DUEL.might : 1;
      c.hazards.actor = swarm.uid[i];
      c.watching = this.challenge.closed && !this.challenge.is(swarm.uid[i]);
      this.bosses[k].update(c, i);
    }
    c.hazards.mood = "plain";
    c.hazards.might = 1;
    c.hazards.actor = 0;
  }

  /** 嗜血: heal a share of the weapon damage dealt this frame, within this second's budget. */
  private drainLife(dt: number): void {
    const stolen = this.stolen;
    this.stolen = 0;
    if (this.lifesteal <= 0) return;
    this.stealBudget = Math.min(LIFESTEAL.perSecond, this.stealBudget + LIFESTEAL.perSecond * dt);
    const heal = Math.min(stolen * this.lifesteal, this.stealBudget);
    if (heal <= 0) return;
    this.stealBudget -= heal;
    this.parts.hero.heal(heal);
  }

  /** 劍舞狂熱: for so long (s) from now on. */
  private rage(seconds: number): void {
    const now = this.parts.time.value;
    if (now >= this.frenzyUntil) {
      const { x, z } = this.parts.hero.position;
      this.parts.cues?.emit("frenzy", x, z);
    }
    this.frenzyUntil = now + seconds;
  }

  private onEnemyDeath(x: number, z: number, kind: number, fallen: Fallen): void {
    const { shade, kneels, called, rival, empty } = fallen;
    this.kills++;
    // In the tower and in the arena a boss leaves only what clearing the floor wins.
    const indoors = this.ring.inside;
    if (!indoors && !shade) this.secrets.enemyDied(ENEMY_IDS[kind], x, z);
    // 血祭: every so many kills heal a share of the hero's life.
    if (this.loadout.isAwakened("lifesteal") && ++this.bloodKills >= AWAKEN.lifesteal.kills) {
      this.bloodKills = 0;
      const hero = this.parts.hero;
      hero.heal(hero.maxHp * AWAKEN.lifesteal.healShare);
      this.parts.cues?.emit("bloodRite", hero.position.x, hero.position.z);
    }
    const def = DEFS[kind];
    const elite = rival || ("elite" in def && def.elite === true);
    const cue = "boss" in def && def.boss ? "bossDeath" : elite ? "eliteDeath" : "enemyDeath";
    const offer = kneels && isGeneral(ENEMY_IDS[kind]) ? this.generals.offer : null;
    // (One who yields is announced by the generals themselves.)
    if (!offer) this.parts.cues?.emit(cue, x, z, 0, kind);
    if (cue === "bossDeath") this.bossKills++;
    else if (cue === "eliteDeath") this.elites++;
    const frenzy = this.heroDef.frenzy;
    // A counter, not `kills % every`: kills landing during a level-up still count.
    if (frenzy && ++this.frenzyKills >= frenzy.every) {
      this.frenzyKills = 0;
      this.rage(frenzy.seconds);
    }
    if (this.untreasured) return;
    if (def.xp > 0 && !empty && !this.arena.inside)
      this.parts.gems.drop(
        x,
        z,
        def.xp * BALANCE.xp.gemValue * this.throne.worth * (this.raid.on ? RAID.xp : 1),
      );
    // (Whoever sits on the throne sends elites by the dozen: only the great ones carry treasure there.)
    if (elite && !indoors && kind !== this.finalKind && (cue === "bossDeath" || !this.throne.on)) {
      // One on its knees has pushed its chest behind it, out of the way of whoever comes to ride it.
      const { x: hx, z: hz } = this.parts.hero.position;
      if (offer) {
        // A mini-boss on his knee: his treasure or himself.
        const spot = this.challenge.within(this.generals.beside(1));
        offer.chest = this.chests.drop(spot.x, spot.z);
      } else {
        const far = kneels ? MOUNT.chestAside / (Math.hypot(x - hx, z - hz) || 1) : 0;
        this.chests.drop(x + (x - hx) * far, z + (z - hz) * far);
      }
    }
    // A stage's mini-boss (and every boss endless mode brings back) carries 將星; who came to a duel does not.
    if (cue === "bossDeath" && !indoors && !called && kind !== this.finalKind) {
      const spot = offer ? this.generals.beside(-1) : { x, z };
      if (this.relics.drop("generalStar", spot.x, spot.z)) this.announce(RELICS.generalStar.dropped);
    }
    this.maybeDropSoul(x, z, elite);
    this.maybeDropCore(x, z, cue !== "enemyDeath");
    if (cue === "bossDeath" && !indoors && !called && this.tower.earnSeal())
      this.announceNext = "得到一枚塔印：登塔時可換一個塔之恩賜";
    if (def.deathFog) {
      const fog = def.deathFog;
      this.hazards.zone(this.parts.time.value, fog.seconds, fog.slow, {
        shape: "circle",
        x,
        z,
        radius: fog.radius,
        color: fog.color,
      });
    }
    if (def.deathFire) {
      const fire = def.deathFire;
      this.hazards.fire(this.parts.time.value, fire.seconds, {
        shape: "circle",
        x,
        z,
        radius: fire.radius,
        burn: fire.burn,
        color: fire.color,
      });
    }
    if (kind === this.finalKind && !indoors) {
      const { rank } = this.mode;
      if (this.endless && rank > 0 && !this.legacy.fieldTaken) this.announceNext = `${rankName(rank)}通過！`;
      this.legacy.fieldTaken = true;
      // Endless mode: the stage's master falls, the tide does not stop (later ones count as bosses).
      if (this.tower.rise()) this.announce(`${this.stage.victory}通天塔拔地而起，隨時可以登塔`);
      else if (this.endless) this.announce(`${this.stage.victory}敵潮仍在湧來`);
      else {
        this.won = true;
        this.announce(this.stage.victory);
      }
    }
  }

  /**
   * While a max-level weapon waits to evolve (and has no crystal on the way), kills may drop a soul
   * crystal for it: always from elites and bosses, by chance from the crowd, and surely after
   * `SOUL.pity` kills without one.
   */
  private maybeDropSoul(x: number, z: number, elite: boolean): void {
    const weapon = this.loadout
      .evolvable()
      .find((w) => !this.crystals.has(w) && !this.evolveQueue.includes(w));
    if (!weapon) return;
    this.soulKills++;
    if (!elite && this.soulKills < SOUL.pity && this.streams.loot() >= SOUL.chance) return;
    if (this.crystals.drop(x, z, weapon)) this.soulKills = 0;
  }

  /** 將星 falls from the sky, a walk away from the hero. */
  private dropStar(hx: number, hz: number): void {
    this.starFell = true;
    const rng = seededRng(deriveSeed(this.runSeed, "starfall"));
    const far = STAR_FALL.near + (STAR_FALL.far - STAR_FALL.near) * rng();
    const [x, z] = openSpot(this.parts.swarm, hx, hz, far, rng() * Math.PI * 2);
    if (this.relics.drop("generalStar", x, z)) this.announce(STAR_FALL.announce);
  }

  /** Tell which fusion recipes have just been completed, after whatever is being announced. */
  private tellRecipes(): void {
    const ready = this.fusions.completed(this.loadout);
    if (ready.length === 0) return;
    const names = ready.map((id) => fusionDef(id).name).join("、");
    this.announceNext = `融合條件達成：${names}！擊倒精英可得融合之核`;
    const { x, z } = this.parts.hero.position;
    this.parts.cues?.emit("fusionReady", x, z);
  }

  /** Once a recipe is complete, a 融合之核 falls: for certain from an elite or boss. */
  private maybeDropCore(x: number, z: number, great: boolean): void {
    let waiting = 0;
    for (let k = 0; k < this.relics.count; k++) if (this.relics.id(k) === "fusionCore") waiting++;
    for (const kind of this.drafts) if (kind === "fuse") waiting++;
    if (!this.fusions.drops(this.loadout, waiting, great, this.streams.fusion)) return;
    if (!this.relics.drop("fusionCore", x, z)) return;
    this.announce(RELICS.fusionCore.dropped);
    this.announceNext = "";
  }

  /**
   * Open the next draft. 換你當魔王: the hero makes up his own mind at once; only what a new watch brings the
   * horde waits for the player.
   */
  private openDraft(): void {
    this.deal();
    if (!this.throne.on) return;
    while (this.state === "levelup" && this.draft !== "edict") this.choose(this.throne.choose(this));
  }

  private deal(): void {
    const kind = this.drafts.shift()!;
    if (kind === "corrupt") {
      this.evolving = null;
      this.offers = curseOffers(this.curses, this.streams.curse);
      this.draft = "corrupt";
      this.state = "levelup";
      return;
    }
    if (kind === "inherit") {
      this.evolving = null;
      this.offers = this.legacy.offers();
      this.draft = kind;
      this.state = "levelup";
      // Nothing of it is of use to this hero: a chest's upgrades.
      if (this.offers.length === 0) this.roll("chest");
      return;
    }
    if (kind === "plan" || kind === "tactic") {
      this.evolving = null;
      this.offers = [];
      this.draft = kind;
      this.state = "levelup";
      if (kind === "plan") this.sand.plan();
      else this.offers = this.sand.offers();
      // (Every stratagem there is has been taken.)
      if (kind === "tactic" && this.offers.length === 0) this.deal();
      return;
    }
    if (kind === "road" || kind === "rest" || kind === "chance" || kind === "edict") {
      const { march, throne } = this;
      this.evolving = null;
      this.offers =
        kind === "road"
          ? march.roads()
          : kind === "rest"
            ? march.rests()
            : kind === "chance"
              ? march.meets()
              : throne.offers();
      this.draft = kind;
      this.state = "levelup";
      return;
    }
    if (kind === "rune" || kind === "promote" || kind === "fuse" || kind === "tower" || kind === "blessing") {
      this.evolving = null;
      this.offers =
        kind === "rune"
          ? this.loadout.runeOffers()
          : kind === "promote"
            ? this.loadout.promoteOffers()
            : kind === "fuse"
              ? this.loadout.fuseOffers()
              : this.tower.offers(kind);
      this.draft = kind;
      this.state = "levelup";
      // Nothing left to raise (every passive at its max, no soldier below ★3) or to fuse: a chest's upgrades.
      if (this.offers.length === 0) this.roll("chest");
      return;
    }
    if (kind === "evolve") {
      const weapon = this.evolveQueue.shift()!;
      this.state = "levelup";
      // A fusion used the weapon up while its crystal was on the ground: a chest's upgrades.
      if (!this.loadout.evolvable().includes(weapon)) {
        this.evolving = null;
        this.roll("chest");
        return;
      }
      this.evolving = weapon;
      this.offers = this.loadout.evolveOffers(weapon);
      this.draft = "evolve";
      return;
    }
    this.evolving = null;
    this.roll(kind);
    if (this.offers.length === 0) {
      // An opening draft with nothing new to offer is skipped.
      if (this.drafts.length > 0) this.deal();
      else this.state = "playing";
      return;
    }
    this.state = "levelup";
  }

  private roll(kind: DraftKind): void {
    this.rolled = kind;
    this.raised = false;
    const stream = isOpeningDraft(kind) ? `opening ${this.openingsRolled++}` : `draft ${this.draftsRolled++}`;
    const draft = seededRng(deriveSeed(this.runSeed, stream));
    this.offers = this.loadout.rollOffers(draft, kind);
    // A recruit draft with nobody to recruit falls back to upgrades.
    const [first] = this.offers;
    // So does a chest that finds nothing of the hero's to raise.
    const falls =
      kind === "recruit" ? first?.kind !== "recruit" : kind === "chest" && !(first && isRaise(first));
    this.draft = falls ? "upgrade" : kind;
  }

  /** One weapon's turn, `mul` times as strong; what it does is booked as `source`'s. */
  private wield(
    w: Weapon,
    slot: WeaponId,
    source: WeaponId | FusionId,
    mul: number,
    own: number,
    dt: number,
  ) {
    if (slot === this.tower.stolen || this.omens.silent || this.throne.sealed || this.sand.still) return;
    const { swarm } = this.parts;
    const multi = MULTI_SHOT_WEAPONS.has(w.id);
    const honed = this.honed.get(slot);
    this.ctx.extraShots = multi ? this.extraShots + (honed?.cast.shots ?? 0) : 0;
    swarm.damageMul = this.weaponDamageMul * mul * (multi ? this.shotDamageMul : 1);
    swarm.source = source;
    swarm.damageType = MAGIC_WEAPONS.has(w.id) ? "magic" : "physical";
    const { casts } = this.ctx;
    if (honed) honed.wield(w, own, this.ctx);
    else w.update(own, this.ctx);
    const fired = this.ctx.casts !== casts;
    this.harp.heard(slot, fired);
    if (fired) this.school?.cast?.();
    this.meter.tick("weapon", source, dt);
  }

  /** What the weapons have in flight is gone (those in slot `only`, or all of them). */
  private stillWeapons(only?: WeaponId | null): void {
    for (const [slot, w] of this.weapons) if (!only || slot === only) w.clear(this.ctx);
    for (const { slot, weapon } of this.remnants.values()) if (!only || slot === only) weapon.clear(this.ctx);
    for (const [slot, honed] of this.honed) if (!only || slot === only) honed.clear(this.ctx);
  }

  /** 詞墜: what the lines worn make of each skill the hero has just now. */
  private syncHoned(): void {
    const { skills } = this.bonus;
    if (skills.size === 0) return;
    for (const [slot, honed] of this.honed) {
      if (this.weapons.get(slot) && this.weapons.get(slot)!.fusion === honed.fusion) continue;
      honed.clear(this.ctx);
      this.honed.delete(slot);
    }
    const { swarm, time, effects, army } = this.parts;
    for (const [slot, w] of this.weapons) {
      let honed = this.honed.get(slot);
      if (!honed) {
        // A skill made of two carries the lines of both.
        const made = w.fusion ? fusionDef(w.fusion).needs.weapons : [slot];
        const bonus = fusedBonus(made.map((id) => skills.get(id)));
        if (!bonus) continue;
        honed = new HonedSkill(bonus, w.fusion, { swarm, time, effects, champion: () => army.champion });
        this.honed.set(slot, honed);
      }
      const others = [...this.remnants.values()].flatMap((r) => (r.slot === slot ? [r.weapon] : []));
      honed.match([w, ...others], this.ctx);
    }
  }

  /** Make the 殘響 match the loadout. */
  private syncRemnants(): void {
    const wanted = new Map<string, { slot: WeaponId; form: FormId }>();
    for (const [slot, kept] of this.loadout.remnants)
      for (const { form } of kept) wanted.set(`${slot}:${form}`, { slot, form });
    for (const [key, { weapon }] of this.remnants) {
      if (wanted.has(key)) continue;
      weapon.clear(this.ctx);
      this.remnants.delete(key);
    }
    for (const [key, { slot, form }] of wanted)
      if (!this.remnants.has(key)) this.remnants.set(key, { slot, weapon: createEvolved(form) });
  }

  /** Make weapons, army and hero stats match the loadout; `how` a soldier got its new star. */
  private syncLoadout(how: "merge" | "promote" = "merge"): void {
    // A two-weapon fusion used one up.
    for (const [id, weapon] of this.weapons) {
      if (this.loadout.weapons.has(id)) continue;
      weapon.clear(this.ctx);
      this.weapons.delete(id);
    }
    for (const [id, level] of this.loadout.weapons) {
      const form = this.loadout.evolved.get(id);
      const fusion = this.loadout.fused.get(id);
      let weapon = this.weapons.get(id);
      // Evolving or fusing swaps the behaviour: whatever the old form had in flight is dropped.
      if (weapon && (weapon.form !== form || weapon.fusion !== fusion)) {
        weapon.clear(this.ctx);
        weapon = undefined;
      }
      if (!weapon) {
        weapon = formed({ id, form, fusion });
        this.weapons.set(id, weapon);
      }
      weapon.level = level;
    }
    this.syncRemnants();
    this.syncHoned();
    const lines = this.bonus.stats;
    const stats = this.loadout.passiveStats();
    const { hero, army } = this.parts;
    const guards = this.heroDef.guards ? GUARDS : null;
    army.sync(this.loadout.roster, hero.position.x, hero.position.z, how);
    army.setUpgrades({
      hpMul: stats.soldierHpMul * this.boosts.soldierHpMul * lines.stout * (guards?.hp ?? 1),
      damageMul:
        stats.soldierDamageMul *
        this.boosts.soldierDamageMul *
        (this.heroDef.banner?.soldierDamageMul ?? 1) *
        lines.troops,
      respawnMul:
        stats.respawnMul *
        this.boosts.respawnMul *
        (1 - percent(this.gear.unyielding)) *
        (guards?.respawn ?? 1),
      brace: this.loadout.isAwakened("armory"),
      drill: this.loadout.isAwakened("drill"),
      medic: this.loadout.isAwakened("medic"),
      attackSpeedMul: stats.soldierAttackSpeedMul,
      horn: this.loadout.isAwakened("warhorn"),
    });
    if (this.sand.on) hero.maxHpMul = this.sand.vigour;
    this.baseSpeedMul = hero.speedMul = stats.moveSpeedMul * lines.pace;
    hero.setMaxHpBonus(stats.maxHpBonus);
    hero.armor = stats.armor + (this.heroDef.steadfast?.armor ?? 0);
    hero.regen = BALANCE.hero.regen + stats.regen;
    const awake = (id: PassiveId) => this.loadout.isAwakened(id);
    hero.dodge = awake("swift") ? AWAKEN.swift : null;
    hero.rally = awake("vigor") ? AWAKEN.vigor : null;
    hero.burnCap = awake("armor") ? AWAKEN.armor.maxBurnStacks : BALANCE.burn.maxStacks;
    hero.overflowShield = awake("regen") ? AWAKEN.regen.maxShield : 0;
    this.ctx.echoChance = (awake("haste") ? AWAKEN.haste.chance : 0) + percent(this.gear.echo);
    this.lifesteal = stats.lifesteal;
    this.critChance = stats.critChance + lines.keen;
    this.critMul = awake("keen") ? AWAKEN.keen.critMul : CRIT.mul;
    this.extraShots = stats.extraShots + (awake("multicast") ? AWAKEN.multicast.extraShots : 0);
    this.shotDamageMul = stats.shotDamageMul;
    this.xpMul = stats.xpMul * (1 + percent(this.gear.wisdom));
    this.ctx.areaMul = stats.areaMul * lines.reach;
    const def = this.heroDef;
    this.weaponDamageMul =
      stats.damageMul *
      (def.banner?.weaponDamageMul ?? def.weaponDamageMul ?? 1) *
      lines.power *
      this.throne.might *
      this.sand.might;
    this.baseCooldownMul = this.ctx.cooldownMul = stats.cooldownMul * lines.haste;
    this.pickupRadius =
      BALANCE.hero.pickupRadius * stats.pickupRadiusMul * this.boosts.pickupMul * lines.grasp;
  }
}
