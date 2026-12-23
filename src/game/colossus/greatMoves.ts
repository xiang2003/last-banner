import type { FactionId } from "../../content/army";
import { BLOWS } from "../../content/colossi";
import type { Cues } from "../cues";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import { densest, segmentDistance } from "../weapons/evolved/targeting";

/** The giant as its great moves see it. */
export interface Giant {
  readonly swarm: EnemySwarm;
  readonly hero: Hero;
  readonly cues?: Cues;
  /** The shared clock. */
  readonly now: number;
  /** Where it stands, and the ground heading it faces (radians, atan2(z, x)). */
  readonly x: number;
  readonly z: number;
  readonly aim: number;
  /** What a bigger one's reaches are multiplied by. */
  readonly reach: number;
  /**
   * Strike enemy `i` for `share` of its strength and throw it back at `shove` m/s: away from
   * (fromX, fromZ), by default from the giant, or from the hero if that is nearer.
   */
  hit(i: number, share: number, shove?: number, fromX?: number, fromZ?: number): void;
  /** Whether enemy `i` is ahead of it, within `half` radians to either side. */
  faces(i: number, half: number): boolean;
  /** Do `act` in `delay` seconds. */
  later(delay: number, act: () => void): void;
  /** A ring that runs out from (x, z) to `far` in `runs` seconds and strikes whoever it passes. */
  ring(x: number, z: number, far: number, runs: number, share: number, shove: number): void;
  /** Ground at (x, z) that burns whoever stands on it. */
  burn(x: number, z: number, radius: number, seconds: number): void;
  /** Leap to (x, z), or as near to it as it may go; `landed` when it is there. */
  leap(x: number, z: number, landed: () => void): void;
}

/** 聖王像: a sword of light cuts a long lane ahead. */
function sword(g: Giant): void {
  const { damage, length, half, shove } = BLOWS.kingdom;
  const { swarm, x, z, aim } = g;
  const far = length * g.reach;
  const ex = x + Math.cos(aim) * far;
  const ez = z + Math.sin(aim) * far;
  swarm.forEachAliveInRadius((x + ex) / 2, (z + ez) / 2, far / 2 + half, (i) => {
    const wide = half + swarm.kinds[swarm.kind[i]].radius * 0.5;
    if (segmentDistance(swarm.x[i], swarm.z[i], x, z, ex, ez) <= wide) g.hit(i, damage, shove);
  });
  g.cues?.emit("colossusSword", x, z, far, aim);
}

/** 戰神像: spins, dragging whoever is near along, and flings them out with the last cut. */
function spin(g: Giant): void {
  const { damage, cuts, every, drag, inward, shove } = BLOWS.horde;
  const { swarm } = g;
  const radius = BLOWS.horde.radius * g.reach;
  for (let k = 0; k < cuts; k++) {
    const last = k === cuts - 1;
    g.later(k * every, () => {
      swarm.forEachAliveInRadius(g.x, g.z, radius, (i) => {
        g.hit(i, damage, last ? shove : 0);
        if (last) return;
        // Round with the axe, and a little inward: pushed from the point behind it on that course.
        const dx = swarm.x[i] - g.x;
        const dz = swarm.z[i] - g.z;
        const d = Math.hypot(dx, dz) || 1;
        const wayX = (-dz - dx * inward) / d;
        const wayZ = (dx - dz * inward) / d;
        swarm.shove(i, swarm.x[i] - wayX, swarm.z[i] - wayZ, drag);
      });
    });
  }
  g.cues?.emit("colossusSpin", g.x, g.z, radius, cuts * every);
}

/** 熔爐巨像: a hammer blow, then two widening rings. */
function hammer(g: Giant): void {
  const { damage, ahead, shove, ring, far, runs, gap } = BLOWS.dwarf;
  const { swarm, aim } = g;
  const radius = BLOWS.dwarf.radius * g.reach;
  const x = g.x + Math.cos(aim) * ahead * g.reach;
  const z = g.z + Math.sin(aim) * ahead * g.reach;
  swarm.forEachAliveInRadius(x, z, radius, (i) => g.hit(i, damage, shove));
  g.cues?.emit("colossusHammer", x, z, radius, aim);
  for (let k = 1; k <= 2; k++) g.later(k * gap, () => g.ring(x, z, far * g.reach, runs, ring, shove));
}

/** 古樹之王: roots hold everybody around, and the hero heals a little. */
function roots(g: Giant): void {
  const { damage, seconds, heal } = BLOWS.sylvan;
  const { swarm, hero, now } = g;
  const radius = BLOWS.sylvan.radius * g.reach;
  swarm.forEachAliveInRadius(g.x, g.z, radius, (i) => {
    // Elites and bosses tear loose: they are only slowed.
    swarm.root(i, now + seconds);
    swarm.chill(i, now + seconds);
    g.hit(i, damage);
  });
  g.cues?.emit("colossusRoots", g.x, g.z, radius, seconds);
  if (!hero.alive) return;
  const amount = hero.maxHp * heal;
  hero.heal(amount);
  g.cues?.emit("heal", hero.position.x, hero.position.z, 0, amount);
}

/** How far out along the breath (as shares of its length) and how far to a side (m) the ground catches fire. */
const EMBERS = [
  [0.32, 0],
  [0.6, -1.1],
  [0.62, 1.2],
  [0.92, 0],
] as const;

/** 深淵魔像: a cone of fire that leaves the ground burning. */
function breath(g: Giant): void {
  const { damage, half, patch, seconds } = BLOWS.demon;
  const { swarm, x, z, aim } = g;
  const far = BLOWS.demon.length * g.reach;
  const [cos, sin] = [Math.cos(aim), Math.sin(aim)];
  swarm.forEachAliveInRadius(x, z, far, (i) => {
    if (g.faces(i, half)) g.hit(i, damage, 3);
  });
  g.cues?.emit("colossusBreath", x, z, far, aim);
  for (const [out, side] of EMBERS)
    g.burn(x + cos * far * out - sin * side, z + sin * far * out + cos * side, patch, seconds);
}

/** 太陽巨蜥: leaps on the thickest crowd within reach, and lands on it. */
function leap(g: Giant): void {
  const { damage, sight, shove } = BLOWS.lizard;
  const { swarm } = g;
  const radius = BLOWS.lizard.radius * g.reach;
  const t = densest(swarm, g.x, g.z, sight * g.reach);
  const [x, z] = t < 0 ? [g.x, g.z] : [swarm.x[t], swarm.z[t]];
  g.leap(x, z, () => {
    swarm.forEachAliveInRadius(g.x, g.z, radius, (i) => g.hit(i, damage, shove, g.x, g.z));
    g.cues?.emit("colossusLanding", g.x, g.z, radius);
  });
}

/** 光翼聖像: pillars of light on the strongest enemies, one after another. */
function pillars(g: Giant): void {
  const { damage, sight, radius, every, shove } = BLOWS.heaven;
  const { swarm } = g;
  const near: number[] = [];
  swarm.forEachAliveInRadius(g.x, g.z, sight, (i) => {
    if (!swarm.invulnerable[i]) near.push(i);
  });
  const strongest = near.toSorted((a, b) => swarm.hp[b] - swarm.hp[a]).slice(0, BLOWS.heaven.pillars);
  strongest.forEach((i, k) => {
    const uid = swarm.uid[i];
    let [x, z] = [swarm.x[i], swarm.z[i]];
    g.later(k * every, () => {
      // It follows its mark for as long as that stands.
      const at = swarm.indexOf(uid);
      if (at >= 0) [x, z] = [swarm.x[at], swarm.z[at]];
      swarm.forEachAliveInRadius(x, z, radius, (j) => g.hit(j, damage, shove, x, z));
      g.cues?.emit("colossusPillar", x, z, radius);
    });
  });
}

/** Each colossus's great move, at the moment it lands. */
export const GREAT_MOVES: Readonly<Record<FactionId, (g: Giant) => void>> = {
  kingdom: sword,
  horde: spin,
  dwarf: hammer,
  sylvan: roots,
  demon: breath,
  lizard: leap,
  heaven: pillars,
};
