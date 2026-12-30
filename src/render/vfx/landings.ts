import type { HazardLook } from "../../content/enemyArts";
import type { Hazard } from "../../game/Hazards";
import type { Effects } from "../Effects";
import { sparkLook } from "./Sparks";
import type { Tone } from "./palette";

/**
 * What the enemy's hands leave behind when a blow lands: spikes of bone, fire, spat poison, a pillar of
 * light, a flash of steel. Darker and redder than our own colours, so whose it is reads at a glance.
 */
const TONES: Record<Exclude<HazardLook, "plain">, Tone> = {
  bone: { deep: 0x54303c, base: 0xb8a490, bright: 0xf0e2c4, hot: 0xfff8e4 },
  fire: { deep: 0x7a1408, base: 0xf0480c, bright: 0xff9a3a, hot: 0xffe08c },
  venom: { deep: 0x2c4408, base: 0x7ab81c, bright: 0xc8f04c, hot: 0xf4ffb0 },
  holy: { deep: 0x8a3c10, base: 0xf0a020, bright: 0xffe078, hot: 0xfffbe0 },
  steel: { deep: 0x5a2030, base: 0xa8b4cc, bright: 0xe4ecfa, hot: 0xffffff },
  shadow: { deep: 0x280a34, base: 0x8428a8, bright: 0xd070f0, hot: 0xffdcff },
  frost: { deep: 0x203a6c, base: 0x5a9cd8, bright: 0xb4e0fa, hot: 0xf0faff },
};

/** A bolt is gone before it is seen: a thin streak, never a white bar across the hero. */
const BOLT: Tone = { deep: 0x3a2030, base: 0x6c7488, bright: 0xa8b4cc, hot: 0xe4ecfa };

const chips = (tone: Tone) =>
  sparkLook({
    color: tone.bright,
    endColor: tone.deep,
    life: 0.45,
    size: 0.13,
    endSize: 0.05,
    gravity: 11,
    solid: true,
  });
const glow = (tone: Tone) =>
  sparkLook({ color: tone.bright, endColor: tone.deep, life: 0.5, size: 0.17, endSize: 0.04, gravity: -1.5 });

/** Points spread evenly over the shape of `h`, about `near` metres apart, at most `most` of them. */
export function spots(h: Hazard, near: number, most: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  const add = (r: number, a: number) => out.push([h.x + Math.cos(a) * r, h.z + Math.sin(a) * r, a]);
  if (h.shape === "line") {
    const n = Math.min(most, Math.max(1, Math.floor(h.length / near)));
    const heading = Math.atan2(h.dirZ, h.dirX);
    for (let k = 1; k <= n; k++) {
      const d = (h.length * k) / n;
      out.push([h.x + h.dirX * d, h.z + h.dirZ * d, heading]);
    }
    return out;
  }
  const middle = Math.atan2(h.dirZ, h.dirX);
  const half = h.shape === "arc" ? h.halfAngle : Math.PI;
  const inner = h.shape === "ring" ? h.inner : 0;
  // A wide one is covered by the same number, farther apart: never only its middle.
  const gap = Math.max(near, Math.sqrt((half * (h.radius ** 2 - inner ** 2)) / most));
  const rows = Math.max(1, Math.round((h.radius - inner) / gap));
  for (let row = 0; row < rows; row++) {
    const r = inner + ((h.radius - inner) * (row + 0.6)) / rows;
    const n = Math.max(1, Math.round((r * half * 2) / gap));
    for (let k = 0; k < n && out.length < most; k++) add(r, middle - half + ((k + 0.5) * half * 2) / n);
  }
  return out;
}

/** The landing of one blow, by whose hand it is. */
export function land(fx: Effects, h: Hazard): void {
  if (h.look === "plain") return;
  const tone = TONES[h.look];
  const heading = Math.atan2(h.dirZ, h.dirX);
  const wide = h.shape === "circle" ? h.radius : 1;
  switch (h.look) {
    case "bone":
      for (const [x, z, a] of spots(h, 0.62, 14))
        fx.spike(x, z, 0.7 + Math.random() * 0.6, a, tone, 0.55, true, Math.random() * 0.06);
      fx.burst(chips(tone), 5, h.x, 0.2, h.z, 2.5, 3.5);
      break;
    case "fire":
      if (h.shape === "circle") fx.blast(h.x, h.z, h.radius, tone.base);
      for (const [x, z] of spots(h, 1, 7)) fx.rise(glow(tone), 3, x, z, 0.4, 3);
      fx.burst(chips(tone), 6, h.x, 0.3, h.z, 2 + wide, 4);
      break;
    case "venom":
      for (const [x, z] of spots(h, 1, 7)) fx.burst(chips(tone), 3, x, 0.2, z, 1.8, 3.6);
      if (h.shape === "circle") fx.ring(h.x, h.z, h.radius, tone.base, 0.35);
      else if (h.shape === "arc") fx.cleave(h.x, h.z, h.dirX, h.dirZ, h.halfAngle, h.radius, tone.base);
      break;
    case "holy":
      for (const [x, z] of spots(h, 1.7, 7))
        fx.pillar(x, z, tone, 0.34, 0.45, 7, { delay: Math.random() * 0.08, alpha: 0.75 });
      fx.rise(glow(tone), 6, h.x, h.z, wide, 3);
      break;
    case "steel":
      if (h.shape === "line") {
        fx.thrust(h.x, h.z, h.x + h.dirX * h.length, h.z + h.dirZ * h.length, BOLT, 0.09, 0.16);
      } else if (h.shape === "ring") {
        for (let k = 0; k < 2; k++) {
          fx.slash(h.x, h.z, heading + k * Math.PI, Math.PI * 0.48, h.radius, h.radius - h.inner, tone, 0.34);
        }
      } else {
        fx.slash(
          h.x,
          h.z,
          heading,
          h.shape === "arc" ? h.halfAngle : Math.PI,
          h.radius,
          h.radius * 0.6,
          tone,
        );
      }
      fx.burst(chips(tone), 4, h.x, 0.6, h.z, 3, 2.5);
      break;
    case "shadow":
      for (const [x, z] of spots(h, 1.5, 6))
        fx.pillar(x, z, tone, 0.26, 0.5, 3.4, { delay: Math.random() * 0.1, alpha: 0.8 });
      fx.rise(glow(tone), 7, h.x, h.z, wide, 2.4);
      break;
    // Ice breaks out of the ground, and lies about in splinters.
    case "frost":
      for (const [x, z, a] of spots(h, 0.7, 10))
        fx.spike(x, z, 0.35 + Math.random() * 0.4, a, tone, 0.5, false, Math.random() * 0.05);
      fx.burst(chips(tone), 6, h.x, 0.2, h.z, 1.6 + wide, 3.4);
      break;
  }
}
