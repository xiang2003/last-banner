import { PINBALL } from "../../content/rifts";
import type { Rail, Round } from "./roll";
import type { Spot } from "./world";

/** Speeds up whoever goes over it that way (a direction). */
export interface Arrow extends Spot {
  readonly dx: number;
  readonly dz: number;
}

/** A triangle of pins: its tip, which points at the flippers, and how many rows there are behind it. */
export interface Stand extends Spot {
  readonly rows: number;
}

/** What stands on one of the tables (metres from its middle). */
export interface Table {
  readonly drums: readonly Round[];
  readonly lions: readonly Round[];
  readonly gate: Spot;
  readonly shields: readonly Rail[];
  readonly arrows: readonly Arrow[];
  readonly stands: readonly Stand[];
  /** So far to the side the crossbow points by itself (radians): straight up, and one comes straight down again. */
  readonly past: number;
}

const { wide: W, round: ROUND, arch: ARCH, sides: SIDES, joint, pit, shield } = PINBALL;
const BENDS = 14;

/** A place on the round top: from the left (0) to the right (1), `inset` metres off it. */
export function onArch(u: number, inset = 0): Spot {
  const a = Math.PI * (1 - u);
  return { x: Math.cos(a) * (W - inset), z: ROUND - Math.sin(a) * (ARCH - inset) };
}

const rail = (a: Spot, b: Spot): Rail => ({ ax: a.x, az: a.z, bx: b.x, bz: b.z });
const both = (make: (side: -1 | 1) => Rail): Rail[] => [make(-1), make(1)];

/** The rim of every table, from the left side over the round top to the right one, and the pit's walls. */
export const RIM: readonly Rail[] = [
  ...Array.from({ length: BENDS }, (_, k) => rail(onArch(k / BENDS), onArch((k + 1) / BENDS))),
  ...both((s) => ({ ax: s * W, az: ROUND, bx: s * W, bz: SIDES })),
  ...both((s) => ({ ax: s * W, az: SIDES, bx: s * joint.x, bz: joint.z })),
  ...both((s) => ({ ax: s * joint.x, az: joint.z, bx: s * pit.x, bz: pit.z })),
  { ax: -pit.x, az: pit.z, bx: pit.x, bz: pit.z },
];

/** Whether (x, z) is on the table, give or take `slack` (m). */
export function onTable(x: number, z: number, slack = 0): boolean {
  const ax = Math.abs(x);
  if (z < ROUND) return Math.hypot(x / (W + slack), (z - ROUND) / (ARCH + slack)) <= 1;
  if (z <= SIDES) return ax <= W + slack;
  if (z <= joint.z) return ax <= W + ((z - SIDES) / (joint.z - SIDES)) * (joint.x - W) + slack;
  return (
    z <= pit.z + slack && ax <= joint.x + ((z - joint.z) / (pit.z - joint.z)) * (pit.x - joint.x) + slack
  );
}

/** Two shields on each side wall. */
const onSides = both((s) => rail({ x: s, z: 0 }, { x: s, z: 0 })).flatMap(({ ax: s }) =>
  [-2.5, -0.6].map((z) => ({
    ax: s * (W - shield.off),
    az: z,
    bx: s * (W - shield.off),
    bz: z + 1.7,
  })),
);
/** Four along the round top. */
const onTop = Array.from({ length: 4 }, (_, k) =>
  rail(onArch(0.25 + k * 0.125, shield.off), onArch(0.25 + (k + 0.88) * 0.125, shield.off)),
);

/** The two tables: 「品」, with three drums and a lion over each flipper; 「陣」, with four and one lion before the pit. */
export const TABLES: readonly Table[] = [
  {
    drums: [
      { x: -2.35, z: -3.2, r: 0.95 },
      { x: 2.35, z: -3.2, r: 0.95 },
      { x: 0, z: -0.1, r: 0.95 },
    ],
    lions: [
      { x: -3.1, z: 2.1, r: 0.7 },
      { x: 3.1, z: 2.1, r: 0.7 },
    ],
    gate: { x: 0, z: -5.7 },
    shields: onSides,
    arrows: [
      { x: -4.8, z: 1.9, dx: 0, dz: -1 },
      { x: 4.8, z: 1.9, dx: 0, dz: -1 },
    ],
    stands: [
      { x: 0, z: 4, rows: 3 },
      { x: -4.2, z: -4.3, rows: 2 },
      { x: 4.2, z: -4.3, rows: 2 },
    ],
    past: 0.28,
  },
  {
    drums: [
      { x: -3.4, z: -3.1, r: 0.8 },
      { x: 3.4, z: -3.1, r: 0.8 },
      { x: -2.2, z: 0.7, r: 0.8 },
      { x: 2.2, z: 0.7, r: 0.8 },
    ],
    lions: [{ x: 0, z: 3.3, r: 0.75 }],
    gate: { x: 0, z: -5.7 },
    shields: onTop,
    arrows: [
      { x: -4.7, z: 1.6, dx: 0, dz: -1 },
      { x: 4.7, z: 1.6, dx: 0, dz: -1 },
    ],
    stands: [
      { x: 0, z: -1.6, rows: 3 },
      { x: -4.6, z: -0.5, rows: 2 },
      { x: 4.6, z: -0.5, rows: 2 },
    ],
    past: 0.42,
  },
];

/** The flippers: the left one and the right one, `up` radians below the level (above it: less than 0). */
export function flipper(side: -1 | 1, up: number): Rail {
  const { long } = PINBALL.flipper;
  return {
    ax: side * joint.x,
    az: joint.z,
    bx: side * (joint.x - Math.cos(up) * long),
    bz: joint.z + Math.sin(up) * long,
  };
}

/** Where the pins of `stand` are. */
export function* pinsOf({ x, z, rows }: Stand): Generator<Spot> {
  const { apart } = PINBALL.pin;
  for (let row = 0; row < rows; row++)
    for (let k = 0; k <= row; k++) yield { x: x + (k - row / 2) * apart, z: z - row * apart * 0.87 };
}
