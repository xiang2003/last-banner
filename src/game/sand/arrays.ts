import { SAND, type ArrayId, type PartId } from "../../content/sand";
import type { Rng } from "../../util/rng";

/** A place on the table (m from its middle; +z is toward the camera). */
export interface Spot {
  readonly x: number;
  readonly z: number;
}

/** Some of a formation who set out together. */
export interface Band {
  readonly part: PartId;
  readonly spots: readonly Spot[];
  /** So many seconds after the drum; every further one of them `each` later than the one before. */
  readonly after: number;
  readonly each: number;
  /** Their life next to what such a one has on a battlefield. */
  readonly hp: number;
}

/** Nobody is set down nearer to the rim than this (m). */
const RIM = 0.7;
const EDGE = SAND.half - RIM;

const band = (part: PartId, spots: readonly Spot[], after = 0, { each = 0, hp = 1 } = {}): Band => ({
  part,
  spots,
  after,
  each,
  hp,
});

const many = (n: number, at: (k: number) => Spot): Spot[] => Array.from({ length: n }, (_, k) => at(k));

const held = (v: number) => Math.min(EDGE, Math.max(-EDGE, v));
/** …so that (x, z) is on the table. */
const within = ({ x, z }: Spot): Spot => ({ x: held(x), z: held(z) });

/** `n` of them, `across` in a row, the rows one behind the other (away from the middle) from (x, z) on. */
const block = (n: number, across: number, x: number, z: number, gap = 1.05): Spot[] =>
  many(n, (k) => {
    const row = Math.floor(k / across);
    const inRow = Math.min(across, n - row * across);
    return { x: x + ((k % across) - (inRow - 1) / 2) * gap, z: z - row * gap };
  });

/** A knot of `n` round (x, z). */
const knot = (n: number, x: number, z: number, gap = 1.05): Spot[] =>
  many(n, (k) => {
    if (k === 0) return { x, z };
    const ring = k <= 6 ? 1 : 2;
    const a = ((k - 1) / (ring === 1 ? Math.min(6, n - 1) : n - 7)) * Math.PI * 2;
    return within({ x: x + Math.cos(a) * gap * ring, z: z + Math.sin(a) * gap * ring });
  });

/** Out from the middle at angle `a` (0: to the right, a quarter further: toward the camera), as far as the table goes. */
function outward(a: number, back = 1.15): Spot {
  const x = Math.cos(a);
  const z = Math.sin(a);
  const far = Math.min((EDGE - back) / Math.max(Math.abs(x), Math.abs(z)), EDGE);
  return { x: x * far, z: z * far };
}

/** The stars of the Big Dipper, from the far rim of the bowl to the end of the handle. */
const DIPPER: readonly Spot[] = [
  { x: -6.9, z: -7.6 },
  { x: -6.6, z: -5 },
  { x: -3.6, z: -4.7 },
  { x: -3.2, z: -7 },
  { x: 0.3, z: -6.5 },
  { x: 3.6, z: -6.7 },
  { x: 7, z: -4.9 },
];

const ROUND = Math.PI * 2;
/** Up the picture. */
const NORTH = -Math.PI / 2;

/** Along the snake, from its head on (22 of them). */
function along(k: number): Spot {
  const u = k / 21;
  return { x: -7.6 + 15.2 * u, z: -6.3 - Math.sin(u * Math.PI * 3) * 1.2 };
}

/** How each formation is drawn up, when it comes from up the picture. */
const LAYS: Readonly<Record<ArrayId, (rng: Rng) => Band[]>> = {
  snake: () => [
    band("line", [along(0)], 0, { hp: 3 }),
    band(
      "mob",
      many(21, (k) => along(k + 1)),
      0.3,
      { each: 0.3 },
    ),
  ],
  dragons: () =>
    [-1, 1].flatMap((side) => [
      band("riders", [{ x: side * 6, z: -6.6 }]),
      band(
        "mob",
        many(12, (k) => ({ x: side * (6.9 + Math.sin(k * 0.9) * 0.8), z: -5.4 + k * 1.1 })),
        0.3,
        { each: 0.2 },
      ),
    ]),
  three: () => [
    band(
      "archers",
      many(8, (k) => ({ x: (k - 3.5) * 1.6, z: -8 + Math.abs(k - 3.5) * 0.15 })),
    ),
    band("line", block(12, 6, 0, -5.1, 1.2)),
    band("mob", block(15, 3, 6.9, 3.4), 1.2),
  ],
  gates: () => [
    band("line", block(14, 7, 0, -5.4)),
    ...[-1, 1].map((side) =>
      band(
        "mob",
        many(12, (k) => ({ x: side * (6.2 + (k % 3) * 0.95), z: -2.2 + Math.floor(k / 3) * 1.4 })),
        0.8,
      ),
    ),
    band(
      "riders",
      many(5, (k) => ({ x: (k - 2) * 1.9, z: 7.4 })),
      5,
    ),
  ],
  tigers: () => {
    const flock = many(45, (k) => outward(NORTH + ((k - 22) / 45) * Math.PI * 1.6, 1.4 + (k % 2) * 1.05));
    const tigers = many(5, (k) => outward(NORTH + (k - 2) * 0.62, 0));
    return [band("mob", flock), band("giant", tigers, 2.5, { each: 2, hp: 0.12 })];
  },
  twelve: () => [
    band("line", block(6, 6, 0, -4.9, 1.5), 0, { hp: 5 }),
    band("adept", block(6, 6, 0, -7.5, 1.5), 0, { hp: 2.5 }),
    band("mob", block(18, 3, -7, 3.6), 1.5),
    band("mob", block(18, 3, 7, 3.6), 1.5),
  ],
  dipper: () => [
    ...DIPPER.map((spot, k) => band("caster", [spot], k * 2.4, { hp: 0.12 })),
    band("captain", [{ x: 0, z: -8.1 }], 9, { hp: 0.2 }),
    band(
      "mob",
      many(40, (k) => outward(Math.PI * ((k >> 1) / 19), (k % 2) * 1.1)),
      1,
      { each: 0.1 },
    ),
  ],
  locks: () => {
    const doors = ["line", "archers", "mob", "riders", "line", "adept", "mob", "archers"] as const;
    return doors.map((part, k) => {
      const { x, z } = outward(NORTH + (k / 8) * ROUND);
      return band(part, knot(part === "riders" ? 6 : 9, x, z, 0.95));
    });
  },
  chain: () =>
    many(9, (k) => outward(NORTH + (k / 9) * ROUND)).map(({ x, z }, k) =>
      band((["mob", "line", "riders"] as const)[k % 3], knot(k % 3 === 2 ? 6 : 11, x, z, 0.9), k * 2.2),
    ),
  ambush: () => [
    ...many(10, (k) => outward(NORTH + ((k + 0.5) / 10) * ROUND)).map(({ x, z }, k) =>
      band(
        (["line", "mob", "archers", "mob", "riders"] as const)[k % 5],
        knot(k % 5 === 4 ? 6 : 9, x, z, 0.9),
        k % 2 === 0 ? 0 : 5,
      ),
    ),
    band("master", [{ x: 0, z: -7.2 }], 3, { hp: 0.3 }),
  ],
};

/** These come from up the picture: one begins with them, and learns what a front is. */
const PLAIN: ReadonlySet<ArrayId> = new Set(["snake", "dragons", "three"]);

/**
 * Formation `id` as it is drawn up this time: seen in the mirror or not, and once one knows the first three, from
 * any side of the table.
 */
export function layArray(id: ArrayId, rng: Rng): Band[] {
  const mirrored = rng() < 0.5 ? -1 : 1;
  const quarter = Math.floor(rng() * 4);
  const turns = PLAIN.has(id) ? 0 : quarter;
  const turn = ({ x, z }: Spot): Spot => {
    let [a, b] = [x * mirrored, z];
    for (let k = 0; k < turns; k++) [a, b] = [-b, a];
    return { x: a, z: b };
  };
  return LAYS[id](rng).map((b) => ({ ...b, spots: b.spots.map(turn) }));
}

/** How much there is to fear from one of them. */
const FEARED: Readonly<Record<PartId, number>> = {
  mob: 0.6,
  line: 1,
  archers: 1,
  riders: 2,
  adept: 1.3,
  caster: 5,
  giant: 8,
  captain: 14,
  master: 18,
};

/** So many directions they may come from. */
const SIDES = 8;

/** Where they come from: every side of the table, as long as what stands there is to be feared. */
export function threats(bands: readonly Band[]): Spot[] {
  const sides = Array.from({ length: SIDES }, () => ({ x: 0, z: 0 }));
  for (const { spots, part } of bands)
    for (const { x, z } of spots) {
      const far = Math.hypot(x, z) || 1;
      const side = sides[(Math.round((Math.atan2(z, x) / (Math.PI * 2)) * SIDES) + SIDES) % SIDES];
      side.x += (x / far) * FEARED[part];
      side.z += (z / far) * FEARED[part];
    }
  return sides.filter(({ x, z }) => x !== 0 || z !== 0);
}
