import { INK } from "../../content/rifts";
import type { Rng } from "../../util/rng";
import { CELLS, flood, onPaper, PAINTED, spotOf, WHITE, within } from "./inkSheet";
import { between, TAU, type Spot } from "./world";

const scratch = new Uint8Array(CELLS);
const reached = new Uint8Array(CELLS);

/** How many white cells a stroke from `from` along `corners` would paint, with all that it goes round. */
export function foresee(paper: Uint8Array, from: Spot, corners: readonly Spot[]): number {
  scratch.set(paper);
  let gain = 0;
  let last = from;
  for (const to of corners) {
    const steps = Math.ceil(Math.hypot(to.x - last.x, to.z - last.z) / (INK.brush * 0.8));
    for (let k = 1; k <= steps; k++)
      within(
        last.x + ((to.x - last.x) * k) / steps,
        last.z + ((to.z - last.z) * k) / steps,
        INK.brush,
        (cell) => {
          if (scratch[cell] !== WHITE) return;
          scratch[cell] = PAINTED;
          gain++;
        },
      );
    last = to;
  }
  flood(scratch, reached);
  for (let k = 0; k < CELLS; k++) if (scratch[k] === WHITE && !reached[k]) gain++;
  return gain;
}

const length = (from: Spot, corners: readonly Spot[]): number => {
  let sum = 0;
  let last = from;
  for (const to of corners) {
    sum += Math.hypot(to.x - last.x, to.z - last.z);
    last = to;
  }
  return sum;
};

/** Once round an oblong that begins at `from`, or from there in a bow to somewhere that is painted already. */
function guess(paper: Uint8Array, from: Spot, rng: Rng): Spot[] {
  const [least, most] = INK.bot.sides;
  const a = between(rng, least, most);
  const b = between(rng, least, most) * (rng() < 0.5 ? 1 : -1);
  const turn = rng() * TAU;
  const [ux, uz] = [Math.cos(turn), Math.sin(turn)];
  const corner = (p: number, q: number) => onPaper(from.x + ux * p - uz * q, from.z + uz * p + ux * q);
  if (rng() < 0.4) return [corner(a, 0), corner(a, b), corner(0, b), corner(0, 0)];
  for (let k = 0; k < 6; k++) {
    const cell = Math.floor(rng() * CELLS);
    if (paper[cell] !== WHITE) return [corner(a, 0), corner(a, b), spotOf(cell)];
  }
  return [corner(a, 0), corner(a, b), corner(0, 0)];
}

/**
 * The bot's next stroke, corner by corner: of a few it can think of the one that paints most for the time it takes,
 * with some respect for those who would wash a long one open. `left`: so many seconds are left.
 */
export function planStroke(paper: Uint8Array, from: Spot, speed: number, left: number, rng: Rng): Spot[] {
  const { tries, shies } = INK.bot;
  let best: Spot[] = [];
  let most = 0;
  for (let k = 0; k < tries; k++) {
    const corners = guess(paper, from, rng);
    const seconds = length(from, corners) / speed;
    if (seconds > left - 0.2) continue;
    const worth = (foresee(paper, from, corners) * Math.exp(-shies * seconds)) / (seconds + 0.6);
    if (worth <= most) continue;
    most = worth;
    best = corners;
  }
  if (best.length > 0) return best;
  // (No time to go round anything any more: over white paper, wherever it is.)
  for (let k = 0; k < 40; k++) {
    const cell = Math.floor(rng() * CELLS);
    if (paper[cell] === WHITE) return [spotOf(cell)];
  }
  return [];
}
