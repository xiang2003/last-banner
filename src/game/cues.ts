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
  /** Lances thrust out (破陣長槍). */
  | "lanceThrust"
  /** A lance runs an enemy through. */
  | "lanceHit"
  /** 衝鋒號 sounds: the soldiers attack faster for a while. */
  | "warhorn"
  | "chainHit"
  | "frostNova"
  | "arcaneHit"
  | "holyStrike"
  /** A 疾風連斬 slash; at the middle of its cone, size = its reach. */
  | "galeSlash"
  /** The 雷錘震地 hammer hits the ground, and its aftershock rolls out. */
  | "quake"
  | "aftershock"
  // Evolved weapon forms. size = area radius (m) where one applies.
  /** A blade or a sword wave of an evolved 旋風劍斬 hits. */
  | "bladeHit"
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
  /** 疾風步 dodges a blow. */
  | "heroDodge"
  /** 不屈 gets the hero back up from a killing blow. */
  | "heroRally"
  /** 荊棘 strikes back at the enemies around the hero; size = its radius. */
  | "thorns"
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
  /** A soldier lays burning (or thorny, slowing) ground; size = its radius. */
  | "burningGround"
  | "thornGround"
  /** The demon legion's hellfire bursts where an enemy fell. */
  | "hellfire"
  /** A pillar of light starts to glow (it lights up after its warning); size = its radius. */
  | "pillarLight"
  /** A herald's rally hastens the enemies around it; size = the radius. */
  | "rally"
  /** A lightbearer (or the Archangel) wards the enemies around it; size = the radius. */
  | "ward"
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
  /** A weapon evolved; value = index of the form (0..2). */
  | "evolve"
  /** A passive reached its max level and awakened. */
  | "awaken"
  /** 連發: a weapon goes off again at once. */
  | "echo"
  /** 引力場 pulls every gem on the field to the hero. */
  | "gravity"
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
