import { EVOLUTIONS } from "../content/evolutions";
import type { CueName, Cues } from "../game/cues";
import type { Effects } from "./Effects";
import { HOSTILE_FX } from "./teamColor";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf, type Tone } from "./vfx/palette";
import { SPARK, sparkLook, type SparkLook } from "./vfx/Sparks";
import { DICE_SPECTACLES } from "./diceSpectacles";
import { FUSION_SPECTACLES } from "./fusionSpectacles";
import { OMEN_SPECTACLES } from "./omenSpectacles";
import { ARENA_SPECTACLES } from "./arenaSpectacles";
import { TALE_SPECTACLES } from "./taleSpectacles";
import { THRONE_SPECTACLES } from "./throneSpectacles";
import { MARCH_SPECTACLES } from "./marchSpectacles";
import { PLOY_SPECTACLES } from "./ploySpectacles";
import { RAID_SPECTACLES } from "./raidSpectacles";
import { SAND_SPECTACLES } from "./sandSpectacles";
import { RIFT_SPECTACLES } from "./riftSpectacles";
import { LEGACY_SPECTACLES } from "./legacySpectacles";
import { BLACK_SPECTACLES } from "./blackSpectacles";
import { RIVAL_SPECTACLES } from "./rivalSpectacles";
import { COLOSSUS_SPECTACLES } from "./colossusSpectacles";
import { FOREST_SPECTACLES } from "./forest/forestSpectacles";
import { GENERAL_SPECTACLES } from "./generalSpectacles";
import { FOREST_BOSS_SPECTACLES } from "./forestBossSpectacles";
import { RISEN_SPECTACLES } from "./risenSpectacles";
import { DANCER_SPECTACLES } from "./dancerSpectacles";
import { SCHOOL_SPECTACLES } from "./schoolSpectacles";
import { HARPIST_SPECTACLES } from "./harpistSpectacles";
import { BRUSH_SPECTACLES } from "./brushSpectacles";
import { FIREWORK_SPECTACLES } from "./fireworkSpectacles";
import { WAY_SPECTACLES } from "./waySpectacles";
import { FROST_BOSS_SPECTACLES } from "./frostBossSpectacles";
import { KEG_SPECTACLES } from "./kegSpectacles";
import { TURN_SPECTACLES } from "./turnSpectacles";
import { MOUNT_SPECTACLES } from "./mountSpectacles";
import { FOREST_CROWD_SPECTACLES } from "./forestCrowdSpectacles";
import { FROST_CROWD_SPECTACLES } from "./frostCrowdSpectacles";
import { FROST_LAND_SPECTACLES } from "./frost/frostSpectacles";

/**
 * What the skills look like on the field: for every cue, a small composition of marks, sparks,
 * lightning, blades of light and crystals (Effects). Pixel effects, sounds and shake for the same
 * cues are listed in src/feel/responses.ts; both answer to the same announcement.
 *
 * Rules of the look (docs/DECISIONS.md, 69): what a skill hits is drawn at its real size; the rarer
 * the moment, the more of these layers it gets; and nothing here is deep red, which is the enemy's.
 */
type Play = (fx: Effects, x: number, z: number, size: number, value: number) => void;

export interface Spectacle {
  play: Play;
  /** Minimum seconds between two of these. */
  every?: number;
  /** At most this many within MOMENT: a crowd struck at once shows this many of its hits. */
  most?: number;
}

/** What happens this close together (seconds) counts as one moment. */
const MOMENT = 0.1;

/** War drums: amber, between the fire's orange and the light's gold. */
const DRUM = toneOf(0xff9a3c);
/** The enemy's own red: only for what enemies do. */
const HOSTILE = toneOf(HOSTILE_FX);

const TAU = Math.PI * 2;
const { cos, sin, min, max, random } = Math;

// What is thrown about. Made once; an effect only picks from them.

const LOOK = {
  steelSpark: sparkLook({
    shape: SPARK.streak,
    color: 0xffffff,
    endColor: 0x8aa4d8,
    life: 0.32,
    size: 0.11,
    endSize: 0.04,
    gravity: 10,
    drag: 2,
  }),
  goldSpark: sparkLook({
    shape: SPARK.streak,
    color: 0xfff4c0,
    endColor: 0xf5a62c,
    life: 0.4,
    size: 0.12,
    endSize: 0.05,
    gravity: 9,
    drag: 2,
  }),
  dust: sparkLook({
    shape: SPARK.puff,
    color: 0xb4a48c,
    endColor: 0x655c58,
    life: 0.6,
    size: 0.4,
    endSize: 0.85,
    gravity: -0.5,
    drag: 3.2,
    solid: true,
  }),
  stoneChip: sparkLook({
    shape: SPARK.chip,
    color: 0x9a8468,
    endColor: 0x5a4a3c,
    life: 0.75,
    size: 0.26,
    endSize: 0.16,
    gravity: 17,
    drag: 0.4,
    spin: 2.4,
    solid: true,
  }),
  ember: sparkLook({
    color: 0xffe080,
    endColor: 0xd8481c,
    life: 0.75,
    size: 0.13,
    endSize: 0.05,
    gravity: 5,
    drag: 1.4,
  }),
  risingEmber: sparkLook({
    color: 0xffd060,
    endColor: 0xc0401c,
    life: 0.9,
    size: 0.11,
    endSize: 0.05,
    gravity: -1.5,
    drag: 0.8,
  }),
  fireBall: sparkLook({
    shape: SPARK.ball,
    color: 0xffb43c,
    endColor: 0xe0501c,
    life: 0.42,
    size: 0.62,
    endSize: 0.15,
    gravity: 3,
    drag: 2.5,
    solid: true,
  }),
  /** The heart of an explosion, seen from the side: a ball of fire swelling and gone. */
  fireFlash: sparkLook({
    shape: SPARK.star,
    color: 0xffffff,
    endColor: 0xffa030,
    life: 0.2,
    size: 2.2,
    endSize: 0.6,
    vary: 0.1,
  }),
  holyFlash: sparkLook({
    shape: SPARK.star,
    color: 0xffffff,
    endColor: 0xffd050,
    life: 0.28,
    size: 2.6,
    endSize: 0.7,
    vary: 0.1,
  }),
  /** A clean hit flares: a four-pointed star where the blow lands. */
  hitFlash: sparkLook({
    shape: SPARK.star,
    color: 0xffffff,
    endColor: 0xffb43c,
    life: 0.2,
    size: 1.8,
    endSize: 0.5,
    vary: 0.15,
  }),
  /** A blow that comes many times a second: the same star, small and gone. */
  glint: sparkLook({
    shape: SPARK.star,
    color: 0xffffff,
    endColor: 0xffb43c,
    life: 0.16,
    size: 1,
    endSize: 0.3,
    vary: 0.1,
  }),
  /** A firework's stars: out in a dome, then raining down. */
  fireStar: sparkLook({
    shape: SPARK.star,
    color: 0xfff4c0,
    endColor: 0xff7a24,
    life: 0.85,
    size: 0.55,
    endSize: 0.14,
    gravity: 9,
    drag: 1.8,
  }),
  smoke: sparkLook({
    shape: SPARK.puff,
    color: 0x6a4a44,
    endColor: 0x2c2630,
    life: 0.8,
    size: 0.5,
    endSize: 1.05,
    gravity: -2.2,
    drag: 2.6,
    solid: true,
  }),
  flame: sparkLook({
    shape: SPARK.flame,
    color: 0xffb43c,
    endColor: 0xd8481c,
    life: 0.55,
    size: 0.6,
    endSize: 0.25,
    gravity: -2.4,
    drag: 1,
  }),
  spray: sparkLook({
    shape: SPARK.ball,
    color: 0xffc850,
    endColor: 0xe0481c,
    life: 0.4,
    size: 0.3,
    endSize: 0.95,
    drag: 1.6,
    gravity: -1.5,
    vary: 0.25,
    solid: true,
  }),
  bigSpark: sparkLook({
    shape: SPARK.star,
    color: 0xffffff,
    endColor: 0x6ab4ff,
    life: 0.22,
    size: 1.1,
    endSize: 0.3,
    vary: 0.1,
  }),
  voltSpark: sparkLook({
    shape: SPARK.streak,
    color: 0xffffff,
    endColor: 0x4e9cff,
    life: 0.3,
    size: 0.1,
    endSize: 0.04,
    gravity: 6,
    drag: 3,
  }),
  iceChip: sparkLook({
    shape: SPARK.chip,
    color: 0xe4faff,
    endColor: 0x5cb4f0,
    life: 0.6,
    size: 0.24,
    endSize: 0.12,
    gravity: 12,
    drag: 1,
    spin: 2,
    solid: true,
  }),
  snow: sparkLook({
    shape: SPARK.snow,
    color: 0xffffff,
    endColor: 0x9adcff,
    life: 1.1,
    size: 0.26,
    endSize: 0.16,
    gravity: 0.8,
    drag: 2.4,
  }),
  mist: sparkLook({
    shape: SPARK.puff,
    color: 0xd8f0ff,
    endColor: 0x7cb8e4,
    life: 0.7,
    size: 0.5,
    endSize: 1,
    gravity: -0.3,
    drag: 3,
    solid: true,
  }),
  violetStar: sparkLook({
    shape: SPARK.star,
    color: 0xf4dcff,
    endColor: 0x8a3cf0,
    life: 0.5,
    size: 0.42,
    endSize: 0.1,
    drag: 2.6,
  }),
  violetFlash: sparkLook({
    shape: SPARK.star,
    color: 0xffffff,
    endColor: 0xb06cff,
    life: 0.2,
    size: 1.5,
    endSize: 0.4,
    vary: 0.1,
  }),
  voidWisp: sparkLook({
    shape: SPARK.puff,
    color: 0x5a2ca8,
    endColor: 0x150a2c,
    life: 0.8,
    size: 0.55,
    endSize: 1,
    drag: 2,
    gravity: -0.6,
    solid: true,
  }),
  voidMote: sparkLook({
    shape: SPARK.dot,
    color: 0xe4c4ff,
    endColor: 0x6426c4,
    life: 1,
    size: 0.13,
    endSize: 0.07,
  }),
  holyMote: sparkLook({
    color: 0xfffbe0,
    endColor: 0xf5b62c,
    life: 0.95,
    size: 0.12,
    endSize: 0.05,
    gravity: -1.6,
    drag: 0.6,
  }),
  holyStar: sparkLook({
    shape: SPARK.star,
    color: 0xffffff,
    endColor: 0xffc84c,
    life: 0.6,
    size: 0.5,
    endSize: 0.12,
    drag: 2,
  }),
  leaf: sparkLook({
    shape: SPARK.petal,
    color: 0xd4ffe4,
    endColor: 0x46c48c,
    life: 0.6,
    size: 0.26,
    endSize: 0.16,
    drag: 2.4,
    gravity: 1.2,
    spin: 1.6,
    solid: true,
  }),
  gust: sparkLook({
    shape: SPARK.streak,
    color: 0xffffff,
    endColor: 0x5ce0b0,
    life: 0.28,
    size: 0.09,
    endSize: 0.04,
    drag: 3,
  }),
  spore: sparkLook({
    shape: SPARK.bubble,
    color: 0xd0ff8c,
    endColor: 0x4ca428,
    life: 0.95,
    size: 0.2,
    endSize: 0.34,
    gravity: -0.8,
    drag: 0.8,
  }),
  fume: sparkLook({
    shape: SPARK.puff,
    color: 0x86c83c,
    endColor: 0x2c5c20,
    life: 1,
    size: 0.5,
    endSize: 1,
    gravity: -0.8,
    drag: 1.8,
    solid: true,
  }),
  venomDrop: sparkLook({
    color: 0xc8ff70,
    endColor: 0x3c8c1c,
    life: 0.5,
    size: 0.17,
    endSize: 0.09,
    gravity: 13,
    drag: 0.6,
    solid: true,
  }),
  glass: sparkLook({
    shape: SPARK.chip,
    color: 0xe8fff0,
    endColor: 0x9ad8b0,
    life: 0.5,
    size: 0.2,
    endSize: 0.12,
    gravity: 14,
    spin: 3,
    solid: true,
  }),
  bloodDrop: sparkLook({
    color: 0xffb0b0,
    endColor: 0xff6a80,
    life: 0.55,
    size: 0.15,
    endSize: 0.07,
    drag: 1,
  }),
  heart: sparkLook({
    shape: SPARK.plus,
    color: 0xd8ffd8,
    endColor: 0x46dc86,
    life: 0.95,
    size: 0.34,
    endSize: 0.24,
    drag: 0.6,
    vary: 0.2,
  }),
  healMote: sparkLook({
    color: 0xf0ffe8,
    endColor: 0x5cf0a0,
    life: 0.8,
    size: 0.11,
    endSize: 0.05,
  }),
  gemMote: sparkLook({
    shape: SPARK.star,
    color: 0xffffff,
    endColor: 0x58d0ff,
    life: 0.8,
    size: 0.3,
    endSize: 0.12,
  }),
  goldPlus: sparkLook({
    shape: SPARK.plus,
    color: 0xfffbe0,
    endColor: 0xf5b62c,
    life: 0.95,
    size: 0.36,
    endSize: 0.24,
    drag: 0.6,
    vary: 0.2,
  }),
  bone: sparkLook({
    shape: SPARK.chip,
    color: 0xe8e0cc,
    endColor: 0xa09684,
    life: 0.5,
    size: 0.2,
    endSize: 0.14,
    gravity: 14,
    drag: 0.8,
    spin: 2,
    solid: true,
  }),
  /** The blow that fells one of the crowd. */
  pop: sparkLook({
    shape: SPARK.star,
    color: 0xffffff,
    endColor: 0xffe0b0,
    life: 0.15,
    size: 1,
    endSize: 0.3,
  }),
  ash: sparkLook({
    shape: SPARK.puff,
    color: 0xd4d0dc,
    endColor: 0x6c6878,
    life: 0.42,
    size: 0.4,
    endSize: 0.75,
    gravity: -1.4,
    drag: 3,
    solid: true,
  }),
} as const satisfies Record<string, SparkLook>;

/** The same sparks in other colours. */
const dyed = (look: SparkLook, color: number, endColor: number): SparkLook => ({ ...look, color, endColor });

/** What burns, and what it throws about. */
interface Heat {
  tone: Tone;
  flash: SparkLook;
  flame: SparkLook;
  ball: SparkLook;
  ember: SparkLook;
}
const FIRE: Heat = {
  tone: TONES.fire,
  flash: LOOK.fireFlash,
  flame: LOOK.flame,
  ball: LOOK.fireBall,
  ember: LOOK.ember,
};
/** A comet burns blue. */
const COMET: Heat = {
  tone: TONES.comet,
  flash: dyed(LOOK.fireFlash, TONES.comet.hot, TONES.comet.bright),
  flame: dyed(LOOK.flame, TONES.comet.hot, TONES.comet.base),
  ball: dyed(LOOK.fireBall, TONES.comet.bright, TONES.comet.base),
  ember: dyed(LOOK.ember, TONES.comet.hot, TONES.comet.base),
};

/** One kind of poison: its colours, and the bubbles, fumes and drops it gives off. */
interface Brew {
  tone: Tone;
  spore: SparkLook;
  fume: SparkLook;
  drop: SparkLook;
}
const brewOf = (tone: Tone): Brew => ({
  tone,
  spore: dyed(LOOK.spore, tone.hot, tone.base),
  fume: dyed(LOOK.fume, tone.base, tone.deep),
  drop: dyed(LOOK.venomDrop, tone.bright, tone.base),
});
const VENOM = brewOf(TONES.venom);
const PLAGUE = brewOf(TONES.plague);
const ACID = brewOf(TONES.acid);
const MURK = brewOf(TONES.murk);

/** What rises where the dead are called: a sickly green, the enemy's own magic. */
const NECRO = toneOf(0x23907f);
const NECRO_WISP = dyed(LOOK.fume, NECRO.base, NECRO.deep);
const NECRO_MOTE = dyed(LOOK.voidMote, 0xe8fff4, 0x45c4a0);

const WIND_FLASH = dyed(LOOK.hitFlash, 0xffffff, TONES.wind.bright);
const FURY_FLASH = dyed(LOOK.hitFlash, 0xffffff, TONES.blood.bright);
const DEADLY_GLINT = dyed(LOOK.glint, 0xffffff, TONES.blood.bright);
const DEADLY_SPARK = dyed(LOOK.goldSpark, 0xffffff, TONES.blood.base);
const SURGE_SPARK = dyed(LOOK.voltSpark, 0xffffff, TONES.surge.base);
const ROSE_STAR = dyed(LOOK.violetStar, TONES.rose.hot, TONES.rose.base);
const ROSE_FLASH = dyed(LOOK.violetFlash, 0xffffff, TONES.rose.bright);

// Pieces several skills are put together from.

/** An explosion of radius `r`; `power` (about 1) scales how much it throws about. */
function explode(fx: Effects, x: number, z: number, r: number, power: number, heat = FIRE, delay = 0): void {
  const { tone } = heat;
  fx.mark(MARK.glow, x, z, r * 2.1, 0.45, tone, { delay });
  fx.mark(MARK.flash, x, z, r * 1.08, 0.5, tone, { from: 0.35, delay });
  fx.mark(MARK.shock, x, z, r * 1.3, 0.42, tone, { from: 0.4, param: 0.2, delay });
  fx.mark(MARK.scorch, x, z, r * 0.95, 1.8, tone, { delay });
  if (r >= 1) fx.spark(heat.flash, x, 0.7, z, 0, 0, 0, delay);
  fx.rim(heat.flame, 5 * power, x, z, r * 0.6, r * 0.9, 1.2, 0, delay);
  fx.burst(heat.ball, 5 * power, x, 0.4, z, r * 2.6, 3.4, delay);
  fx.burst(heat.ember, 9 * power, x, 0.3, z, r * 3, 5.5, delay);
  fx.burst(LOOK.smoke, 4 * power, x, 0.4, z, r * 1.5, 2.2, delay + 0.08);
}

/** A twister: rings of torn air (or fire) piled up to `height`, each wider than the one below. */
function funnel(
  fx: Effects,
  x: number,
  z: number,
  r: number,
  height: number,
  tone: Tone,
  life: number,
): void {
  const rings = 7;
  for (let k = 0; k < rings; k++) {
    const up = k / (rings - 1);
    const out = r * (0.28 + 0.72 * up * up);
    const options = { y: 0.2 + height * up, delay: k * 0.03 };
    fx.slash(x, z, random() * TAU, 2.8, out, out * 0.55, tone, life * (0.8 + 0.2 * up), options);
  }
}

/** Lightning out of the sky onto (x, z), its splash `r` wide. */
function skyBolt(fx: Effects, x: number, z: number, r: number): void {
  const lean = (random() - 0.5) * 3;
  fx.bolt(x + lean, 12, z - 1, x, 0.1, z, TONES.storm, 0.26, 0.3);
  fx.bolt(x + lean, 12, z - 1, x, 0.1, z, TONES.storm, 0.09, 0.42);
  // A fork that misses.
  const side = random() < 0.5 ? -1 : 1;
  fx.bolt(x + lean * 0.4, 4.6, z - 0.4, x + side * (0.9 + r * 0.6), 0.1, z + 0.4, TONES.storm, 0.07, 0.24);
  fx.mark(MARK.glow, x, z, r * 2.3, 0.35, TONES.storm);
  fx.mark(MARK.web, x, z, r * 1.35, 0.42, TONES.storm);
  fx.mark(MARK.shock, x, z, r * 1.1, 0.3, TONES.storm, { from: 0.3, param: 0.22 });
  fx.mark(MARK.scorch, x, z, r * 0.6, 1.4, TONES.storm);
  fx.spark(LOOK.bigSpark, x, 0.5, z, 0, 0, 0);
  fx.burst(LOOK.voltSpark, 7, x, 0.3, z, 7, 5);
}

/** Judgement: a shaft of light lands on (x, z). */
function judge(fx: Effects, x: number, z: number, r: number, life = 0.6): void {
  fx.pillar(x, z, TONES.holy, r * 0.46, life, 13);
  fx.pillar(x, z, TONES.holy, r * 0.16, life * 1.35, 13);
  fx.mark(MARK.glow, x, z, r * 1.8, 0.45, TONES.holy);
  fx.mark(MARK.rays, x, z, r * 1.5, 0.45, TONES.holy, { param: 0.8 });
  fx.mark(MARK.shock, x, z, r * 1.2, 0.4, TONES.holy, { from: 0.25, param: 0.2 });
  fx.burst(LOOK.holyMote, 12, x, 0.2, z, r * 1.6, 4);
  fx.burst(LOOK.holyStar, 3, x, 0.6, z, r * 1.6, 2.4);
}

/** The ground struck so hard it breaks: cracks, spikes of rock, debris and dust. */
function shatterGround(fx: Effects, x: number, z: number, r: number, power: number): void {
  fx.mark(MARK.cracks, x, z, r * 1.12, 1.9, TONES.earth);
  fx.mark(MARK.flash, x, z, r * 0.55, 0.35, TONES.earth, { from: 0.4 });
  fx.mark(MARK.shock, x, z, r * 1.05, 0.42, TONES.earth, { from: 0.2, param: 0.26 });
  fx.mark(MARK.glow, x, z, r * 1.5, 0.4, TONES.earth);
  spikes(fx, x, z, r * 0.82, 7 * power, 0.75, TONES.earth, 0.75, true, 0.05);
  fx.burst(LOOK.stoneChip, 9 * power, x, 0.2, z, r * 1.9, 7.5);
  fx.rim(LOOK.dust, 9 * power, x, z, r * 0.55, r * 1.3, 0.9);
}

/** Spikes standing in a circle of radius `r`, leaning outward. */
function spikes(
  fx: Effects,
  x: number,
  z: number,
  r: number,
  count: number,
  height: number,
  tone: Tone,
  life: number,
  stone = false,
  delay = 0,
): void {
  const n = Math.round(count);
  const turn = random() * TAU;
  for (let k = 0; k < n; k++) {
    const a = turn + ((k + random() * 0.5) / n) * TAU;
    const d = r * (0.9 + random() * 0.2);
    const h = height * (0.7 + random() * 0.6);
    const when = delay + random() * 0.05;
    fx.spike(x + cos(a) * d, z + sin(a) * d, h, a, tone, life * (0.8 + random() * 0.4), stone, when);
  }
}

/** A burst of cold of radius `r`: crystals run outward over freezing ground. */
function freeze(fx: Effects, x: number, z: number, r: number, power: number): void {
  fx.mark(MARK.frost, x, z, r, 1.7, TONES.frost);
  fx.mark(MARK.shock, x, z, r * 1.08, 0.5, TONES.frost, { from: 0.12, param: 0.24 });
  fx.mark(MARK.glow, x, z, r * 1.3, 0.4, TONES.frost);
  spikes(fx, x, z, r * 0.36, 5 * power, 0.75, TONES.frost, 0.7, false, 0.02);
  spikes(fx, x, z, r * 0.66, 8 * power, 0.95, TONES.frost, 0.75, false, 0.07);
  spikes(fx, x, z, r * 0.95, 12 * power, 1.15, TONES.frost, 0.8, false, 0.13);
  fx.rim(LOOK.mist, 8 * power, x, z, r * 0.6, r * 1.1, 0.8);
  fx.rim(LOOK.snow, 16 * power, x, z, r * 0.4, r * 1.6, 3);
}

/** A full turn of a blade round (x, z): two crescents chasing each other, and what they throw off. */
function whirl(fx: Effects, x: number, z: number, r: number, tone: Tone): void {
  const from = random() * TAU;
  fx.slash(x, z, from, Math.PI * 0.95, r, r * 0.46, tone, 0.34);
  fx.slash(x, z, from + Math.PI, Math.PI * 0.8, r * 0.78, r * 0.34, tone, 0.32, { alpha: 0.75, delay: 0.03 });
  fx.mark(MARK.shock, x, z, r * 1.06, 0.36, tone, { from: 0.55, param: 0.16, alpha: 0.8 });
}

/** One cut of a blade toward `heading`, from (x, z) out to `reach`. */
function cut(fx: Effects, x: number, z: number, heading: number, reach: number, tone: Tone, alpha = 1): void {
  const way = (cuts++ % 2 ? 1 : -1) * 1.08;
  fx.slash(x, z, heading, way, reach * 1.05, reach * 0.5, tone, 0.24, { alpha });
  fx.slash(x, z, heading + way * 0.1, way * 0.8, reach * 0.8, reach * 0.26, tone, 0.2, {
    alpha: alpha * 0.7,
    delay: 0.03,
    y: 0.9,
  });
}
let cuts = 0;

/** The healing light round someone: what rises from the ground at their feet, and nothing else. */
function healing(fx: Effects, x: number, z: number, r: number, tone: Tone, plus: SparkLook): void {
  fx.mark(MARK.ripple, x, z, r, 0.95, tone, { param: 1.6 });
  fx.mark(MARK.glow, x, z, r * 1.35, 0.8, tone);
  fx.pillar(x, z, tone, r * 0.62, 0.75, 2.6, { alpha: 0.45 });
  fx.spiral(LOOK.healMote, 9, x, z, r * 0.85, r * 0.55, 5, 2.4, 0.1, 0.25);
  fx.rise(plus, 5, x, z, r * 0.8, 2.1, 0.3);
}

/** A ring of runes blinks open round (x, z). */
function runes(fx: Effects, x: number, z: number, r: number, tone: Tone, life = 0.9): void {
  fx.mark(MARK.rune, x, z, r, life, tone, { param: 0.9, turn: random() * TAU });
}

/** What a support soldier's aura does every beat: a wave from the soldier over all it reaches. */
function pulse(fx: Effects, x: number, z: number, r: number, tone: Tone): void {
  // Often, and wide: thin lines, or the field would be all rings.
  fx.mark(MARK.shock, x, z, r, 0.6, tone, { from: 0.1, param: 0.08 });
  fx.mark(MARK.ripple, x, z, r * 0.95, 0.6, tone, { param: 3, alpha: 0.6 });
}

/** Rock or star falling onto (x, z) over `seconds`, trailing fire. */
function fallingRock(fx: Effects, x: number, z: number, r: number, seconds: number, heat = FIRE): void {
  const fromX = x + (random() < 0.5 ? -1 : 1) * 4.5;
  const fromY = 14;
  const vx = (x - fromX) / seconds;
  const vy = -(fromY - 0.5) / seconds;
  const look = rock(r, seconds, heat.tone);
  fx.spark(look, fromX, fromY, z, vx, vy, 0);
  for (let k = 0; k < 18; k++) {
    const t = (k + random()) / 18;
    const px = fromX + vx * seconds * t;
    const py = fromY + vy * seconds * t;
    const j = () => (random() - 0.5) * r * 0.5;
    fx.spark(k % 3 ? heat.ball : LOOK.smoke, px + j(), py + j(), z, vx * 0.15, 0.6, 0, seconds * t);
  }
}

/** Where 審判之錘 starts (m above its mark), how fast it is swung up first (m/s), how long it stands (s). */
const HAMMER_FROM = 4;
const HAMMER_LIFT = 6;
const HAMMER_STANDS = 0.4;
const hammers = new Map<number, SparkLook>();
/** The hammer coming down: gravity set so that it lands after exactly this long. */
function warHammer(seconds: number): SparkLook {
  let look = hammers.get(seconds);
  if (!look) {
    look = sparkLook({
      shape: SPARK.hammer,
      color: 0xffdc78,
      endColor: 0xd08a1c,
      life: seconds + HAMMER_STANDS,
      size: 2.8,
      gravity: (2 * (HAMMER_FROM + HAMMER_LIFT * seconds)) / (seconds * seconds),
      solid: true,
      vary: 0,
    });
    hammers.set(seconds, look);
  }
  return look;
}

const rocks = new Map<string, SparkLook>();
/** The falling rock's own look: it lives exactly as long as the fall. */
function rock(r: number, seconds: number, tone: Tone): SparkLook {
  const key = `${tone.base}:${r.toFixed(1)}:${seconds.toFixed(2)}`;
  let look = rocks.get(key);
  if (!look) {
    look = sparkLook({
      shape: SPARK.ball,
      color: tone.bright,
      endColor: tone.deep,
      life: seconds,
      size: r * 0.5,
      endSize: r * 0.75,
      solid: true,
      vary: 0,
    });
    rocks.set(key, look);
  }
  return look;
}

/** Half the flamethrower's width at its end, as a share of its length. */
const SPRAY_WIDTH = Math.tan(EVOLUTIONS.fireball.flamethrower.stats.halfAngle);

/** Everything the field shows, by cue. */
export const SPECTACLES: Partial<Record<CueName, Spectacle>> = {
  // The fused skills have a file of their own.
  ...DICE_SPECTACLES,
  ...FUSION_SPECTACLES,
  ...OMEN_SPECTACLES,
  ...PLOY_SPECTACLES,
  ...SAND_SPECTACLES,
  ...RAID_SPECTACLES,
  ...MARCH_SPECTACLES,
  ...ARENA_SPECTACLES,
  ...THRONE_SPECTACLES,
  ...TALE_SPECTACLES,
  ...RIFT_SPECTACLES,
  ...LEGACY_SPECTACLES,
  ...RIVAL_SPECTACLES,
  ...BLACK_SPECTACLES,
  ...COLOSSUS_SPECTACLES,
  ...MOUNT_SPECTACLES,
  ...GENERAL_SPECTACLES,
  ...FOREST_SPECTACLES,
  ...RISEN_SPECTACLES,
  ...TURN_SPECTACLES,
  ...FOREST_CROWD_SPECTACLES,
  ...FOREST_BOSS_SPECTACLES,
  ...DANCER_SPECTACLES,
  ...SCHOOL_SPECTACLES,
  ...HARPIST_SPECTACLES,
  ...WAY_SPECTACLES,
  ...FIREWORK_SPECTACLES,
  ...BRUSH_SPECTACLES,
  ...FROST_CROWD_SPECTACLES,
  ...FROST_LAND_SPECTACLES,
  ...FROST_BOSS_SPECTACLES,
  ...KEG_SPECTACLES,

  // 旋風劍斬
  whirl: {
    play(fx, x, z, r) {
      whirl(fx, x, z, r, TONES.steel);
      fx.rim(LOOK.steelSpark, 12, x, z, r * 0.85, 3, 2.2, 9);
      fx.rim(LOOK.dust, 6, x, z, r * 0.6, r * 0.9, 0.5, 2);
    },
  },
  bladeHit: {
    most: 10,
    play(fx, x, z) {
      fx.burst(LOOK.steelSpark, 3, x, 0.7, z, 5, 3);
    },
  },
  bladeStorm: {
    every: 0.3,
    play(fx, x, z, r) {
      fx.rim(LOOK.steelSpark, 7, x, z, r, 2, 2, 9);
      fx.mark(MARK.shock, x, z, r * 1.5, 0.4, TONES.steel, { from: 0.6, param: 0.14, alpha: 0.6 });
    },
  },
  rendingWave: {
    play(fx, x, z, _r, heading) {
      const c = cos(heading);
      const s = sin(heading);
      // The ground bursts open under the wave as it passes.
      for (let d = 1.6, k = 0; d < 9.5; d += 1.3, k++) {
        const side = (k % 2 ? 1 : -1) * 0.25;
        const px = x + c * d - s * side;
        const pz = z + s * d + c * side;
        fx.spike(px, pz, 0.5 + random() * 0.35, heading, TONES.earth, 0.5, true, d / 11);
      }
      fx.fan(LOOK.dust, 4, x, 0.2, z, heading, 0.5, 6, 0.8);
    },
  },
  bloodWhirl: {
    play(fx, x, z, r) {
      whirl(fx, x, z, r, TONES.blood);
      fx.slash(x, z, random() * TAU, Math.PI * 0.7, r * 0.5, r * 0.2, TONES.blood, 0.3, { alpha: 0.8 });
      fx.rim(LOOK.steelSpark, 8, x, z, r * 0.9, 3, 2, 10);
      // What it cuts out of them comes home.
      fx.spiral(LOOK.bloodDrop, 22, x, z, r * 0.95, 0.2, 4.5, 0.9, 0.4, 0.12, true);
    },
  },

  // 火球投擲
  fireballBlast: {
    play: (fx, x, z, r) => explode(fx, x, z, r || 1.5, 1),
  },
  fireLaid: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.fire, x, z, r * 1.08, seconds, TONES.fire);
      fx.rise(LOOK.flame, 4.5 * seconds, x, z, r * 0.75, 0.9, max(0, seconds - 0.6));
      fx.rise(LOOK.risingEmber, 3 * seconds, x, z, r * 0.8, 1.6, max(0, seconds - 0.6));
    },
  },
  meteorFall: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.target, x, z, r, seconds, TONES.fire);
      fallingRock(fx, x, z, r, seconds);
    },
  },
  meteor: {
    play(fx, x, z, r) {
      explode(fx, x, z, r, 2.4);
      fx.mark(MARK.cracks, x, z, r * 1.35, 2.6, TONES.fire);
      fx.mark(MARK.shock, x, z, r * 1.8, 0.65, TONES.fire, { from: 0.3, param: 0.16, delay: 0.06 });
      fx.mark(MARK.rays, x, z, r * 1.5, 0.35, TONES.fire);
      spikes(fx, x, z, r * 0.8, 10, 0.95, TONES.earth, 1.2, true, 0.02);
      fx.burst(LOOK.stoneChip, 16, x, 0.3, z, r * 2, 10);
      fx.rim(LOOK.smoke, 14, x, z, r * 0.7, r * 1.6, 1.4);
    },
  },
  clusterBlast: {
    play(fx, x, z, r) {
      explode(fx, x, z, r, 1.3);
      fx.mark(MARK.rays, x, z, r * 1.4, 0.35, TONES.fire);
      fx.burst(LOOK.goldSpark, 12, x, 0.5, z, r * 4, 7);
      // Goes up like a firework.
      fx.burst(LOOK.fireStar, 14, x, 0.8, z, r * 3.6, 8);
      fx.burst(LOOK.fireStar, 8, x, 1.2, z, r * 2, 10, 0.1);
    },
  },
  flamethrower: {
    play(fx, x, z, length, heading) {
      const c = cos(heading);
      const s = sin(heading);
      const ox = x + c * 0.5;
      const oz = z + s * 0.5;
      fx.jet(c * length * 1.05, s * length * 1.05, TONES.fire, length * SPRAY_WIDTH, 0.19);
      // Fast enough to reach the cone's end within a flame's life.
      fx.fan(LOOK.spray, 2.5, ox, 0.8, oz, heading, 0.4, length * 3.4, 1.4);
      fx.fan(LOOK.ember, 4, ox, 0.8, oz, heading, 0.5, length * 3.4, 2.5);
      const d = length * (0.35 + random() * 0.6);
      fx.mark(MARK.glow, x + c * d, z + s * d, length * 0.45, 0.3, TONES.fire, { alpha: 0.8 });
      fx.burst(LOOK.smoke, 0.7, x + c * length, 0.8, z + s * length, 1.4, 2);
      if (random() < 0.3) fx.mark(MARK.scorch, x + c * d, z + s * d, 1, 1.4, TONES.fire);
    },
  },
  flame: {
    most: 6,
    play(fx, x, z) {
      fx.burst(LOOK.flame, 2, x, 0.2, z, 1.2, 1.6);
      fx.burst(LOOK.ember, 3, x, 0.4, z, 2.4, 4);
    },
  },

  // 連鎖閃電
  chainHit: {
    most: 12,
    play(fx, x, z) {
      fx.spark(LOOK.bigSpark, x, 0.9, z, 0, 0, 0);
      fx.mark(MARK.web, x, z, 0.95, 0.28, TONES.storm);
      fx.burst(LOOK.voltSpark, 3, x, 0.9, z, 5, 3);
    },
  },
  stormBolt: { play: (fx, x, z, r) => skyBolt(fx, x, z, r) },
  thunder: { play: (fx, x, z, r) => skyBolt(fx, x, z, max(0.8, r)) },
  ballLightning: {
    most: 3,
    play(fx, x, z) {
      fx.mark(MARK.web, x, z, 1.9, 0.32, TONES.storm);
      fx.mark(MARK.glow, x, z, 2.2, 0.25, TONES.storm, { alpha: 0.7 });
      fx.spark(LOOK.bigSpark, x, 0.9, z, 0, 0, 0);
      fx.burst(LOOK.voltSpark, 3, x, 0.9, z, 5, 3);
    },
  },
  overload: {
    most: 6,
    play(fx, x, z, r) {
      const tone = TONES.surge;
      fx.mark(MARK.flash, x, z, r * 0.62, 0.22, tone, { from: 0.4 });
      fx.mark(MARK.glow, x, z, r * 1.5, 0.3, tone, { alpha: 0.8 });
      fx.mark(MARK.web, x, z, r * 1.25, 0.45, tone);
      fx.mark(MARK.shock, x, z, r * 1.2, 0.34, tone, { from: 0.35, param: 0.2 });
      const turn = random() * TAU;
      for (let k = 0; k < 3; k++) {
        const a = turn + (k / 3) * TAU;
        fx.bolt(x, 0.9, z, x + cos(a) * r * 1.25, 0.3, z + sin(a) * r * 1.25, tone, 0.07, 0.26);
      }
      fx.burst(SURGE_SPARK, 5, x, 0.8, z, 7, 4);
    },
  },

  // 冰霜新星
  frostNova: { play: (fx, x, z, r) => freeze(fx, x, z, r, 1) },
  permafrost: {
    most: 8,
    play(fx, x, z) {
      fx.spike(x, z, 0.8, random() * TAU, TONES.frost, 0.5);
      fx.burst(LOOK.iceChip, 3, x, 0.4, z, 3, 4);
      fx.spark(LOOK.bigSpark, x, 0.6, z, 0, 0, 0);
    },
  },
  permafrostPulse: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.7, TONES.frost, { from: 0.1, param: 0.2 });
      spikes(fx, x, z, r * 0.96, 14, 0.85, TONES.frost, 1.3, false, 0.25);
      fx.spiral(LOOK.snow, 26, x, z, r * 0.9, r * 0.7, 1.6, 0.9, 0.2, 2.2);
    },
  },
  shatter: {
    most: 6,
    play(fx, x, z, r) {
      fx.mark(MARK.flash, x, z, r * 0.5, 0.2, TONES.frost, { from: 0.4 });
      fx.mark(MARK.shock, x, z, r, 0.36, TONES.frost, { from: 0.25, param: 0.2 });
      fx.mark(MARK.frost, x, z, r * 0.7, 1.1, TONES.frost);
      spikes(fx, x, z, r * 0.35, 4, 0.8, TONES.frost, 0.5);
      fx.burst(LOOK.iceChip, 8, x, 0.6, z, r * 3.4, 5.5);
    },
  },
  blizzard: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.frost, x, z, r, seconds, TONES.frost);
      fx.mark(MARK.swirl, x, z, r * 1.12, seconds, TONES.frost, { param: 0.9 });
      // Snow and wind whirling at three heights.
      for (const [y, share] of [
        [0.2, 1],
        [1, 0.85],
        [1.9, 0.65],
      ]) {
        const n = 13 * seconds * share;
        fx.spiral(LOOK.snow, n, x, z, r * share, r * share * 0.55, 3.4, 0.5, y, seconds - 0.4);
      }
      // The eye of it: a column of torn ice, wider at the top.
      for (let t = 0, k = 0; t < seconds - 0.4; t += 0.14, k = (k + 1) % 5) {
        const out = r * (0.16 + 0.09 * k);
        const options = { alpha: 0.9, delay: t, y: 0.3 + 0.75 * k };
        fx.slash(x, z, random() * TAU, 2.7, out, out * 0.5, TONES.frost, 0.6, options);
      }
      for (let t = 0; t < seconds - 0.3; t += 0.3) {
        const a = random() * TAU;
        const out = r * (0.55 + random() * 0.45);
        const y = 0.3 + random() * 1.6;
        fx.slash(x, z, a, 1.5, out, out * 0.16, TONES.frost, 0.5, { alpha: 0.65, delay: t, y });
      }
      spikes(fx, x, z, r * 0.9, 10, 1, TONES.frost, min(2.2, seconds), false, 0.1);
      fx.rim(LOOK.mist, 10, x, z, r * 0.5, r, 0.6);
    },
  },

  // 奧術飛彈
  arcaneHit: {
    play(fx, x, z) {
      fx.spark(LOOK.violetFlash, x, 0.9, z, 0, 0, 0);
      fx.mark(MARK.glow, x, z, 1.5, 0.28, TONES.arcane);
      fx.mark(MARK.shock, x, z, 0.95, 0.28, TONES.arcane, { from: 0.3, param: 0.3 });
      fx.burst(LOOK.violetStar, 5, x, 0.9, z, 4.4, 2.6);
    },
  },
  splitHit: {
    play(fx, x, z) {
      fx.spark(ROSE_FLASH, x, 0.9, z, 0, 0, 0);
      fx.mark(MARK.glow, x, z, 2.1, 0.34, TONES.rose);
      fx.mark(MARK.flash, x, z, 0.9, 0.3, TONES.rose, { from: 0.4 });
      fx.mark(MARK.shock, x, z, 1.4, 0.34, TONES.rose, { from: 0.3, param: 0.24 });
      fx.burst(ROSE_STAR, 8, x, 0.9, z, 6, 3);
    },
  },
  splinterHit: {
    play(fx, x, z) {
      fx.spark(ROSE_FLASH, x, 0.9, z, 0, 0, 0);
      fx.mark(MARK.shock, x, z, 0.95, 0.28, TONES.rose, { from: 0.3, param: 0.3 });
      fx.burst(ROSE_STAR, 4, x, 0.9, z, 4.4, 2.6);
    },
  },
  arcaneBeam: {
    play(fx, x, z, length, heading) {
      const c = cos(heading);
      const s = sin(heading);
      fx.beam(c * length, s * length, TONES.storm, 0.62, 0.2);
      fx.mark(MARK.glow, x, z, 1.5, 0.2, TONES.storm, { follow: true });
      const d = length * random();
      fx.burst(LOOK.violetStar, 2, x + c * d, 0.8, z + s * d, 3, 2.4);
      fx.mark(MARK.glow, x + c * d, z + s * d, 1.6, 0.25, TONES.storm, { alpha: 0.7 });
      fx.burst(LOOK.violetStar, 1.5, x + c * length, 0.8, z + s * length, 4, 2.5);
    },
  },
  singularity: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.swirl, x, z, r, seconds, TONES.shadow, { param: 1.4 });
      fx.spiral(LOOK.voidMote, 34 * seconds, x, z, r * 0.95, 0.15, 4.6, 0.6, 0.25, seconds - 0.7);
      fx.spiral(LOOK.violetStar, 7 * seconds, x, z, r * 0.7, 0.2, 5.5, 0.9, 0.4, seconds - 0.5);
      for (let t = 0; t < seconds; t += 0.5)
        fx.mark(MARK.shock, x, z, r * 0.45, 0.5, TONES.arcane, {
          from: 0.35,
          param: 0.2,
          delay: t,
          alpha: 0.7,
        });
    },
  },
  voidBurst: {
    play(fx, x, z, r) {
      fx.mark(MARK.glow, x, z, r * 2.2, 0.6, TONES.arcane);
      fx.mark(MARK.flash, x, z, r, 0.55, TONES.arcane, { from: 0.15 });
      fx.mark(MARK.rays, x, z, r * 1.7, 0.45, TONES.arcane, { param: 1.4 });
      fx.mark(MARK.shock, x, z, r * 1.35, 0.5, TONES.arcane, { from: 0.1, param: 0.2 });
      fx.mark(MARK.shock, x, z, r * 1.7, 0.6, TONES.shadow, { from: 0.1, param: 0.14, delay: 0.08 });
      fx.mark(MARK.web, x, z, r * 1.2, 0.5, TONES.arcane);
      fx.burst(LOOK.violetStar, 22, x, 0.8, z, r * 3.4, 5);
      fx.rim(LOOK.voidWisp, 11, x, z, r * 0.4, r * 1.9, 1.4);
    },
  },

  // 聖光審判
  holyMark: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.rune, x, z, r, seconds + 0.45, TONES.holy, { param: 2.4 });
      fx.mark(MARK.target, x, z, r * 1.05, seconds, TONES.holy);
      fx.rise(LOOK.holyMote, 5, x, z, r * 0.8, 1.6, seconds);
    },
  },
  holyStrike: { play: (fx, x, z, r) => judge(fx, x, z, r) },
  holyCross: {
    play(fx, x, z, r, arm) {
      judge(fx, x, z, r, 0.55);
      const reach = arm || r * 2.8;
      fx.mark(MARK.cross, x, z, reach, 0.5, TONES.holy, { param: 0.12 });
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        fx.thrust(x, z, x + dx * reach, z + dz * reach, TONES.holy, 0.3, 0.38);
        fx.burst(LOOK.holyStar, 1.5, x + dx * reach, 0.6, z + dz * reach, 2, 2);
      }
    },
  },
  sanctuary: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.rune, x, z, r, seconds, TONES.holy, { param: 0.35 });
      fx.mark(MARK.ripple, x, z, r, seconds, TONES.holy, { param: 2, alpha: 0.45 });
      fx.mark(MARK.rays, x, z, r * 1.1, 0.5, TONES.holy, { param: 0.6 });
      fx.mark(MARK.shock, x, z, r * 1.1, 0.5, TONES.holy, { from: 0.1, param: 0.2 });
      fx.pillar(x, z, TONES.holy, r * 0.8, 0.9, 11, { alpha: 0.5 });
      fx.rise(LOOK.holyMote, 12 * seconds, x, z, r * 0.92, 1.5, seconds - 0.8);
      fx.rise(LOOK.goldPlus, 2.4 * seconds, x, z, r * 0.8, 1.3, seconds - 0.9);
    },
  },
  hammerFall: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.rune, x, z, r * 1.3, seconds + 0.5, TONES.holy, { param: 3 });
      fx.mark(MARK.target, x, z, r * 1.4, seconds, TONES.holy);
      fx.mark(MARK.glow, x, z, r * 2, seconds, TONES.holy, { alpha: 0.7 });
      // Raised, then brought down: it meets the ground as the mark runs out.
      fx.spark(warHammer(seconds), x, HAMMER_FROM, z, 0, HAMMER_LIFT, 0);
    },
  },
  hammer: {
    play(fx, x, z, r) {
      judge(fx, x, z, r * 1.6, 0.6);
      fx.spark(LOOK.holyFlash, x, 0.6, z, 0, 0, 0);
      fx.mark(MARK.cracks, x, z, r * 2, 2, TONES.holy);
      fx.mark(MARK.cross, x, z, r * 3, 0.5, TONES.holy, { param: 0.09 });
      fx.mark(MARK.shock, x, z, r * 2.6, 0.55, TONES.holy, { from: 0.15, param: 0.16, delay: 0.05 });
      spikes(fx, x, z, r * 1.05, 8, 0.85, TONES.earth, 1, true);
      fx.burst(LOOK.stoneChip, 12, x, 0.3, z, 6, 9);
      fx.burst(LOOK.goldSpark, 16, x, 0.5, z, 9, 7);
    },
  },

  // 疾風連斬
  galeSlash: {
    play(fx, x, z, reach, heading) {
      const ox = x - cos(heading) * reach * 0.6;
      const oz = z - sin(heading) * reach * 0.6;
      cut(fx, ox, oz, heading, reach, TONES.wind);
      fx.spark(WIND_FLASH, x, 0.8, z, 0, 0, 0);
      fx.fan(LOOK.gust, 4, ox, 0.7, oz, heading, 0.8, reach * 5, 0.8);
      fx.fan(LOOK.leaf, 1.6, ox, 0.6, oz, heading, 0.8, reach * 2.4, 2.4);
    },
  },
  afterimageSlash: {
    play(fx, x, z, reach, heading) {
      const ox = x - cos(heading) * reach * 0.6;
      const oz = z - sin(heading) * reach * 0.6;
      cut(fx, ox, oz, heading, reach * 1.05, TONES.steel, 0.6);
      cut(fx, ox, oz, heading, reach * 0.9, TONES.wind, 0.55);
      fx.fan(LOOK.gust, 2, ox, 0.7, oz, heading, 0.9, reach * 4, 0.8);
    },
  },
  vacuumBlade: {
    play(fx, x, z, reach, heading) {
      fx.fan(LOOK.gust, 7, x, 0.6, z, heading, 0.35, reach * 7, 0.6);
      fx.fan(LOOK.leaf, 3, x, 0.6, z, heading, 0.5, reach * 4, 2);
      fx.mark(MARK.shock, x, z, 1.4, 0.3, TONES.wind, { from: 0.3, param: 0.2 });
    },
  },
  frenzySlash: {
    play(fx, x, z, reach, heading) {
      const ox = x - cos(heading) * reach * 0.6;
      const oz = z - sin(heading) * reach * 0.6;
      cut(fx, ox, oz, heading, reach * 1.08, TONES.blood);
      cut(fx, ox, oz, heading, reach * 0.75, TONES.fire, 0.7);
      fx.spark(FURY_FLASH, x, 0.8, z, 0, 0, 0);
      fx.fan(LOOK.goldSpark, 4, ox, 0.7, oz, heading, 0.9, reach * 4, 2);
    },
  },
  frenzyStack: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.blood, 0.75, 0.7, 5, { follow: true, alpha: 0.7 });
      fx.mark(MARK.rays, x, z, 2.2, 0.5, TONES.blood, { param: 2 });
      fx.mark(MARK.shock, x, z, 2.4, 0.45, TONES.blood, { from: 0.2, param: 0.2 });
      fx.spiral(LOOK.goldSpark, 12, x, z, 0.9, 1.2, 9, 5, 0.2, 0.1, true);
    },
  },

  // 雷錘震地
  quake: { play: (fx, x, z, r) => shatterGround(fx, x, z, r, 1) },
  aftershock: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.45, TONES.earth, { from: 0.55, param: 0.2 });
      spikes(fx, x, z, r * 0.86, 12, 0.5, TONES.earth, 0.55, true, 0.04);
      fx.rim(LOOK.dust, 10, x, z, r * 0.7, r * 0.7, 0.9);
    },
  },
  fissure: {
    play(fx, x, z, half, heading) {
      const c = cos(heading);
      const s = sin(heading);
      const x0 = x - c * half;
      const z0 = z - s * half;
      const length = half * 2;
      fx.rift(x0, z0, x0 + c * length, z0 + s * length, TONES.fire, 0.36, 1.6);
      for (let d = 1.4, k = 0; d < length; d += 0.95, k++) {
        const side = (k % 2 ? 1 : -1) * (0.3 + random() * 0.2);
        const px = x0 + c * d - s * side;
        const pz = z0 + s * d + c * side;
        const way = heading + (side > 0 ? 1.57 : -1.57);
        fx.spike(px, pz, 0.45 + random() * 0.4, way, TONES.earth, 0.8, true, d / 18);
        fx.spark(LOOK.ember, px, 0.2, pz, c * 1.5, 4 + random() * 3, s * 1.5, d / 18);
      }
    },
  },
  thunderGod: {
    play(fx, x, z, r) {
      shatterGround(fx, x, z, r, 0.9);
      fx.mark(MARK.web, x, z, r * 1.25, 0.6, TONES.storm);
      fx.mark(MARK.shock, x, z, r * 1.4, 0.5, TONES.storm, { from: 0.2, param: 0.16, delay: 0.05 });
      fx.bolt(x + 0.5, 12, z - 1, x, 0.1, z, TONES.storm, 0.34, 0.34);
      fx.burst(LOOK.voltSpark, 14, x, 0.4, z, 9, 5);
    },
  },
  avalanche: {
    play(fx, x, z, r) {
      shatterGround(fx, x, z, r, 1.7);
      spikes(fx, x, z, r * 0.45, 7, 1.15, TONES.earth, 1, true);
      fx.mark(MARK.shock, x, z, r * 1.3, 0.65, TONES.earth, { from: 0.1, param: 0.16, delay: 0.1 });
      fx.rim(LOOK.dust, 16, x, z, r * 0.9, r * 0.9, 1.4, 0, 0.08);
      fx.burst(LOOK.stoneChip, 14, x, 0.4, z, r * 2.2, 11);
    },
  },

  // 毒霧瓶
  flask: { play: (fx, x, z, r) => splash(fx, x, z, min(r, 2.4), 1, VENOM) },
  cloudLaid: { play: (fx, x, z, r, seconds) => cloud(fx, x, z, r, seconds, VENOM) },
  plagueFlask: { play: (fx, x, z, r) => splash(fx, x, z, min(r, 2.4), 1, PLAGUE) },
  plagueLaid: { play: (fx, x, z, r, seconds) => cloud(fx, x, z, r, seconds, PLAGUE) },
  plagueSpread: {
    play(fx, x, z) {
      splash(fx, x, z, 1.6, 0.7, PLAGUE);
      fx.burst(PLAGUE.spore, 8, x, 0.5, z, 3, 3);
      fx.mark(MARK.rays, x, z, 1.6, 0.4, PLAGUE.tone);
    },
  },
  acidFlask: { play: (fx, x, z, r) => splash(fx, x, z, min(r, 2.4), 1.3, ACID) },
  acidLaid: { play: (fx, x, z, r, seconds) => cloud(fx, x, z, r, seconds, ACID) },
  corrode: {
    most: 6,
    play(fx, x, z) {
      fx.burst(ACID.drop, 3, x, 0.7, z, 2, 3.4);
      fx.burst(ACID.spore, 1.5, x, 0.8, z, 0.8, 1.6);
    },
  },
  bogBurst: {
    play(fx, x, z, r) {
      splash(fx, x, z, r, 1.9, MURK);
      fx.rim(MURK.fume, 10, x, z, r * 0.5, r * 0.8, 1);
    },
  },
  bogLaid: { play: (fx, x, z, r, seconds) => cloud(fx, x, z, r, seconds, MURK) },

  // 烈焰足跡
  scorch: {
    most: 5,
    play(fx, x, z) {
      fx.pillar(x, z, TONES.fire, 0.3, 0.4, 3.2);
      fx.burst(LOOK.flame, 4, x, 0.2, z, 1, 3);
      fx.burst(LOOK.ember, 5, x, 0.4, z, 2.6, 6);
      fx.mark(MARK.flash, x, z, 0.9, 0.3, TONES.fire, { from: 0.4 });
    },
  },
  firestorm: {
    play(fx, x, z, r) {
      fx.mark(MARK.swirl, x, z, r * 1.25, 0.95, TONES.fire, { param: 2.6 });
      fx.mark(MARK.glow, x, z, r * 1.9, 0.6, TONES.fire);
      fx.mark(MARK.shock, x, z, r * 1.2, 0.4, TONES.fire, { from: 0.3, param: 0.2 });
      funnel(fx, x, z, r * 0.95, 3.6, TONES.fire, 0.45);
      funnel(fx, x, z, r * 0.8, 3.2, TONES.fire, 0.8);
      fx.spiral(LOOK.fireBall, 14, x, z, r * 0.25, r * 0.8, 11, 7, 0.1, 0.45);
      fx.spiral(LOOK.risingEmber, 18, x, z, r * 0.4, r * 1.2, 9, 6, 0.2, 0.5);
    },
  },
  starMark: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.target, x, z, r, seconds, TONES.comet);
      fallingRock(fx, x, z, r * 0.8, seconds, COMET);
    },
  },
  shootingStar: {
    play(fx, x, z, r) {
      explode(fx, x, z, r, 1.5, COMET);
      fx.mark(MARK.cracks, x, z, r * 1.1, 1.8, TONES.comet);
      fx.mark(MARK.rays, x, z, r * 1.6, 0.4, TONES.comet);
      fx.burst(LOOK.holyStar, 5, x, 0.5, z, r * 3, 6);
      fx.burst(COMET.ember, 12, x, 0.5, z, r * 4, 8);
    },
  },

  // 迴旋飛斧
  axeThrow: {
    play(fx, x, z, r) {
      fx.slash(x, z, random() * TAU, 2.2, r, r * 0.4, TONES.steel, 0.24, { alpha: 0.8 });
    },
  },
  axeHit: {
    most: 8,
    play(fx, x, z, _r, heading) {
      fx.fan(LOOK.steelSpark, 4, x, 0.8, z, heading, 0.9, 7, 3);
      fx.slash(x, z, heading, 1.3, 0.9, 0.3, TONES.steel, 0.16);
    },
  },
  twinThrow: {
    play(fx, x, z, r) {
      whirl(fx, x, z, r * 1.3, TONES.earth);
      fx.rim(LOOK.goldSpark, 12, x, z, r, 6, 2, 4);
    },
  },
  greatAxeHit: {
    most: 4,
    play(fx, x, z, _r, heading) {
      fx.slash(x, z, heading, 1.5, 1.7, 0.7, TONES.steel, 0.26);
      fx.mark(MARK.shock, x, z, 1.7, 0.3, TONES.steel, { from: 0.3, param: 0.24 });
      fx.fan(LOOK.steelSpark, 8, x, 0.8, z, heading, 0.8, 10, 4);
      fx.burst(LOOK.stoneChip, 3, x, 0.3, z, 4, 6);
    },
  },
  axeCircle: {
    every: 0.35,
    play(fx, x, z, r) {
      fx.rim(LOOK.steelSpark, 6, x, z, r, 2, 2, 9);
      fx.slash(x, z, random() * TAU, 2.6, r * 1.2, r * 0.22, TONES.storm, 0.4, { alpha: 0.6 });
    },
  },

  // 守護飛盾
  shieldHit: {
    most: 6,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.1, 0.26, TONES.storm, { from: 0.3, param: 0.28 });
      fx.burst(LOOK.steelSpark, 4, x, 0.9, z, 6, 3);
    },
  },
  holyShieldHit: {
    most: 6,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.2, 0.3, TONES.holy, { from: 0.3, param: 0.28 });
      fx.spark(LOOK.holyStar, x, 1, z, 0, 1, 0);
      fx.burst(LOOK.goldSpark, 4, x, 0.9, z, 6, 3);
    },
  },
  spikeHit: {
    most: 6,
    play(fx, x, z) {
      fx.mark(MARK.rays, x, z, 1.2, 0.26, TONES.blood);
      fx.burst(LOOK.goldSpark, 4, x, 0.9, z, 7, 3);
      fx.burst(LOOK.bloodDrop, 3, x, 0.8, z, 4, 3);
    },
  },
  shieldBurst: {
    play(fx, x, z, r) {
      runes(fx, x, z, 2.2, TONES.storm, 0.7);
      fx.mark(MARK.shock, x, z, r, 0.55, TONES.storm, { from: 0.2, param: 0.18 });
      fx.mark(MARK.glow, x, z, r * 0.7, 0.45, TONES.storm);
      fx.rim(LOOK.voltSpark, 16, x, z, 1.4, 14, 1.4);
    },
  },

  // 破陣長槍
  lanceThrust: {
    play(fx, x, z, length, heading) {
      thrust(fx, x, z, length, heading, TONES.steel, 0.3);
    },
  },
  flurryThrust: {
    play(fx, x, z, length, heading) {
      thrust(fx, x, z, length, heading, TONES.storm, 0.24);
      fx.fan(LOOK.voltSpark, 4, x, 0.8, z, heading, 0.3, length * 2.6, 1.4);
    },
  },
  crossThrust: {
    play(fx, x, z, length, heading) {
      thrust(fx, x, z, length, heading, TONES.holy, 0.3);
      fx.burst(LOOK.holyStar, 1.6, x + cos(heading) * length, 0.7, z + sin(heading) * length, 2, 2);
    },
  },
  crossLances: {
    play(fx, x, z) {
      runes(fx, x, z, 1.9, TONES.holy, 0.6);
      fx.mark(MARK.glow, x, z, 3.4, 0.4, TONES.holy);
      fx.mark(MARK.rays, x, z, 2.6, 0.4, TONES.holy);
      fx.pillar(x, z, TONES.holy, 0.5, 0.4, 3.5, { alpha: 0.6 });
      fx.spark(LOOK.holyFlash, x, 0.7, z, 0, 0, 0);
      fx.burst(LOOK.holyStar, 6, x, 0.8, z, 5, 4);
    },
  },
  dragonThrust: {
    play(fx, x, z, length, heading) {
      const c = cos(heading);
      const s = sin(heading);
      thrust(fx, x, z, length, heading, TONES.fire, 0.75);
      fx.thrust(x, z, x + c * length, z + s * length, TONES.holy, 0.34, 0.4);
      // The dragon's breath curls off the spear as it goes.
      for (let k = 0; k < 14; k++) {
        const d = (k / 14) * length;
        const side = sin(k * 1.1) * 0.9;
        const look = k % 2 ? LOOK.fireBall : LOOK.ember;
        const vx = c * 3 - s * side * 2;
        fx.spark(look, x + c * d - s * side, 0.7, z + s * d + c * side, vx, 2, s * 3, k / 140);
      }
      fx.mark(MARK.shock, x, z, 1.8, 0.3, TONES.fire, { from: 0.3, param: 0.2 });
      // The ground it flew over catches fire behind it.
      for (let d = 1.5; d < length; d += 1.7)
        fx.mark(MARK.flash, x + c * d, z + s * d, 1, 0.45, TONES.fire, { from: 0.5, delay: 0.05 + d / 60 });
    },
  },
  dragonTip: {
    play(fx, x, z) {
      explode(fx, x, z, 1.7, 1.1);
      fx.mark(MARK.rays, x, z, 2.6, 0.4, TONES.holy);
    },
  },
  lanceHit: {
    most: 10,
    play(fx, x, z) {
      fx.burst(LOOK.steelSpark, 3, x, 0.8, z, 5, 3);
    },
  },
  lancePierce: {
    play(fx, x, z) {
      fx.spark(LOOK.hitFlash, x, 0.9, z, 0, 0, 0);
      fx.mark(MARK.rays, x, z, 1.6, 0.35, TONES.holy);
      fx.mark(MARK.shock, x, z, 1.4, 0.3, TONES.holy, { from: 0.3, param: 0.24 });
      fx.burst(LOOK.goldSpark, 8, x, 0.9, z, 8, 4);
    },
  },

  // Passives' awakenings and the hero.
  // A grown build crits many times a second, so a crit is a glint on the enemy it struck, no wider
  // than the enemy and gone at once: a bigger look would lie over the whole fight.
  crit: {
    most: 3,
    play(fx, x, z) {
      fx.spark(LOOK.glint, x, 1, z, 0, 0, 0);
      fx.burst(LOOK.goldSpark, 3, x, 0.9, z, 5, 3);
    },
  },
  deadlyCrit: {
    most: 2,
    play(fx, x, z) {
      // Two small cuts, crossed.
      fx.thrust(x - 0.6, z - 0.45, x + 0.6, z + 0.45, TONES.blood, 0.1, 0.18);
      fx.thrust(x + 0.6, z - 0.45, x - 0.6, z + 0.45, TONES.blood, 0.1, 0.18);
      fx.spark(DEADLY_GLINT, x, 1, z, 0, 0, 0);
      fx.burst(DEADLY_SPARK, 4, x, 0.9, z, 6, 3.5);
    },
  },
  warhorn: {
    play(fx, x, z) {
      for (let k = 0; k < 3; k++)
        fx.mark(MARK.shock, x, z, 5, 0.7, TONES.holy, { from: 0.05, param: 0.12, delay: k * 0.14 });
      runes(fx, x, z, 2.4, TONES.holy, 1.1);
      fx.pillar(x, z, TONES.holy, 0.8, 0.8, 6, { follow: true, alpha: 0.6 });
      fx.rise(LOOK.holyMote, 18, x, z, 2.4, 2.6, 0.4);
    },
  },
  heroDodge: {
    play(fx, x, z, _r, heading) {
      const back = heading + Math.PI;
      fx.slash(x, z, heading, 2, 1.6, 0.5, TONES.wind, 0.34);
      fx.slash(x, z, back, 1.4, 1.1, 0.35, TONES.wind, 0.3, { alpha: 0.7 });
      fx.fan(LOOK.gust, 9, x, 0.7, z, back, 0.6, 12, 1);
      fx.fan(LOOK.leaf, 5, x, 0.5, z, back, 0.9, 6, 3);
      fx.mark(MARK.swirl, x, z, 1.6, 0.6, TONES.wind, { param: -2 });
    },
  },
  heroRally: {
    play(fx, x, z) {
      judge(fx, x, z, 2.4, 1.1);
      runes(fx, x, z, 3.2, TONES.holy, 2);
      fx.mark(MARK.shock, x, z, 6, 0.8, TONES.holy, { from: 0.1, param: 0.14 });
      fx.mark(MARK.shock, x, z, 7.5, 1, TONES.holy, { from: 0.1, param: 0.1, delay: 0.15 });
      fx.rise(LOOK.goldPlus, 14, x, z, 2.2, 2.4, 0.9, false);
      fx.spiral(LOOK.holyMote, 30, x, z, 2.4, 0.6, 4, 3.2, 0.1, 0.9);
    },
  },
  heroWings: {
    play(fx, x, z) {
      judge(fx, x, z, 3, 1.2);
      runes(fx, x, z, 4, TONES.holy, 1.6);
      fx.mark(MARK.shock, x, z, 8, 0.9, TONES.holy, { from: 0.1, param: 0.12 });
      fx.burst(LOOK.holyStar, 20, x, 1, z, 9, 6);
    },
  },
  thorns: {
    every: 0.1,
    play(fx, x, z, r) {
      const reach = r || 2;
      spikes(fx, x, z, reach * 0.75, 12, 1, TONES.wind, 0.6);
      fx.mark(MARK.shock, x, z, reach, 0.35, TONES.wind, { from: 0.3, param: 0.2 });
      fx.rim(LOOK.leaf, 8, x, z, reach * 0.6, 4, 3);
    },
  },
  wellspring: {
    every: 0.8,
    play(fx, x, z) {
      healing(fx, x, z, 1.5, TONES.heal, LOOK.heart);
      fx.mark(MARK.ripple, x, z, 2.2, 1.1, TONES.frost, { param: 2.4, alpha: 0.8 });
    },
  },
  bloodRite: {
    play(fx, x, z) {
      fx.mark(MARK.rune, x, z, 1.9, 1.1, TONES.blood, { param: -1.6 });
      fx.spiral(LOOK.bloodDrop, 26, x, z, 3, 0.2, 4, 1.2, 0.2, 0.35, true);
      healing(fx, x, z, 1.2, TONES.blood, LOOK.heart);
    },
  },
  // (Twice, as the shot is. It comes more than once a second to who has 連環符: it stays at the hero's feet.)
  echo: {
    every: 0.2,
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.5, 0.3, TONES.wind, { from: 0.4, param: 0.16 });
      fx.mark(MARK.shock, x, z, 1.9, 0.36, TONES.wind, { from: 0.4, param: 0.14, delay: 0.1 });
    },
  },
  gravity: {
    play(fx, x, z) {
      fx.mark(MARK.swirl, x, z, 5, 1, TONES.storm, { param: 1.8, alpha: 0.7 });
      fx.mark(MARK.ripple, x, z, 5, 0.9, TONES.storm, { param: -2, alpha: 0.6 });
      fx.spiral(LOOK.gemMote, 40, x, z, 5, 0.3, 4, 0.6, 0.2, 0.5, true);
    },
  },

  // Healing: only ever the light round whoever is healed.
  heal: {
    most: 8,
    play: (fx, x, z) => healing(fx, x, z, 1.05, TONES.heal, LOOK.heart),
  },
  bloom: {
    play(fx, x, z, r) {
      fx.mark(MARK.ripple, x, z, r, 1.1, TONES.heal, { param: 3, alpha: 0.8 });
      fx.mark(MARK.shock, x, z, r, 0.6, TONES.heal, { from: 0.1, param: 0.16 });
      fx.rise(LOOK.heart, 3 * r, x, z, r * 0.9, 1.8, 0.4);
      fx.rise(LOOK.leaf, 4 * r, x, z, r * 0.9, 2, 0.4);
    },
  },
  firstAid: {
    play(fx, x, z, r) {
      fx.mark(MARK.ripple, x, z, r, 1, TONES.heal, { param: 2.6 });
      fx.mark(MARK.shock, x, z, r, 0.5, TONES.heal, { from: 0.1, param: 0.18 });
      fx.rise(LOOK.heart, 4 * r, x, z, r * 0.9, 2, 0.35);
    },
  },
  rebirth: { play: (fx, x, z) => healing(fx, x, z, 1.4, TONES.holy, LOOK.goldPlus) },
  // 叫陣 won: the winner takes heart.
  duelWon: {
    play(fx, x, z) {
      healing(fx, x, z, 1.7, TONES.heal, LOOK.heart);
      fx.mark(MARK.shock, x, z, 2.6, 0.7, TONES.holy, { from: 0.15, param: 0.07 });
      fx.rise(LOOK.goldPlus, 6, x, z, 1.5, 2.6, 0.5);
    },
  },
  soldierRevive: {
    play(fx, x, z) {
      healing(fx, x, z, 1.2, TONES.holy, LOOK.goldPlus);
      runes(fx, x, z, 1.3, TONES.holy, 0.8);
    },
  },

  // Soldiers.
  soldierHit: {
    most: 10,
    play(fx, x, z, r) {
      if (r >= 0.75) fx.slash(x, z, random() * TAU, 1.6, r * 1.1, r * 0.4, TONES.steel, 0.2, { alpha: 0.85 });
      fx.burst(LOOK.steelSpark, r > 0 ? 3 : 2, x, 0.7, z, 4.5, 2.6);
    },
  },
  shotHit: {
    most: 8,
    play(fx, x, z) {
      fx.burst(LOOK.goldSpark, 3, x, 0.8, z, 4.5, 2.6);
    },
  },
  soldierBlast: { play: (fx, x, z, r) => explode(fx, x, z, max(0.9, r), 0.55) },
  soldierSlam: {
    most: 4,
    play: (fx, x, z, r) => shatterGround(fx, x, z, r, 0.55),
  },
  warDrum: {
    play(fx, x, z, r) {
      pulse(fx, x, z, r, DRUM);
      fx.rim(LOOK.dust, 5, x, z, 0.8, 3, 0.8);
    },
  },
  runePulse: {
    play(fx, x, z, r) {
      pulse(fx, x, z, r, TONES.storm);
      runes(fx, x, z, min(r, 1.8), TONES.storm, 0.8);
    },
  },
  curse: {
    play(fx, x, z, r) {
      pulse(fx, x, z, r, TONES.shadow);
      fx.mark(MARK.swirl, x, z, min(r, 2), 0.8, TONES.shadow, { param: 1.6 });
      fx.rise(LOOK.voidMote, 10, x, z, r * 0.8, 1.4, 0.3);
    },
  },
  dread: {
    play(fx, x, z, r) {
      fx.mark(MARK.swirl, x, z, r, 0.9, TONES.shadow, { param: 2 });
      fx.mark(MARK.web, x, z, r, 0.6, TONES.arcane);
      spikes(fx, x, z, r * 0.6, 12, 0.8, TONES.shadow, 0.8);
      fx.rise(LOOK.voidWisp, 8, x, z, r * 0.8, 1.2, 0.2);
    },
  },
  burningGround: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.fire, x, z, r * 1.08, seconds, TONES.fire);
      fx.rise(LOOK.flame, 3.5 * seconds, x, z, r * 0.75, 0.9, max(0, seconds - 0.6));
      fx.rise(LOOK.risingEmber, 2 * seconds, x, z, r * 0.8, 1.6, max(0, seconds - 0.6));
    },
  },
  thornGround: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.ripple, x, z, r, seconds, TONES.wind, { param: 1.4, alpha: 0.5 });
      spikes(fx, x, z, r * 0.8, 9, 0.6, TONES.wind, seconds);
      spikes(fx, x, z, r * 0.4, 5, 0.5, TONES.wind, seconds, false, 0.06);
      fx.burst(LOOK.leaf, 6, x, 0.4, z, 3, 3);
    },
  },
  venomGround: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.bog, x, z, r * 1.06, seconds, TONES.venom);
      fx.rise(LOOK.spore, 3 * seconds, x, z, r * 0.85, 0.9, max(0, seconds - 0.8));
    },
  },
  holyGround: {
    play(fx, x, z, r, seconds) {
      fx.mark(MARK.rune, x, z, r, seconds, TONES.holy, { param: 0.4 });
      fx.rise(LOOK.holyMote, 4 * seconds, x, z, r * 0.85, 1.4, max(0, seconds - 0.8));
    },
  },
  hellfire: { play: (fx, x, z, r) => explode(fx, x, z, r, 0.6) },
  blessing: {
    play(fx, x, z, r) {
      pulse(fx, x, z, r, TONES.holy);
      runes(fx, x, z, min(r, 1.8), TONES.holy, 0.8);
      fx.rise(LOOK.holyMote, 8, x, z, r * 0.8, 1.8, 0.3);
    },
  },
  miasma: {
    play(fx, x, z, r) {
      pulse(fx, x, z, r, TONES.venom);
      fx.rise(LOOK.fume, 7, x, z, r * 0.8, 0.9, 0.25);
      fx.rise(LOOK.spore, 10, x, z, r * 0.9, 1.1, 0.3);
    },
  },
  venom: {
    most: 4,
    play(fx, x, z) {
      fx.burst(LOOK.venomDrop, 3, x, 0.7, z, 1.8, 3);
    },
  },
  plague: {
    play(fx, x, z, r) {
      splash(fx, x, z, max(1.2, r), 0.6, VENOM);
    },
  },
  shieldUp: {
    play(fx, x, z) {
      runes(fx, x, z, 1.7, TONES.storm, 0.9);
      fx.pillar(x, z, TONES.storm, 0.8, 0.6, 3.4, { alpha: 0.5 });
      fx.mark(MARK.shock, x, z, 2.2, 0.45, TONES.storm, { from: 0.2, param: 0.2 });
    },
  },
  smite: { play: (fx, x, z, r) => judge(fx, x, z, r) },
  lastStand: {
    play(fx, x, z) {
      judge(fx, x, z, 2, 1);
      runes(fx, x, z, 2.6, TONES.holy, 1.4);
    },
  },
  frenzy: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.blood, 1, 0.9, 7, { follow: true, alpha: 0.8 });
      fx.mark(MARK.rays, x, z, 3, 0.6, TONES.blood, { param: 2 });
      fx.mark(MARK.shock, x, z, 3.4, 0.5, TONES.blood, { from: 0.15, param: 0.18 });
      fx.spiral(LOOK.goldSpark, 20, x, z, 1, 1.4, 9, 5, 0.2, 0.3, true);
    },
  },
  brace: {
    play(fx, x, z) {
      runes(fx, x, z, 1.1, TONES.steel, 0.9);
      fx.pillar(x, z, TONES.steel, 0.6, 0.9, 2.4, { alpha: 0.6 });
      // Three bands of steel close round the soldier.
      for (let k = 0; k < 3; k++) {
        const options = { y: 0.3 + 0.55 * k, delay: 0.08 * k };
        fx.slash(x, z, random() * TAU, 3, 0.85, 0.22, TONES.steel, 0.5, options);
      }
      fx.rim(LOOK.steelSpark, 6, x, z, 0.8, 2, 3);
    },
  },
  drillStrike: {
    most: 3,
    play(fx, x, z) {
      fx.spark(LOOK.glint, x, 1, z, 0, 0, 0);
      fx.burst(LOOK.goldSpark, 4, x, 0.8, z, 6, 3.5);
    },
  },
  recruit: {
    play(fx, x, z) {
      runes(fx, x, z, 1.5, TONES.holy, 1);
      fx.pillar(x, z, TONES.holy, 0.6, 0.8, 7, { alpha: 0.7 });
      fx.rise(LOOK.holyMote, 12, x, z, 1, 2.4, 0.4);
    },
  },
  merge: {
    play(fx, x, z) {
      judge(fx, x, z, 1.6, 0.9);
      runes(fx, x, z, 2.2, TONES.holy, 1.3);
      fx.spiral(LOOK.holyStar, 14, x, z, 2.4, 0.3, 6, 1.8, 0.2, 0.4);
    },
  },

  promote: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.holy, 0.7, 1.1, 10, { alpha: 0.75 });
      runes(fx, x, z, 2.4, TONES.holy, 1.6);
      fx.mark(MARK.shock, x, z, 3.4, 0.6, TONES.holy, { from: 0.1, param: 0.14 });
      fx.spiral(LOOK.holyStar, 18, x, z, 2.2, 0.4, 5, 2.6, 0.2, 0.6);
      fx.rise(LOOK.goldPlus, 8, x, z, 0.9, 2.2, 0.8);
    },
  },

  // Great moments of a run.
  relicDrop: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.holy, 0.5, 0.9, 12, { alpha: 0.7 });
      fx.mark(MARK.shock, x, z, 2.6, 0.5, TONES.holy, { from: 0.1, param: 0.16 });
      fx.burst(LOOK.goldSpark, 14, x, 0.5, z, 5, 6);
      fx.burst(LOOK.holyStar, 5, x, 0.6, z, 4, 3);
    },
  },
  relicPickup: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 2, 0.4, TONES.holy, { from: 0.1, param: 0.2 });
      fx.spiral(LOOK.holyMote, 14, x, z, 1.4, 0.3, 6, 2.6, 0.2, 0.3, true);
    },
  },
  levelUp: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.holy, 0.9, 1, 9, { follow: true, alpha: 0.75 });
      runes(fx, x, z, 2.2, TONES.holy, 1.4);
      fx.mark(MARK.shock, x, z, 4, 0.6, TONES.holy, { from: 0.1, param: 0.14 });
      fx.spiral(LOOK.holyMote, 24, x, z, 1.4, 0.8, 5, 3.4, 0.1, 0.5, true);
    },
  },
  evolve: {
    play(fx, x, z) {
      judge(fx, x, z, 3, 1.3);
      runes(fx, x, z, 4.2, TONES.holy, 2);
      fx.mark(MARK.swirl, x, z, 5, 1.2, TONES.arcane, { param: 1.6 });
      fx.mark(MARK.shock, x, z, 8, 0.9, TONES.holy, { from: 0.05, param: 0.12 });
      fx.mark(MARK.shock, x, z, 9, 1.1, TONES.arcane, { from: 0.05, param: 0.1, delay: 0.16 });
      fx.burst(LOOK.holyStar, 24, x, 1, z, 10, 7);
      fx.spiral(LOOK.violetStar, 24, x, z, 4, 0.4, 5, 2.4, 0.2, 0.6);
    },
  },
  awaken: {
    play(fx, x, z) {
      judge(fx, x, z, 2.2, 1);
      runes(fx, x, z, 3, TONES.arcane, 1.6);
      fx.mark(MARK.shock, x, z, 6, 0.8, TONES.arcane, { from: 0.05, param: 0.12 });
      fx.burst(LOOK.violetStar, 20, x, 1, z, 8, 6);
    },
  },
  soulLantern: {
    play(fx, x, z, r) {
      pulse(fx, x, z, r, TONES.frost);
      fx.rim(LOOK.healMote, 18, x, z, r * 0.3, r * 1.4, 2);
      fx.mark(MARK.rune, x, z, min(r, 2.4), 0.9, TONES.frost, { param: -1.2 });
    },
  },
  bannerCapture: {
    play(fx, x, z, r) {
      judge(fx, x, z, 2, 1.1);
      fx.mark(MARK.shock, x, z, r * 1.2, 0.8, TONES.holy, { from: 0.1, param: 0.14 });
    },
  },
  chestOpen: {
    play(fx, x, z) {
      fx.mark(MARK.rays, x, z, 3, 0.8, TONES.holy, { param: 0.8 });
      fx.pillar(x, z, TONES.holy, 0.9, 1.1, 8, { alpha: 0.7 });
      fx.burst(LOOK.goldSpark, 18, x, 0.6, z, 6, 9);
    },
  },

  // The dead are called up round (x, z).
  summon: {
    play(fx, x, z) {
      runes(fx, x, z, 1.9, NECRO, 1);
      fx.mark(MARK.swirl, x, z, 2.2, 0.9, NECRO, { param: -1.4, alpha: 0.8 });
      fx.pillar(x, z, NECRO, 0.7, 0.8, 5, { alpha: 0.6 });
      fx.rise(NECRO_WISP, 6, x, z, 1.5, 1.6, 0.3);
      fx.spiral(NECRO_MOTE, 18, x, z, 1.6, 0.5, 4, 2.6, 0.1, 0.4);
    },
  },

  // An enemy's blow lands and breaks the ground: the one look here in the enemy's red.
  strike: {
    most: 5,
    play(fx, x, z, size) {
      if (size <= 0) return;
      const r = min(size, 4.5);
      fx.mark(MARK.shock, x, z, r, 0.35, HOSTILE, { from: 0.35, param: 0.2 });
      if (r >= 1.5) fx.mark(MARK.cracks, x, z, r * 0.95, 1.1, HOSTILE);
      fx.rim(LOOK.dust, 4 + r * 2, x, z, r * 0.5, r * 0.9, 0.8);
      fx.burst(LOOK.stoneChip, 3 + r * 1.5, x, 0.2, z, 2 + r * 1.6, 6);
    },
  },

  // The crowd falling: small, quick and out of the way.
  enemyDeath: {
    most: 24,
    play(fx, x, z) {
      fx.spark(LOOK.pop, x, 0.7, z, 0, 0, 0);
      fx.burst(LOOK.ash, 3, x, 0.4, z, 1.6, 1.2);
      fx.burst(LOOK.bone, 3, x, 0.6, z, 3.4, 4.5);
    },
  },
  eliteDeath: {
    play(fx, x, z) {
      // What held it together blows apart…
      fx.mark(MARK.glow, x, z, 5.5, 0.7, TONES.arcane);
      fx.mark(MARK.flash, x, z, 2.6, 0.55, TONES.arcane, { from: 0.2 });
      fx.mark(MARK.rays, x, z, 4.2, 0.7, TONES.holy, { param: 0.8 });
      fx.mark(MARK.shock, x, z, 4, 0.6, TONES.holy, { from: 0.1, param: 0.16 });
      fx.mark(MARK.shock, x, z, 5.2, 0.8, TONES.shadow, { from: 0.1, param: 0.14, delay: 0.1 });
      fx.mark(MARK.scorch, x, z, 2.2, 2.6, TONES.shadow);
      fx.spark(LOOK.holyFlash, x, 1, z, 0, 0, 0);
      fx.burst(LOOK.goldSpark, 20, x, 0.8, z, 9, 7);
      fx.burst(LOOK.violetStar, 14, x, 1, z, 8, 6);
      fx.burst(LOOK.voidWisp, 9, x, 0.6, z, 4, 3);
      fx.rim(LOOK.ash, 10, x, z, 0.8, 4, 1.4);
      // … and the soul in it goes up.
      fx.pillar(x, z, TONES.arcane, 0.8, 0.9, 9, { alpha: 0.8 });
      fx.spiral(LOOK.voidMote, 26, x, z, 1.1, 0.3, 6, 5, 0.3, 0.6);
    },
  },
  bossDeath: {
    play(fx, x, z) {
      // It blows up where it stood…
      explode(fx, x, z, 3.4, 3);
      fx.mark(MARK.cracks, x, z, 4.6, 5, TONES.fire);
      fx.burst(LOOK.fireStar, 26, x, 1, z, 11, 11);
      fx.burst(LOOK.stoneChip, 18, x, 0.4, z, 7, 10);
      // … and again and again round the wreck, which burns on.
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4 + random();
        const out = 1 + 0.35 * k;
        const r = 1.1 + random() * 0.6;
        explode(fx, x + cos(a) * out, z + sin(a) * out, r, 1, FIRE, 0.3 + 0.17 * k);
      }
      fx.mark(MARK.fire, x, z, 2.6, 3.4, TONES.fire);
      fx.rise(LOOK.flame, 40, x, z, 2.2, 1.6, 2.6);
      fx.rise(LOOK.risingEmber, 44, x, z, 2.6, 3, 3);
      fx.rise(LOOK.smoke, 22, x, z, 1.8, 2.4, 2.4);
      fx.pillar(x, z, TONES.holy, 2, 1.6, 14);
      fx.mark(MARK.rays, x, z, 7, 1.2, TONES.holy, { param: 0.6 });
      for (let k = 0; k < 3; k++)
        fx.mark(MARK.shock, x, z, 7 + k * 2, 0.9, TONES.holy, { from: 0.05, param: 0.1, delay: k * 0.18 });
      fx.burst(LOOK.goldSpark, 40, x, 1, z, 14, 11);
      fx.burst(LOOK.holyStar, 24, x, 1, z, 9, 8, 0.1);
      fx.rim(LOOK.ash, 16, x, z, 1.4, 6, 2);
    },
  },

  // ---------- 通天塔 ----------
  towerRise: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.holy, 0.9, 1.3, 12, { alpha: 0.6 });
      fx.mark(MARK.cracks, x, z, 4, 3.5, TONES.earth);
      fx.mark(MARK.shock, x, z, 6, 0.9, TONES.holy, { from: 0.1, param: 0.1 });
      fx.rim(LOOK.dust, 24, x, z, 2.4, 2.4, 1.4);
      fx.burst(LOOK.stoneChip, 20, x, 0.4, z, 6, 10);
    },
  },
  towerEnter: {
    play(fx, x, z) {
      runes(fx, x, z, 2.6, TONES.arcane, 1.2);
      fx.mark(MARK.shock, x, z, 5, 0.7, TONES.arcane, { from: 0.1, param: 0.12 });
    },
  },
  towerLeave: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.holy, 0.5, 0.8, 9, { alpha: 0.6 });
      fx.mark(MARK.shock, x, z, 4, 0.6, TONES.holy, { from: 0.1, param: 0.12 });
    },
  },
  towerClear: {
    play(fx, x, z, r) {
      // One thin ring runs all the way to the edge of the arena.
      fx.mark(MARK.shock, x, z, r, 1.1, TONES.holy, { from: 0.05, param: 0.04 });
      fx.spiral(LOOK.holyStar, 24, x, z, 2.4, 0.4, 5, 2.6, 0.2, 0.8);
      fx.rise(LOOK.goldPlus, 12, x, z, 1.4, 2.4, 1);
    },
  },
  starFall: {
    play(fx, x, z, r) {
      fx.pillar(x, z, TONES.holy, 0.35, 0.4, 11, { alpha: 0.7 });
      explode(fx, x, z, r * 0.65, 0.6);
      fx.mark(MARK.shock, x, z, r, 0.4, TONES.holy, { from: 0.2, param: 0.12 });
      fx.burst(LOOK.holyStar, 8, x, 0.6, z, 6, 6);
    },
    every: 0.1,
  },
  lawSplit: {
    play(fx, x, z, r) {
      runes(fx, x, z, r, TONES.arcane, 1);
      fx.mark(MARK.shock, x, z, r + 1, 0.6, TONES.arcane, { from: 0.1, param: 0.14 });
    },
  },
  lawRise: {
    play(fx, x, z) {
      fx.pillar(x, z, TONES.shadow, 0.8, 1.1, 9, { alpha: 0.75 });
      runes(fx, x, z, 2.4, TONES.shadow, 1.2);
    },
  },
  shieldBreak: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r + 2.4, 0.5, TONES.holy, { from: 0.2, param: 0.14 });
      fx.burst(LOOK.goldSpark, 26, x, 1, z, 8, 7);
      fx.burst(LOOK.stoneChip, 8, x, 1, z, 6, 6);
    },
  },
  mistStep: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.8, TONES.frost, { from: 0.15, param: 0.12 });
    },
  },
  arenaSpring: {
    play(fx, x, z, r) {
      fx.mark(MARK.shock, x, z, r, 0.6, TONES.holy, { from: 0.5, param: 0.04 });
    },
  },
};

/** A flask (or a body) bursting in a splash of poison. */
function splash(fx: Effects, x: number, z: number, r: number, power: number, brew: Brew): void {
  fx.mark(MARK.flash, x, z, r * 0.7, 0.35, brew.tone, { from: 0.4 });
  fx.mark(MARK.shock, x, z, r * 1.05, 0.4, brew.tone, { from: 0.25, param: 0.22 });
  fx.burst(brew.drop, 10 * power, x, 0.4, z, r * 2, 6);
  fx.burst(brew.fume, 4 * power, x, 0.3, z, r * 1.2, 1.4);
  fx.burst(LOOK.glass, 3 * power, x, 0.6, z, 4, 5);
}

/** Poison lying on the ground for `seconds`, bubbling and fuming. */
function cloud(fx: Effects, x: number, z: number, r: number, seconds: number, brew: Brew): void {
  fx.mark(MARK.bog, x, z, r * 1.06, seconds, brew.tone);
  const over = max(0, seconds - 1);
  fx.rise(brew.spore, 2.6 * r * seconds * 0.6, x, z, r * 0.85, 0.9, over);
  fx.rise(brew.fume, 1.1 * r * seconds * 0.6, x, z, r * 0.8, 0.5, over);
}

/** A lance run out along `heading`, with what flies off its point. */
function thrust(
  fx: Effects,
  x: number,
  z: number,
  length: number,
  heading: number,
  tone: Tone,
  width: number,
): void {
  const c = cos(heading);
  const s = sin(heading);
  const ex = x + c * length;
  const ez = z + s * length;
  fx.thrust(x + c * 0.3, z + s * 0.3, ex, ez, tone, width, 0.3);
  fx.mark(MARK.shock, ex, ez, 0.9, 0.26, tone, { from: 0.3, param: 0.3 });
  fx.spark(LOOK.bigSpark, ex, 0.75, ez, 0, 0, 0, 0.05);
  fx.fan(LOOK.steelSpark, 5, x + c, 0.8, z + s, heading, 0.25, length * 2.4, 1.2);
}

/** Plays SPECTACLES for the cues it hears, no more of each than the table allows. */
export class Spectacles implements Cues {
  /** Per cue: when its current moment began, and how many were shown in it. */
  private readonly moments = new Map<CueName, { since: number; shown: number }>();

  constructor(private readonly effects: Effects) {}

  emit(name: CueName, x = 0, z = 0, size = 0, value = 0): void {
    const s = SPECTACLES[name];
    if (!s || !this.due(name, s)) return;
    s.play(this.effects, x, z, size, value);
  }

  private due(name: CueName, { every, most = every === undefined ? 0 : 1 }: Spectacle): boolean {
    if (most === 0) return true;
    const { now } = this.effects;
    let m = this.moments.get(name);
    if (!m) this.moments.set(name, (m = { since: now, shown: 0 }));
    // (The clock starts over with a new run.)
    if (now < m.since || now - m.since >= (every ?? MOMENT)) {
      m.since = now;
      m.shown = 0;
    }
    return m.shown++ < most;
  }
}
