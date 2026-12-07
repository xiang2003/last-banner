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
  | "heroDeath"
  | "soldierDown"
  | "soldierRevive"
  | "recruit"
  | "merge"
  | "heal"
  | "lastStand"
  // Progress.
  /** value = XP of the gem. */
  | "gemPickup"
  | "levelUp"
  | "chestDrop"
  | "chestOpen"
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
