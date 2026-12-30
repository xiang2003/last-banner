import type { GroundZone } from "../../../content/army";
import type { Cues } from "../../cues";
import type { EnemySwarm } from "../../EnemySwarm";
import type { Hazards } from "../../Hazards";
import type { Hero } from "../../Hero";
import type { Soldier } from "../Soldier";

/** What the army lends those of its soldiers who fight in a way of their own. */
export interface Field {
  readonly swarm: EnemySwarm;
  readonly hero: Hero;
  readonly now: number;
  /** How fast soldiers march (m/s), and how far from the hero the formation's first ring is (m). */
  readonly speed: number;
  readonly ring: number;
  readonly cues?: Cues;
  /** The enemy's shots, where there are any. */
  readonly hazards?: Pick<Hazards, "takeShots">;
  /** Everybody in the army, `s` included. */
  readonly army: readonly Soldier[];
  /** `s` strikes: what the blow is worth just now, with all that spurs it on (every few count double: 協同打擊). */
  blow(s: Soldier): number;
  /** The same for something small on the side, that does not count as a blow. */
  worth(s: Soldier): number;
  /** How fast `s` attacks just now (1: as in its description). */
  haste(s: Soldier): number;
  /** `s` hits enemy `i`, from (x, z), and sends them off at `shove` m/s, held for `root` seconds. */
  hit(s: Soldier, i: number, damage: number, x: number, z: number, shove?: number, root?: number): void;
  /** `s` hits everybody within `radius` of (x, z). */
  splash(
    s: Soldier,
    x: number,
    z: number,
    radius: number,
    damage: number,
    shove?: number,
    root?: number,
  ): void;
  /** `s` leaves burning or thorny ground at (x, z). */
  ground(s: Soldier, x: number, z: number, zone: GroundZone): void;
  /** Something small flies from (x, z) to (toX, toZ), or into the first enemy on its way. */
  shoot(s: Soldier, x: number, z: number, toX: number, toZ: number, damage: number): void;
  /** Take `s` toward (x, z) as the others walk, at `speed` m/s. */
  walk(s: Soldier, x: number, z: number, speed: number, dt: number): void;
  /** A gem falls out of the ground. */
  treasure(x: number, z: number): void;
}

/**
 * How one soldier fights, if not like everybody else. Every soldier has a way of its own (it may
 * remember what it is about); all of it is optional.
 */
export interface Way {
  /** A step. True: it has moved and fought for itself. False: it stands in the formation like the others. */
  step?(s: Soldier, dt: number, f: Field): boolean;
  /** Whom it shoots at, rather than at enemy `t`, the nearest within `reach`. */
  aims?(s: Soldier, t: number, reach: number, f: Field): number;
  /** It strikes enemy `t` for `damage`, in place of the usual blow. */
  strikes?(s: Soldier, t: number, damage: number, f: Field): void;
  /** Somebody who never strikes looks after the others. True if there was anything to do. */
  tends?(s: Soldier, f: Field): boolean;
  /** A shot of its own, flying along `way` (radians), has gone into enemy `i`: the `nth` (from 0) on its way. */
  pierces?(s: Soldier, i: number, nth: number, way: number, f: Field): void;
  /** …and has come to its end at (x, z). */
  spent?(s: Soldier, x: number, z: number, way: number, f: Field): void;
  /** What its blows are multiplied by, and how many times as fast they come, for what is in it just now. */
  power?(s: Soldier): number;
  haste?(s: Soldier): number;
  /** So much of its HP is gone; it still stands. */
  suffers?(s: Soldier, amount: number): void;
  /** `mate` has fallen, wherever they are; `s` still stands. */
  mourns?(s: Soldier, mate: Soldier, f: Field): void;
  /** It fell, was called away or put down elsewhere: whatever it was about is over. */
  forget?(s: Soldier): void;
}
