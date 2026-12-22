import type { FxOptions } from "pixelfx";
import type { SoundId } from "../audio/sounds";
import type { CueName } from "../game/cues";
import type { FxId } from "../render/fxLibrary";

/** A pixel effect played for a cue. */
export interface FxResponse {
  id: FxId;
  /** Recolour (a dark-to-bright ramp); the effect's own colours otherwise. */
  palette?: readonly string[];
  /** Higher wins room in the effect budget from lower (0: the crowd, 5: the final boss). */
  priority?: number;
  /** Effect option set from the cue's size (metres → game pixels), e.g. a nova's reach. */
  sizeOption?: string;
  /** Use this variant only when the cue's size is at least this (metres). */
  minSize?: number;
  /** Minimum seconds between two of these (on top of the budget). */
  every?: number;
  /** Turn it to the cue's value, a ground heading (radians, atan2(z, x)): for directional effects. */
  directed?: boolean;
  /** Seconds it plays before being told to end (a loop fades out, a long one-shot is cut short). */
  life?: number;
  /** Seconds into the effect it starts at (skips a wind-up so the blow lands on the cue). */
  start?: number;
  options?: FxOptions;
}

/** How a cue is felt. Every part is optional. */
export interface CueResponse {
  /** One effect, or size variants (the last whose `minSize` fits wins). */
  fx?: FxResponse | readonly FxResponse[];
  sound?: SoundId;
  /** Camera trauma added (0–1). */
  shake?: number;
  /** World freeze (seconds). */
  hitStop?: number;
  /** Shake and hit-stop only when the cue's value (damage…) is at least this. */
  minValue?: number;
}

export const FIRE = ["#4a1712", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6"];
const VIOLET = ["#140a26", "#2b1252", "#481c88", "#6b2cc0", "#9a48ec", "#c684ff", "#ecc8ff", "#ffffff"];
export const GOLD = ["#2a1405", "#5c3008", "#9a5a0e", "#d48e18", "#f5b92c", "#ffde5e", "#fff4bc", "#ffffff"];
const NECRO = ["#040e10", "#0a2228", "#0f3d44", "#16615f", "#23907f", "#45c4a0", "#9af0c8", "#e8fff4"];
export const WIND = ["#06140e", "#0c2e22", "#14523c", "#24805c", "#46b486", "#7ce0b4", "#bdf8dc", "#ffffff"];
const RUNE = ["#041420", "#0a2c40", "#125070", "#1c7aa0", "#34a8cc", "#68d4ec", "#b4f2ff", "#ffffff"];
const DRUM = ["#1e1408", "#3a2812", "#5c4220", "#86642e", "#b08c48", "#d4b878", "#f2e4b8"];
const VENOM = ["#061206", "#0e2a0c", "#1a4a14", "#2e7a1e", "#4cac2c", "#7cd84a", "#c0f490"];
const STEEL = ["#10141c", "#262e3c", "#45506a", "#6e7c98", "#9eacc4", "#ccd6e6", "#f0f4fa", "#ffffff"];
const BLOOD = ["#1a0508", "#4a0b12", "#8c1420", "#d42a2e", "#ff5a4a", "#ff9a86", "#ffd8cc"];

/**
 * The feel of every cue. Rare, big moments get big answers (effects that push others out, shake,
 * hit-stop); the common ones (a skeleton dying) stay small and are dropped first when busy.
 */
export const RESPONSES: Partial<Record<CueName, CueResponse>> = {
  whirl: { fx: { id: "spinSlash", sizeOption: "radius", priority: 1 }, sound: "whirl" },
  fireballBlast: {
    fx: { id: "critHit", palette: FIRE, priority: 1 },
    sound: "fireballBlast",
    shake: 0.06,
  },
  flask: { fx: { id: "hitSpark", palette: VENOM, priority: 1 }, sound: "flask" },
  axeThrow: { sound: "axeThrow" },
  axeHit: { fx: { id: "swordSlash", every: 0.06 }, sound: "bladeHit" },
  shieldHit: { fx: { id: "bluntHit", every: 0.08 }, sound: "shieldHit" },
  shieldBurst: { fx: { id: "shieldBlock", palette: RUNE, priority: 2 }, sound: "shieldHit", shake: 0.12 },
  crit: { fx: { id: "critHit", palette: BLOOD, every: 0.1 } },
  lanceThrust: {
    fx: { id: "thrust", palette: STEEL, directed: true, sizeOption: "reach", every: 0.05 },
    sound: "lanceThrust",
  },
  lanceHit: { fx: { id: "hitSpark", every: 0.05 }, sound: "bladeHit" },
  lancePierce: { fx: { id: "critHit", palette: GOLD, every: 0.1 }, sound: "bladeHit" },
  // The evolved forms' own looks (decision 55).
  dragonThrust: {
    fx: { id: "thrust", directed: true, sizeOption: "reach", priority: 1 },
    sound: "lanceThrust",
    shake: 0.08,
  },
  dragonTip: { fx: { id: "smallExplosion", palette: GOLD, life: 1.2, priority: 1, options: { size: 0.6 } } },
  flurryThrust: {
    fx: { id: "thrust", palette: RUNE, directed: true, sizeOption: "reach", every: 0.05 },
    sound: "lanceThrust",
  },
  crossLances: { fx: { id: "sunburst", palette: GOLD, life: 0.8, priority: 1 }, sound: "lanceThrust" },
  twinThrow: { fx: { id: "spinSlash", palette: GOLD, sizeOption: "radius", priority: 1 }, sound: "axeThrow" },
  greatAxeHit: {
    fx: { id: "heavyCleave", directed: true, every: 0.25, priority: 1 },
    sound: "bladeHit",
    shake: 0.05,
  },
  axeCircle: { fx: { id: "spinSlash", palette: RUNE, sizeOption: "radius", every: 0.5 } },
  holyShieldHit: { fx: { id: "shieldBlock", palette: GOLD, every: 0.25 }, sound: "shieldHit" },
  spikeHit: { fx: { id: "critHit", palette: BLOOD, every: 0.08 }, sound: "shieldHit" },
  // A sickly green toadstool, not the effect's own red one.
  plagueSpread: {
    fx: {
      id: "sporeBurst",
      palette: VENOM,
      life: 1.4,
      every: 0.3,
      priority: 1,
      options: { cap: ["#0a1606", "#16300c", "#244c12", "#3a7018", "#5e9c24", "#9ccc48"] },
    },
  },
  corrode: { fx: { id: "acidSplash", life: 1.2, every: 0.2 } },
  bogBurst: { fx: { id: "toxicPuddle", sizeOption: "width", life: 2.5, priority: 1 }, sound: "flask" },
  scorch: {
    fx: { id: "flamePillar", life: 1.2, every: 0.8, priority: 1, options: { height: 50 } },
    sound: "flame",
  },
  afterimageSlash: {
    fx: { id: "doubleSlash", palette: WIND, directed: true, every: 0.25 },
    sound: "galeSlash",
  },
  frenzyStack: { fx: { id: "rage", life: 1.5, priority: 2 }, sound: "frenzy" },
  bladeStorm: { fx: { id: "spinSlash", palette: STEEL, sizeOption: "radius", every: 0.6 } },
  // 衝鋒號: a ring of golden light racing out from the hero.
  warhorn: {
    fx: { id: "fireRing", palette: GOLD, priority: 2, life: 1.4, options: { reach: 80 } },
    sound: "warhorn",
  },
  // The second batch of evolved forms' own looks (decision 58).
  rendingWave: { fx: { id: "spearSweep", directed: true, priority: 1 } },
  bloodWhirl: { fx: { id: "spinSlash", palette: BLOOD, sizeOption: "radius", priority: 1 }, sound: "whirl" },
  // The rock takes about the warning to fall: it hits as the blast lands (the "meteor" cue).
  meteorFall: { fx: { id: "meteorFall", life: 1.5, priority: 2 } },
  // A burst of fiery stars that rain on as the bomblets fly; started at the shell's burst.
  clusterBlast: {
    fx: { id: "fireworkBurst", palette: FIRE, start: 0.45, life: 1.4, priority: 1 },
    sound: "fireballBlast",
    shake: 0.06,
  },
  // Re-lit before it fades, past its ignition: one steady jet while it burns.
  flamethrower: {
    fx: {
      id: "flamethrower",
      directed: true,
      sizeOption: "reach",
      start: 0.3,
      life: 0.6,
      every: 0.45,
      priority: 1,
    },
    sound: "flame",
  },
  // Past the sigil's charge: the bolt falls as the damage lands. One at a time, the rest are 3D.
  stormBolt: {
    fx: { id: "lightningStrike", start: 0.6, life: 0.9, every: 0.5, priority: 1 },
    sound: "thunder",
    shake: 0.05,
  },
  ballLightning: { fx: { id: "ballLightning", life: 0.6, every: 0.12 }, sound: "chainHit" },
  overload: {
    fx: { id: "empBlast", sizeOption: "radius", start: 0.35, life: 1, every: 0.12 },
    sound: "thunder",
    shake: 0.05,
  },
  permafrost: { fx: { id: "snowflakeBurst", every: 0.2 } },
  permafrostPulse: { sound: "frostNova" },
  blizzard: { fx: { id: "blizzardVortex", life: 3.6, priority: 1 }, sound: "frostNova", shake: 0.06 },
  splitHit: { fx: { id: "parry", palette: VIOLET, every: 0.05 }, sound: "arcaneHit" },
  arcaneBeam: { fx: { id: "arcaneBeam", directed: true, life: 0.4, every: 0.35, priority: 1 } },
  holyCross: {
    fx: { id: "holyPillar", start: 0.3, life: 1.2, every: 0.25, priority: 1 },
    sound: "holyStrike",
    shake: 0.08,
  },
  sanctuary: { fx: { id: "runeCircle", palette: GOLD, life: 5, priority: 1 }, sound: "holyStrike" },
  vacuumBlade: { fx: { id: "scytheReap", palette: WIND, directed: true, every: 0.2, priority: 1 } },
  fissure: { fx: { id: "quake", directed: true, sizeOption: "reach", life: 1.4, priority: 1 } },
  thunderGod: {
    fx: { id: "thunderclap", sizeOption: "reach", priority: 1 },
    sound: "quake",
    shake: 0.12,
  },
  avalanche: { fx: { id: "dirtExplosion", life: 1.2, priority: 2 }, sound: "quake", shake: 0.2 },
  firestorm: {
    fx: { id: "fireTornado", life: 1, every: 0.3, priority: 1, options: { height: 56 } },
    sound: "fireballBlast",
  },
  shootingStar: {
    fx: { id: "starFall", palette: FIRE, start: 0.45, life: 1.2, priority: 1 },
    sound: "meteor",
    shake: 0.15,
  },
  chainHit: { fx: { id: "zapHit", every: 0.04 }, sound: "chainHit" },
  frostNova: { fx: { id: "frostNova", sizeOption: "reach", priority: 1 }, sound: "frostNova", shake: 0.1 },
  arcaneHit: { fx: { id: "hitSpark", palette: VIOLET }, sound: "arcaneHit" },
  holyStrike: { fx: { id: "smite", priority: 1 }, sound: "holyStrike", shake: 0.08 },
  galeSlash: { fx: { id: "critHit", palette: WIND, every: 0.06 }, sound: "galeSlash" },
  quake: {
    fx: { id: "groundSlam", palette: GOLD, sizeOption: "reach", priority: 1 },
    sound: "quake",
    shake: 0.12,
  },
  aftershock: { sound: "aftershock", shake: 0.05 },

  bladeHit: { fx: { id: "hitSpark", every: 0.04 }, sound: "bladeHit" },
  // 隕石's rock is already falling (meteorFall): the landing is felt and heard.
  meteor: { sound: "meteor", shake: 0.3 },
  flame: { fx: { id: "critHit", palette: FIRE, every: 0.09 }, sound: "flame" },
  thunder: { fx: { id: "zapHit", every: 0.05 }, sound: "thunder", shake: 0.05 },
  // Past the block's cracking: it bursts as the shards fly.
  shatter: { fx: { id: "iceShatter", start: 0.6, life: 0.9, every: 0.15 }, sound: "shatter" },
  voidBurst: { fx: { id: "darkExplosion", palette: VIOLET, priority: 2 }, sound: "voidBurst", shake: 0.25 },
  hammer: {
    fx: { id: "hammerSmash", palette: GOLD, priority: 3 },
    sound: "hammer",
    shake: 0.35,
    hitStop: 0.06,
  },

  enemyDeath: { fx: { id: "poof", every: 0.05 }, sound: "enemyDeath" },
  eliteDeath: { fx: { id: "darkExplosion", priority: 3 }, sound: "eliteDeath", shake: 0.5, hitStop: 0.1 },
  bossDeath: { fx: { id: "bigExplosion", priority: 5 }, sound: "bossDeath", shake: 1, hitStop: 0.2 },
  bigHit: { sound: "bigHit" },
  bossArrive: { fx: { id: "manaBurst", palette: VIOLET, priority: 4 }, sound: "bossArrive", shake: 0.35 },
  bossPhase: { fx: { id: "darkExplosion", priority: 4 }, sound: "bossPhase", shake: 0.6, hitStop: 0.15 },
  ultimate: { fx: { id: "manaBurst", palette: GOLD, priority: 4 }, sound: "bossPhase", shake: 0.3 },
  summon: { fx: { id: "manaBurst", palette: NECRO, priority: 2 }, sound: "summon" },
  strike: {
    fx: [
      { id: "bluntHit", priority: 2 },
      { id: "groundSlam", sizeOption: "reach", minSize: 2.5, priority: 2 },
      // The Lich King's ice ring and storm cover the field: a burst of frost, not a crater.
      { id: "snowflakeBurst", minSize: 8, priority: 2 },
    ],
    sound: "strike",
    shake: 0.15,
  },
  enemyShot: { sound: "enemyShot" },

  heroHurt: {
    fx: { id: "hitSpark", palette: BLOOD, priority: 2 },
    sound: "heroHurt",
    shake: 0.22,
    hitStop: 0.05,
    minValue: 10,
  },
  heroIgnite: { fx: { id: "hitSpark", palette: FIRE, priority: 2 }, sound: "ignite", shake: 0.1 },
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
  // Roots burst up round the hero and cinch: the thorns close on whoever hit it.
  thorns: { fx: { id: "rootSnare", priority: 2, every: 0.2 }, sound: "hammer", shake: 0.06 },
  wellspring: { fx: { id: "divineShield", life: 1.5, every: 3, priority: 2 } },
  brace: {
    fx: { id: "forceField", palette: STEEL, life: 1.5, every: 0.5, priority: 1, options: { radius: 24 } },
  },
  drillStrike: { fx: { id: "uppercut", palette: GOLD, every: 0.2 } },
  firstAid: { fx: { id: "healAoe", sizeOption: "reach", priority: 2 }, sound: "heal" },
  bloodRite: { fx: { id: "lifeSteal", priority: 3 }, sound: "heal" },
  deadlyCrit: { fx: { id: "critNumber", every: 0.8, options: { text: "x3" } } },
  // Soldiers' skills: frequent, so cheap effects with a minimum gap, and no sound of their own.
  soldierHit: {
    fx: [
      { id: "hitSpark", every: 0.05 },
      { id: "swordSlash", minSize: 0.75, every: 0.12 },
    ],
  },
  shotHit: { fx: { id: "bulletImpact", every: 0.04 } },
  soldierBlast: {
    fx: [
      { id: "bluntHit", palette: FIRE, every: 0.1 },
      { id: "plasmaExplosion", palette: FIRE, minSize: 1.8, every: 0.25 },
    ],
  },
  warDrum: { fx: { id: "heavyLanding", palette: DRUM, priority: 1, every: 0.8 } },
  runePulse: { fx: { id: "manaBurst", palette: RUNE, priority: 1, every: 0.8 } },
  curse: { fx: { id: "manaBurst", palette: VIOLET, priority: 1, every: 0.8 } },
  dread: { fx: { id: "graspingHands", priority: 2, every: 1 } },
  burningGround: { fx: { id: "fireRing", sizeOption: "reach", priority: 1, every: 0.6 } },
  thornGround: { fx: { id: "rootSnare", priority: 1, every: 0.6 } },
  hellfire: { fx: { id: "critHit", palette: BLOOD, every: 0.12 } },
  pillarLight: { fx: { id: "smite", palette: GOLD, priority: 1, every: 0.3 } },
  rally: { fx: { id: "heavyLanding", palette: DRUM, priority: 1, every: 0.6 } },
  ward: { fx: { id: "shieldBlock", palette: GOLD, priority: 1, every: 0.6 } },
  miasma: { fx: { id: "manaBurst", palette: VENOM, priority: 1, every: 0.8 } },
  venom: { fx: { id: "hitSpark", palette: VENOM, every: 0.15 } },
  plague: { fx: { id: "poof", palette: VENOM, every: 0.2 } },
  shieldUp: { fx: { id: "shieldBlock", palette: GOLD, priority: 2, every: 2 } },
  smite: { fx: { id: "smite", palette: GOLD, priority: 2 }, sound: "holyStrike", shake: 0.06 },
  rebirth: { fx: { id: "heal", palette: GOLD, priority: 2 } },
  soldierDown: { fx: { id: "poof", priority: 2 }, sound: "soldierDown", shake: 0.08 },
  soldierRevive: { fx: { id: "heal", priority: 2 }, sound: "soldierRevive" },
  recruit: { fx: { id: "collectBurst", palette: GOLD, priority: 2 }, sound: "recruit" },
  merge: { fx: { id: "manaBurst", palette: GOLD, priority: 3 }, sound: "merge", shake: 0.15 },
  heal: { fx: { id: "heal", priority: 1, every: 0.3 }, sound: "heal" },
  soldierSlam: {
    fx: { id: "groundSlam", palette: GOLD, sizeOption: "reach", priority: 1, every: 0.15 },
    sound: "fireballBlast",
    shake: 0.04,
  },
  frenzy: { fx: { id: "manaBurst", palette: BLOOD, priority: 3 }, sound: "frenzy", shake: 0.15 },
  lastStand: {
    fx: { id: "smite", palette: GOLD, priority: 4 },
    sound: "lastStand",
    shake: 0.5,
    hitStop: 0.12,
  },

  gemPickup: { sound: "gemPickup" },
  levelUp: { fx: { id: "levelUp", priority: 4 }, sound: "levelUp" },
  chestDrop: { fx: { id: "collectBurst", palette: GOLD, priority: 2 }, sound: "chestDrop" },
  chestOpen: { fx: { id: "chestOpen", priority: 4 }, sound: "chestOpen", shake: 0.1 },
  soulDrop: { fx: { id: "manaBurst", palette: VIOLET, priority: 3 }, sound: "soulDrop" },
  soulPickup: { fx: { id: "collectBurst", palette: VIOLET, priority: 3 }, sound: "soulPickup" },
  evolve: {
    fx: { id: "levelUp", priority: 5, options: { text: "EVOLVE!" } },
    sound: "evolve",
    shake: 0.4,
    hitStop: 0.12,
  },
  echo: {
    fx: { id: "comboCounter", palette: WIND, priority: 1, every: 1, options: { count: 2, label: "ECHO" } },
  },
  gravity: { fx: { id: "implosion", palette: GOLD, priority: 3 }, sound: "soulPickup" },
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
  soulLantern: {
    fx: { id: "frostNova", palette: RUNE, sizeOption: "reach", priority: 2 },
    sound: "frostNova",
  },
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
  bannerLost: { fx: { id: "darkExplosion", palette: BLOOD, priority: 3 }, sound: "voidBurst", shake: 0.2 },
  taunt: { fx: { id: "heavyLanding", palette: BLOOD, priority: 3 }, sound: "frenzy", shake: 0.15 },
  ogreThrow: { fx: { id: "dirtExplosion", life: 0.8, priority: 2 }, sound: "axeThrow", shake: 0.08 },
  blinkOut: { fx: { id: "implosion", palette: VIOLET, priority: 3 }, sound: "soulDrop" },
  blinkIn: { fx: { id: "manaBurst", palette: VIOLET, priority: 3 }, sound: "summon" },
  victory: { fx: { id: "levelUp", priority: 5, options: { text: "VICTORY!" } }, sound: "victory" },
};
