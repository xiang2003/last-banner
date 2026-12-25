import type { ForestBossCue } from "../game/forestBossCues";
import type { Effects } from "./Effects";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES, toneOf } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What 千年古森's bosses look like as they act; spread into SPECTACLES. The rest is ForestBossView's. */
const { cos, sin, PI } = Math;

const leaf = (color: number, endColor: number) =>
  sparkLook({
    shape: SPARK.petal,
    color,
    endColor,
    life: 1.1,
    size: 0.24,
    endSize: 0.12,
    gravity: 2.4,
    drag: 1.6,
    spin: 2,
    solid: true,
  });
const GREEN = leaf(0xb8f080, 0x5a9a3a);
const GOLD = leaf(0xffe89a, 0xd0a030);
const RUST = leaf(0xf8b050, 0xb06028);
const SNOW = sparkLook({
  shape: SPARK.snow,
  color: 0xffffff,
  endColor: 0xa8dcff,
  life: 1.3,
  size: 0.2,
  endSize: 0.1,
  gravity: 1.2,
  drag: 1.4,
});
/** What flies off a tree in spring, summer, autumn and winter. */
export const SEASON_SPARKS = [GREEN, GOLD, RUST, SNOW] as const;
const NOTE = sparkLook({
  shape: SPARK.star,
  color: 0xf0fff8,
  endColor: 0x7ad8b8,
  life: 0.8,
  size: 0.3,
  endSize: 0.08,
  gravity: -1.6,
  drag: 1.4,
});
const EARTH = sparkLook({
  shape: SPARK.chip,
  color: 0x8a6a44,
  endColor: 0x54402c,
  life: 0.7,
  size: 0.22,
  endSize: 0.12,
  gravity: 14,
  drag: 0.5,
  spin: 2,
  solid: true,
});
/** Her blades' own light. */
const HERS = toneOf(0xa8f0d8);
const SUMMER = toneOf(0xffd060);
const AUTUMN = toneOf(0xf0a848);

/** The turning of the year: its colour runs out from his feet, and what the season strews flies up. */
const turns = (fx: Effects, x: number, z: number, look: typeof GREEN, tone: typeof SUMMER) => {
  fx.mark(MARK.shock, x, z, 7, 0.9, tone, { from: 0.1, param: 0.16, alpha: 0.7 });
  fx.rim(look, 26, x, z, 1.2, 7, 5, 2);
  fx.rise(look, 14, x, z, 4, 2.2, 0.8);
};

export const FOREST_BOSS_SPECTACLES: Record<ForestBossCue, Spectacle> = {
  harpBegins: { play: (fx, x, z) => fx.spiral(NOTE, 10, x, z, 0.5, 1.5, 3, 1.4, 0.8, 0.6) },
  harpString: {
    play(fx, x, z, length, value) {
      const [dx, dz] = [cos(value), sin(value)];
      fx.thrust(x, z, x + dx * length, z + dz * length, TONES.wind, 0.1, 0.4);
      for (let k = 1; k < 5; k++)
        fx.burst(NOTE, 2, x + (dx * length * k) / 5, 0.5, z + (dz * length * k) / 5, 1, 2);
    },
  },
  harpSnaps: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 1.8, 0.4, TONES.wind, { from: 0.2, param: 0.2 });
      fx.burst(NOTE, 14, x, 1.1, z, 4, 3);
    },
  },
  seasonSpring: {
    play(fx, x, z) {
      // He comes up out of the ground: roots break through all round him.
      fx.mark(MARK.cracks, x, z, 3.4, 2.4, TONES.earth);
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * PI * 2;
        const r = 1.5 + (k % 3) * 0.7;
        fx.spike(x + cos(a) * r, z + sin(a) * r, 1.1 + (k % 2) * 0.5, a, TONES.earth, 1.6, true, k * 0.05);
      }
      fx.burst(EARTH, 22, x, 0.2, z, 4, 6);
      turns(fx, x, z, GREEN, TONES.venom);
    },
  },
  seasonSummer: { play: (fx, x, z) => turns(fx, x, z, GOLD, SUMMER) },
  seasonAutumn: { play: (fx, x, z) => turns(fx, x, z, RUST, AUTUMN) },
  seasonWinter: { play: (fx, x, z) => turns(fx, x, z, SNOW, TONES.frost) },
  groveNoon: { play: (fx, x, z, size) => fx.rim(GREEN, 12, x, z, size, 0.6, 1.4, 1.5) },
  groveGust: {
    play(fx, x, z, _size, wind) {
      for (let k = -3; k <= 3; k++)
        fx.fan(RUST, 3, x - sin(wind) * k * 2.4, 0.8, z + cos(wind) * k * 2.4, wind, 0.3, 9, 1);
    },
  },
  groveRoot: { play: (fx, x, z) => fx.burst(SNOW, 8, x, 0.2, z, 2.4, 3) },
  saplingSprouts: { play: (fx, x, z) => fx.burst(EARTH, 5, x, 0.1, z, 1.6, 3.2) },
  starStep: {
    play(fx, x, z, size, way) {
      const [dx, dz] = [cos(way) * size, sin(way) * size];
      fx.rift(x, z, x + dx, z + dz, HERS, 0.16, 0.9);
      fx.thrust(x, z, x + dx, z + dz, HERS, 0.2, 0.3);
      fx.fan(GREEN, 4, x + dx, 0.6, z + dz, way, 0.7, 4, 2);
    },
  },
  pirouette: {
    play(fx, x, z, size) {
      fx.mark(MARK.shock, x, z, size, 0.35, HERS, { from: 0.4, param: 0.16, alpha: 0.8 });
      fx.rim(GREEN, 10, x, z, size * 0.7, 1.5, 1.4, 7);
    },
  },
  shotBack: {
    most: 6,
    play: (fx, x, z, size, way) => fx.thrust(x, z, x + cos(way) * size, z + sin(way) * size, HERS, 0.1, 0.26),
  },
  saplingTrodden: {
    play(fx, x, z) {
      fx.burst(GREEN, 9, x, 0.6, z, 2.6, 3);
      fx.mark(MARK.shock, x, z, 0.9, 0.3, TONES.venom, { from: 0.3, param: 0.25 });
    },
  },
};
