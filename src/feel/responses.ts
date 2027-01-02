import { FROST_LAND_RESPONSES } from "./frostLandResponses";
import type { FxOptions } from "pixelfx";
import type { SoundId } from "../audio/sounds";
import type { CueName } from "../game/cues";
import type { FxId } from "../render/fxLibrary";
import { ARENA_RESPONSES } from "./arenaResponses";
import { TALE_RESPONSES } from "./taleResponses";
import { THRONE_RESPONSES } from "./throneResponses";
import { COLOSSUS_RESPONSES } from "./colossusResponses";
import { FOREST_RESPONSES } from "./forestResponses";
import { FOREST_CROWD_RESPONSES } from "./forestCrowdResponses";
import { FROST_CROWD_RESPONSES } from "./frostCrowdResponses";
import { GENERAL_RESPONSES } from "./generalResponses";
import { FOREST_BOSS_RESPONSES } from "./forestBossResponses";
import { DANCER_RESPONSES } from "./dancerResponses";
import { SCHOOL_RESPONSES } from "./schoolResponses";
import { HARPIST_RESPONSES } from "./harpistResponses";
import { FROST_BOSS_RESPONSES } from "./frostBossResponses";
import { KEG_RESPONSES } from "./kegResponses";
import { MARCH_RESPONSES } from "./marchResponses";
import { MOUNT_RESPONSES } from "./mountResponses";
import { OMEN_RESPONSES } from "./omenResponses";
import { PLOY_RESPONSES } from "./ployResponses";
import { RAID_RESPONSES } from "./raidResponses";
import { SAND_RESPONSES } from "./sandResponses";
import { RIFT_RESPONSES } from "./riftResponses";
import { INK_RESPONSES } from "./inkResponses";
import { SKY_RESPONSES } from "./skyResponses";
import { WAY_RESPONSES } from "./wayResponses";

/** A pixel effect played for a cue. */
export interface FxResponse {
  id: FxId;
  /** Recolour (a dark-to-bright ramp); the effect's own colours otherwise. */
  palette?: readonly string[];
  /** Higher wins room in the effect budget from lower (0: the crowd, 5: the final boss). */
  priority?: number;
  /** Effect option set from the cue's size (metres → game pixels), e.g. a nova's reach. */
  sizeOption?: string;
  /** Minimum seconds between two of these (on top of the budget). */
  every?: number;
  /** Turn it to the cue's value, a ground heading (radians, atan2(z, x)): for directional effects. */
  directed?: boolean;
  /** Seconds it plays before being told to end (a loop fades out, a long one-shot is cut short). */
  life?: number;
  options?: FxOptions;
}

/** How a cue is felt. Every part is optional. */
export interface CueResponse {
  fx?: FxResponse;
  sound?: SoundId;
  /** How many semitones higher it sounds, by the cue's value. */
  tune?: (value: number) => number;
  /** How hard it throws the picture (0–1): for rare, big moments only, never for a skill or a strike. */
  shake?: number;
  /** World freeze (seconds). */
  hitStop?: number;
  /** Shake and hit-stop only when the cue's value (damage…) is at least this. */
  minValue?: number;
}

const FIRE = ["#4a1712", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6"];
const VIOLET = ["#140a26", "#2b1252", "#481c88", "#6b2cc0", "#9a48ec", "#c684ff", "#ecc8ff", "#ffffff"];
export const GOLD = ["#2a1405", "#5c3008", "#9a5a0e", "#d48e18", "#f5b92c", "#ffde5e", "#fff4bc", "#ffffff"];
export const WIND = ["#06140e", "#0c2e22", "#14523c", "#24805c", "#46b486", "#7ce0b4", "#bdf8dc", "#ffffff"];
const RUNE = ["#041420", "#0a2c40", "#125070", "#1c7aa0", "#34a8cc", "#68d4ec", "#b4f2ff", "#ffffff"];
const DRUM = ["#1e1408", "#3a2812", "#5c4220", "#86642e", "#b08c48", "#d4b878", "#f2e4b8"];
const VENOM = ["#061206", "#0e2a0c", "#1a4a14", "#2e7a1e", "#4cac2c", "#7cd84a", "#c0f490"];
const LIFE = ["#06160c", "#0e3a1e", "#187038", "#2cac58", "#4ce088", "#96ffb8", "#dcffe6", "#ffffff"];
const BLOOD = ["#1a0508", "#4a0b12", "#8c1420", "#d42a2e", "#ff5a4a", "#ff9a86", "#ffd8cc"];

/**
 * The feel of every cue. Rare, big moments get big answers (effects that push others out, shake,
 * hit-stop); the common ones (a skeleton dying) stay small and are dropped first when busy.
 */
export const RESPONSES: Partial<Record<CueName, CueResponse>> = {
  whirl: { sound: "whirl" },
  fireballBlast: { sound: "fireballBlast" },
  flask: { sound: "flask" },
  axeThrow: { sound: "axeThrow" },
  axeHit: { sound: "bladeHit" },
  shieldHit: { sound: "shieldHit" },
  shieldBurst: { sound: "shieldHit" },
  lanceThrust: { sound: "lanceThrust" },
  lanceHit: { sound: "bladeHit" },
  lancePierce: { sound: "bladeHit" },
  // The evolved forms' own looks (decision 55).
  dragonThrust: { sound: "lanceThrust" },
  flurryThrust: { sound: "lanceThrust" },
  crossLances: { sound: "lanceThrust" },
  twinThrow: { sound: "axeThrow" },
  greatAxeHit: { sound: "bladeHit" },
  holyShieldHit: { sound: "shieldHit" },
  spikeHit: { sound: "shieldHit" },
  plagueFlask: { sound: "flask" },
  acidFlask: { sound: "flask" },
  bogBurst: { sound: "flask" },
  scorch: { sound: "flame" },
  afterimageSlash: { sound: "galeSlash" },
  frenzySlash: { sound: "galeSlash" },
  frenzyStack: { sound: "frenzy" },
  warhorn: { sound: "warhorn" },
  // The second batch of evolved forms' own looks (decision 58).
  bloodWhirl: { sound: "whirl" },
  clusterBlast: { sound: "fireballBlast" },
  flamethrower: { sound: "flame" },
  stormBolt: { sound: "thunder" },
  ballLightning: { sound: "chainHit" },
  overload: { sound: "thunder" },
  permafrostPulse: { sound: "frostNova" },
  blizzard: { sound: "frostNova" },
  splitHit: { sound: "arcaneHit" },
  splinterHit: { sound: "arcaneHit" },
  holyCross: { sound: "holyStrike" },
  sanctuary: { sound: "holyStrike" },
  diceLand: { sound: "diceLand" },
  diceSix: { sound: "diceSix" },
  diceTriple: { sound: "diceTriple" },
  diceRoll: { sound: "diceRoll" },
  colossalDie: { sound: "quake" },
  windfall: { sound: "windfall" },
  gamble: { sound: "diceSix" },
  thunderGod: { sound: "quake" },
  avalanche: { sound: "quake" },
  firestorm: { sound: "fireballBlast" },
  shootingStar: { sound: "meteor" },
  chainHit: { sound: "chainHit" },
  frostNova: { sound: "frostNova" },
  arcaneHit: { sound: "arcaneHit" },
  holyStrike: { sound: "holyStrike" },
  galeSlash: { sound: "galeSlash" },
  quake: { sound: "quake" },
  aftershock: { sound: "aftershock" },

  bladeHit: { sound: "bladeHit" },
  meteor: { sound: "meteor" },
  flame: { sound: "flame" },
  thunder: { sound: "thunder" },
  shatter: { sound: "shatter" },
  voidBurst: { sound: "voidBurst" },
  hammer: { sound: "hammer" },

  enemyDeath: { sound: "enemyDeath" },
  eliteDeath: { sound: "eliteDeath", shake: 0.35, hitStop: 0.06 },
  bossDeath: { sound: "bossDeath", shake: 1, hitStop: 0.2 },
  bigHit: { sound: "bigHit" },
  bossArrive: { fx: { id: "manaBurst", palette: VIOLET, priority: 4 }, sound: "bossArrive", shake: 0.35 },
  bossPhase: { fx: { id: "darkExplosion", priority: 4 }, sound: "bossPhase", shake: 0.6, hitStop: 0.15 },
  ultimate: { fx: { id: "manaBurst", palette: GOLD, priority: 4 }, sound: "bossPhase", shake: 0.3 },
  summon: { sound: "summon" },
  strike: { sound: "strike" },
  enemyShot: { sound: "enemyShot" },

  heroHurt: {
    fx: { id: "hitSpark", palette: BLOOD, priority: 2 },
    sound: "heroHurt",
    // No shake: in a crowd it comes every second, and the red flash says it already.
    hitStop: 0.05,
    minValue: 25,
  },
  heroIgnite: { fx: { id: "hitSpark", palette: FIRE, priority: 2 }, sound: "ignite" },
  // Embers rising off the hero each tick; no shake, the tick is a steady pressure, not a hit.
  heroBurn: { fx: { id: "hitSpark", palette: FIRE, priority: 1, every: 0.45 }, sound: "burn" },
  heroPoison: { fx: { id: "hitSpark", palette: VENOM, priority: 1, every: 0.45 }, sound: "burn" },
  heroDeath: { sound: "heroDeath", shake: 0.8, hitStop: 0.25 },
  // The passives' awakenings (decision 58).
  heroDodge: {
    fx: { id: "haste", palette: WIND, directed: true, life: 0.8, priority: 3 },
    sound: "galeSlash",
  },
  heroRally: {
    fx: { id: "resurrection", life: 2.5, priority: 5 },
    sound: "lastStand",
    shake: 0.5,
    hitStop: 0.15,
  },
  thorns: { sound: "hammer" },
  wellspring: { fx: { id: "divineShield", life: 1.5, every: 3, priority: 2 } },
  firstAid: { fx: { id: "healAoe", sizeOption: "reach", priority: 2 }, sound: "heal" },
  bloodRite: { sound: "heal" },
  // Soldiers' skills: frequent, so most show on the field only, and have no sound of their own.
  dread: { fx: { id: "graspingHands", priority: 2, every: 1 } },
  pillarLight: { fx: { id: "smite", palette: GOLD, priority: 1, every: 0.3 } },
  rally: { fx: { id: "heavyLanding", palette: DRUM, priority: 1, every: 0.6 } },
  ward: { fx: { id: "shieldBlock", palette: GOLD, priority: 1, every: 0.6 } },
  smite: { sound: "holyStrike" },
  rebirth: { fx: { id: "heal", palette: GOLD, priority: 2 } },
  soldierDown: { fx: { id: "poof", priority: 2 }, sound: "soldierDown" },
  soldierRevive: { fx: { id: "heal", priority: 2 }, sound: "soldierRevive" },
  recruit: { fx: { id: "collectBurst", palette: GOLD, priority: 2 }, sound: "recruit" },
  merge: { fx: { id: "manaBurst", palette: GOLD, priority: 3 }, sound: "merge" },
  heal: { fx: { id: "heal", palette: LIFE, priority: 1, every: 0.3 }, sound: "heal" },
  bloom: { fx: { id: "healAoe", sizeOption: "reach", priority: 1, every: 0.6 }, sound: "heal" },
  soldierSlam: { sound: "fireballBlast" },
  frenzy: { sound: "frenzy" },
  lastStand: {
    fx: { id: "smite", palette: GOLD, priority: 4 },
    sound: "lastStand",
    shake: 0.5,
    hitStop: 0.12,
  },

  gemPickup: { sound: "gemPickup" },
  levelUp: { fx: { id: "levelUp", priority: 4 }, sound: "levelUp" },
  chestDrop: { fx: { id: "collectBurst", palette: GOLD, priority: 2 }, sound: "chestDrop" },
  chestOpen: { fx: { id: "chestOpen", priority: 4 }, sound: "chestOpen" },
  soulDrop: { fx: { id: "manaBurst", palette: VIOLET, priority: 3 }, sound: "soulDrop" },
  soulPickup: { fx: { id: "collectBurst", palette: VIOLET, priority: 3 }, sound: "soulPickup" },
  relicDrop: { sound: "relicDrop" },
  relicPickup: { fx: { id: "collectBurst", palette: GOLD, priority: 4 }, sound: "soulPickup" },
  promote: { fx: { id: "levelUp", priority: 5, options: { text: "RANK UP!" } }, sound: "promote" },

  // 融合技
  fusionReady: { sound: "fusionReady" },
  fuse: { fx: { id: "levelUp", priority: 5, options: { text: "FUSION!" } }, sound: "fuse", shake: 0.25 },
  tornadoRise: { sound: "tornado" },
  tornadoEnd: { sound: "aftershock" },
  abyssRift: { sound: "abyssRift" },
  riftSwallow: { sound: "voidBurst" },
  bladesHome: { sound: "bladesHome" },
  bladeHome: { sound: "bladeHit" },
  pilgrimCall: { sound: "pilgrim" },
  timeStop: { sound: "timeStop" },
  timeTick: { sound: "timeTick" },
  shotFrozen: { sound: "chainHit" },
  timeFlow: { sound: "shatter" },
  stillNova: { sound: "frostNova" },
  phoenixFlame: { sound: "flame" },
  phoenixLoop: { sound: "phoenix" },
  gemArc: { sound: "chainHit" },
  gemThunder: { sound: "thunder" },
  serpentRise: { sound: "serpent" },
  serpentBite: { sound: "bladeHit" },
  serpentShed: { sound: "serpent" },
  serpentBurst: { sound: "bonePop" },
  frostfireCold: { sound: "frostNova" },
  frostfireHeat: { sound: "flame" },
  frostfireShatter: { sound: "shatter" },
  starLit: { sound: "starLit" },
  starJudgement: { sound: "holyStrike" },
  evolve: {
    fx: { id: "levelUp", priority: 5, options: { text: "EVOLVE!" } },
    sound: "evolve",
    shake: 0.4,
    hitStop: 0.12,
  },
  gravity: { fx: { id: "implosion", palette: RUNE, priority: 3 }, sound: "soulPickup" },
  awaken: {
    fx: { id: "levelUp", priority: 5, options: { text: "AWAKEN!" } },
    sound: "evolve",
    shake: 0.25,
  },
  secretStep: { fx: { id: "manaBurst", palette: RUNE, priority: 3 }, sound: "soulPickup" },
  secretFail: { fx: { id: "poof", priority: 3 }, sound: "uiMove" },
  secretKey: { fx: { id: "collectBurst", palette: GOLD, priority: 4 }, sound: "chestDrop" },
  secretSolve: {
    fx: { id: "levelUp", priority: 5, options: { text: "SECRET!" } },
    sound: "evolve",
    shake: 0.3,
    hitStop: 0.1,
  },
  soulLantern: { sound: "frostNova" },
  // 質變: only what comes now and then is heard.
  turnFrost: { sound: "frostNova" },
  turnBolt: { sound: "chainHit" },
  turnBurst: { sound: "fireballBlast" },
  turnGold: { sound: "soulPickup" },
  heroWings: {
    fx: { id: "smite", palette: GOLD, priority: 5 },
    sound: "lastStand",
    shake: 0.6,
    hitStop: 0.15,
  },
  // 淪陷王城: war banners, the ogre and the usurper.
  bannerTouch: { fx: { id: "manaBurst", palette: GOLD, priority: 2 }, sound: "uiMove" },
  bannerCapture: {
    fx: { id: "fireRing", palette: GOLD, sizeOption: "reach", priority: 4, life: 1.4 },
    sound: "warhorn",
    shake: 0.25,
    hitStop: 0.06,
  },
  bannerLost: { fx: { id: "darkExplosion", palette: BLOOD, priority: 3 }, sound: "voidBurst" },
  taunt: { fx: { id: "heavyLanding", palette: BLOOD, priority: 3 }, sound: "frenzy" },
  ogreThrow: { fx: { id: "dirtExplosion", life: 0.8, priority: 2 }, sound: "axeThrow" },
  blinkOut: { fx: { id: "implosion", palette: VIOLET, priority: 3 }, sound: "soulDrop" },
  blinkIn: { fx: { id: "manaBurst", palette: VIOLET, priority: 3 }, sound: "summon" },
  // 宿敵
  rivalWakes: { sound: "rivalWakes" },
  escort: {},
  fury: { sound: "rivalWakes" },
  restless: {},
  rivalFell: { sound: "rivalFell", hitStop: 0.08 },
  // 殘旗遺志
  risen: { sound: "omenRise" },
  risenBurst: { sound: "boneBurst" },
  legacyWake: { sound: "summon" },
  legacyRaised: {
    fx: { id: "levelUp", priority: 5, options: { text: "RISE AGAIN!" } },
    sound: "lastStand",
    shake: 0.25,
    hitStop: 0.08,
  },
  towerRise: { fx: { id: "manaBurst", palette: GOLD, priority: 4 }, sound: "bossPhase", shake: 0.3 },
  towerEnter: { fx: { id: "implosion", palette: RUNE, priority: 4 }, sound: "evolve" },
  towerLeave: { fx: { id: "collectBurst", palette: GOLD, priority: 4 }, sound: "chestOpen" },
  towerClear: { fx: { id: "levelUp", priority: 5, options: { text: "FLOOR CLEAR!" } }, sound: "promote" },
  starFall: { sound: "meteor" },
  ...OMEN_RESPONSES,
  ...PLOY_RESPONSES,
  ...SAND_RESPONSES,
  ...RAID_RESPONSES,
  ...MARCH_RESPONSES,
  ...ARENA_RESPONSES,
  ...THRONE_RESPONSES,
  ...TALE_RESPONSES,
  ...RIFT_RESPONSES,
  ...COLOSSUS_RESPONSES,
  ...MOUNT_RESPONSES,
  ...GENERAL_RESPONSES,
  ...FOREST_RESPONSES,
  ...FOREST_CROWD_RESPONSES,
  ...FOREST_BOSS_RESPONSES,
  ...DANCER_RESPONSES,
  ...SCHOOL_RESPONSES,
  ...HARPIST_RESPONSES,
  ...WAY_RESPONSES,
  ...SKY_RESPONSES,
  ...INK_RESPONSES,
  ...FROST_CROWD_RESPONSES,
  ...FROST_LAND_RESPONSES,
  ...FROST_BOSS_RESPONSES,
  ...KEG_RESPONSES,
  lawSplit: { fx: { id: "implosion", palette: RUNE, priority: 4 }, sound: "bossPhase" },
  lawRise: { fx: { id: "manaBurst", palette: VIOLET, priority: 4 }, sound: "bossArrive" },
  shieldBreak: { fx: { id: "hitSpark", palette: GOLD, priority: 4 }, sound: "shatter", hitStop: 0.06 },
  mistStep: {},
  arenaSpring: { sound: "frenzy" },
  victory: { fx: { id: "levelUp", priority: 5, options: { text: "VICTORY!" } }, sound: "victory" },
};
