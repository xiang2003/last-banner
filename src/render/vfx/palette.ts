/** The colours of one kind of magic, dark to bright (as they appear on screen). */
export interface Tone {
  deep: number;
  base: number;
  bright: number;
  hot: number;
}

/**
 * The elements our side fights with. None is deep red: that colour is the enemy's
 * (docs/DECISIONS.md, 22), so whose effect it is reads at a glance.
 */
export const TONES = {
  steel: { deep: 0x34508c, base: 0x6f9cf0, bright: 0xcfe2ff, hot: 0xffffff },
  fire: { deep: 0x9a3410, base: 0xff6a1a, bright: 0xffb43c, hot: 0xfff2b4 },
  storm: { deep: 0x2446c8, base: 0x4e9cff, bright: 0xa4e0ff, hot: 0xffffff },
  frost: { deep: 0x2c6cb4, base: 0x62c4f8, bright: 0xbceeff, hot: 0xffffff },
  arcane: { deep: 0x4c1ca4, base: 0x9a48f0, bright: 0xd49cff, hot: 0xfdeeff },
  shadow: { deep: 0x1c083c, base: 0x6426c4, bright: 0xa464ff, hot: 0xeed4ff },
  holy: { deep: 0xa06c10, base: 0xf5b62c, bright: 0xffe48a, hot: 0xffffff },
  wind: { deep: 0x1c7e60, base: 0x40d49c, bright: 0xa4ffd6, hot: 0xffffff },
  earth: { deep: 0x5e3c1a, base: 0xcc8c3a, bright: 0xffc85a, hot: 0xfff0c0 },
  venom: { deep: 0x1e5c14, base: 0x58b82a, bright: 0xa6f05c, hot: 0xf0ffc0 },
  blood: { deep: 0x94305c, base: 0xff6688, bright: 0xffb4c0, hot: 0xfff0ea },
  heal: { deep: 0x1c7e4c, base: 0x46dc86, bright: 0xb0ffc4, hot: 0xffffff },
  // Evolved forms that leave their weapon's colour for their own icon's:
  // 瘟疫, 腐蝕 and 毒沼 (poison), 超載 (lightning), 分裂飛彈 (arcane), 流星步 (fire).
  plague: { deep: 0x5a5a10, base: 0xb4b82c, bright: 0xe4ec60, hot: 0xffffcc },
  acid: { deep: 0x0e6a5c, base: 0x26c0a4, bright: 0x84f4d4, hot: 0xe6fff8 },
  murk: { deep: 0x44225e, base: 0x8c4abc, bright: 0xcc92f4, hot: 0xf6e6ff },
  surge: { deep: 0x7c1c98, base: 0xe452f4, bright: 0xffacff, hot: 0xffffff },
  rose: { deep: 0x94206c, base: 0xf04cc4, bright: 0xffa8e6, hot: 0xfff0fa },
  comet: { deep: 0x1c3ca4, base: 0x4a7ef8, bright: 0x9ccaff, hot: 0xffffff },
} as const satisfies Record<string, Tone>;

export type Element = keyof typeof TONES;

const mixHex = (a: number, b: number, k: number): number => {
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const ca = (a >> shift) & 255;
    const cb = (b >> shift) & 255;
    out |= Math.round(ca + (cb - ca) * k) << shift;
  }
  return out;
};

const made = new Map<number, Tone>();

/** A tone round any single colour, for effects that are given only that (soldiers', enemies'). */
export function toneOf(color: number): Tone {
  let tone = made.get(color);
  if (!tone) {
    tone = {
      deep: mixHex(color, 0x000000, 0.55),
      base: color,
      bright: mixHex(color, 0xffffff, 0.4),
      hot: mixHex(color, 0xffffff, 0.85),
    };
    made.set(color, tone);
  }
  return tone;
}
