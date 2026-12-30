import { BOSS_LOOKS, LOOK_COLORS, type HazardLook } from "../../content/enemyArts";
import { THRONE, TRICKS, type ArtId, type HostDef } from "../../content/throne";
import type { Rng } from "../../util/rng";
import type { Cues } from "../cues";
import type { Hazards } from "../Hazards";

/** Where the hero is now, and the way he has gone lately (m/s). */
export interface Stride {
  readonly x: number;
  readonly z: number;
  readonly vx: number;
  readonly vz: number;
}

/** What an art needs to know: where it was called, where the hero is, and which way he goes. */
export interface ArtCall {
  readonly hazards: Hazards;
  readonly cues?: Cues;
  readonly realm: HostDef;
  readonly rng: Rng;
  readonly now: number;
  /** The place pointed at. */
  readonly x: number;
  readonly z: number;
  readonly hx: number;
  readonly hz: number;
  /** The hero now, for what comes later. */
  hero(): Stride;
  /** Do this in so many seconds. */
  later(seconds: number, act: (now: number) => void): void;
  /** The dead near the place get up again. */
  raise(): void;
}

/** How long before a pillar comes down it is aimed where the hero will be (s). */
const LEAD = 0.45;

/** The way from (x, z) to (tx, tz), and how far it is. */
function toward(x: number, z: number, tx: number, tz: number) {
  const dx = tx - x;
  const dz = tz - z;
  const d = Math.hypot(dx, dz);
  return d < 1e-3 ? { dirX: 0, dirZ: 1, d: 0 } : { dirX: dx / d, dirZ: dz / d, d };
}

/** 地火: the ways the cracks go from (x, z): toward where he will be when they open, and to both sides of that. */
export function cracks(x: number, z: number, hero: Stride): { dirX: number; dirZ: number }[] {
  const { forks, fan, warn } = TRICKS.fissure;
  const { dirX, dirZ } = toward(x, z, hero.x + hero.vx * warn, hero.z + hero.vz * warn);
  return Array.from({ length: forks }, (_, k) => {
    const a = (k - (forks - 1) / 2) * fan;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    return { dirX: dirX * cos - dirZ * sin, dirZ: dirX * sin + dirZ * cos };
  });
}

const ARTS: Readonly<Record<ArtId, (c: ArtCall, look: HazardLook, color: number) => void>> = {
  graves: (c) => c.raise(),

  fissure(c, look, color) {
    const { length, width, warn, damage, burns } = TRICKS.fissure;
    for (const way of cracks(c.x, c.z, c.hero())) {
      const line = { shape: "line", x: c.x, z: c.z, ...way, length, width, color } as const;
      c.hazards.strike(c.now, warn, damage, { ...line, look, burn: 1 });
      c.later(warn, (now) => {
        c.hazards.fire(now, burns, line);
        c.cues?.emit("throneFire", c.x, c.z, length, Math.atan2(way.dirZ, way.dirX));
      });
    }
  },

  mire(c, look) {
    const { radius, warn, seconds, damage } = TRICKS.mire;
    c.hazards.strike(c.now, warn, damage, { shape: "circle", x: c.x, z: c.z, radius, look, pool: seconds });
    c.later(warn, () => c.cues?.emit("throneMire", c.x, c.z, radius, seconds));
  },

  judgement(c, look, color) {
    const { pillars, every, warn, radius, damage } = TRICKS.judgement;
    const strike = (now: number, x: number, z: number) =>
      c.hazards.strike(now, warn, damage, { shape: "circle", x, z, radius, look, color });
    // The first where one points, the others after him.
    strike(c.now, c.x, c.z);
    for (let k = 1; k < pillars; k++)
      c.later(k * every, (now) => {
        const { x, z, vx, vz } = c.hero();
        strike(now, x + vx * LEAD, z + vz * LEAD);
      });
  },

  siege(c, look, color) {
    const { rocks, apart, every, warn, radius, damage } = TRICKS.siege;
    const { dirX, dirZ } = toward(c.hx, c.hz, c.x, c.z);
    for (let k = 0; k < rocks; k++) {
      // A triangle, one tip on the place itself.
      const a = (k / rocks) * Math.PI * 2;
      const [x, z] = [c.x + Math.cos(a) * apart * 0.6, c.z + Math.sin(a) * apart * 0.6];
      c.hazards.strike(c.now, warn + k * every, damage, {
        shape: "circle",
        x,
        z,
        radius,
        look,
        color,
        thrown: "rock",
        fromX: c.x + dirX * THRONE.far,
        fromZ: c.z + dirZ * THRONE.far,
      });
    }
  },

  thorns(c, look, color) {
    const { inner, outer, half, warn, seconds, slow, damage } = TRICKS.thorns;
    // Round the hero, wherever one points: that way the gap is.
    const { dirX, dirZ } = toward(c.hx, c.hz, c.x, c.z);
    const ring = {
      shape: "ring",
      x: c.hx,
      z: c.hz,
      dirX,
      dirZ,
      inner,
      radius: outer,
      halfAngle: half,
      color,
    } as const;
    // (Whoever runs for it runs into them.)
    c.hazards.strike(c.now, warn, damage, { ...ring, look });
    c.later(warn, (now) => {
      c.hazards.zone(now, seconds, slow, ring);
      c.cues?.emit("throneThorns", c.hx, c.hz, outer, Math.atan2(dirZ, dirX));
    });
  },

  hail(c, look, color) {
    const { spikes, spread, over, warn, radius, damage, slow, chill } = TRICKS.hail;
    for (let k = 0; k < spikes; k++) {
      const a = c.rng() * Math.PI * 2;
      const r = Math.sqrt(c.rng()) * spread;
      c.hazards.strike(c.now, warn + (k / spikes) * over, damage, {
        shape: "circle",
        x: c.x + Math.cos(a) * r,
        z: c.z + Math.sin(a) * r,
        radius,
        look,
        color,
      });
    }
    c.later(warn + over / 2, (now) => {
      c.hazards.zone(now, chill, slow, { shape: "circle", x: c.x, z: c.z, radius: spread + radius, color });
      c.cues?.emit("throneIce", c.x, c.z, spread + radius, chill);
    });
  },
};

/** They look like their master's own blows, but for these: ice is ice, whoever calls it down. */
const OWN_LOOKS: Partial<Record<ArtId, HazardLook>> = { hail: "frost" };

/** 絕活: what only the master of this land can do. */
export function perform(call: ArtCall): void {
  const { art, master } = call.realm;
  const look = OWN_LOOKS[art] ?? BOSS_LOOKS[master] ?? "plain";
  ARTS[art](call, look, LOOK_COLORS[look]);
}
