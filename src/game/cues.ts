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
  | "heroDeath"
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
