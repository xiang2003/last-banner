import type { HeroId } from "../../content/heroes";
import type { CueName } from "../cues";

/** How one of the heroes round the fire fights in a night raid. */
export interface GuardWay {
  /** They strike from this far (m), this often (s), for so many lives of a common enemy. */
  reach: number;
  beat: number;
  hit: number;
  /** What they are known for: how it looks, how they move, how wide and how hard it strikes, and how often (s). */
  art: CueName;
  clip: string;
  /** For looks that ask for a value of their own. */
  value?: number;
  wide: number;
  lives: number;
  every: number;
  /** What else comes of it: they stand still or are slowed for so long (s), or are thrown back (m/s). */
  root?: number;
  chill?: number;
  shove?: number;
  /** …a place nearby is mended by this share, and ours are healed by this one. */
  mends?: number;
  heals?: number;
}

const near = { reach: 1.5, beat: 0.75, hit: 0.62 } as const;
const far = { reach: 6, beat: 0.95, hit: 0.55 } as const;

export const GUARD_WAYS: Readonly<Record<HeroId, GuardWay>> = {
  commander: {
    ...near,
    art: "aftershock",
    clip: "Command",
    wide: 2.6,
    lives: 1.3,
    every: 9,
    shove: 4,
    mends: 0.05,
  },
  paladin: { ...near, art: "hammerFall", clip: "Cast1", wide: 2.5, lives: 1.6, every: 9, mends: 0.12 },
  blademaster: { ...near, hit: 0.75, art: "bladeStorm", clip: "Whirl", wide: 2.6, lives: 1.7, every: 8 },
  thane: { ...near, art: "thunderGod", clip: "Command", wide: 2.9, lives: 1.4, every: 9, root: 1.4 },
  banner: { ...near, art: "holyCross", clip: "Rally", wide: 2.8, lives: 1.2, every: 9, heals: 0.12 },
  lich: { ...far, art: "frostNova", clip: "Cast2", wide: 3, lives: 1.1, every: 9, chill: 3.5 },
  gambler: { ...far, art: "colossalDie", clip: "Attack3", wide: 2.5, lives: 1.7, every: 10 },
  dancer: { ...near, hit: 0.7, art: "roundDance", clip: "Whirl", wide: 2.7, lives: 1.5, every: 8 },
  sapper: { ...far, art: "kegBlast", clip: "Bomb", wide: 2.8, lives: 1.9, every: 10, shove: 5 },
  harpist: { ...far, art: "harpChord", clip: "Play", wide: 3.6, lives: 1, every: 9, shove: 6 },
};
