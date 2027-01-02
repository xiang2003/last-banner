import type { FrostLandCue } from "./frost/frostCues";
import type { ColossusCue } from "./colossus/colossusCues";
import type { ForestCrowdCue } from "./enemies/forest/forestCues";
import type { FrostCrowdCue } from "./enemies/frost/frostCues";
import type { GeneralCue } from "./generals/generalCues";
import type { DancerCue } from "./heroes/dancerCues";
import type { RaidCue } from "./raid/raidCues";
import type { SandCue } from "./sand/sandCues";
import type { SchoolCue } from "./schools/schoolCues";
import type { HarpistCue } from "./heroes/harpistCues";
import type { MountCue } from "./mounts/mountCues";
import type { WayCue } from "./army/ways/wayCues";
import type { InkCue } from "./weapons/inkCues";
import type { SkyCue } from "./weapons/skyCues";
import type { OmenCue } from "./omens/omenCues";
import type { ArenaCue } from "./arena/arenaCues";
import type { ThroneCue } from "./throne/throneCues";
import type { MarchCue } from "./march/marchCues";
import type { ForestCue } from "./forest/forestCues";
import type { PloyCue } from "./ploys/ployCues";
import type { RiftCue } from "./rift/riftCues";
import type { TaleCue } from "./tale/taleCues";
import type { ForestBossCue } from "./forestBossCues";
import type { FrostBossCue } from "./frostBossCues";
import type { SapperCue } from "./heroes/sapperCues";

/**
 * Moments the player should feel: the game logic announces them, and the feel layer (src/feel)
 * turns them into pixel effects, sounds, camera shake and hit-stop. The game never knows what a cue
 * looks or sounds like, so all of that can be tuned, muted or tested apart from the rules.
 *
 * Every cue carries a world position and two numbers whose meaning depends on the cue (documented
 * per name). Emitting allocates nothing.
 */
export type CueName =
  // Hero weapons. size = area radius (m) where one applies.
  | "whirl"
  | "fireballBlast"
  /** A poison flask bursting into a cloud. */
  | "flask"
  /** Axes leave the hero's hand (迴旋飛斧). */
  | "axeThrow"
  /** An axe cuts an enemy. */
  | "axeHit"
  /** A circling shield strikes (守護飛盾). */
  | "shieldHit"
  /** 衝擊盾's shields fly out; size = how far they go. */
  | "shieldBurst"
  /** A critical hit of the hero's weapons (利刃). */
  | "crit"
  /** A lance thrust out (破陣長槍); size = its length, value = its heading (radians). */
  | "lanceThrust"
  /** A lance runs an enemy through. */
  | "lanceHit"
  /** A lance runs an elite or boss through (the double damage). */
  | "lancePierce"
  /** 龍槍's thrust (size, value as lanceThrust), and the blast at its tip. */
  | "dragonThrust"
  | "dragonTip"
  /** One of 連環槍's thrusts (size, value as lanceThrust). */
  | "flurryThrust"
  /** 十字槍陣 strikes all four ways: the volley, and each of its lances (size, value as lanceThrust). */
  | "crossLances"
  | "crossThrust"
  /** 雙刃迴旋 throws its four axes; size = the spin's radius. */
  | "twinThrow"
  /** 巨斧 cuts an enemy; value = the axe's heading. */
  | "greatAxeHit"
  /** 斧刃風暴's axes circle the hero; size = their radius. */
  | "axeCircle"
  /** 聖盾環's and 尖刺盾's shields strike. */
  | "holyShieldHit"
  | "spikeHit"
  /** A poison cloud settles on the ground; size = its radius, value = seconds it stays. (The same
   *  for each evolved form, whose poison has its own colour.) */
  | "cloudLaid"
  | "plagueLaid"
  | "acidLaid"
  | "bogLaid"
  /** A flask of 瘟疫 or 腐蝕 bursts, as flask. */
  | "plagueFlask"
  | "acidFlask"
  /** 瘟疫: a fallen enemy's cloud springs up. */
  | "plagueSpread"
  /** 腐蝕 eats at an enemy in a cloud. */
  | "corrode"
  /** 毒沼's flask spreads into a bog; size = its radius. */
  | "bogBurst"
  /** Fire catches on the ground (烈焰足跡, a meteor's crater); size = its radius, value = seconds. */
  | "fireLaid"
  /** 焦土's fire flares up where something burns. */
  | "scorch"
  /** 殘影連斬's afterimage cuts again; value = the cut's heading. */
  | "afterimageSlash"
  /** 狂刃亂舞 reaches another five stacks; and slashes at its height (instead of galeSlash). */
  | "frenzyStack"
  | "frenzySlash"
  /** 劍刃風暴's blades cut; size = their orbit. */
  | "bladeStorm"
  /** 衝鋒號 sounds: the soldiers attack faster for a while. */
  | "warhorn"
  // The second batch of evolved forms' own looks (decision 58).
  // What a 質變 makes of a skill (content/affixes.ts); size = how far it reaches.
  /** 霜噬 freezes those round a blow, 引雷 strikes one of them, 燎原 sets the ground on fire (value = seconds). */
  | "turnFrost"
  | "turnBolt"
  | "turnBlaze"
  /** 爆裂: one it felled bursts. 漩渦 drags them together (value = seconds). */
  | "turnBurst"
  | "turnVortex"
  /** 汲血 brings life to the hero (value = HP). 點金: a rich gem falls. */
  | "turnLeech"
  | "turnGold"
  /** 裂地斬 throws a sword wave; size = the whirl's radius, value = the wave's heading. */
  | "rendingWave"
  /** 血之迴旋 swings; size = its radius. */
  | "bloodWhirl"
  /** 隕石 is called down; size = radius, value = seconds until it lands. */
  | "meteorFall"
  /** 連環爆's main fireball bursts (its bomblets send fireballBlast); size = radius. */
  | "clusterBlast"
  /** 烈焰噴射 burns; at the hero, size = the cone's length, value = its heading. */
  | "flamethrower"
  /** A 雷暴 bolt lands; size = its splash. */
  | "stormBolt"
  /** A 球狀閃電 ball arcs into the enemies around it. */
  | "ballLightning"
  /** An 超載 strike bursts; size = the burst's radius. */
  | "overload"
  /** 永凍領域 bites one enemy in the cold each tick; and pulses now and then at the hero. */
  | "permafrost"
  | "permafrostPulse"
  /** A 暴風雪 is called down; size = its radius, value = seconds it rages. */
  | "blizzard"
  /** A 分裂飛彈 missile hits and splits, and one of its halves hits. */
  | "splitHit"
  | "splinterHit"
  /** 奧術光束 burns; at the hero, size = its range, value = its heading. */
  | "arcaneBeam"
  /** A 虛空奇點 opens; size = how far it pulls, value = seconds until it collapses. */
  | "singularity"
  /** The ground is marked for a judgement; size = its radius, value = seconds until it falls. */
  | "holyMark"
  /** 審判之錘 is called down on a target; size = its splash, value = seconds until it lands. */
  | "hammerFall"
  /** 聖光十字 lands; size = radius, value = the length of its arms. */
  | "holyCross"
  /** 聖域 consecrates the ground; size = radius, value = seconds it stays. */
  | "sanctuary"
  /** 真空刃 throws a wind blade; at the hero, size = the slash's reach, value = its heading. */
  | "vacuumBlade"
  /** A 命運骰子 comes to rest; size = its blast's radius, value = the pips it shows. */
  | "diceLand"
  /** It shows a 6, and is thrown on from there. */
  | "diceSix"
  /** 豹子: three of a kind; size = how far it reaches, value = the pips. */
  | "diceTriple"
  /** 巨骰 turns over on its way; size = half its width, value = its heading. */
  | "diceRoll"
  /** It comes to rest (just before its diceLand); size = its blast's radius. */
  | "colossalDie"
  /** 蓋牌: the card is turned over; at the hero, value = the pips under it. */
  | "gamble"
  /** 天降橫財 pays out; at the hero, size = how far it reaches. */
  | "windfall"
  /** A 地裂 fissure opens; at its middle, size = its half-length, value = its heading. */
  | "fissure"
  /** 雷神之錘 and 山崩 slam the ground (instead of quake); size = radius. */
  | "thunderGod"
  | "avalanche"
  /** 火龍捲's pillar of fire; size = radius. */
  | "firestorm"
  /** A 流星步 meteor is called down (as meteorFall), and lands; size = radius. */
  | "starMark"
  | "shootingStar"
  | "chainHit"
  | "frostNova"
  | "arcaneHit"
  | "holyStrike"
  /** A 疾風連斬 slash; at the middle of its cone, size = its reach, value = its heading. */
  | "galeSlash"
  /** The 雷錘震地 hammer hits the ground, and its aftershock rolls out. */
  | "quake"
  | "aftershock"
  // Evolved weapon forms. size = area radius (m) where one applies.
  /** A blade or a sword wave of an evolved 旋風劍斬 hits. */
  | "bladeHit"
  /** A 隕石 lands (its look plays from meteorFall); size = radius. */
  | "meteor"
  | "flame"
  /** A lightning bolt from the sky (雷暴), or an overload burst. */
  | "thunder"
  /** An enemy shatters into ice shards (碎冰). */
  | "shatter"
  /** A void singularity collapses. */
  | "voidBurst"
  | "hammer"
  // Enemies. value = enemy kind.
  | "enemyDeath"
  | "eliteDeath"
  | "bossDeath"
  /** A boss or elite took damage; value = damage. */
  | "bigHit"
  | "bossArrive"
  | "bossPhase"
  /** A boss announces its ultimate (it lands after a long warning). */
  | "ultimate"
  | "summon"
  /** A telegraphed attack landed; size = its radius or length (m), value = damage. */
  | "strike"
  | "enemyShot"
  // Hero and army.
  /** value = damage taken. */
  | "heroHurt"
  /** The hero catches fire (was not burning); value = stacks added. */
  | "heroIgnite"
  /** A burn tick; value = damage. */
  | "heroBurn"
  /** A poison tick; value = damage. */
  | "heroPoison"
  | "heroDeath"
  /** 疾風步 dodges a blow; value = the way the hero runs (ground heading). */
  | "heroDodge"
  /** 不屈 gets the hero back up from a killing blow. */
  | "heroRally"
  /** 天使之翼 (a secret's boon) lifts the hero from a killing blow; its blast follows. */
  | "heroWings"
  /** 荊棘 strikes back at the enemies around the hero; size = its radius. */
  | "thorns"
  /** 生命湧泉: regen past full HP has filled the shield; value = the shield. */
  | "wellspring"
  /** 鋼鐵方陣: a badly hurt soldier braces. */
  | "brace"
  /** 協同打擊: a soldier's every-fifth blow lands at double damage. */
  | "drillStrike"
  /** 戰地急救: soldiers around a fallen one are patched up; size = the radius. */
  | "firstAid"
  /** 血祭: so many kills heal the hero. */
  | "bloodRite"
  /** A 致命一擊 crit (利刃 awakened: triple damage), instead of crit. */
  | "deadlyCrit"
  | "soldierDown"
  | "soldierRevive"
  | "recruit"
  | "merge"
  | "heal"
  | "lastStand"
  /** The blademaster's frenzy starts. */
  | "frenzy"
  /** A soldier's empowered blow (★3 whirl, ground slam, shockwave); size = its radius. */
  | "soldierSlam"
  /** A soldier's melee blow lands; size = its splash radius (0 for a single target). */
  | "soldierHit"
  /** A soldier's arrow, axe or bullet hits an enemy. */
  | "shotHit"
  /** A soldier's exploding shot (or one of its cluster bombs) goes off; size = its radius. */
  | "soldierBlast"
  /** Support auras pulse; size = the radius: war drums, runes, the whisper's curse. */
  | "warDrum"
  | "runePulse"
  | "curse"
  /** The whisper's dread holds every enemy in it in place; size = the radius. */
  | "dread"
  /** A soldier lays ground that hurts (burning, thorny, venomous, hallowed); size = its radius,
   *  value = seconds it stays. */
  | "burningGround"
  | "thornGround"
  | "venomGround"
  | "holyGround"
  /** A druid's bloom heals everyone around; size = the radius. */
  | "bloom"
  /** The demon legion's hellfire bursts where an enemy fell. */
  | "hellfire"
  /** A pillar of light starts to glow (it lights up after its warning); size = its radius. */
  | "pillarLight"
  /** The hero starts to take a war banner; it is ours; the usurper took it back. size = its radius. */
  | "bannerTouch"
  | "bannerCapture"
  | "bannerLost"
  /** The ogre's taunt hastens the men around him; size = the radius. */
  | "taunt"
  /** The ogre throws a peasant. */
  | "ogreThrow"
  /** The usurper vanishes / appears where he blinked to. */
  | "blinkOut"
  | "blinkIn"
  /** A herald's rally hastens the enemies around it; size = the radius. */
  | "rally"
  /** A lightbearer (or the Archangel) wards the enemies around it; size = the radius. */
  | "ward"
  /** An angel's light shields the soldiers around it; size = the radius. */
  | "blessing"
  /** A chameleon shaman's miasma poisons the enemies around it; size = the radius. */
  | "miasma"
  /** Venom ticks on a poisoned enemy (a few per tick are shown). */
  | "venom"
  /** The lizardfolk plague: a poisoned enemy fell and passed its poison on; size = the radius. */
  | "plague"
  /** The heavenly host's smite: light falls on an enemy near the hero; size = the radius. */
  | "smite"
  /** The heavenly host's rebirth: a fallen soldier will rise again at once. */
  | "rebirth"
  /** The kingdom's shield comes up on the hero and the army. */
  | "shieldUp"
  // Progress.
  /** value = XP of the gem. */
  | "gemPickup"
  | "levelUp"
  | "chestDrop"
  | "chestOpen"
  | "soulDrop"
  | "soulPickup"
  /** A relic (content/relics.ts) falls to the ground, and is picked up. */
  | "relicDrop"
  | "relicPickup"
  /** 將星 raised a soldier; value = its star now. */
  | "promote"
  /** 融合技: a recipe has just been completed; a 融合之核 has fused its weapons (at the hero). */
  | "fusionReady"
  | "fuse"
  /** 噬血龍捲: the tornado sets off (size: its reach) and dies down (value: the kills it made). */
  | "tornadoRise"
  | "tornadoEnd"
  /** It grinds on (size: its reach); the life it gives back (at the hero). */
  | "tornado"
  | "tornadoHeal"
  /** 深淵地裂: a rift opens both ways from the hero (size: how far, value: its heading); it swallows one. */
  | "abyssRift"
  | "riftSwallow"
  /** 千刃歸巢: a blade is left hanging (size: how many now), all fly home (value: how many), one cuts. */
  | "bladeHang"
  | "bladesHome"
  | "bladeHome"
  /** 巡行聖光: a pillar is about to land (value: seconds until then); a walking one burns its ground. */
  | "pilgrimCall"
  | "pilgrimLight"
  /** 時停霜域: a clock's hand moves on while time stands still (size: its reach, value: its angle). */
  | "timeTick"
  /** Time stops (value: seconds), a shot shatters in it, an enemy bursts, time moves on. */
  | "timeStop"
  | "shotFrozen"
  /** …and the novas between (size: radius). */
  | "stillNova"
  /** 鳳凰行跡: a patch of its trail (size: radius, value: seconds); its fire burns someone; a loop closes (size: about how wide), a feather on its track; the
   * bird flies out (size: how far, value: its heading). */
  | "phoenixLaid"
  | "phoenixFlame"
  | "phoenixLoop"
  | "phoenixFeather"
  | "phoenixFlight"
  /** 晶石雷網: a leap of the lightning (size: how far, value: its heading); the last bolt (value: gems). */
  | "gemArc"
  | "gemThunder"
  /** 貪食冥蛇: it comes out of the ground; bites (size: how wide, value: its heading); begins to shed (value: in so
   * many seconds); a link of it bursts (size: how far). */
  | "serpentRise"
  | "serpentBite"
  | "serpentShed"
  | "serpentBurst"
  /** 冰火輪迴: the cold (size: radius), the heat, one enemy's shards (value: links down the chain). */
  | "frostfireCold"
  | "frostfireHeat"
  | "frostfireShatter"
  /** 星座審判: a star lights up, a line of the figure (size: length, value: heading), it closes. */
  | "starLit"
  | "starLine"
  | "starFall"
  | "starJudgement"
  | "timeBurst"
  | "timeFlow"
  /** A weapon evolved; value = index of the form (0..2). */
  | "evolve"
  /** A passive reached its max level and awakened. */
  | "awaken"
  /** 連發: a weapon goes off again at once. */
  | "echo"
  /** 引力場 pulls every gem on the field to the hero. */
  | "gravity"
  /** A battlefield secret: a site lit or woke (value = sites lit), a sequence went out, the key fell
   *  or was picked up, the secret was solved. */
  | "secretStep"
  | "secretFail"
  | "secretKey"
  | "secretSolve"
  /** 冥燈 (a secret's boon) pulses around the hero; size = its radius. */
  | "soulLantern"
  /** 殘旗遺志: the raising begins (size = the ring to stand in) and each shade rises. */
  | "rivalWakes"
  /** 黑旗: an elite's guards form up (size: their ring), one falls into a fury, the dead stand up (size: where). */
  | "escort"
  | "fury"
  | "restless"
  | "rivalFell"
  /** 亡者大軍: one of the fallen gets up again on the hero's side; its time is up and it bursts (size). */
  | "risen"
  | "risenBurst"
  | "legacyWake"
  | "shadeRise"
  /** The fallen banner is up: size = how far the crowd is thrown back, value = whose it was (HERO_IDS). */
  | "legacyRaised"
  /** 通天塔 rises out of the field; the hero goes in, comes out; a floor is cleared (size = the arena's
   *  radius, value = the floor). */
  | "towerRise"
  | "towerEnter"
  | "towerLeave"
  | "towerClear"
  /** A star falls and bursts (墜星, 召星令); size = its radius. */
  | "starFall"
  /** 塔律: a boss splits in two (size = how far apart), rises again or heals, loses its shield (size =
   *  its radius), sets a foot down in the mist, or drives the arena's edge back (size = its radius). */
  | "lawSplit"
  | "lawRise"
  | "shieldBreak"
  | "mistStep"
  | "arenaSpring"
  | OmenCue
  | PloyCue
  | MarchCue
  | ArenaCue
  | ThroneCue
  | SandCue
  | RaidCue
  | RiftCue
  | TaleCue
  | ColossusCue
  | MountCue
  | GeneralCue
  | ForestCue
  | ForestCrowdCue
  | ForestBossCue
  | DancerCue
  | SchoolCue
  | HarpistCue
  | WayCue
  | SkyCue
  | InkCue
  | FrostCrowdCue
  | FrostLandCue
  | FrostBossCue
  | SapperCue
  | "victory";

export interface Cues {
  emit(name: CueName, x?: number, z?: number, size?: number, value?: number): void;
}

/** One emitted cue, as recorded by {@link CueLog}. */
export interface CueRecord {
  name: CueName;
  x: number;
  z: number;
  size: number;
  value: number;
}

/** Keeps every cue it hears; for tests and debugging. */
export class CueLog implements Cues {
  readonly list: CueRecord[] = [];

  emit(name: CueName, x = 0, z = 0, size = 0, value = 0): void {
    this.list.push({ name, x, z, size, value });
  }

  count(name: CueName): number {
    let n = 0;
    for (const c of this.list) if (c.name === name) n++;
    return n;
  }

  clear(): void {
    this.list.length = 0;
  }
}
