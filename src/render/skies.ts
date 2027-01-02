import { FOREST_SKY } from "../content/lands/forest/land";
import { FROST_SKY } from "../content/lands/frost/land";
import type { StageId } from "../content/stages";
import type { Motes } from "./motes";

/** The light at one moment of a run. */
export interface Light {
  sky: number;
  /** What comes from above, what the ground throws back, the sun's or the moon's own, and how strong it all is. */
  above: number;
  below: number;
  sun: number;
  bright: number;
  /** Where the sun or the moon stands (right, up, towards the camera), and how dark its shadows are (0–1). */
  stands: readonly [number, number, number];
  shade: number;
  /** How much darker it is away from the hero, and under a cloud's shadow (0–1). */
  dark: number;
  clouds: number;
}

export interface Hour extends Light {
  /** 0: the run begins; 1: the stage's master comes. */
  at: number;
}

export interface Weather {
  /** From when to when, in the same measure as the hours. */
  from: number;
  to: number;
  motes: Motes;
  /** It falls hard enough to splash. */
  wet?: boolean;
}

export interface StageSky {
  hours: readonly Hour[];
  /** Once the stage's master has fallen. */
  dawn: Light;
  weather: readonly Weather[];
}

/** Every battlefield has a sky of its own, and so has the camp on the night they come (夜襲營地). */
export type SkyId = StageId | "camp";

const EVENING = [-9, 6.5, 4] as const;
const MOON = [3, 10, 5] as const;
const MORNING = [9, 6.5, 4] as const;
const OVERCAST = [-2, 11, 5] as const;

const RAIN: Motes = { color: 0xa8c0e0, size: 2, share: 1, rise: -15, drift: -2.6, streak: 7, cover: 0.4 };
const SNOW: Motes = { color: 0xf0f6ff, size: 2, share: 0.8, rise: -1.1, drift: 0.5, sway: 0.5 };
const ASH: Motes = { color: 0xb0a4a0, size: 2, share: 0.45, rise: -0.9, drift: 0.5, sway: 0.4, cover: 0.6 };
const EMBERS: Motes = { color: 0xffa040, size: 2, share: 0.3, rise: 1.7, drift: 0.5, sway: 0.3 };
const SPARKS: Motes = { color: 0xffb050, size: 2, share: 0.2, rise: 0.8, drift: 2.4, sway: 0.2 };
const FIREFLIES: Motes = {
  color: 0xd8ff80,
  size: 2,
  share: 0.24,
  rise: 0.05,
  drift: 0.1,
  sway: 0.9,
  blinks: true,
};
const FEATHERS: Motes = { color: 0xffffff, size: 2, share: 0.12, rise: -0.5, drift: 0.3, sway: 0.9 };
const STARS: Motes = { color: 0xfff0b0, size: 2, share: 0.4, rise: 0.12, drift: 0, sway: 0.1, blinks: true };

/**
 * A run goes from one evening into the night, and the morning comes when the stage's master falls. No light is
 * crimson: that is the colour of what must be dodged.
 */
export const SKIES: Record<SkyId, StageSky> = {
  graveyard: {
    hours: [
      {
        at: 0,
        sky: 0x2a1a20,
        above: 0xd8b4d0,
        below: 0x3a2430,
        sun: 0xffb070,
        bright: 1.25,
        stands: EVENING,
        shade: 0.38,
        dark: 0,
        clouds: 0,
      },
      {
        at: 0.3,
        sky: 0x151426,
        above: 0xa6a4f4,
        below: 0x201c34,
        sun: 0xc8ccff,
        bright: 0.95,
        stands: [-4, 10, 5],
        shade: 0.32,
        dark: 0.14,
        clouds: 0,
      },
      {
        at: 0.56,
        sky: 0x10121e,
        above: 0x98a8dc,
        below: 0x1a2030,
        sun: 0xb4c4ec,
        bright: 0.92,
        stands: OVERCAST,
        shade: 0.14,
        dark: 0.22,
        clouds: 0,
      },
      {
        at: 0.84,
        sky: 0x141c2a,
        above: 0xb4d4f8,
        below: 0x22303e,
        sun: 0xdcecff,
        bright: 0.98,
        stands: MOON,
        shade: 0.32,
        dark: 0.18,
        clouds: 0,
      },
    ],
    dawn: {
      sky: 0x4a3448,
      above: 0xffd8d4,
      below: 0x4a3440,
      sun: 0xffd890,
      bright: 1.12,
      stands: MORNING,
      shade: 0.36,
      dark: 0,
      clouds: 0,
    },
    weather: [
      { from: 0.42, to: 0.68, motes: RAIN, wet: true },
      { from: 0.76, to: 1.3, motes: SNOW },
    ],
  },
  abyss: {
    hours: [
      {
        at: 0,
        sky: 0x1a0d0c,
        above: 0xffb08a,
        below: 0x2a1210,
        sun: 0xffb070,
        bright: 1,
        stands: [-6, 9, 6],
        shade: 0.34,
        dark: 0,
        clouds: 0,
      },
      {
        at: 0.35,
        sky: 0x1c1614,
        above: 0xd8b4a4,
        below: 0x2c1c1a,
        sun: 0xe8b496,
        bright: 0.98,
        stands: OVERCAST,
        shade: 0.16,
        dark: 0.14,
        clouds: 0,
      },
      {
        at: 0.72,
        sky: 0x200a06,
        above: 0xd89470,
        below: 0x8a3c14,
        sun: 0xffa860,
        bright: 1.1,
        stands: [7, 7.5, 5],
        shade: 0.4,
        dark: 0.14,
        clouds: 0,
      },
    ],
    dawn: {
      sky: 0x3a2420,
      above: 0xffd0b4,
      below: 0x3a2018,
      sun: 0xffe0b0,
      bright: 1.05,
      stands: MORNING,
      shade: 0.34,
      dark: 0,
      clouds: 0,
    },
    weather: [
      { from: 0.2, to: 0.58, motes: ASH },
      { from: 0.62, to: 1.3, motes: EMBERS },
    ],
  },
  swamp: {
    hours: [
      {
        at: 0,
        sky: 0x0f1a14,
        above: 0xc4e4b4,
        below: 0x16221a,
        sun: 0xf4eca8,
        bright: 1.05,
        stands: [-8, 7.5, 5],
        shade: 0.32,
        dark: 0,
        clouds: 0,
      },
      {
        at: 0.35,
        sky: 0x0c1614,
        above: 0x98bcb4,
        below: 0x14221e,
        sun: 0xc0d8cc,
        bright: 0.94,
        stands: OVERCAST,
        shade: 0.12,
        dark: 0.2,
        clouds: 0,
      },
      {
        at: 0.7,
        sky: 0x0a1418,
        above: 0x98bcd8,
        below: 0x122024,
        sun: 0xbce0e8,
        bright: 0.95,
        stands: MOON,
        shade: 0.3,
        dark: 0.22,
        clouds: 0,
      },
    ],
    dawn: {
      sky: 0x2c3a2a,
      above: 0xe8f0c0,
      below: 0x2a3a24,
      sun: 0xfff0b0,
      bright: 1.1,
      stands: MORNING,
      shade: 0.34,
      dark: 0,
      clouds: 0,
    },
    weather: [
      { from: 0.22, to: 0.56, motes: RAIN, wet: true },
      { from: 0.6, to: 1.3, motes: FIREFLIES },
    ],
  },
  heaven: {
    hours: [
      {
        at: 0,
        sky: 0x1a1c2a,
        above: 0xfff0d0,
        below: 0x2a2c3a,
        sun: 0xfff4d8,
        bright: 0.98,
        stands: [-3, 12, 4],
        shade: 0.32,
        dark: 0,
        clouds: 0.26,
      },
      {
        at: 0.4,
        sky: 0x3a2440,
        above: 0xffc8d0,
        below: 0x40283c,
        sun: 0xffbc90,
        bright: 1.2,
        stands: EVENING,
        shade: 0.38,
        dark: 0,
        clouds: 0.2,
      },
      {
        at: 0.72,
        sky: 0x10122c,
        above: 0xb0b8ff,
        below: 0x1c2040,
        sun: 0xd8e0ff,
        bright: 0.97,
        stands: MOON,
        shade: 0.34,
        dark: 0.18,
        clouds: 0,
      },
    ],
    dawn: {
      sky: 0x5a4a58,
      above: 0xfff0e4,
      below: 0x4a3c48,
      sun: 0xffe8b0,
      bright: 1.25,
      stands: MORNING,
      shade: 0.34,
      dark: 0,
      clouds: 0.14,
    },
    weather: [
      { from: -0.1, to: 0.5, motes: FEATHERS },
      { from: 0.6, to: 1.3, motes: STARS },
    ],
  },
  citadel: {
    hours: [
      {
        at: 0,
        sky: 0x171b22,
        above: 0xc4d2e6,
        below: 0x20242c,
        sun: 0xffd8b0,
        bright: 1,
        stands: [-5, 10, 5],
        shade: 0.3,
        dark: 0,
        clouds: 0.3,
      },
      {
        at: 0.35,
        sky: 0x2e1a1c,
        above: 0xf0bcb0,
        below: 0x34222a,
        sun: 0xffa868,
        bright: 1.2,
        stands: EVENING,
        shade: 0.4,
        dark: 0,
        clouds: 0.14,
      },
      {
        at: 0.72,
        sky: 0x10121e,
        above: 0xa0b0dc,
        below: 0x3a241c,
        sun: 0xbccaf4,
        bright: 0.94,
        stands: MOON,
        shade: 0.26,
        dark: 0.22,
        clouds: 0,
      },
    ],
    dawn: {
      sky: 0x5a3c30,
      above: 0xffe0c4,
      below: 0x4a342c,
      sun: 0xffd890,
      bright: 1.12,
      stands: MORNING,
      shade: 0.36,
      dark: 0,
      clouds: 0,
    },
    weather: [
      { from: 0.24, to: 0.66, motes: SPARKS },
      { from: 0.76, to: 1.3, motes: RAIN, wet: true },
    ],
  },
  forest: FOREST_SKY,
  frost: FROST_SKY,
  camp: {
    hours: [
      {
        at: 0,
        sky: 0x1e1524,
        above: 0xc0a8d4,
        below: 0x5a4438,
        sun: 0xffb478,
        bright: 1.05,
        stands: EVENING,
        shade: 0.34,
        dark: 0,
        clouds: 0,
      },
      {
        at: 0.22,
        sky: 0x100e1c,
        above: 0x9a94c8,
        below: 0x5a4436,
        sun: 0xffcc98,
        bright: 1,
        stands: [-4, 10, 5],
        shade: 0.3,
        dark: 0.12,
        clouds: 0,
      },
      {
        at: 0.62,
        sky: 0x0d0e1e,
        above: 0x8c98d4,
        below: 0x483c40,
        sun: 0xd4d4f0,
        bright: 1,
        stands: MOON,
        shade: 0.34,
        dark: 0.18,
        clouds: 0.18,
      },
      {
        at: 0.86,
        sky: 0x191628,
        above: 0xa0a0d8,
        below: 0x50404a,
        sun: 0xe0d0d8,
        bright: 1,
        stands: MOON,
        shade: 0.3,
        dark: 0.14,
        clouds: 0.1,
      },
    ],
    dawn: {
      sky: 0x4c3a48,
      above: 0xffdccc,
      below: 0x5a4438,
      sun: 0xffd890,
      bright: 1.12,
      stands: MORNING,
      shade: 0.36,
      dark: 0,
      clouds: 0,
    },
    weather: [
      { from: 0.02, to: 0.36, motes: FIREFLIES },
      { from: 0.56, to: 1.3, motes: EMBERS },
    ],
  },
};

/** Endless runs go round: the morning after the first master, and evening again at `DAY`. */
export const DAY = 1.6;
export const MORNING_AT = 1.25;
/** Weather comes and goes within this share of the way to the master. */
const TURNS = 0.06;

/** Where in the day a run stands. A run that ends with its master stays in the night until then. */
export function hourOf(elapsed: number, bossAt: number, endless: boolean): number {
  const at = elapsed / bossAt;
  return endless ? at % DAY : Math.min(at, 1);
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixColor = (a: number, b: number, k: number): number => {
  let out = 0;
  for (const shift of [16, 8, 0]) out |= Math.round(mix((a >> shift) & 255, (b >> shift) & 255, k)) << shift;
  return out;
};

/** The light `k` (0–1) of the way from `a` to `b`. */
export function between(a: Light, b: Light, k: number): Light {
  return {
    sky: mixColor(a.sky, b.sky, k),
    above: mixColor(a.above, b.above, k),
    below: mixColor(a.below, b.below, k),
    sun: mixColor(a.sun, b.sun, k),
    bright: mix(a.bright, b.bright, k),
    stands: [
      mix(a.stands[0], b.stands[0], k),
      mix(a.stands[1], b.stands[1], k),
      mix(a.stands[2], b.stands[2], k),
    ],
    shade: mix(a.shade, b.shade, k),
    dark: mix(a.dark, b.dark, k),
    clouds: mix(a.clouds, b.clouds, k),
  };
}

/** The light of a stage at an hour (`hourOf`). */
export function lightAt(stage: SkyId, hour: number): Light {
  const { hours, dawn } = SKIES[stage];
  let before: Hour = hours[0];
  for (const next of [...hours, { ...dawn, at: MORNING_AT }, { ...hours[0], at: DAY }]) {
    if (hour < next.at) return between(before, next, (hour - before.at) / (next.at - before.at));
    before = next;
  }
  return before;
}

/** What is in the air at an hour, and how much of it (0–1). */
export function weatherAt(stage: SkyId, hour: number): { weather: Weather; share: number } | null {
  for (const weather of SKIES[stage].weather) {
    const share = Math.min(1, (hour - weather.from) / TURNS, (weather.to - hour) / TURNS);
    if (share > 0) return { weather, share };
  }
  return null;
}
