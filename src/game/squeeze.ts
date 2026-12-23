import { BALANCE } from "../content/balance";

/**
 * How bodies get past each other. Nobody drives the crowd before them like a plough: whoever is in the
 * way is squeezed aside, to the left or the right, and is behind them a moment later. Elites and bosses
 * stand their ground: who walks into one has to go round it.
 */

/** Who gives way: the crowd (0) to a person (1), an elite (1) to a giant (2), a boss (2) to nobody. */
export type Stand = 0 | 1 | 2;

/** A body among the enemies: the hero, a soldier, or the giant either has become. */
export interface Body {
  x: number;
  z: number;
  radius: number;
  /** How far it has come since the last step. */
  cameX: number;
  cameZ: number;
  /** It moves those who stand lower than this. */
  weight: 1 | 2;
  /** Written by the swarm: how far it is held back by whom it could not move. */
  backX: number;
  backZ: number;
  /** …and how many it is making its way through (one right ahead counts whole). */
  pressed: number;
}

export function newBody(): Body {
  return { x: 0, z: 0, radius: 0, cameX: 0, cameZ: 0, weight: 1, backX: 0, backZ: 0, pressed: 0 };
}

/** Put `body` at (x, z), noting how far it has come from (fromX, fromZ): nowhere, if it was put there from afar. */
export function carryTo(body: Body, x: number, z: number, fromX: number, fromZ: number): void {
  const cameX = x - fromX;
  const cameZ = z - fromZ;
  const walked = Math.hypot(cameX, cameZ) < BALANCE.crowd.leap;
  body.x = x;
  body.z = z;
  body.cameX = walked ? cameX : 0;
  body.cameZ = walked ? cameZ : 0;
  body.backX = body.backZ = body.pressed = 0;
}

/** Where an encounter leaves the enemy. */
const place = { x: 0, z: 0 };

/**
 * An enemy at (ex, ez) is nearer to `body` than `keep`: where does it go? What it walked itself is taken
 * back. For what the body walked it is squeezed to the side, or, if it does not budge, holds the body up.
 * `odd` settles which side when it is right ahead.
 */
export function makeWay(
  ex: number,
  ez: number,
  stand: Stand,
  odd: boolean,
  keep: number,
  body: Body,
  dt: number,
): Readonly<{ x: number; z: number }> {
  const { aside, out, slip } = BALANCE.crowd;
  const dx = ex - body.x;
  const dz = ez - body.z;
  const d = Math.hypot(dx, dz) || 1e-4;
  const nx = dx / d;
  const nz = dz / d;
  const came = Math.hypot(body.cameX, body.cameZ);
  const into = body.cameX * nx + body.cameZ * nz;
  if (into <= came * 0.05) {
    // It came to the body, not the body to it: one that stands lets nobody in.
    const back = came > 0 ? Math.min(keep - d, out * dt) : keep - d;
    place.x = ex + nx * back;
    place.z = ez + nz * back;
    return place;
  }
  const ux = body.cameX / came;
  const uz = body.cameZ / came;
  // The side it is on already; `across` is how far it is off the body's way.
  const off = dz * ux - dx * uz;
  const side = Math.abs(off) > 0.05 ? Math.sign(off) : odd ? 1 : -1;
  if (stand >= body.weight) {
    const held = Math.min(keep - d, into);
    const back = Math.min(keep - d - held, out * dt);
    place.x = ex + nx * back;
    place.z = ez + nz * back;
    body.backX += -nx * held + uz * side * held * slip;
    body.backZ += -nz * held - ux * side * held * slip;
    return place;
  }
  const ahead = dx * ux + dz * uz;
  const room = Math.sqrt(Math.max(0, keep * keep - ahead * ahead)) - Math.abs(off);
  const go = Math.min(room, aside * dt) * side;
  place.x = ex - uz * go;
  place.z = ez + ux * go;
  body.pressed += into / came;
  return place;
}

/** The share of its speed the hero keeps while making its way through `pressed` enemies. */
export function wading(pressed: number): number {
  const { drag, most } = BALANCE.crowd;
  return 1 - Math.min(most, drag * pressed);
}
