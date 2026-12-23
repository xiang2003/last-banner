import type { EnemyId } from "../../content/enemies";
import type { OmenId } from "../../content/omens";
import type { WeaponId } from "../../content/upgrades";
import type { Rng } from "../../util/rng";
import type { CueName } from "../cues";
import type { Heading } from "../EnemySwarm";
import type { MoveVector } from "../Input";
import type { SessionParts } from "../Session";
import type { Hazards } from "../Hazards";

/** What an omen's rules reach of the run; the session hands it over. */
export interface OmenHost extends Omit<SessionParts, "hazards" | "chests" | "crystals" | "rng"> {
  hazards: Hazards;
  /** Drop whatever the hero's weapons have in flight. */
  stillWeapons(): void;
  /** The hero's weapons, in the order it took them. */
  arms(): readonly WeaponId[];
  /** Put an elite on the field with a bar of its own. Its uid (-1: there was no room). */
  send(id: EnemyId, x: number, z: number, hp: number): number;
}

/** The same, and the step being taken. */
export interface OmenContext extends OmenHost {
  /** The omen's own random stream. */
  rng: Rng;
  dt: number;
  /** The shared clock. */
  now: number;
  /** Seconds it has ruled: its own clock, which stops while the hero is in 通天塔. */
  t: number;
  hx: number;
  hz: number;
  /** HP of a common (1×) enemy now, and minutes into the run. */
  baseHp: number;
  minutes: number;
  /** Whether the player is moving the hero. */
  moving: boolean;
}

/**
 * The rules of one omen while it is at work, made anew each time. `start` and `end` come once; `hold`
 * and `lift` switch on and off what lies outside it (they also come when the hero goes into 通天塔
 * and out again). `end` puts back everything it did to the enemies on the field.
 */
export interface Omen {
  readonly id: OmenId;
  /** The hero's weapons do not strike. */
  readonly silent?: boolean;
  /** How fast time runs for the enemies. */
  readonly pace?: number;
  /** It has done all it came for, before its time is up. */
  readonly over?: boolean;
  start?(c: OmenContext): void;
  /** A step, before the enemies move. */
  update(c: OmenContext): void;
  end?(c: OmenContext): void;
  hold?(c: OmenContext): void;
  lift?(c: OmenContext): void;
  /** What becomes of the player's `move`. */
  steer?(move: MoveVector, dt: number): MoveVector;
  /** What gets through of a blow on enemy `i` (never strike or search the crowd from here). */
  guard?(c: OmenContext, i: number, amount: number): number;
  /** Where chasing enemy `i` turns instead of to the hero. */
  heading?(i: number, way: Heading): void;
  /** The hero's weapons have made a moment to see and hear. */
  heard?(c: OmenContext, name: CueName, x: number, z: number, size: number, value: number): void;
  /** Enemy `i` has fallen. */
  died?(c: OmenContext, x: number, z: number, kind: number, i: number): void;
}

/** A blow the omen itself strikes: metered as its own. */
export function blow(c: OmenContext, id: OmenId, i: number, amount: number, x: number, z: number): boolean {
  const { swarm } = c;
  swarm.sourceKind = "omen";
  swarm.source = id;
  const fell = swarm.damage(i, amount, x, z);
  swarm.sourceKind = "weapon";
  swarm.source = "";
  return fell;
}

/** Whether enemy `i` is one of the common crowd: elites and bosses shrug most omens off. */
export function common(c: OmenHost, i: number): boolean {
  return c.swarm.kinds[c.swarm.kind[i]].raisable;
}
