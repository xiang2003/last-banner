/**
 * What 霜嶺雪原 does that no other battlefield does: braziers to light, blizzards that bite whoever is not
 * near one, and frozen lakes. The rules are in game/frost, the looks in render/FrostView.
 */
export interface FiresDef {
  /** One of these squares (m) has a brazier in it, this share of the time. */
  cell: number;
  density: number;
  /** Stand this near (m) for so long (s) and it catches… */
  reach: number;
  kindle: number;
  /** …burns (s), then lies in ashes (s) before it can be lit again: one fire is no place to stay. */
  burns: number;
  ashes: number;
  /** Its warm circle (m): soldiers in it attack this many times as fast, and the crowd hesitates. */
  warm: number;
  haste: number;
}

export interface BlizzardDef {
  /** When the first one comes, and how long after one the next (s). */
  first: number;
  every: readonly [number, number];
  /** The wind gives it away so long before; it lasts so long (s). */
  warns: number;
  lasts: number;
  /** From gust to gust (s). */
  gust: number;
  /** What is left of the hero's speed in the cold. */
  slow: number;
  /** Share of max HP a gust takes off the hero and the soldiers, never below `floor` of it. */
  bite: number;
  floor: number;
  /** The same for the crowd, and how long a gust holds it back (s). */
  crowdBite: number;
  crowdFloor: number;
  falter: number;
}

/** A frozen lake: its middle and its radius (m), and how its shore is turned (radians). */
export type Lake = readonly [x: number, z: number, r: number, turn: number];

export interface IceDef {
  cell: number;
  density: number;
  /** Radius (m), from the smallest lake to the largest. */
  radius: readonly [number, number];
  /** One that is always there: a giant lies frozen in it. */
  giant: Lake;
  /** Seconds the hero's feet take to follow the stick, and to stop once it is let go. */
  grip: number;
  glide: number;
  /** Whoever of the crowd is shoved at least this fast (m/s) slips so far (m) and lies so long (s). */
  slip: { from: number; slide: number; air: number; daze: number };
}

export interface FrostDef {
  fires: FiresDef;
  blizzard: BlizzardDef;
  ice: IceDef;
}

export const FROST_FIELD: FrostDef = {
  fires: { cell: 17, density: 0.62, reach: 1.9, kindle: 1.5, burns: 40, ashes: 30, warm: 5, haste: 1.25 },
  blizzard: {
    first: 52,
    every: [44, 62],
    warns: 4,
    lasts: 12,
    gust: 1.25,
    slow: 0.8,
    bite: 0.012,
    floor: 0.35,
    crowdBite: 0.02,
    crowdFloor: 0.3,
    falter: 0.6,
  },
  ice: {
    cell: 17,
    density: 0.8,
    radius: [3.4, 6.2],
    // In sight as soon as one goes west from the start; its long way runs down the picture, as he lies.
    giant: [-16.5, -2.5, 6.4, 4.712],
    grip: 0.32,
    glide: 0.55,
    slip: { from: 6, slide: 2.4, air: 0.4, daze: 1.1 },
  },
};
