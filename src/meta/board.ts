import { TIERS, drawPoster, postersFor, type BountyCamp } from "../content/bounties";
import type { Rng } from "../util/rng";

/** 懸賞榜 as a save keeps it: the posters up there (one a tier, by id), and how many were ever fulfilled. */
export interface Board {
  posters: string[];
  done: number;
}

/** The first three anybody sees: things that happen in a run anyway, once one knows of them. */
const FIRST = ["mount", "evolve:whirl", "all"];

export const newBoard = (): Board => ({ posters: [...FIRST], done: 0 });

/** Reads any stored value into a board (`fillBoard` sorts out posters that make no sense). */
export function readBoard(raw: unknown): Board {
  const board = newBoard();
  if (typeof raw !== "object" || raw === null) return board;
  const { posters, done } = raw as Partial<Record<keyof Board, unknown>>;
  if (Array.isArray(posters)) board.posters = posters.slice(0, TIERS.length).map(String);
  if (typeof done === "number" && done > 0 && Number.isFinite(done)) board.done = Math.floor(done);
  return board;
}

/** Put one up wherever none hangs, or one that cannot be fulfilled (any more). */
export function fillBoard(board: Board, camp: BountyCamp, rng: Rng): void {
  board.posters = TIERS.map((tier) => {
    const id: string | undefined = board.posters[tier];
    return id && postersFor(tier, camp).includes(id) ? id : drawPoster(tier, camp, rng, id);
  });
}
