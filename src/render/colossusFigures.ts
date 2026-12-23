import type { FactionId } from "../content/army";

/**
 * 萬軍化身: the seven giants as tables of blocks, ten units tall and facing −Z. ColossusView draws and
 * moves them.
 */
export const JOINTS = {
  root: [null, 0, 0, 0],
  legR: ["root", 1, 3.6, 0],
  legL: ["root", -1, 3.6, 0],
  body: ["root", 0, 3.6, 0],
  head: ["body", 0, 3.9, 0],
  armR: ["body", 2.3, 3.2, 0],
  armL: ["body", -2.3, 3.2, 0],
  /** What it holds in its right hand points ahead (−Z) while the arm hangs. */
  held: ["armR", 0.2, -3.2, -0.15],
  wingR: ["body", 0.9, 2.6, 1.1],
  wingL: ["body", -0.9, 2.6, 1.1],
  tail: ["body", 0, 0.2, 1],
} as const;

export type Joint = keyof typeof JOINTS;

/** Joint, centre (x, y, z), size (w, h, d), colour, and how much light it gives of its own (1: as painted). */
export type Block = readonly [
  Joint,
  number,
  number,
  number,
  number,
  number,
  number,
  color: number,
  glow?: number,
];

export interface Figure {
  /** The light it is made of: its edges, and what flies about it. */
  light: number;
  /** How far behind its middle the emblem on its back is. */
  back: number;
  blocks: readonly Block[];
}

const LEFT: Partial<Record<Joint, Joint>> = { legR: "legL", armR: "armL", wingR: "wingL" };

/** Each block, and the same on the other side. */
function both(...blocks: Block[]): Block[] {
  return blocks.flatMap((b) => {
    const [joint, x, ...rest] = b;
    return [b, [LEFT[joint] ?? joint, -x, ...rest] as unknown as Block];
  });
}

/** Legs, trunk, arms and head, which they all have: `limb` between the `plate`s, `trim` at belt and shoulders. */
function body(limb: number, plate: number, trim: number, dark: number, eyes: number): Block[] {
  return [
    ...both(
      ["legR", 0, -1.1, 0, 1.3, 2.2, 1.4, limb],
      ["legR", 0, -2.5, -0.1, 1.6, 1.6, 1.7, plate],
      ["legR", 0, -3.3, -0.4, 1.6, 0.6, 2.3, dark],
      ["armR", 0.35, 0.15, 0, 1.8, 1.4, 2, trim],
      ["armR", 0.2, -1.1, 0, 1.1, 1.7, 1.2, limb],
      ["armR", 0.2, -2.3, -0.1, 1.4, 1.3, 1.5, plate],
      ["armR", 0.2, -3.2, -0.15, 1.1, 0.8, 1.2, dark],
      ["head", 0.42, 0.85, -0.88, 0.36, 0.28, 0.12, eyes, 2],
    ),
    ["body", 0, 0.1, 0, 2.8, 1.1, 1.8, dark],
    ["body", 0, 0.65, 0, 2.95, 0.4, 1.95, trim],
    ["body", 0, 1.2, 0, 2.6, 1.2, 1.7, limb],
    ["body", 0, 2.6, 0, 3.8, 2.1, 2.3, plate],
    ["head", 0, 0.8, 0, 1.7, 1.6, 1.7, limb],
  ];
}

const GOLD = 0xf2c84a;
const BONE = 0xe0d0a4;
const BARK = 0x7a5636;
const LAVA = 0xff7a22;

export const FIGURES: Readonly<Record<FactionId, Figure>> = {
  // A crowned knight: sword of light, kite shield, cape.
  kingdom: {
    light: 0xffe49a,
    back: 1.62,
    blocks: [
      ...body(0x7f93b8, 0x3f74d0, GOLD, 0x2a3f70, 0xfff0b0),
      ["head", 0, 1.7, 0, 1.95, 0.4, 1.95, GOLD],
      ...both(
        ["head", 0.8, 2.2, -0.8, 0.35, 0.7, 0.35, GOLD],
        ["head", 0.8, 2.2, 0.8, 0.35, 0.7, 0.35, GOLD],
      ),
      ["head", 0, 2.35, -0.85, 0.4, 1, 0.3, GOLD],
      ["body", 0, 0.9, 1.4, 3.4, 5, 0.3, 0x28489c],
      ["armL", -0.75, -2.2, -0.3, 0.4, 3.3, 2.7, 0x3f74d0],
      ["armL", -1, -2.2, -0.3, 0.2, 2.7, 0.5, GOLD],
      ["armL", -1, -1.8, -0.3, 0.2, 0.5, 2.1, GOLD],
      ["held", 0, 0, 0.3, 0.45, 0.45, 1.7, 0x5a3c22],
      ["held", 0, 0, -0.7, 0.5, 2.4, 0.45, GOLD],
      ["held", 0, 0, -3.9, 0.4, 1.05, 6, 0xfff6d0, 1.5],
    ],
  },
  // An orc of war: tusks, horns, a red crest and a double axe.
  horde: {
    light: 0xffa050,
    back: 1.2,
    blocks: [
      ...body(0x6aa53e, 0x7c4c2c, BONE, 0x3c5a22, 0xff7030),
      ...both(
        ["head", 0.5, 0.2, -0.95, 0.28, 0.65, 0.28, BONE],
        ["head", 1.15, 1.35, 0, 0.8, 0.45, 0.5, BONE],
        ["head", 1.55, 1.95, 0, 0.45, 0.95, 0.45, BONE],
        ["armR", 0.55, 1.05, 0, 0.45, 0.7, 0.45, BONE],
      ),
      ["head", 0, 1.95, 0.15, 0.4, 0.8, 1.9, 0xc8341e],
      ["body", 0, 2.2, -1.2, 0.5, 2.8, 0.15, 0x3c2414],
      ["held", 0, 0, -1.7, 0.4, 0.4, 6.8, 0x5a3c22],
      ["held", 0, 0.95, -4.2, 0.4, 1.4, 1.9, 0x8f9db4],
      ["held", 0, -0.95, -4.2, 0.4, 1.4, 1.9, 0x8f9db4],
      ["held", 0, 1.8, -4.2, 0.3, 0.45, 2.7, 0xffe0c0, 1.4],
      ["held", 0, -1.8, -4.2, 0.3, 0.45, 2.7, 0xffe0c0, 1.4],
    ],
  },
  // A walking furnace: fire in its belly, chimneys, a beard of brass and a great hammer.
  dwarf: {
    light: 0xffb050,
    back: 1.2,
    blocks: [
      ...body(0x6a707e, 0xb8742c, 0xe8b860, 0x3a3d46, 0xffc050),
      ["body", 0, 1.15, -0.8, 1.9, 1.1, 0.4, 0xffa030, 1.8],
      ...both(
        ["body", 0.5, 1.15, -1.05, 0.2, 1.1, 0.15, 0x3a3d46],
        ["body", 1.1, 4.3, 1, 0.75, 2, 0.75, 0x3a3d46],
        ["body", 1.1, 5.4, 1, 0.8, 0.3, 0.8, 0xffa030, 1.8],
      ),
      ["head", 0, -0.1, -0.95, 1.7, 1.5, 0.6, 0xe8d0a0],
      ["head", 0, 1.6, 0, 2.05, 0.6, 2.05, 0xe8b860],
      ["held", 0, 0, -1.5, 0.45, 0.45, 5.6, 0x5a3c22],
      ["held", 0, 0, -4.3, 1.8, 3.2, 1.8, 0x7c8492],
      ["held", 0, 1.35, -4.3, 2, 0.45, 2, 0xe8b860],
      ["held", 0, -1.35, -4.3, 2, 0.45, 2, 0xe8b860],
      ["held", 0, 0, -4.3, 1.95, 0.5, 1.95, 0xffa030, 1.7],
    ],
  },
  // An old tree on two legs: antlers of branches with leaves on them, and a staff that bears a light.
  sylvan: {
    light: 0x9affdc,
    back: 1.2,
    blocks: [
      ...body(BARK, 0x5c8c42, 0x7cb455, 0x4c3420, 0xb0ffe8),
      ...both(
        ["head", 0.75, 2.1, 0, 0.4, 1.5, 0.4, BARK],
        ["head", 1.35, 2.5, 0, 1.1, 0.35, 0.35, BARK],
        ["head", 1.7, 3.2, 0, 1.6, 1.1, 1.5, 0x5fa845],
        ["armR", 0.5, 1.1, 0.2, 1.3, 0.7, 1.4, 0x5fa845],
        ["legR", 0.5, -3.3, 0.5, 0.9, 0.5, 1.6, BARK],
      ),
      ["head", 0, 2.4, 0.35, 1.9, 1.2, 1.7, 0x86c85a],
      ["head", 0, -0.2, -0.85, 1.1, 1.2, 0.5, 0x86c85a],
      ["held", 0, 0, -1.2, 0.5, 0.5, 7.6, BARK],
      ["held", 0, 0.65, -4.6, 0.35, 0.35, 1.7, BARK],
      ["held", 0, -0.65, -4.6, 0.35, 0.35, 1.7, BARK],
      ["held", 0, 0, -5.6, 1.1, 1.1, 1.2, 0x9affe0, 1.8],
    ],
  },
  // Obsidian over lava: horns, wings, a tail, and a trident of fire.
  demon: {
    light: 0xff8a3a,
    back: 1.2,
    blocks: [
      ...body(0x8a2018, 0x3c1a20, 0xb03a1c, 0x2a1014, 0xffe070),
      ...both(
        ["head", 0.95, 1.7, 0, 0.55, 0.9, 0.55, 0x2a1014],
        ["head", 1.3, 2.5, -0.2, 0.42, 1.1, 0.42, LAVA, 1.4],
        ["armR", 0.2, -2.3, -0.9, 0.35, 1.2, 0.12, LAVA, 1.7],
        ["legR", 0, -2.5, -1, 0.35, 1.4, 0.12, LAVA, 1.7],
        ["wingR", 1.7, 1.5, 0.2, 3.2, 0.4, 0.4, 0x2a1014],
        ["wingR", 3.2, 2.3, 0.2, 0.4, 1.9, 0.4, 0x2a1014],
        ["wingR", 1.5, 0.3, 0.3, 2.2, 2.2, 0.16, 0x8a2018],
        ["wingR", 2.9, 0.75, 0.3, 0.9, 1.4, 0.16, 0xb03a1c],
      ),
      ["body", 0, 1.2, -0.9, 0.4, 1.1, 0.12, LAVA, 1.7],
      ["tail", 0, -0.6, 1, 0.6, 0.6, 2.4, 0x8a2018],
      ["tail", 0, -0.9, 2.6, 0.9, 0.35, 1, LAVA, 1.4],
      ["held", 0, 0, -1.6, 0.4, 0.4, 6.4, 0x2a1014],
      ["held", 0, 0, -4.6, 0.45, 2.3, 0.45, 0x2a1014],
      ["held", 0, 0, -5.7, 0.42, 0.45, 2, LAVA, 1.8],
      ["held", 0, 0.95, -5.3, 0.38, 0.4, 1.6, LAVA, 1.8],
      ["held", 0, -0.95, -5.3, 0.38, 0.4, 1.6, LAVA, 1.8],
    ],
  },
  // A sun lizard: snout, crest and tail, the sun's disc on its back, a club set with stones.
  lizard: {
    light: 0xffe070,
    back: 1.95,
    blocks: [
      ...body(0x5cae44, 0x2f8a68, GOLD, 0x2e5228, 0xfff0a0),
      ["head", 0, 0.55, -1.45, 1.35, 0.8, 1.4, 0x5cae44],
      ["head", 0, 0.02, -1.3, 1.15, 0.35, 1.2, 0x2e5228],
      ["head", 0, 1.95, 0.3, 0.35, 1, 2.1, 0xf07030],
      ["body", 0, 2.6, 1.6, 3.3, 3.3, 0.3, GOLD],
      ["body", 0, 4.7, 1.6, 0.6, 0.9, 0.3, 0xffe890, 1.5],
      ...both(
        ["body", 1.75, 4.3, 1.6, 0.7, 0.7, 0.3, 0xffe890, 1.5],
        ["body", 2.2, 2.6, 1.6, 0.9, 0.6, 0.3, 0xffe890, 1.5],
      ),
      ["tail", 0, -0.5, 1, 1.3, 1.2, 2, 0x5cae44],
      ["tail", 0, -1, 2.7, 0.9, 0.9, 1.8, 0x2f8a68],
      ["tail", 0, -1.4, 4.2, 0.5, 0.5, 1.6, 0x5cae44],
      ["held", 0, 0, -0.6, 0.45, 0.45, 2.8, 0x5a3c22],
      ["held", 0, 0, -3.7, 0.45, 1.3, 3.8, 0x9a6a3a],
      ...([-2.5, -3.7, -4.9] as const).flatMap((z): Block[] => [
        ["held", 0, 0.9, z, 0.35, 0.6, 0.75, 0x8affd0, 1.4],
        ["held", 0, -0.9, z, 0.35, 0.6, 0.75, 0x8affd0, 1.4],
      ]),
    ],
  },
  // A saint in white and gold: wide wings, a halo, a spear of light.
  heaven: {
    light: 0xc8ecff,
    back: 1.2,
    blocks: [
      ...body(0xf2ecd8, 0xe8c868, 0xfff8e4, 0xc4ae7c, 0x9ce0ff),
      ["body", 0, -1, 0, 3, 2.3, 2.1, 0xf2ecd8],
      ["body", 0, -1, -1.1, 0.7, 2.3, 0.15, 0xe8c868],
      ["head", 0, 2.7, -1, 2.4, 0.28, 0.32, 0xffe890, 1.6],
      ["head", 0, 2.7, 1.1, 2.4, 0.28, 0.32, 0xffe890, 1.6],
      ...both(
        ["head", 1.1, 2.7, 0.05, 0.32, 0.28, 2, 0xffe890, 1.6],
        ["wingR", 1, 1.3, 0.2, 1.3, 1.4, 0.36, 0xffffff],
        ["wingR", 2.2, 1.7, 0.25, 1.3, 2.8, 0.32, 0xf4fbff],
        ["wingR", 3.3, 2, 0.3, 1.1, 3.6, 0.28, 0xdaf1ff],
        ["wingR", 4.2, 2.5, 0.35, 0.8, 3.4, 0.24, 0xb4e2ff, 1.3],
      ),
      ["held", 0, 0, -1.4, 0.36, 0.36, 7.6, 0xe8c868],
      ["held", 0, 0, -4.7, 0.4, 2, 0.4, 0xe8c868],
      ["held", 0, 0, -5.9, 0.45, 0.95, 1.9, 0xe4f6ff, 1.6],
      ["held", 0, 0, -7.1, 0.35, 0.45, 0.9, 0xffffff, 1.8],
    ],
  },
};

/** The most blocks any of them has. */
export const MAX_BLOCKS = Math.max(...Object.values(FIGURES).map((f) => f.blocks.length));
