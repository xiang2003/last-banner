import { INK } from "../../content/rifts";
import type { Spot } from "./world";

/** The paper of 水墨江山, cell by cell. Places on it are told from its middle (m). */
const { wide: W, deep: D, cell: CELL } = INK;
export const CELLS = W * D;
export const HALF_W = (W * CELL) / 2;
export const HALF_D = (D * CELL) / 2;

/** What a cell is: white, painted, or in a colour that nobody washes away. */
export const WHITE = 0;
export const PAINTED = 1;
export const COLOURED = 2;

/** Which cell is at (x, z), or −1 beside the paper. */
export function cellAt(x: number, z: number): number {
  const i = Math.floor((x + HALF_W) / CELL);
  const j = Math.floor((z + HALF_D) / CELL);
  return i >= 0 && j >= 0 && i < W && j < D ? j * W + i : -1;
}

/** The middle of a cell. */
export const spotOf = (cell: number): Spot => ({
  x: ((cell % W) + 0.5) * CELL - HALF_W,
  z: (Math.floor(cell / W) + 0.5) * CELL - HALF_D,
});

/** The nearest place the brush can be at. */
export const onPaper = (x: number, z: number): Spot => ({
  x: Math.min(HALF_W - INK.edge, Math.max(INK.edge - HALF_W, x)),
  z: Math.min(HALF_D - INK.edge, Math.max(INK.edge - HALF_D, z)),
});

/** The cells whose middle is within `r` of (x, z), and how far off that is (m). */
export function within(x: number, z: number, r: number, visit: (cell: number, d: number) => void): void {
  const from = Math.max(0, Math.floor((x - r + HALF_W) / CELL));
  const to = Math.min(W - 1, Math.floor((x + r + HALF_W) / CELL));
  const high = Math.max(0, Math.floor((z - r + HALF_D) / CELL));
  const low = Math.min(D - 1, Math.floor((z + r + HALF_D) / CELL));
  for (let j = high; j <= low; j++)
    for (let i = from; i <= to; i++) {
      const d = Math.hypot((i + 0.5) * CELL - HALF_W - x, (j + 0.5) * CELL - HALF_D - z);
      if (d <= r) visit(j * W + i, d);
    }
}

const queue = new Int32Array(CELLS);

/** Marks (1) in `reached` what is white on `paper` and joined to its edge: a stroke round something keeps it out. */
export function flood(paper: Uint8Array, reached: Uint8Array): void {
  reached.fill(0);
  let n = 0;
  const visit = (k: number) => {
    if (paper[k] !== WHITE || reached[k]) return;
    reached[k] = 1;
    queue[n++] = k;
  };
  for (let i = 0; i < W; i++) {
    visit(i);
    visit((D - 1) * W + i);
  }
  for (let j = 0; j < D; j++) {
    visit(j * W);
    visit(j * W + W - 1);
  }
  for (let k = 0; k < n; k++) {
    const cell = queue[k];
    const i = cell % W;
    if (i > 0) visit(cell - 1);
    if (i < W - 1) visit(cell + 1);
    if (cell >= W) visit(cell - W);
    if (cell < CELLS - W) visit(cell + W);
  }
}
