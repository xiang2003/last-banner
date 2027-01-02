/** Whatever a player does besides steering. */
export const ORDERS = [
  "choose",
  "reroll",
  "banish",
  "formation",
  "giant",
  "stairs",
  "press",
  "card",
  "master",
  "retreat",
  /** Whoever wants to call the hero out has been loaded (1), or not yet (0). */
  "here",
  /** Nobody's order: how things stood just then. */
  "check",
  /** 沙盤推演: something done at the table (k: what, x and z: with whom, and where to). */
  "sand",
] as const;

export type OrderId = (typeof ORDERS)[number];

/** Places that come with an order are on a grid of so many lines a metre: as exact as they are written down. */
const LINES = 64;
export const onGrid = (v: number) => Math.round(v * LINES) / LINES;

/**
 * Every order goes by here on its way, at the moment it is carried out, whoever gave it. 重演 writes them down
 * and gives them again.
 */
export class Orders {
  /** Who writes them down. */
  heard: ((id: OrderId, k: number, x: number, z: number) => void) | null = null;

  note(id: OrderId, k = 0, x = 0, z = 0): void {
    this.heard?.(id, k, x, z);
  }
}
