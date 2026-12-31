import type { PixelArt } from "./icons";
import type { WeaponId } from "./upgrades";

/**
 * 五音: what the harpist makes of her weapons (game/heroes/harpist.ts). Each of them is a string of her harp and
 * sounds when it goes off; once all of them have sounded they make a chord, whose rings roll out over the
 * field. Metres and seconds; damage is in shares of a common enemy's HP now.
 */
export const HARP = {
  /** A string whose weapon has not gone off for so long sounds by itself… */
  hum: 2.6,
  /** …and from one chord to the next it takes at least this. */
  rest: 1,
  /** How far the rings go, and how much farther with every string after the first. */
  reach: 3.4,
  reachPerString: 0.5,
  /** How fast they go (m/s), and how long after the one before each sets out. */
  speed: 11,
  apart: 0.07,
  /**
   * What a string adds to the blow, and every level of its weapon beyond the first this share of that. (Three
   * strings just fell a common enemy close to her.)
   */
  damage: 0.21,
  perWeaponLevel: 0.15,
  /** Whoever is this near her is hit so many times as hard, and whoever is at the rim so many times. */
  near: 2.4,
  close: 1.6,
  far: 0.8,
  /** Elites and bosses take so many times as much. */
  big: 1.2,
  /** 小和, of so many strings: it blows enemy shots away, and the soldiers attack so much faster for a while. */
  minor: { strings: 3, haste: 1.2, seconds: 2.5 },
  /** 大和: the rings come back from the rim and do this share once more, and mend this share of a soldier's HP. */
  major: { strings: 5, back: 0.6, mend: 0.04 },
} as const;

/** The voice of a string: what its ring does beside the blow. */
export type HarpVoice = "blade" | "fire" | "frost" | "thunder" | "light" | "venom" | "rock" | "fate";

export const STRING_VOICES: Record<WeaponId, HarpVoice> = {
  whirl: "blade",
  gale: "blade",
  axe: "blade",
  lance: "blade",
  brush: "blade",
  fireball: "fire",
  trail: "fire",
  fireworks: "fire",
  frost: "frost",
  chain: "thunder",
  arcane: "thunder",
  holy: "light",
  poison: "venom",
  quake: "rock",
  shield: "rock",
  dice: "fate",
};

/** What a voice brings into the chord; a chord has what the best of its strings brings. */
export interface VoiceDef {
  /** How the pause menu puts it, and how when the chord lulls (安魂曲) or rouses (行軍曲) instead of striking. */
  text: string;
  lull?: string;
  rouse?: string;
  /** Its own share of the blow (default 1). */
  damage?: number;
  /** Metres it carries the rings farther. */
  wider?: number;
  /** Seconds of slowness, of standing still (the crowd only), and of being hurt more by everything. */
  chill?: number;
  daze?: number;
  expose?: number;
  /** How hard it throws the crowd back (m/s). */
  shove?: number;
  /** HP the hero gets back. */
  heal?: number;
}

export const VOICES: Record<HarpVoice, VoiceDef> = {
  blade: { text: "更痛", lull: "睡得更久", rouse: "出手更重", damage: 1.5 },
  fire: { text: "傳得更遠", damage: 1.1, wider: 0.9 },
  frost: { text: "減速", chill: 1.6 },
  thunder: { text: "定身", daze: 0.35 },
  light: { text: "治療自己", heal: 1.5 },
  venom: { text: "破綻", expose: 1.6 },
  rock: { text: "震退", shove: 4.5 },
  // (Every chord another one's.)
  fate: { text: "每次不同" },
};

/** The voices 命運骰子's string picks from. */
export const FATED: readonly HarpVoice[] = ["blade", "fire", "frost", "thunder", "light", "venom", "rock"];

/** How far the rings of a chord of `n` strings go (m), before what widens it. */
export function chordReach(n: number): number {
  return HARP.reach + HARP.reachPerString * (n - 1);
}

/** How hard it hits whoever is `d` metres from her, when the rings go `reach`. */
export function nearness(d: number, reach: number): number {
  if (d <= HARP.near) return HARP.close;
  const f = Math.min(1, (d - HARP.near) / Math.max(0.1, reach - HARP.near));
  return HARP.close + (HARP.far - HARP.close) * f;
}

/** Said once a run each: at the first chord, and when a chord has become a bigger one. */
export const HARP_HINT = "每根弦都響過就成和弦，離你越近越痛";
export const HARP_NEWS: Partial<Record<number, string>> = {
  [HARP.minor.strings]: "小和！琴音吹散敵箭，士兵越打越快",
  [HARP.major.strings]: "大和！琴音盪到盡頭還會再盪回來",
};

/** What a chord of so many strings does beside the blow, as the pause menu puts it. */
export const CHORD_GRADES: readonly { strings: number; text: string; lull?: string; rouse?: string }[] = [
  {
    strings: HARP.minor.strings,
    text: `吹散敵箭，士兵攻速 +${Math.round((HARP.minor.haste - 1) * 100)}%`,
  },
  {
    strings: HARP.major.strings,
    text: `盪回來再打一次，士兵回復 ${Math.round(HARP.major.mend * 100)}% 生命`,
    lull: `盪回來再催眠一次，士兵回復 ${Math.round(HARP.major.mend * 100)}% 生命`,
    rouse: `盪回來再出手一次，士兵回復 ${Math.round(HARP.major.mend * 100)}% 生命`,
  },
];

export const HARP_ICON: PixelArt = {
  rows: [
    ".kk.....kkk.",
    "kggkkkkkgggk",
    "kggggggggkgk",
    "kgkskskskggk",
    "kgkskskskgk.",
    "kgkskskkgdk.",
    "kgkskskgdk..",
    "kgkskkgdk...",
    "kgkskgdk....",
    "kgkkgdk.....",
    "kggggk......",
    ".kkkk.......",
  ],
  palette: { k: 0x241a10, g: 0xf0b848, d: 0xb87a28, s: 0xbdf8dc },
};
