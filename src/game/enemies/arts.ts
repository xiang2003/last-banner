import { type Art, type ArtOf, LOOK_COLORS } from "../../content/enemyArts";
import type { Hazards } from "../Hazards";
import { crescent, leap, roots } from "./forest/forestArts";
import { letSlide, slide } from "./frost/frostArts";

/** Who performs an art, at whom, and which way that is (a unit vector). */
export interface Duel {
  x: number;
  z: number;
  hx: number;
  hz: number;
  dirX: number;
  dirZ: number;
  /** What its blows are worth (swollen and enraged ones hit harder). */
  might: number;
  /** Which of its arts this is, counted from its first: what varies does so by this, not by chance. */
  turn: number;
}

/** The hero is taken to be no nearer and no farther than this when a blade's way is laid (m). */
const CROSS_NEAR = 3;
const CROSS_FAR = 8.5;
/** Spikes of a row stand this many of their radii apart. */
const ROW_STEP = 1.55;
/** The golden angle: turns of it never line up. */
const GOLDEN = 2.399963;

const colorOf = (art: Art): number => art.color ?? LOOK_COLORS[art.look];

/** Announce `art`: its marks go down on the ground at once. */
export function begin(art: Art, hazards: Hazards, now: number, duel: Duel): void {
  const { x, z, hx, hz, dirX, dirZ } = duel;
  const color = colorOf(art);
  const damage = art.damage * duel.might;
  const mark = { color, look: art.look, burn: art.look === "fire" ? 1 : 0 };
  switch (art.kind) {
    case "rain":
      for (let k = 0; k < art.count; k++) {
        // The first where the hero stands, the others about that place.
        const a = duel.turn * GOLDEN + (k * Math.PI * 2) / Math.max(1, art.count - 1);
        const r = k === 0 ? 0 : art.spread;
        hazards.strike(now, art.warn + k * art.gap, damage, {
          ...mark,
          shape: "circle",
          x: hx + Math.cos(a) * r,
          z: hz + Math.sin(a) * r,
          radius: art.radius,
          pool: art.pool ?? 0,
          thrown: art.thrown,
          fromX: x,
          fromZ: z,
        });
      }
      break;
    case "cross":
      // Where the blades will meet.
      hazards.warning(now, art.stand + Math.hypot(hx - x, hz - z) / art.speed, {
        ...mark,
        shape: "circle",
        x: hx,
        z: hz,
        radius: 0.7,
      });
      break;
    case "wave":
      hazards.warning(now, art.stand, { ...mark, shape: "circle", x, z, radius: 1.3 });
      break;
    case "snipe":
      hazards.strike(now, art.stand, damage, {
        ...mark,
        shape: "line",
        x,
        z,
        dirX,
        dirZ,
        length: art.length,
        width: art.width,
      });
      break;
    case "scales": {
      // The side it begins with changes.
      const side = duel.turn % 2 === 0 ? 1 : -1;
      for (const half of [1, -1]) {
        const s = side * half;
        hazards.strike(now, art.warn + (half === 1 ? 0 : art.gap), damage, {
          ...mark,
          shape: "arc",
          x: hx,
          z: hz,
          dirX: -dirZ * s,
          dirZ: dirX * s,
          radius: art.radius,
          halfAngle: Math.PI / 2,
        });
      }
      break;
    }
    case "sweep":
      hazards.strike(now, art.stand, damage, {
        ...mark,
        shape: "arc",
        x,
        z,
        dirX,
        dirZ,
        radius: art.radius,
        halfAngle: art.half,
      });
      break;
    case "spikes":
      spikes(art, hazards, now, duel, damage);
      break;
    case "crescent":
      crescent(art, hazards, now, duel, damage, mark);
      break;
    case "leap":
      leap(art, hazards, now, duel, damage, mark);
      break;
    case "roots":
      roots(art, hazards, now, duel, damage, mark);
      break;
    case "bounce":
      slide(art, hazards, now, duel, mark);
      break;
    case "whirl":
    case "prison": {
      const round = art.kind === "whirl";
      hazards.strike(now, round ? art.stand : art.warn, damage, {
        ...mark,
        shape: "ring",
        x: round ? x : hx,
        z: round ? z : hz,
        dirX,
        dirZ,
        inner: art.inner,
        radius: art.radius,
        // Closed all round.
        halfAngle: -1e-4,
      });
      if (art.kind === "prison" && art.closes !== undefined)
        hazards.strike(now, art.warn + art.closes, damage, {
          ...mark,
          shape: "circle",
          x: hx,
          z: hz,
          radius: art.inner,
        });
      break;
    }
  }
}

function spikes(art: ArtOf<"spikes">, hazards: Hazards, now: number, duel: Duel, damage: number): void {
  const step = art.radius * ROW_STEP;
  for (let row = 0; row < art.rows; row++) {
    const a = art.rows === 1 ? 0 : -art.fan / 2 + (art.fan * row) / (art.rows - 1);
    const dx = duel.dirX * Math.cos(a) - duel.dirZ * Math.sin(a);
    const dz = duel.dirX * Math.sin(a) + duel.dirZ * Math.cos(a);
    for (let d = step; d <= art.length; d += step) {
      hazards.strike(now, art.warn + d / art.speed, damage, {
        shape: "circle",
        x: duel.x + dx * d,
        z: duel.z + dz * d,
        radius: art.radius,
        color: colorOf(art),
        look: art.look,
      });
    }
  }
}

/** The moment the pose ends: what has to be let go of flies now. */
export function release(art: Art, hazards: Hazards, now: number, duel: Duel): void {
  const damage = art.damage * duel.might;
  const color = colorOf(art);
  if (art.kind === "cross") {
    const d = Math.min(CROSS_FAR, Math.max(CROSS_NEAR, Math.hypot(duel.hx - duel.x, duel.hz - duel.z)));
    for (let k = 0; k < (art.pairs ?? 1) * 2; k++) {
      const side = k % 2 === 0 ? 1 : -1;
      const lean = art.lean * (1 + Math.floor(k / 2));
      // Every way is a circle through the thrower and the hero.
      const bend = d / (2 * Math.sin(lean));
      const c = Math.cos(lean);
      const s = Math.sin(lean) * side;
      hazards.shoot(
        duel.x,
        duel.z,
        duel.dirX * c - duel.dirZ * s,
        duel.dirX * s + duel.dirZ * c,
        art.speed,
        damage,
        bend * Math.PI * 1.96,
        color,
        0,
        undefined,
        { turn: (-side * art.speed) / bend, look: art.shot ?? "dart" },
      );
    }
  } else if (art.kind === "bounce") {
    letSlide(art, hazards, now, duel, damage, color);
  } else if (art.kind === "wave") {
    for (let k = 0; k < art.rings; k++) {
      // The way through is to the hero's left, then to the right.
      const a = Math.atan2(duel.dirZ, duel.dirX) + ((duel.turn + k) % 2 === 0 ? 1 : -1) * (art.half + 0.35);
      hazards.wave(now + k * art.gap, damage, {
        x: duel.x,
        z: duel.z,
        dirX: Math.cos(a),
        dirZ: Math.sin(a),
        half: art.half,
        radius: art.radius,
        speed: art.speed,
        color,
        look: art.look,
      });
    }
  }
}
