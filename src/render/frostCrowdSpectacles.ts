import type { FrostCrowdCue } from "../game/enemies/frost/frostCues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { toneOf } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** What 霜嶺雪原's crowd does to the snow; spread into SPECTACLES. */
const COLD = toneOf(0x9cc8f0);
const { cos, sin } = Math;
/** The ground under the snow, where it is thrown open. */
const BARE = toneOf(0x6a7f9c);

const SNOW = sparkLook({
  shape: SPARK.puff,
  color: 0xf2f8ff,
  endColor: 0xa9c0de,
  life: 0.75,
  size: 0.3,
  endSize: 0.62,
  gravity: 5,
  drag: 2,
  solid: true,
});
const LUMP = sparkLook({
  shape: SPARK.chip,
  color: 0xffffff,
  endColor: 0xb4cbe6,
  life: 0.8,
  size: 0.24,
  endSize: 0.14,
  gravity: 14,
  drag: 0.4,
  spin: 2.4,
  solid: true,
});
const CLOD = sparkLook({
  shape: SPARK.chip,
  color: 0x7a604a,
  endColor: 0x46382c,
  life: 0.75,
  size: 0.2,
  endSize: 0.12,
  gravity: 14,
  drag: 0.4,
  spin: 2.4,
  solid: true,
});

const BREATH = sparkLook({
  shape: SPARK.puff,
  color: 0xe4eefb,
  endColor: 0xc2d2e8,
  life: 0.7,
  size: 0.16,
  endSize: 0.42,
  gravity: -0.5,
  drag: 2.6,
  solid: true,
});

/** What a shaman breathes: it has to be seen on snow, so it is bluer than that. */
const GUST = sparkLook({
  shape: SPARK.puff,
  color: 0xcfe8ff,
  endColor: 0x6fa4dc,
  life: 0.8,
  size: 0.2,
  endSize: 0.85,
  gravity: -0.2,
  drag: 0.9,
  solid: true,
});
const FLAKE = sparkLook({
  shape: SPARK.snow,
  color: 0xffffff,
  endColor: 0x9cd0ff,
  life: 0.8,
  size: 0.24,
  endSize: 0.14,
  gravity: 0.5,
  drag: 0.8,
  spin: 2,
});
const ICE = sparkLook({
  shape: SPARK.chip,
  color: 0xe4f6ff,
  endColor: 0x5a94d4,
  life: 0.7,
  size: 0.26,
  endSize: 0.12,
  gravity: 13,
  drag: 0.4,
  spin: 2.8,
  solid: true,
});

/** What is left of a pennant. */
const RAG = sparkLook({
  shape: SPARK.petal,
  color: 0x4a90c0,
  endColor: 0x274e6e,
  life: 1.3,
  size: 0.3,
  endSize: 0.2,
  gravity: 3,
  drag: 2,
  spin: 3,
  solid: true,
});

export const FROST_CROWD_SPECTACLES: Partial<Record<FrostCrowdCue, Spectacle>> = {
  // The pennant comes down in rags, and it runs through his men like a shock.
  wedgeBreaks: {
    most: 2,
    play(fx, x, z, size, men) {
      fx.burst(RAG, 7, x, 2.1 * size, z, 1.8, 2);
      if (men > 0) fx.mark(MARK.shock, x, z, 2.6, 0.55, COLD, { from: 0.2, param: 0.1 });
    },
  },
  // One push, and the ice dust flies up behind his heels.
  axerGlides: {
    most: 4,
    play(fx, x, z, far, way) {
      const [c, s] = [cos(way), sin(way)];
      fx.fan(SNOW, 3, x, 0.12, z, way + Math.PI, 0.6, 2.2, 1.1);
      fx.rift(x, z, x + c * far, z + s * far, COLD, 0.07, 1.1);
    },
  },
  // It leaves his hand low over the ice, and splinters fly from under it.
  axeSlides: {
    most: 3,
    play(fx, x, z, _size, way) {
      const [px, pz] = [x + cos(way) * 0.6, z + sin(way) * 0.6];
      fx.fan(ICE, 4, px, 0.15, pz, way, 0.5, 3.2, 1.2);
      fx.fan(SNOW, 2, px, 0.12, pz, way + Math.PI, 0.9, 1.6, 1);
    },
  },
  // Where it comes off the ice, the ice cracks: from there it goes on another way.
  axeBounce: {
    most: 3,
    play(fx, x, z, _size, way) {
      fx.fan(ICE, 7, x, 0.2, z, way, 0.8, 3.6, 2.6);
      fx.mark(MARK.cracks, x, z, 0.85, 1.4, COLD);
      fx.mark(MARK.shock, x, z, 0.9, 0.3, COLD, { from: 0.2, param: 0.18 });
    },
  },
  // Head first into the snow: it flies up all round the hole.
  minerDigs: {
    most: 4,
    play(fx, x, z) {
      fx.burst(SNOW, 7, x, 0.3, z, 2, 3);
      fx.burst(CLOD, 4, x, 0.3, z, 2.2, 3.6);
      fx.mark(MARK.scorch, x, z, 0.75, 1.8, BARE, { alpha: 0.6 });
    },
  },
  // The way he went lies open behind him for a while.
  minerTunnels: {
    most: 7,
    play(fx, x, z, _size, heading) {
      fx.mark(MARK.scorch, x, z, 0.52, 1.5, BARE, { alpha: 0.5 });
      fx.fan(SNOW, 2, x, 0.35, z, heading + Math.PI, 1, 1.5, 1.7);
      fx.fan(CLOD, 1, x, 0.35, z, heading + Math.PI, 1.2, 1.7, 2.6);
    },
  },
  // Up he comes, pick first.
  minerUp: {
    most: 4,
    play(fx, x, z, r) {
      fx.rim(SNOW, 10, x, z, r * 0.4, r * 2.2, 2.2);
      fx.burst(LUMP, 7, x, 0.4, z, 2.6, 5);
      fx.burst(CLOD, 5, x, 0.4, z, 2.4, 5);
      fx.mark(MARK.shock, x, z, r, 0.4, COLD, { from: 0.2, param: 0.14 });
      fx.mark(MARK.scorch, x, z, r * 0.6, 2.4, BARE, { alpha: 0.65 });
    },
  },
  // The cold comes out of his mouth and spreads as far as it bites.
  frostBreath: {
    most: 3,
    play(fx, x, z, far, way) {
      const [px, pz] = [x + cos(way) * 0.4, z + sin(way) * 0.4];
      fx.fan(GUST, 4, px, 0.9, pz, way, 0.34, far * 1.55, 0.15);
      fx.fan(FLAKE, 2, px, 1, pz, way, 0.36, far * 1.6, 0.3);
    },
  },
  iceWall: {
    most: 2,
    play(fx, x, z, half, way) {
      const [c, s] = [cos(way), sin(way)];
      for (let k = -2; k <= 2; k++) {
        const [px, pz] = [x + (c * half * k) / 2.4, z + (s * half * k) / 2.4];
        fx.burst(ICE, 3, px, 0.3, pz, 2, 4);
        fx.burst(SNOW, 2, px, 0.2, pz, 1.8, 1.8);
      }
      fx.rift(x - c * half, z - s * half, x + c * half, z + s * half, COLD, 0.3, 0.7);
    },
  },
  iceBreak: {
    most: 3,
    play(fx, x, z, r, seconds) {
      fx.burst(ICE, 11, x, 0.6, z, 3.4, 3.6);
      fx.burst(SNOW, 3, x, 0.4, z, 1.6, 1.4);
      fx.mark(MARK.frost, x, z, r, seconds + 0.4, COLD);
    },
  },
  iceMelt: {
    most: 5,
    play(fx, x, z, r) {
      fx.rim(BREATH, 3, x, z, r * 0.6, 0.6, 0.5);
      fx.mark(MARK.ripple, x, z, r * 1.2, 0.7, COLD, { param: 2, alpha: 0.5 });
    },
  },
  // Snow and earth fly up behind it, and its breath stands before its snout.
  boarPaws: {
    most: 3,
    play(fx, x, z, _size, way) {
      const [c, s] = [cos(way), sin(way)];
      fx.fan(SNOW, 4, x - c * 0.2, 0.15, z - s * 0.2, way + Math.PI, 0.5, 3, 1.8);
      fx.fan(CLOD, 2, x - c * 0.2, 0.15, z - s * 0.2, way + Math.PI, 0.5, 3.4, 2.4);
      fx.fan(BREATH, 2, x + c * 0.85, 0.85, z + s * 0.85, way, 0.35, 1.1, 0.4);
    },
  },
  boarRuns: {
    most: 2,
    play(fx, x, z, _lane, way) {
      fx.mark(MARK.shock, x, z, 1.6, 0.4, COLD, { from: 0.2, param: 0.14 });
      fx.fan(SNOW, 9, x, 0.2, z, way + Math.PI, 0.9, 4.2, 2.6);
      fx.fan(LUMP, 5, x, 0.2, z, way + Math.PI, 0.9, 4, 3.6);
    },
  },
  // The furrow it leaves: bare ground, and snow thrown up on either side.
  boarPloughs: {
    most: 3,
    play(fx, x, z, _size, way) {
      fx.mark(MARK.scorch, x, z, 0.72, 3.4, BARE, { alpha: 0.7 });
      for (const side of [-1, 1]) fx.fan(SNOW, 2, x, 0.2, z, way + side * 1.9, 0.35, 2.8, 2);
      fx.fan(CLOD, 1, x, 0.2, z, way + Math.PI, 1.4, 2, 3);
    },
  },
  // It pushes itself off: the snow flies the other way.
  ramHop: {
    most: 4,
    play(fx, x, z, _air, way) {
      fx.fan(SNOW, 5, x, 0.2, z, way + Math.PI, 0.7, 2.8, 2);
      fx.fan(LUMP, 3, x, 0.2, z, way + Math.PI, 0.8, 2.6, 3);
      fx.mark(MARK.scorch, x, z, 0.5, 2.2, BARE, { alpha: 0.6 });
    },
  },
  // Four hooves into the snow at once.
  ramLands: {
    most: 4,
    play(fx, x, z, r) {
      fx.rim(SNOW, 9, x, z, r * 0.4, r * 2, 1.7);
      fx.burst(LUMP, 4, x, 0.2, z, 2.2, 3.2);
      fx.mark(MARK.cracks, x, z, r * 0.8, 1.1, COLD);
      fx.mark(MARK.scorch, x, z, r * 0.45, 2.4, BARE, { alpha: 0.6 });
    },
  },
  // He draws the snow together before him.
  ballForms: {
    play(fx, x, z, r, seconds) {
      for (let k = 0; k < 3; k++) fx.spiral(SNOW, 7, x, z, 2.1, r, 2.6, 0.5, 0.2, seconds * 0.8);
      fx.mark(MARK.swirl, x, z, 1.8, seconds, COLD, { param: 0.5, alpha: 0.7 });
    },
  },
  ballRolls: {
    play(fx, x, z, r, way) {
      fx.mark(MARK.shock, x, z, r + 1.2, 0.4, COLD, { from: 0.2, param: 0.14 });
      fx.fan(SNOW, 10, x, 0.3, z, way + Math.PI, 1.1, 3.6, 2.4);
    },
  },
  // It leaves bare ground behind it, and the snow it does not take along falls to either side.
  ballPloughs: {
    most: 3,
    play(fx, x, z, r, way) {
      fx.mark(MARK.scorch, x, z, r * 0.95, 3.2, BARE, { alpha: 0.6 });
      for (const side of [-1, 1])
        fx.fan(
          SNOW,
          2,
          x - sin(way) * side * r * 0.7,
          0.2,
          z + cos(way) * side * r * 0.7,
          way + side,
          0.5,
          2,
          1.8,
        );
      fx.fan(LUMP, 1, x, r * 1.4, z, way + Math.PI, 1.2, 1.4, 2);
    },
  },
  ballSwallows: {
    most: 4,
    play(fx, x, z) {
      fx.burst(LUMP, 5, x, 0.6, z, 2.4, 3);
      fx.burst(SNOW, 4, x, 0.5, z, 1.8, 1.8);
    },
  },
  ballBursts: {
    most: 2,
    play(fx, x, z, r) {
      fx.rim(SNOW, 9 + r * 4, x, z, r * 0.35, r * 1.9, 2);
      fx.burst(LUMP, 6 + r * 5, x, 0.8, z, 1.4 + r * 1.3, 4.6);
      fx.burst(ICE, 3 + r * 4, x, 0.8, z, 1.6 + r * 1.4, 4);
      fx.mark(MARK.shock, x, z, r * 1.25, 0.5, COLD, { from: 0.2, param: 0.12 });
      fx.mark(MARK.frost, x, z, r, 1.7, COLD);
    },
  },
  // Both fists into the ground.
  bruteBeats: {
    play(fx, x, z, r) {
      fx.mark(MARK.cracks, x, z, r, 0.9, COLD);
      fx.mark(MARK.shock, x, z, r * 0.8, 0.3, COLD, { from: 0.2, param: 0.16 });
      fx.rim(SNOW, 10, x, z, 0.8, 3, 1.6);
      fx.burst(LUMP, 6, x, 0.3, z, 3, 4);
    },
  },
  // Head first into the drift it has pushed before it.
  boarStuck: {
    most: 2,
    play(fx, x, z, seconds, way) {
      const [c, s] = [cos(way), sin(way)];
      const [px, pz] = [x + c * 0.8, z + s * 0.8];
      fx.fan(SNOW, 12, px, 0.3, pz, way, 1.2, 3.6, 3.4);
      fx.burst(LUMP, 9, px, 0.4, pz, 2.6, 4.6);
      fx.mark(MARK.shock, px, pz, 1.7, 0.45, COLD, { from: 0.2, param: 0.14 });
      fx.mark(MARK.scorch, x, z, 0.95, seconds, BARE, { alpha: 0.65 });
      for (let k = -1; k <= 1; k++)
        fx.spike(px - s * k * 0.55, pz + c * k * 0.55, 0.42, way + k * 0.5, COLD, seconds, false, 0, 0.5);
    },
  },
};
